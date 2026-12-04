import type { DashboardDto, DashboardXpItemDto, UpNextItemDto, XpTransactionDto } from '@pph/shared';
import type { AppContext } from '../../core/context.js';
import { localDate } from '../../core/time.js';

/**
 * F-17 Dashboard API — chỉ đọc qua service của các module khác.
 */
export class DashboardService {
  constructor(private ctx: AppContext) {}

  get(): DashboardDto {
    const s = this.ctx.services;
    const tz = this.ctx.tz();
    const today = localDate(this.ctx.nowIso(), tz);
    const settings = s.settings.get();

    // Task mở đã quá hạn (mọi ngày) tách riêng; danh sách "đến hạn hôm nay" không lặp lại chúng.
    const overdue = s.tasks.list({ missed: true });
    const dueTasks = s.tasks.list({ due: 'today' }).filter((t) => t.status !== 'CANCELLED' && !t.missed);
    const completedToday = s.tasks.count({ completedToday: true });
    const missed = s.tasks.count({ missed: true });

    const completed = s.tasks.list({ completedToday: true }).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
    const openDue = dueTasks.filter((t) => t.status !== 'COMPLETED').length;
    const total = completedToday + openDue + overdue.length;

    const b = s.ledger.balances();
    const streak = s.streak.get();

    return {
      today: { date: today, dueToday: dueTasks.length, completedToday, missed, tasks: dueTasks, overdue, completed, total },
      upNext: this.upNext(),
      goals: s.goals.list({ status: ['ACTIVE', 'NOT_STARTED', 'PAUSED'] }),
      reward: {
        lifetimeXp: b.lifetime, spendableXp: b.spendable, level: s.ledger.levelOf(b.lifetime), xpPerLevel: settings.xpPerLevel,
        xpToday: s.ledger.xpToday(), pool: s.ledger.pool(), poolTarget: settings.poolTarget,
        recent: this.withSourceTitles(s.ledger.listXp({ page: 1, pageSize: 5 }).items),
      },
      streak: { current: streak.current, longest: streak.longest, freezesLeft: streak.freezesLeft },
      alerts: { unreadNotifications: s.notifications.unreadCount(), missedReview: s.penalty.missedReviewCount() },
      achievements: s.milestones.recentAchievements(5),
    };
  }

  /** Next 5 sessions from now across open Tasks; filled with next open deadlines (one entry per Task) when fewer. */
  private upNext(limit = 5): UpNextItemDto[] {
    const db = this.ctx.db;
    const now = this.ctx.nowIso();
    const sessions = db.prepare(
      `SELECT s.start, s.end, t.id AS task_id, t.title, t.goal_id, g.color
         FROM task_sessions s JOIN tasks t ON t.id = s.task_id LEFT JOIN goals g ON g.id = t.goal_id
        WHERE s.deleted_at IS NULL AND t.deleted_at IS NULL AND t.status IN ('TODO','IN_PROGRESS') AND s.end > ?
        ORDER BY s.start, s.rowid LIMIT ?`,
    ).all(now, limit) as { start: string; end: string; task_id: string; title: string; goal_id: string | null; color: string | null }[];
    const items: UpNextItemDto[] = sessions.map((r) => ({
      kind: 'SESSION', taskId: r.task_id, title: r.title, goalId: r.goal_id, goalColor: r.color, start: r.start, end: r.end,
    }));
    if (items.length >= limit) return items;
    const seen = new Set(items.map((i) => i.taskId));
    const deadlines = db.prepare(
      `SELECT t.id, t.title, t.goal_id, t.deadline, g.color
         FROM tasks t LEFT JOIN goals g ON g.id = t.goal_id
        WHERE t.deleted_at IS NULL AND t.status IN ('TODO','IN_PROGRESS') AND t.deadline IS NOT NULL AND t.deadline >= ?
        ORDER BY t.deadline, t.rowid`,
    ).all(now) as { id: string; title: string; goal_id: string | null; deadline: string; color: string | null }[];
    for (const r of deadlines) {
      if (items.length >= limit) break;
      if (seen.has(r.id)) continue;
      items.push({ kind: 'DEADLINE', taskId: r.id, title: r.title, goalId: r.goal_id, goalColor: r.color, start: r.deadline, end: null });
    }
    return items;
  }

  private withSourceTitles(items: XpTransactionDto[]): DashboardXpItemDto[] {
    const db = this.ctx.db;
    const title = (sql: string, id: string | null): string | null =>
      id ? ((db.prepare(sql).get(id) as { t: string } | undefined)?.t ?? null) : null;
    return items.map((x) => {
      let sourceTitle: string | null = null;
      if (x.sourceType === 'TASK') sourceTitle = title('SELECT title t FROM tasks WHERE id = ?', x.sourceId);
      else if (x.sourceType === 'GOAL') sourceTitle = title('SELECT title t FROM goals WHERE id = ?', x.sourceId);
      else if (x.sourceType === 'MILESTONE') sourceTitle = title('SELECT title t FROM milestones WHERE id = ?', x.sourceId);
      else if (x.sourceType === 'REDEMPTION') sourceTitle = title('SELECT item_name t FROM redemptions WHERE id = ?', x.sourceId);
      return { ...x, sourceTitle };
    });
  }
}
