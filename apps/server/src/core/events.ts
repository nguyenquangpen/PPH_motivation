import type { NotificationType, TaskStatus } from '@pph/shared';

/** Danh sách event domain. Handler chạy đồng bộ trong cùng transaction với nơi phát. */
export type DomainEvents = {
  'task.completed': { taskId: string; goalId: string | null; completionId: string; completedAt: string };
  'task.undone': { taskId: string; goalId: string | null; completionId: string };
  'task.cancelled': { taskId: string; goalId: string | null; wasMissed: boolean; reasonTagId: string | null; deadline: string | null };
  'task.deleted': { taskId: string; goalId: string | null };
  'task.deadline_changed': { taskId: string; before: string | null; after: string | null };
  /** Missed Review RESCHEDULE: deadline cũ (before) của Task quá hạn được chốt ngay theo lý do đã chọn. */
  'task.rescheduled': { taskId: string; before: string; after: string; reasonTagId: string };
  'task.reason_changed': { taskId: string; before: string | null; after: string | null };
  'task.status_changed': { taskId: string; from: TaskStatus | null; to: TaskStatus };
  'task.links_changed': { taskId: string; goalId: string | null };
  'goal.contribution_changed': { goalId: string; before: number; after: number };
  'goal.target_changed': { goalId: string; before: number; after: number };
  'goal.status_changed': { goalId: string; from: string; to: string };
  /** Đổi tiêu đề/icon/màu Goal — những thứ hiện trên Event Google (tên, icon, màu). */
  'goal.appearance_changed': { goalId: string };
  'milestone.completed': { milestoneId: string; goalId: string };
  'milestone.reopened': { milestoneId: string; goalId: string };
  'xp.transaction_created': {
    transactionId: string; type: string; lifetimeDelta: number; spendableDelta: number;
    levelBefore: number; levelAfter: number;
  };
  /** Phạt đã trừ XP thật (applied > 0). Phase 6 dùng để báo "Bị trừ N XP" và cho Sócc phản ứng. */
  'xp.penalized': { taskId: string; title: string; amount: number; nominal: number; transactionId: string; levelBefore: number; levelAfter: number };
  /** Mỗi lần phạt được áp dụng (kể cả XP thực trừ = 0). dedupeKey duy nhất cho mỗi lần phạt (dùng cho thông báo). */
  'penalty.applied': { taskId: string; title: string; xpApplied: number; budgetApplied: number; deadline?: string; dedupeKey?: string; redemptionTaskId?: string; redemptionTitle?: string; redemptionDeadline?: string };
  /** Level tụt do phạt. */
  'level.down': { levelBefore: number; levelAfter: number; taskId: string | null };
  'settings.changed': { key: string; before: unknown; after: unknown };
  /** Release 2: tiêu đề/Goal/Priority/Contribution của Task đổi (để cập nhật Event trên Google) */
  'task.content_changed': { taskId: string };
  /** Release 2: phiên làm việc thay đổi. op: CREATE | UPDATE | DELETE */
  'session.changed': { sessionId: string; taskId: string; op: 'CREATE' | 'UPDATE' | 'DELETE' };
  'integration.event_processed': { eventId: string; goalId: string | null; contribution: number };
  'notification.created': {
    id: string; type: NotificationType; objectType: string | null; objectId: string | null; title: string; body: string | null; silent: boolean;
  };
};

type Handler<K extends keyof DomainEvents> = (payload: DomainEvents[K]) => void;

export class EventBus {
  private handlers = new Map<keyof DomainEvents, Handler<any>[]>();

  on<K extends keyof DomainEvents>(event: K, handler: Handler<K>): void {
    const list = this.handlers.get(event) ?? [];
    list.push(handler);
    this.handlers.set(event, list);
  }

  emit<K extends keyof DomainEvents>(event: K, payload: DomainEvents[K]): void {
    for (const h of this.handlers.get(event) ?? []) h(payload);
  }
}
