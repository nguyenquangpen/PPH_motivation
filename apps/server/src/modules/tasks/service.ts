import {
  ErrorCode, MAX_HIGH_TASKS_PER_DAY, MAX_XP_COMPLETIONS_PER_GOAL_PER_DAY, PRIORITY_CONTRIBUTION, type CreateTaskInput, type Priority, type TaskDto, type TaskHistoryDto, type TaskKind, type TaskStatus, type UpdateTaskInput,
  type MissedReviewAction,
} from '@pph/shared';
import type { AppContext } from '../../core/context.js';
import { notFound, rule, validation } from '../../core/errors.js';
import { newId } from '../../core/ids.js';
import { addDays, dayRangeUtc, localDate, normalizeDeadline } from '../../core/time.js';

export type TaskRow = {
  id: string; kind: TaskKind; title: string; description: string | null; priority: Priority; contribution: number;
  goal_id: string | null; estimated_duration: number; actual_duration: number | null; deadline: string | null;
  status: TaskStatus; completed_at: string | null; missed_reason_tag_id: string | null;
  created_at: string; updated_at: string; deleted_at: string | null;
};

type CompletionRow = {
  id: string; task_id: string; completed_at: string; contribution: number; goal_id: string | null; is_small: number;
  contribution_entry_id: string | null; xp_transaction_id: string | null; pool_entry_id: string | null; undone_at: string | null;
};

export type TaskFilters = {
  status?: TaskStatus; goalId?: string; missed?: boolean; due?: 'today'; completedToday?: boolean; includeDeleted?: boolean;
};

const OPEN: TaskStatus[] = ['TODO', 'IN_PROGRESS'];

/**
 * F-05 Task Management + F-06 Task Lifecycle (CORE).
 * Mọi method ghi phải được gọi trong transaction (routes đã bọc).
 */
export class TaskService {
  constructor(private ctx: AppContext) {}

  // ---------------- read ----------------

  row(id: string, opts: { includeDeleted?: boolean } = {}): TaskRow {
    const r = this.ctx.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as TaskRow | undefined;
    if (!r || (r.deleted_at && !opts.includeDeleted)) throw notFound('Task', { id });
    return r;
  }

  isMissed(r: Pick<TaskRow, 'status' | 'deadline'>, nowIso: string = this.ctx.nowIso()): boolean {
    return OPEN.includes(r.status) && !!r.deadline && nowIso > r.deadline;
  }

  milestoneIds(taskId: string): string[] {
    return (this.ctx.db.prepare('SELECT milestone_id FROM task_milestones WHERE task_id = ? ORDER BY milestone_id').all(taskId) as {
      milestone_id: string;
    }[]).map((r) => r.milestone_id);
  }

  activeCompletion(taskId: string): CompletionRow | undefined {
    return this.ctx.db
      .prepare('SELECT * FROM task_completions WHERE task_id = ? AND undone_at IS NULL ORDER BY rowid DESC LIMIT 1')
      .get(taskId) as CompletionRow | undefined;
  }

  toDto(r: TaskRow): TaskDto {
    const completion = r.status === 'COMPLETED' ? this.activeCompletion(r.id) : undefined;
    let xpReceived: number | null = null;
    if (completion) {
      if (completion.xp_transaction_id && !this.ctx.services.ledger.isReversed(completion.xp_transaction_id)) {
        xpReceived = this.ctx.services.ledger.getXp(completion.xp_transaction_id)?.lifetimeDelta ?? 0;
      } else xpReceived = 0;
    }
    return {
      id: r.id, kind: r.kind, title: r.title, description: r.description, priority: r.priority, contribution: r.contribution,
      goalId: r.goal_id, milestoneIds: this.milestoneIds(r.id), estimatedDuration: r.estimated_duration,
      actualDuration: r.actual_duration, deadline: r.deadline, status: r.status, completedAt: r.completed_at,
      missed: this.isMissed(r), missedReasonTagId: r.missed_reason_tag_id,
      missedReasonTagName: r.missed_reason_tag_id ? this.tagName(r.missed_reason_tag_id) : null,
      expectedXp: this.ctx.services.xp.expected(r.priority, this.ctx.services.goals.xpLevelOf(r.goal_id)),
      xpReceived, createdAt: r.created_at, updatedAt: r.updated_at,
    };
  }

  get(id: string): TaskDto {
    return this.toDto(this.row(id));
  }

  /** WHERE dùng chung cho list()/count(). Missed và "hoàn thành hôm nay" lọc ngay trong SQL (hiệu năng Dashboard). */
  private whereOf(f: TaskFilters): { w: string; args: unknown[] } {
    const where: string[] = [];
    const args: unknown[] = [];
    if (!f.includeDeleted) where.push('deleted_at IS NULL');
    if (f.status) { where.push('status = ?'); args.push(f.status); }
    if (f.goalId) { where.push('goal_id = ?'); args.push(f.goalId); }
    if (f.due === 'today' || f.completedToday) {
      const tz = this.ctx.tz();
      const { start, end } = dayRangeUtc(localDate(this.ctx.nowIso(), tz), tz);
      if (f.due === 'today') { where.push('deadline >= ? AND deadline < ?'); args.push(start, end); }
      if (f.completedToday) { where.push("status = 'COMPLETED' AND completed_at >= ? AND completed_at < ?"); args.push(start, end); }
    }
    if (f.missed === true) {
      where.push("status IN ('TODO','IN_PROGRESS') AND deadline IS NOT NULL AND deadline < ?");
      args.push(this.ctx.nowIso());
    } else if (f.missed === false) {
      where.push("NOT (status IN ('TODO','IN_PROGRESS') AND deadline IS NOT NULL AND deadline < ?)");
      args.push(this.ctx.nowIso());
    }
    return { w: where.length ? `WHERE ${where.join(' AND ')}` : '', args };
  }

  list(f: TaskFilters = {}): TaskDto[] {
    const { w, args } = this.whereOf(f);
    const rows = this.ctx.db.prepare(`SELECT * FROM tasks ${w} ORDER BY created_at, rowid`).all(...args) as TaskRow[];
    return rows.map((r) => this.toDto(r));
  }

  /** Đếm theo cùng bộ lọc với list(), không dựng DTO. */
  count(f: TaskFilters = {}): number {
    const { w, args } = this.whereOf(f);
    return (this.ctx.db.prepare(`SELECT COUNT(*) c FROM tasks ${w}`).get(...args) as { c: number }).c;
  }

  history(id: string): TaskHistoryDto[] {
    this.row(id, { includeDeleted: true });
    return (this.ctx.db.prepare('SELECT * FROM task_status_history WHERE task_id = ? ORDER BY rowid').all(id) as {
      from_status: TaskStatus | null; to_status: TaskStatus; reason: string | null; at: string;
    }[]).map((h) => ({ fromStatus: h.from_status, toStatus: h.to_status, reason: h.reason, at: h.at }));
  }

  // ---------------- write ----------------

  /** CRITICAL đã gộp vào HIGH (overhaul v0.2): API từ chối bằng 422. */
  private checkPriority(p: Priority | 'CRITICAL'): Priority {
    if (p === 'CRITICAL') throw rule(ErrorCode.VALIDATION, 'Mức ưu tiên Khẩn cấp đã gộp vào Cao — hãy dùng HIGH', { priority: p });
    return p;
  }

  /**
   * Luật Task Cao: phải có deadline, và tối đa ${MAX_HIGH_TASKS_PER_DAY} Task Cao (chưa xóa, chưa hủy) có deadline cùng ngày theo múi giờ Owner.
   * `selfId` loại Task đang sửa khỏi phép đếm.
   */
  private checkHighPriority(priority: Priority, deadline: string | null, selfId?: string): void {
    if (priority !== 'HIGH') return;
    if (!deadline) throw rule(ErrorCode.HIGH_NEEDS_DEADLINE, 'Task Cao phải có deadline — chọn ngày hoặc hạ xuống Trung bình');
    const tz = this.ctx.tz();
    const date = localDate(deadline, tz);
    const { start, end } = dayRangeUtc(date, tz);
    const existing = this.ctx.db
      .prepare(
        `SELECT id, title FROM tasks WHERE priority = 'HIGH' AND deleted_at IS NULL AND status <> 'CANCELLED'
           AND deadline >= ? AND deadline < ? AND id IS NOT ? ORDER BY created_at, rowid`,
      )
      .all(start, end, selfId ?? null) as { id: string; title: string }[];
    if (existing.length >= MAX_HIGH_TASKS_PER_DAY) {
      throw rule(
        ErrorCode.HIGH_PRIORITY_LIMIT,
        `Ngày ${date} đã có ${MAX_HIGH_TASKS_PER_DAY} Task Cao — hãy hạ Task này xuống Trung bình`,
        { date, limit: MAX_HIGH_TASKS_PER_DAY, tasks: existing },
      );
    }
  }

  create(input: CreateTaskInput): TaskDto {
    const priority = this.checkPriority(input.priority);
    const now = this.ctx.nowIso();
    // Mọi Task đều có Goal: không chọn → "Việc chung".
    if (input.goalId) this.ensureGoal(input.goalId);
    const goalId = input.goalId ?? this.ctx.services.goals.ensureGeneralGoal();
    const milestoneIds = input.milestoneIds ?? [];
    this.ensureMilestones(milestoneIds, goalId);
    const deadline = input.deadline ? this.parseFutureDeadline(input.deadline) : null;
    this.checkHighPriority(priority, deadline);
    const id = newId();
    this.ctx.db
      .prepare(
        `INSERT INTO tasks (id, title, description, priority, contribution, goal_id, estimated_duration, deadline, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'TODO', ?, ?)`,
      )
      .run(id, input.title.trim(), input.description ?? null, priority, PRIORITY_CONTRIBUTION[priority], goalId, input.estimatedDuration, deadline, now, now);
    this.setMilestones(id, milestoneIds);
    this.addHistory(id, null, 'TODO', null);
    this.ctx.services.activity.log({ type: 'TASK_CREATED', message: `Tạo Task ${input.title.trim()}`, taskId: id, goalId });
    return this.get(id);
  }

  /** Ticket 42: Task chuộc lỗi (LOW, 0 contribution, không XP). Hạn do penalty module quyết định (tương lai). */
  createRedemption(input: { title: string; goalId: string; deadline: string }): TaskRow {
    const now = this.ctx.nowIso();
    const id = newId();
    this.ctx.db
      .prepare(
        `INSERT INTO tasks (id, kind, title, description, priority, contribution, goal_id, estimated_duration, deadline, status, created_at, updated_at)
         VALUES (?, 'REDEMPTION', ?, NULL, 'LOW', 0, ?, 15, ?, 'TODO', ?, ?)`,
      )
      .run(id, input.title, input.goalId, input.deadline, now, now);
    this.addHistory(id, null, 'TODO', null);
    this.ctx.services.activity.log({ type: 'TASK_CREATED', message: `Tạo Task chuộc lỗi ${input.title}`, taskId: id, goalId: input.goalId });
    return this.row(id);
  }

  /** Task chuộc lỗi chỉ được hoàn thành: hủy/xóa sẽ mở khóa cửa hàng mà không phải làm. */
  private assertNotRedemption(r: Pick<TaskRow, 'id' | 'kind'>, action: string): void {
    if (r.kind === 'REDEMPTION') throw rule(ErrorCode.REDEMPTION_PROTECTED, `Task chuộc lỗi không thể ${action} — chỉ có thể hoàn thành`, { taskId: r.id });
  }

  update(id: string, input: UpdateTaskInput): TaskDto {
    const r = this.row(id);
    if (r.kind === 'REDEMPTION' && ((input.priority !== undefined && input.priority !== r.priority) || (input.goalId !== undefined && input.goalId !== r.goal_id))) {
      this.assertNotRedemption(r, 'đổi ưu tiên hay Goal');
    }
    const now = this.ctx.nowIso();
    const priority = input.priority === undefined ? r.priority : this.checkPriority(input.priority);
    const next = {
      title: input.title !== undefined ? input.title.trim() : r.title,
      description: input.description !== undefined ? input.description ?? null : r.description,
      priority,
      // Contribution tự tính theo ưu tiên (client gửi bị bỏ qua); Task cũ giữ giá trị đã lưu cho tới khi đổi ưu tiên của Task đang mở.
      contribution: priority !== r.priority && OPEN.includes(r.status) ? PRIORITY_CONTRIBUTION[priority] : r.contribution,
      goal_id: input.goalId !== undefined ? input.goalId ?? null : r.goal_id,
      estimated_duration: input.estimatedDuration ?? r.estimated_duration,
      actual_duration: input.actualDuration !== undefined ? input.actualDuration ?? null : r.actual_duration,
      deadline: r.deadline,
    };
    if (input.goalId !== undefined && next.goal_id && next.goal_id !== r.goal_id) this.ensureGoal(next.goal_id);
    // Task chưa hoàn thành mà không có Goal (bỏ chọn, hoặc Task cũ) → "Việc chung". Task đã hoàn thành giữ nguyên.
    if (!next.goal_id && (r.status !== 'COMPLETED' || input.goalId !== undefined)) next.goal_id = this.ctx.services.goals.ensureGeneralGoal();
    const milestoneIds = input.milestoneIds ?? (next.goal_id === r.goal_id ? this.milestoneIds(id) : []);
    this.ensureMilestones(milestoneIds, next.goal_id);
    if (input.deadline !== undefined) {
      if (!input.deadline) next.deadline = null;
      else {
        // Luật "deadline ở tương lai" chỉ áp dụng khi deadline thật sự đổi.
        const normalized = normalizeDeadline(input.deadline, this.ctx.tz());
        next.deadline = normalized === r.deadline ? r.deadline : this.parseFutureDeadline(input.deadline);
      }
      // Task quá hạn: mọi cách đổi/xóa deadline phải qua Missed Review có lý do (nếu không, dời hạn là cách né phạt).
      if (next.deadline !== r.deadline && this.isMissed(r, now)) {
        throw rule(ErrorCode.REASON_REQUIRED, 'Task đã quá hạn — đổi deadline phải qua Missed Review và chọn lý do', { taskId: id, deadline: r.deadline });
      }
    }

    // Luật Task Cao chỉ kiểm khi ưu tiên hoặc deadline thật sự đổi (Task Cao cũ không hạn vẫn sửa được tiêu đề).
    if (next.priority === 'HIGH' && (r.priority !== 'HIGH' || next.deadline !== r.deadline)) this.checkHighPriority('HIGH', next.deadline, id);

    this.ctx.db
      .prepare(
        `UPDATE tasks SET title=?, description=?, priority=?, contribution=?, goal_id=?, estimated_duration=?, actual_duration=?, deadline=?, updated_at=?
         WHERE id=?`,
      )
      .run(next.title, next.description, next.priority, next.contribution, next.goal_id, next.estimated_duration, next.actual_duration, next.deadline, now, id);
    const oldMilestones = this.milestoneIds(id);
    const linksChanged = next.goal_id !== r.goal_id || milestoneIds.slice().sort().join() !== oldMilestones.join();
    this.setMilestones(id, milestoneIds);
    if (r.status === 'COMPLETED') this.adjustCompleted(r, next, oldMilestones, linksChanged);
    this.ctx.services.activity.log({
      type: 'TASK_UPDATED', message: `Cập nhật Task ${next.title}`, taskId: id, goalId: next.goal_id,
      before: { contribution: r.contribution, goalId: r.goal_id, deadline: r.deadline, priority: r.priority },
      after: { contribution: next.contribution, goalId: next.goal_id, deadline: next.deadline, priority: next.priority },
    });
    if (next.deadline !== r.deadline) this.ctx.events.emit('task.deadline_changed', { taskId: id, before: r.deadline, after: next.deadline });
    if (linksChanged) this.ctx.events.emit('task.links_changed', { taskId: id, goalId: next.goal_id });
    if (next.title !== r.title || next.goal_id !== r.goal_id || next.priority !== r.priority || next.contribution !== r.contribution) {
      this.ctx.events.emit('task.content_changed', { taskId: id });
    }
    return this.get(id);
  }

  /**
   * Sửa trực tiếp Task đã hoàn thành (không cần hoàn tác): đảo bút toán Contribution/XP cũ rồi ghi bút toán mới theo Goal/ưu tiên mới,
   * đánh giá lại Milestone cũ/mới (kể cả mở lại và đảo thưởng). KHÔNG đổi completed_at nên Streak và Penalty không bị ảnh hưởng.
   * Chạy trong cùng giao dịch của request; không có gì đổi → không làm gì.
   */
  private adjustCompleted(
    r: TaskRow,
    next: { title: string; priority: string; contribution: number; goal_id: string | null },
    oldMilestones: string[],
    linksChanged: boolean,
  ): void {
    const ledger = this.ctx.services.ledger;
    const c = this.activeCompletion(r.id);
    const moneyChanged = next.goal_id !== r.goal_id || next.priority !== r.priority;
    if (c && moneyChanged) {
      const why = `Điều chỉnh Task ${r.title}`;
      // Contribution chỉ chuyển khi đổi Goal (đổi ưu tiên không đổi Contribution đã ghi — ticket 09); XP luôn tính lại.
      const goalChanged = next.goal_id !== r.goal_id;
      if (goalChanged && c.contribution_entry_id) ledger.reverseContribution(c.contribution_entry_id);
      if (c.xp_transaction_id && !ledger.isReversed(c.xp_transaction_id)) ledger.reverseXp(c.xp_transaction_id, `${why}: đảo XP cũ`);
      const entry = !goalChanged ? c.contribution_entry_id : next.goal_id && next.contribution > 0 ? ledger.addContribution(next.goal_id, r.id, next.contribution) : null;
      this.ctx.db
        .prepare('UPDATE task_completions SET goal_id = ?, contribution = ?, contribution_entry_id = ?, xp_transaction_id = NULL WHERE id = ?')
        .run(next.goal_id, next.contribution, entry, c.id);
      let xpTxId: string | null = null;
      if (this.xpCompletionsOnDay(next.goal_id, c.completed_at) < MAX_XP_COMPLETIONS_PER_GOAL_PER_DAY) {
        const amount = this.ctx.services.xp.nominalXp(next.priority as TaskRow['priority'], this.ctx.services.goals.xpLevelOf(next.goal_id));
        xpTxId = ledger.addXp({ type: 'TASK_REWARD', amount, sourceType: 'TASK', sourceId: r.id, reason: `${why}: XP theo Goal/ưu tiên mới` })?.id ?? null;
        if (xpTxId) this.ctx.db.prepare('UPDATE task_completions SET xp_transaction_id = ? WHERE id = ?').run(xpTxId, c.id);
      }
    }
    if (moneyChanged || linksChanged) {
      this.ctx.services.activity.log({
        type: 'TASK_ADJUSTED', message: `Điều chỉnh Task đã hoàn thành ${r.title}`, taskId: r.id, goalId: next.goal_id,
        before: { goalId: r.goal_id, priority: r.priority, milestoneIds: oldMilestones },
        after: { goalId: next.goal_id, priority: next.priority, milestoneIds: this.milestoneIds(r.id) },
      });
      // Milestone cũ và mới: đánh giá lại, cho phép mở lại (và đảo thưởng) nếu không còn thỏa.
      const ms = this.ctx.services.milestones;
      for (const m of oldMilestones) ms.evaluate(m, { allowReopen: true });
      ms.evaluateFor({ goalId: r.goal_id, taskId: r.id }, { allowReopen: true });
      if (next.goal_id !== r.goal_id) ms.evaluateFor({ goalId: next.goal_id, taskId: r.id }, { allowReopen: true });
    }
  }

  /** F-24: tiêu đề Event của Hub bị đổi trên Google → đổi tên Task, rồi cập nhật các Event khác của Task. */
  renameFromCalendar(id: string, title: string): void {
    const r = this.row(id, { includeDeleted: true });
    if (r.deleted_at || r.title === title) return;
    this.ctx.db.prepare('UPDATE tasks SET title = ?, updated_at = ? WHERE id = ?').run(title, this.ctx.nowIso(), id);
    this.ctx.services.activity.log({
      type: 'TASK_UPDATED', message: `Tên cập nhật từ Google Calendar: ${r.title} → ${title}`, taskId: id, goalId: r.goal_id,
      before: { title: r.title }, after: { title },
    });
    this.ctx.events.emit('task.content_changed', { taskId: id });
  }

  /** Ticket 25: Event Task chưa quá hạn bị dời trên Google → deadline = giờ kết thúc mới (Google thắng, không kiểm luật tương lai). */
  setDeadlineFromCalendar(id: string, deadline: string): void {
    const r = this.row(id);
    if (r.deadline === deadline || !OPEN.includes(r.status) || this.isMissed(r)) return;
    this.ctx.db.prepare('UPDATE tasks SET deadline=?, updated_at=? WHERE id=?').run(deadline, this.ctx.nowIso(), id);
    this.ctx.services.activity.log({
      type: 'TASK_RESCHEDULED', message: `Deadline cập nhật từ Google Calendar: ${r.title}`, taskId: id, goalId: r.goal_id,
      before: { deadline: r.deadline }, after: { deadline },
    });
    this.ctx.events.emit('task.deadline_changed', { taskId: id, before: r.deadline, after: deadline });
  }

  /** Xóa (soft). Task COMPLETED cần confirm → Undo nguyên tử rồi soft delete. Penalty giữ nguyên. */
  delete(id: string, confirm: boolean): { deleted: true } {
    const r = this.row(id);
    this.assertNotRedemption(r, 'xóa');
    if (r.status === 'COMPLETED') {
      if (!confirm) throw rule(ErrorCode.CONFIRM_REQUIRED, 'Xóa Task đã hoàn thành sẽ đảo ngược Contribution và XP — cần xác nhận');
      this.undo(id);
    }
    this.ctx.db.prepare('UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?').run(this.ctx.nowIso(), this.ctx.nowIso(), id);
    this.ctx.db.prepare('DELETE FROM task_milestones WHERE task_id = ?').run(id);
    this.ctx.services.notifications.hideForObject('TASK', id);
    this.ctx.services.activity.log({ type: 'TASK_DELETED', message: `Xóa Task ${r.title}`, taskId: id, goalId: r.goal_id });
    this.ctx.events.emit('task.deleted', { taskId: id, goalId: r.goal_id });
    return { deleted: true };
  }

  start(id: string): TaskDto {
    const r = this.row(id);
    this.assertFrom(r, ['TODO'], 'start');
    this.setStatus(r, 'IN_PROGRESS', null);
    return this.get(id);
  }

  /**
   * Hoàn thành Task. `completedAt` (tùy chọn) = hoàn thành lùi: trong [đầu ngày hôm qua theo múi giờ Owner, bây giờ], không trước lúc tạo Task.
   * Thời điểm đó được dùng cho bản ghi hoàn thành, Streak và giới hạn XP theo ngày; `now` vẫn là thời điểm ghi giao dịch.
   */
  complete(id: string, opts: { actualDuration?: number; completedAt?: string } = {}): TaskDto {
    const r = this.row(id);
    this.assertFrom(r, OPEN, 'complete');
    const now = this.ctx.nowIso();
    const at = opts.completedAt ? this.parseBackdate(opts.completedAt, r, now) : now;
    const ledger = this.ctx.services.ledger;
    if (opts.actualDuration !== undefined) {
      this.ctx.db.prepare('UPDATE tasks SET actual_duration = ? WHERE id = ?').run(opts.actualDuration, id);
    }
    this.ctx.db.prepare("UPDATE tasks SET status='COMPLETED', completed_at=?, updated_at=? WHERE id=?").run(at, now, id);
    this.addHistory(id, r.status, 'COMPLETED', null);
    this.ctx.services.activity.log({ type: 'TASK_COMPLETED', message: `Hoàn thành Task ${r.title}`, taskId: id, goalId: r.goal_id });

    const redemption = r.kind === 'REDEMPTION';
    const contributionEntryId = !redemption && r.goal_id && r.contribution > 0 ? ledger.addContribution(r.goal_id, id, r.contribution) : null;
    // XP = XP gốc theo ưu tiên × mức XP của Goal tại thời điểm hoàn thành; thưởng ngay, không qua Pool.
    // Giới hạn chống lạm phát: mỗi Goal mỗi ngày (theo ngày hoàn thành, múi giờ Owner) chỉ ${MAX_XP_COMPLETIONS_PER_GOAL_PER_DAY} lần hoàn thành đầu tiên có XP.
    const capped = this.xpCompletionsOnDay(r.goal_id, at) >= MAX_XP_COMPLETIONS_PER_GOAL_PER_DAY;
    let xpTxId: string | null = null;
    if (redemption) {
      // Task chuộc lỗi: 0 XP, không tính giới hạn ngày (xpCompletionsOnDay chỉ đếm completion có giao dịch XP), không tính tiến độ Goal.
    } else if (capped) {
      this.ctx.services.activity.log({
        type: 'TASK_XP_CAPPED', taskId: id, goalId: r.goal_id,
        message: `Task ${r.title}: 0 XP — đã đủ ${MAX_XP_COMPLETIONS_PER_GOAL_PER_DAY} việc có XP cho Goal này hôm nay (vẫn tính tiến độ và Streak)`,
      });
    } else {
      const amount = this.ctx.services.xp.nominalXp(r.priority, this.ctx.services.goals.xpLevelOf(r.goal_id));
      xpTxId = ledger.addXp({ type: 'TASK_REWARD', amount, sourceType: 'TASK', sourceId: id, reason: `Hoàn thành Task ${r.title}` })?.id ?? null;
    }
    const completionId = newId();
    this.ctx.db
      .prepare(
        `INSERT INTO task_completions (id, task_id, completed_at, contribution, goal_id, is_small, contribution_entry_id, xp_transaction_id, pool_entry_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(completionId, id, at, r.contribution, r.goal_id, 0, contributionEntryId, xpTxId, null);
    this.ctx.services.notifications.hideForObject('TASK', id, ['TASK_DEADLINE_SOON', 'TASK_MISSED']);
    this.ctx.events.emit('task.status_changed', { taskId: id, from: r.status, to: 'COMPLETED' });
    this.ctx.events.emit('task.completed', { taskId: id, goalId: r.goal_id, completionId, completedAt: at });
    return this.get(id);
  }

  /** Kiểm tra thời điểm hoàn thành lùi; lỗi → 422. Trả về ISO UTC chuẩn hóa. */
  private parseBackdate(input: string, r: TaskRow, now: string): string {
    const tz = this.ctx.tz();
    const chosen = new Date(input).toISOString();
    const earliest = dayRangeUtc(addDays(localDate(now, tz), -1), tz).start;
    if (chosen > now || chosen < earliest || chosen < r.created_at) {
      throw rule(
        ErrorCode.VALIDATION,
        'Thời điểm hoàn thành phải từ đầu ngày hôm qua đến bây giờ và không trước lúc tạo Task',
        { completedAt: chosen, earliest: earliest > r.created_at ? earliest : r.created_at, latest: now },
      );
    }
    return chosen;
  }

  /** Số lần hoàn thành còn hiệu lực đang giữ XP của Goal trong ngày lịch (múi giờ Owner) của `at`. Lần hoàn thành đã hoàn tác không tính. */
  private xpCompletionsOnDay(goalId: string | null, at: string): number {
    const tz = this.ctx.tz();
    const { start, end } = dayRangeUtc(localDate(at, tz), tz);
    return (this.ctx.db
      .prepare(
        `SELECT COUNT(*) c FROM task_completions WHERE goal_id IS ? AND undone_at IS NULL AND xp_transaction_id IS NOT NULL
           AND completed_at >= ? AND completed_at < ?`,
      )
      .get(goalId, start, end) as { c: number }).c;
  }

  undo(id: string): TaskDto {
    const r = this.row(id);
    this.assertFrom(r, ['COMPLETED'], 'undo');
    const c = this.activeCompletion(id);
    const ledger = this.ctx.services.ledger;
    const now = this.ctx.nowIso();
    this.ctx.db.prepare("UPDATE tasks SET status='IN_PROGRESS', completed_at=NULL, updated_at=? WHERE id=?").run(now, id);
    this.addHistory(id, 'COMPLETED', 'IN_PROGRESS', 'Hoàn tác');
    this.ctx.services.activity.log({ type: 'TASK_UNDONE', message: `Hoàn tác Task ${r.title}`, taskId: id, goalId: r.goal_id });
    if (c) {
      if (c.contribution_entry_id) ledger.reverseContribution(c.contribution_entry_id);
      if (c.xp_transaction_id && !ledger.isReversed(c.xp_transaction_id)) ledger.reverseXp(c.xp_transaction_id, `Hoàn tác Task ${r.title}`);
      // Pool đã nghỉ hưu: hoàn tác lần hoàn thành theo luật cũ chỉ đảo giao dịch XP/Contribution, không đụng Pool.
      this.ctx.db.prepare('UPDATE task_completions SET undone_at = ? WHERE id = ?').run(now, c.id);
    }
    this.ctx.events.emit('task.status_changed', { taskId: id, from: 'COMPLETED', to: 'IN_PROGRESS' });
    this.ctx.events.emit('task.undone', { taskId: id, goalId: r.goal_id, completionId: c?.id ?? '' });
    return this.get(id);
  }

  /** Cancel: trước deadline không cần lý do; khi Missed bắt buộc lý do. Phạt do module penalty xử lý qua event. */
  cancel(id: string, opts: { reasonTagId?: string; withoutReason?: boolean } = {}): TaskDto {
    const r = this.row(id);
    this.assertNotRedemption(r, 'hủy');
    this.assertFrom(r, OPEN, 'cancel');
    const wasMissed = this.isMissed(r);
    // withoutReason: Event bị xóa trên Google (ticket 25) — không có chỗ hỏi lý do, tính như hủy không lý do (bị phạt)
    if (wasMissed && !opts.reasonTagId && !opts.withoutReason) throw rule(ErrorCode.REASON_REQUIRED, 'Task đã quá hạn — cần chọn lý do khi hủy');
    const tagId = opts.reasonTagId ?? r.missed_reason_tag_id;
    if (opts.reasonTagId) this.ensureTag(opts.reasonTagId);
    const now = this.ctx.nowIso();
    this.ctx.db.prepare("UPDATE tasks SET status='CANCELLED', missed_reason_tag_id=?, updated_at=? WHERE id=?").run(tagId, now, id);
    this.addHistory(id, r.status, 'CANCELLED', tagId ? this.tagName(tagId) : null);
    this.ctx.services.activity.log({ type: 'TASK_CANCELLED', message: `Hủy Task ${r.title}`, taskId: id, goalId: r.goal_id });
    this.ctx.services.notifications.hideForObject('TASK', id, ['TASK_DEADLINE_SOON', 'TASK_MISSED']);
    this.ctx.events.emit('task.status_changed', { taskId: id, from: r.status, to: 'CANCELLED' });
    this.ctx.events.emit('task.cancelled', { taskId: id, goalId: r.goal_id, wasMissed, reasonTagId: tagId, deadline: r.deadline });
    return this.get(id);
  }

  /** Missed review (F-15 rule 3). Task CANCELLED chỉ được đổi lý do (action KEEP). */
  missedReview(id: string, input: { reasonTagId: string; action: MissedReviewAction; newDeadline?: string }): TaskDto {
    const r = this.row(id);
    this.ensureTag(input.reasonTagId);
    if (r.status === 'CANCELLED') {
      if (input.action !== 'KEEP') throw rule(ErrorCode.TASK_INVALID_TRANSITION, 'Task đã hủy chỉ có thể đổi lý do');
      this.setReasonTag(id, input.reasonTagId);
      return this.get(id);
    }
    if (!this.isMissed(r)) throw rule(ErrorCode.CONFLICT, 'Task không ở trạng thái Missed');
    if (input.action === 'CANCEL') return this.cancel(id, { reasonTagId: input.reasonTagId });
    let newDeadline: string | null = null;
    if (input.action === 'RESCHEDULE') {
      if (!input.newDeadline) throw validation('Cần newDeadline khi dời deadline');
      newDeadline = this.parseFutureDeadline(input.newDeadline);
      this.checkHighPriority(r.priority, newDeadline, id);
    }
    this.setReasonTag(id, input.reasonTagId);
    if (newDeadline) {
      this.ctx.db.prepare('UPDATE tasks SET deadline=?, updated_at=? WHERE id=?').run(newDeadline, this.ctx.nowIso(), id);
      this.ctx.services.activity.log({
        type: 'TASK_RESCHEDULED', message: `Dời deadline Task ${r.title}`, taskId: id, goalId: r.goal_id,
        before: { deadline: r.deadline }, after: { deadline: newDeadline },
      });
      this.ctx.events.emit('task.deadline_changed', { taskId: id, before: r.deadline, after: newDeadline });
      // Chốt deadline cũ ngay: lý do miễn → không phạt; không miễn → phạt ngay (không chờ Grace).
      this.ctx.events.emit('task.rescheduled', { taskId: id, before: r.deadline!, after: newDeadline, reasonTagId: input.reasonTagId });
    }
    return this.get(id);
  }

  /** Đặt Missed Reason tag (dùng bởi review và module penalty). Phát task.reason_changed nếu đổi. */
  setReasonTag(id: string, tagId: string | null): void {
    const r = this.row(id, { includeDeleted: true });
    if (r.missed_reason_tag_id === tagId) return;
    this.ctx.db.prepare('UPDATE tasks SET missed_reason_tag_id=?, updated_at=? WHERE id=?').run(tagId, this.ctx.nowIso(), id);
    this.ctx.services.activity.log({
      type: 'TASK_REASON_CHANGED', message: `Lý do bỏ lỡ Task ${r.title}: ${tagId ? this.tagName(tagId) : '—'}`,
      taskId: id, goalId: r.goal_id, before: { reasonTagId: r.missed_reason_tag_id }, after: { reasonTagId: tagId },
    });
    this.ctx.events.emit('task.reason_changed', { taskId: id, before: r.missed_reason_tag_id, after: tagId });
  }

  // ---------------- helpers ----------------

  private assertFrom(r: TaskRow, allowed: TaskStatus[], action: string): void {
    if (!allowed.includes(r.status)) {
      throw rule(ErrorCode.TASK_INVALID_TRANSITION, `Không thể ${action} Task ở trạng thái ${r.status}`, { status: r.status, action });
    }
  }

  private setStatus(r: TaskRow, to: TaskStatus, reason: string | null): void {
    this.ctx.db.prepare('UPDATE tasks SET status=?, updated_at=? WHERE id=?').run(to, this.ctx.nowIso(), r.id);
    this.addHistory(r.id, r.status, to, reason);
    this.ctx.events.emit('task.status_changed', { taskId: r.id, from: r.status, to });
  }

  private addHistory(taskId: string, from: TaskStatus | null, to: TaskStatus, reason: string | null): void {
    this.ctx.db
      .prepare('INSERT INTO task_status_history (id, task_id, from_status, to_status, reason, at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(newId(), taskId, from, to, reason, this.ctx.nowIso());
  }

  private setMilestones(taskId: string, ids: string[]): void {
    this.ctx.db.prepare('DELETE FROM task_milestones WHERE task_id = ?').run(taskId);
    const ins = this.ctx.db.prepare('INSERT INTO task_milestones (task_id, milestone_id) VALUES (?, ?)');
    for (const m of new Set(ids)) ins.run(taskId, m);
  }

  private parseFutureDeadline(input: string): string {
    const d = normalizeDeadline(input, this.ctx.tz());
    if (d <= this.ctx.nowIso()) throw validation('Deadline phải sau thời điểm hiện tại', { deadline: d });
    return d;
  }

  // Đọc bảng của module khác CHỈ để validate tham chiếu (ngoại lệ được ghi trong design doc).
  private ensureGoal(goalId: string): void {
    const g = this.ctx.db.prepare('SELECT 1 FROM goals WHERE id = ? AND deleted_at IS NULL').get(goalId);
    if (!g) throw validation('Goal không hợp lệ', { goalId });
  }

  private ensureMilestones(ids: string[], goalId: string | null): void {
    if (!ids.length) return;
    if (!goalId) throw rule(ErrorCode.CONFLICT, 'Task phải gắn Goal để gắn Milestone');
    for (const m of ids) {
      const row = this.ctx.db.prepare('SELECT goal_id FROM milestones WHERE id = ? AND deleted_at IS NULL').get(m) as { goal_id: string } | undefined;
      if (!row) throw validation('Milestone không hợp lệ', { milestoneId: m });
      if (row.goal_id !== goalId) throw rule(ErrorCode.CONFLICT, 'Milestone phải thuộc cùng Goal với Task', { milestoneId: m });
    }
  }

  private ensureTag(tagId: string): void {
    const t = this.ctx.db.prepare('SELECT 1 FROM missed_reason_tags WHERE id = ? AND deleted_at IS NULL').get(tagId);
    if (!t) throw validation('Lý do không hợp lệ', { reasonTagId: tagId });
  }

  private tagName(tagId: string): string {
    return (this.ctx.db.prepare('SELECT name FROM missed_reason_tags WHERE id = ?').get(tagId) as { name: string } | undefined)?.name ?? tagId;
  }
}

