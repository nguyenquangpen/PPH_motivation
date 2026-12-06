import type { NotificationDto, NotificationType } from '@pph/shared';
import type { AppContext } from '../../core/context.js';
import { newId } from '../../core/ids.js';
import { notFound } from '../../core/errors.js';
import { DateTime } from 'luxon';
import { isSilentNotification } from '@pph/shared';

export type NotifyInput = {
  type: NotificationType;
  objectType?: string | null;
  objectId?: string | null;
  /** Khóa chống trùng: không tạo mới nếu đã có notification cùng khóa chưa đọc và chưa ẩn. */
  dedupeKey: string;
  title: string;
  body?: string | null;
};

export type { NotificationDto };

/**
 * F-19 In-app Notification.
 * notify()/hideForObject(): CORE — mọi module dùng.
 * Rule: LEVEL_UP, POOL_REWARD, SESSION_START, XP_PENALIZED, LEVEL_DOWN. Chỉ SESSION_START/XP_PENALIZED không silent.
 */
export class NotificationService {
  constructor(private ctx: AppContext) {}

  /** Trả về id notification mới, hoặc null nếu bị chặn do trùng. */
  notify(input: NotifyInput): string | null {
    const dup = this.ctx.db
      .prepare('SELECT 1 FROM notifications WHERE dedupe_key = ? AND read_at IS NULL AND hidden_at IS NULL')
      .get(input.dedupeKey);
    if (dup) return null;
    const id = newId();
    this.ctx.db
      .prepare(
        `INSERT INTO notifications (id, type, object_type, object_id, dedupe_key, title, body, silent, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, input.type, input.objectType ?? null, input.objectId ?? null, input.dedupeKey, input.title, input.body ?? null,
        isSilentNotification(input.type) ? 1 : 0, this.ctx.nowIso());
    this.ctx.events.emit('notification.created', {
      id, type: input.type, objectType: input.objectType ?? null, objectId: input.objectId ?? null, title: input.title, body: input.body ?? null,
      silent: isSilentNotification(input.type),
    });
    return id;
  }

  /** Có notification với dedupeKey này (kể cả đã đọc) hay chưa — dùng cho rule "1 lần / ...". */
  existsEver(dedupeKey: string): boolean {
    return !!this.ctx.db.prepare('SELECT 1 FROM notifications WHERE dedupe_key = ?').get(dedupeKey);
  }

  /** Ẩn các notification chưa đọc của một đối tượng (ví dụ Task đã hoàn thành). */
  hideForObject(objectType: string, objectId: string, types?: NotificationType[]): void {
    const rows = this.ctx.db
      .prepare('SELECT id, type FROM notifications WHERE object_type = ? AND object_id = ? AND read_at IS NULL AND hidden_at IS NULL')
      .all(objectType, objectId) as { id: string; type: NotificationType }[];
    const upd = this.ctx.db.prepare('UPDATE notifications SET hidden_at = ? WHERE id = ?');
    for (const r of rows) if (!types || types.includes(r.type)) upd.run(this.ctx.nowIso(), r.id);
  }

  // ---------------- query / read state (Agent D) ----------------

  /** unreadOnly → chưa đọc và chưa ẩn; ngược lại toàn bộ lịch sử (giữ ≥ 90 ngày, không purge). Mới nhất trước. */
  list(opts: { unreadOnly?: boolean } = {}): NotificationDto[] {
    const w = opts.unreadOnly ? 'WHERE read_at IS NULL AND hidden_at IS NULL' : '';
    return (this.ctx.db.prepare(`SELECT * FROM notifications ${w} ORDER BY created_at DESC, rowid DESC`).all() as Row[]).map(toDto);
  }

  unreadCount(): number {
    return (this.ctx.db.prepare('SELECT COUNT(*) c FROM notifications WHERE read_at IS NULL AND hidden_at IS NULL').get() as { c: number }).c;
  }

  markRead(id: string): NotificationDto {
    const r = this.ctx.db.prepare('SELECT * FROM notifications WHERE id = ?').get(id) as Row | undefined;
    if (!r) throw notFound('Notification', { id });
    if (!r.read_at) this.ctx.db.prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run(this.ctx.nowIso(), id);
    return toDto(this.ctx.db.prepare('SELECT * FROM notifications WHERE id = ?').get(id) as Row);
  }

  readAll(): { updated: number } {
    const r = this.ctx.db.prepare('UPDATE notifications SET read_at = ? WHERE read_at IS NULL AND hidden_at IS NULL').run(this.ctx.nowIso());
    return { updated: r.changes };
  }

  // ---------------- rules (Agent D) ----------------

  /** LEVEL_UP và POOL_REWARD từ event xp.transaction_created. */
  onXpTransaction(tx: { transactionId: string; type: string; lifetimeDelta: number; levelBefore: number; levelAfter: number }): void {
    if (tx.type === 'POOL_REWARD') {
      this.notify({
        type: 'POOL_REWARD', objectType: 'XP_TRANSACTION', objectId: tx.transactionId, dedupeKey: `POOL_REWARD:${tx.transactionId}`,
        title: `Quy đổi điểm tích lũy cũ +${tx.lifetimeDelta} XP`, body: 'Luật XP mới đã bỏ Pool; số dư được quy đổi một lần',
      });
    }
    if (tx.levelAfter > tx.levelBefore) {
      this.notify({
        type: 'LEVEL_UP', objectType: 'LEVEL', objectId: String(tx.levelAfter), dedupeKey: `LEVEL_UP:${tx.levelAfter}`,
        title: `Lên Level ${tx.levelAfter}`, body: null,
      });
    }
  }

  /** XP_PENALIZED (loud) từ penalty.applied: một thông báo duy nhất nêu Task, số XP và số ₫ thực trừ. Không có gì bị trừ → không báo. */
  onPenalized(p: { taskId: string; title: string; xpApplied: number; budgetApplied: number; dedupeKey?: string; redemptionTaskId?: string; redemptionTitle?: string; redemptionDeadline?: string }): void {
    const parts: string[] = [];
    if (p.xpApplied > 0) parts.push(`${p.xpApplied} XP`);
    if (p.budgetApplied > 0) parts.push(`${p.budgetApplied.toLocaleString('vi-VN')}₫`);
    if (!parts.length && !p.redemptionTaskId) return;
    // Ví dụ: "Chuộc lỗi: 30 cái chống đẩy trước 21:00 mai" (có Task chuộc lỗi mới thì nêu cả việc và hạn)
    const redemption = p.redemptionTaskId && p.redemptionTitle && p.redemptionDeadline
      ? `${p.redemptionTitle} trước ${this.dueLabel(p.redemptionDeadline)}` : null;
    this.notify({
      type: 'XP_PENALIZED', objectType: 'TASK', objectId: p.taskId, dedupeKey: `XP_PENALIZED:${p.dedupeKey ?? p.taskId}`,
      title: parts.length ? `Bị trừ ${parts.join(' và ')}: ${p.title}` : `Bỏ lỡ ${p.title}`,
      body: redemption ? `Task quá hạn bị phạt. ${redemption}` : 'Task quá hạn bị phạt',
    });
  }

  /** "HH:mm hôm nay | mai | dd/MM" theo múi giờ Owner. */
  private dueLabel(iso: string): string {
    const tz = this.ctx.tz();
    const d = DateTime.fromISO(iso).setZone(tz);
    const today = DateTime.fromISO(this.ctx.nowIso()).setZone(tz).startOf('day');
    const days = Math.round(d.startOf('day').diff(today, 'days').days);
    return `${d.toFormat('HH:mm')} ${days === 0 ? 'hôm nay' : days === 1 ? 'mai' : d.toFormat('dd/MM')}`;
  }

  /** LEVEL_DOWN (silent, nguồn cho Sócc) từ level.down. */
  onLevelDown(p: { levelBefore: number; levelAfter: number; taskId: string | null }): void {
    this.notify({
      type: 'LEVEL_DOWN', objectType: 'LEVEL', objectId: String(p.levelAfter), dedupeKey: `LEVEL_DOWN:${p.taskId ?? '-'}:${p.levelBefore}:${p.levelAfter}`,
      title: `Tụt xuống Level ${p.levelAfter}`, body: null,
    });
  }

  /** Job SESSION_START: phiên của Task mở có start trong (now − 5 phút, now] → báo 1 lần / (phiên, giờ bắt đầu). Dời phiên → giờ mới nên báo lại. */
  runSessionStart(nowIso: string): void {
    const from = new Date(new Date(nowIso).getTime() - 5 * 60_000).toISOString();
    const rows = this.ctx.db
      .prepare(
        `SELECT s.id, s.start, s.end, t.id AS task_id, t.title FROM task_sessions s JOIN tasks t ON t.id = s.task_id
         WHERE s.deleted_at IS NULL AND t.deleted_at IS NULL AND t.status IN ('TODO','IN_PROGRESS') AND s.start > ? AND s.start <= ?
         ORDER BY s.start, s.rowid`,
      )
      .all(from, nowIso) as { id: string; start: string; end: string; task_id: string; title: string }[];
    const tz = this.ctx.tz();
    const hm = (iso: string) => DateTime.fromISO(iso).setZone(tz).toFormat('HH:mm');
    for (const r of rows) {
      const key = `SESSION_START:${r.id}:${r.start}`;
      if (this.existsEver(key)) continue;
      this.notify({
        type: 'SESSION_START', objectType: 'TASK', objectId: r.task_id, dedupeKey: key,
        title: `Đến giờ: ${r.title} (${hm(r.start)}–${hm(r.end)})`,
      });
    }
  }
}

type Row = {
  id: string; type: NotificationType; object_type: string | null; object_id: string | null; dedupe_key: string;
  title: string; body: string | null; read_at: string | null; hidden_at: string | null; created_at: string; silent: number;
};

const toDto = (r: Row): NotificationDto => ({
  id: r.id, type: r.type, objectType: r.object_type, objectId: r.object_id, title: r.title, body: r.body,
  read: !!r.read_at, createdAt: r.created_at, silent: !!r.silent,
});
