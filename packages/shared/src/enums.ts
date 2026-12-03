export const GoalStatus = ['NOT_STARTED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED'] as const;
export type GoalStatus = (typeof GoalStatus)[number];

/** Mức XP của Goal: nhân XP của Task (Cao ×1.5, Bình thường ×1, Thấp ×0.5 — áp dụng ở ticket 12). */
export const XpLevel = ['HIGH', 'NORMAL', 'LOW'] as const;
export type XpLevel = (typeof XpLevel)[number];

export const TaskStatus = ['TODO', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type TaskStatus = (typeof TaskStatus)[number];

export const Priority = ['HIGH', 'MEDIUM', 'LOW'] as const;
export type Priority = (typeof Priority)[number];

/** XP gốc theo ưu tiên Task (overhaul v0.2). Hằng số cố định, chỉnh theo bản phát hành. */
export const PRIORITY_BASE_XP: Record<Priority, number> = { LOW: 5, MEDIUM: 10, HIGH: 20 };

/** Trọng số theo mức XP của Goal. */
export const XP_LEVEL_WEIGHT: Record<XpLevel, number> = { HIGH: 1.5, NORMAL: 1, LOW: 0.5 };

/** XP danh nghĩa của một Task = round_half_up(XP gốc × trọng số Goal). Thời lượng không ảnh hưởng. */
export const taskXp = (priority: Priority, level: XpLevel): number =>
  Math.floor(PRIORITY_BASE_XP[priority] * XP_LEVEL_WEIGHT[level] + 0.5 + 1e-9);

/** Chống lạm phát (overhaul v0.2): tối đa 3 Task Cao mỗi ngày; mỗi Goal mỗi ngày chỉ 3 lần hoàn thành đầu tiên có XP. */
export const MAX_HIGH_TASKS_PER_DAY = 3;
export const MAX_XP_COMPLETIONS_PER_GOAL_PER_DAY = 3;

/** Contribution (tiến độ Goal) tự gán theo ưu tiên của Task. */
export const PRIORITY_CONTRIBUTION: Record<Priority, number> = { LOW: 20, MEDIUM: 50, HIGH: 100 };

export const XpTxType = [
  'TASK_REWARD', 'POOL_REWARD', 'MILESTONE_REWARD', 'GOAL_REWARD', 'REWARD_REVERSAL',
  'REDEEM', 'REDEEM_REVERSAL', 'PENALTY', 'PENALTY_REVERSAL',
] as const;
export type XpTxType = (typeof XpTxType)[number];

export const XpSourceType = ['TASK', 'POOL', 'MILESTONE', 'GOAL', 'REDEMPTION', 'INTEGRATION_EVENT'] as const;
export type XpSourceType = (typeof XpSourceType)[number];

export const MilestoneCondition = ['CONTRIBUTION_THRESHOLD', 'LINKED_TASKS'] as const;
export type MilestoneCondition = (typeof MilestoneCondition)[number];

export const MilestoneStatus = ['PENDING', 'COMPLETED'] as const;
export type MilestoneStatus = (typeof MilestoneStatus)[number];

export const UnlockType = ['LEVEL', 'MILESTONE_COMPLETED', 'GOAL_COMPLETED'] as const;
export type UnlockType = (typeof UnlockType)[number];

export const NotificationType = [
  // TASK_MISSED / TASK_DEADLINE_SOON: không còn được tạo (ticket 18); giữ lại để đọc được dữ liệu cũ.
  'TASK_MISSED', 'TASK_DEADLINE_SOON', 'GOAL_REACHED_100', 'GOAL_BEHIND', 'GOAL_NEAR_DUE',
  'MILESTONE_COMPLETED', 'LEVEL_UP', 'POOL_REWARD', 'CALENDAR_SYNC_ERROR', 'CALENDAR_EVENT_DELETED', 'EXTERNAL_APP_INACTIVE',
  'SESSION_START', 'XP_PENALIZED', 'LEVEL_DOWN',
] as const;
export type NotificationType = (typeof NotificationType)[number];

/** Chỉ các loại này được bật pop-up (Windows); loại còn lại được ghi nhưng silent (nguồn sự kiện cho Sócc). */
export const LOUD_NOTIFICATION_TYPES: readonly NotificationType[] = ['SESSION_START', 'XP_PENALIZED'];
export const isSilentNotification = (type: NotificationType): boolean => !LOUD_NOTIFICATION_TYPES.includes(type);

/** Thông báo Windows: chỉ loại không silent, và chỉ khi cửa sổ đang ẩn/thu nhỏ hoặc Sócc tắt (Sócc nói thay khi đang hiện). */
export const shouldShowWindowsToast = (o: { silent: boolean; windowVisible: boolean; mascotEnabled: boolean }): boolean =>
  !o.silent && !(o.windowVisible && o.mascotEnabled);

export const MissedReviewAction = ['RESCHEDULE', 'CANCEL', 'KEEP'] as const;
export type MissedReviewAction = (typeof MissedReviewAction)[number];

/**
 * Activity log types (activity_log.type). Taken from every `activity.log({ type })` call in apps/server/src;
 * ledger logs `XP_${XpTxType}` for each XP transaction.
 */
export const ActivityType = [
  'CATEGORY_CREATED', 'CATEGORY_UPDATED', 'CATEGORY_DELETED',
  'GOAL_CREATED', 'GOAL_UPDATED', 'GOAL_TARGET_CHANGED', 'GOAL_STATUS_CHANGED', 'GOAL_PROGRESS', 'GOAL_COMPLETED', 'GOAL_DELETED',
  'MILESTONE_CREATED', 'MILESTONE_UPDATED', 'MILESTONE_COMPLETED', 'MILESTONE_REOPENED', 'MILESTONE_DELETED',
  'TASK_CREATED', 'TASK_UPDATED', 'TASK_ADJUSTED', 'TASK_COMPLETED', 'TASK_UNDONE', 'TASK_CANCELLED', 'TASK_DELETED', 'TASK_RESCHEDULED',
  'TASK_IMPORTED_FROM_GOOGLE', 'TASK_REASON_CHANGED', 'TASK_PENALIZED', 'TASK_PENALTY_REVERSED',
  'REASON_TAG_CREATED', 'REASON_TAG_UPDATED', 'REASON_TAG_DELETED',
  'POOL_SETTLED', 'TASK_XP_CAPPED', 'LEVEL_DOWN', 'STREAK_FREEZE_REFUNDED', 'XP_TASK_REWARD', 'XP_POOL_REWARD', 'XP_MILESTONE_REWARD', 'XP_GOAL_REWARD', 'XP_REWARD_REVERSAL',
  'XP_REDEEM', 'XP_REDEEM_REVERSAL', 'XP_PENALTY', 'XP_PENALTY_REVERSAL', 'LEVEL_UP',
  'SHOP_ITEM_CREATED', 'SHOP_ITEM_UPDATED', 'SHOP_ITEM_DELETED', 'REDEMPTION_CREATED', 'REDEMPTION_REVERSED',
  'STREAK_FREEZE_USED', 'CHECKIN_CREATED', 'CHECKIN_UPDATED', 'SETTINGS_CHANGED', 'INTEGRATION_EVENT_PROCESSED',
] as const;
export type ActivityType = (typeof ActivityType)[number];
