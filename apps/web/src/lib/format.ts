import { DateTime } from 'luxon';
import type { ActivityType, Priority, TaskStatus, StreakDayState } from '@pph/shared';

export function fmtDateTime(iso: string | null | undefined, tz: string): string {
  if (!iso) return '—';
  const d = DateTime.fromISO(iso, { setZone: true }).setZone(tz);
  return d.isValid ? d.setLocale('en').toFormat('d MMM yyyy HH:mm') : iso;
}

/** English display form: '17 Aug 2026 14:30' (24h). */
export function fmtDateTimeEn(iso: string | null | undefined, tz: string): string {
  if (!iso) return '—';
  const d = DateTime.fromISO(iso, { setZone: true }).setZone(tz).setLocale('en');
  return d.isValid ? d.toFormat('d MMM yyyy HH:mm') : iso;
}

/** Calendar date 'YYYY-MM-DD' → 'dd/MM/yyyy' (no timezone shift). */
export function fmtDate(date: string | null | undefined): string {
  if (!date) return '—';
  const d = DateTime.fromISO(date);
  return d.isValid ? d.setLocale('en').toFormat('d MMM yyyy') : date;
}

export function todayIn(tz: string): string {
  return DateTime.now().setZone(tz).toISODate() ?? '';
}

/** Start of a local calendar day in tz, as UTC ISO. */
export function startOfDayIso(date: string, tz: string): string | undefined {
  if (!date) return undefined;
  return DateTime.fromISO(date, { zone: tz }).startOf('day').toUTC().toISO() ?? undefined;
}
export function endOfDayIso(date: string, tz: string): string | undefined {
  if (!date) return undefined;
  return DateTime.fromISO(date, { zone: tz }).endOf('day').toUTC().toISO() ?? undefined;
}

/** `datetime-local` input value interpreted in tz → ISO with offset. */
export function localInputToIso(value: string, tz: string): string | undefined {
  if (!value) return undefined;
  const d = DateTime.fromISO(value, { zone: tz });
  return d.isValid ? d.toISO({ suppressMilliseconds: true }) ?? undefined : undefined;
}

/** ISO instant → `datetime-local` input value in tz. */
export function isoToLocalInput(iso: string | null | undefined, tz: string): string {
  if (!iso) return '';
  const d = DateTime.fromISO(iso, { setZone: true }).setZone(tz);
  return d.isValid ? d.toFormat("yyyy-MM-dd'T'HH:mm") : '';
}

export function fmtXp(n: number): string {
  return `${n > 0 ? '+' : ''}${n.toLocaleString('en-GB')}`;
}
export const fmtNum = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('en-GB'));

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: 'To Do', IN_PROGRESS: 'In Progress', COMPLETED: 'Done', CANCELLED: 'Cancelled',
};
export const PRIORITY_LABEL: Record<Priority, string> = {
  HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low',
};
export const ACTIVITY_TYPE_LABEL: Record<ActivityType, string> = {
  CATEGORY_CREATED: 'Category created',
  CATEGORY_UPDATED: 'Category edited',
  CATEGORY_DELETED: 'Category deleted',
  GOAL_CREATED: 'Goal created',
  GOAL_UPDATED: 'Goal edited',
  GOAL_TARGET_CHANGED: 'Goal target changed',
  GOAL_STATUS_CHANGED: 'Goal status changed',
  GOAL_PROGRESS: 'Goal progress',
  GOAL_COMPLETED: 'Goal completed',
  GOAL_DELETED: 'Goal deleted',
  MILESTONE_CREATED: 'Milestone created',
  MILESTONE_UPDATED: 'Milestone edited',
  MILESTONE_COMPLETED: 'Milestone reached',
  MILESTONE_REOPENED: 'Milestone reopened',
  MILESTONE_DELETED: 'Milestone deleted',
  TASK_CREATED: 'Task created',
  TASK_UPDATED: 'Task edited',
  TASK_ADJUSTED: 'Completed task adjusted',
  TASK_COMPLETED: 'Task completed',
  TASK_UNDONE: 'Task undone',
  TASK_CANCELLED: 'Task cancelled',
  TASK_DELETED: 'Task deleted',
  TASK_RESCHEDULED: 'Task deadline moved',
  TASK_IMPORTED_FROM_GOOGLE: 'Task created from Google Calendar',
  TASK_REASON_CHANGED: 'Missed reason changed',
  TASK_PENALIZED: 'Task penalised',
  TASK_PENALTY_REVERSED: 'Task penalty reversed',
  REASON_TAG_CREATED: 'Missed reason created',
  REASON_TAG_UPDATED: 'Missed reason edited',
  REASON_TAG_DELETED: 'Missed reason deleted',
  XP_TASK_REWARD: 'XP: Task reward',
  XP_POOL_REWARD: 'XP: Legacy pool conversion',
  POOL_SETTLED: 'XP rules changed',
  TASK_XP_CAPPED: 'Daily XP limit reached',
  LEVEL_DOWN: 'Level down',
  STREAK_FREEZE_REFUNDED: 'Rest day refunded',
  XP_MILESTONE_REWARD: 'XP: Milestone reward',
  XP_GOAL_REWARD: 'XP: Goal reward',
  XP_REWARD_REVERSAL: 'XP: Reward reversed',
  XP_REDEEM: 'XP: Redeemed',
  XP_REDEEM_REVERSAL: 'XP: Redemption undone',
  XP_PENALTY: 'XP: Penalty',
  XP_PENALTY_REVERSAL: 'XP: Penalty reversed',
  LEVEL_UP: 'Level up',
  SHOP_ITEM_CREATED: 'Item created',
  SHOP_ITEM_UPDATED: 'Item edited',
  SHOP_ITEM_DELETED: 'Item deleted',
  REDEMPTION_CREATED: 'Redeemed',
  REDEMPTION_REVERSED: 'Redemption undone',
  STREAK_FREEZE_USED: 'Rest day used',
  CHECKIN_CREATED: 'Check-in',
  CHECKIN_UPDATED: 'Check-in edited',
  SETTINGS_CHANGED: 'Settings changed',
  INTEGRATION_EVENT_PROCESSED: 'External app activity'
};
/** English label for an activity type; unknown types fall back to the raw code. */
export const activityTypeLabel = (type: string): string => (ACTIVITY_TYPE_LABEL as Record<string, string>)[type] ?? type;

export const STREAK_DAY_LABEL: Record<StreakDayState, string> = {
  ACTIVE: 'Active', FREEZE: 'Rest day', EMPTY: 'Inactive',
};

/** Money in ₫, compact when it is a whole number of thousands: 245000 → '245k ₫', 1500 → '1,500 ₫'. */
export function fmtVnd(n: number): string {
  return n !== 0 && n % 1000 === 0 ? `${(n / 1000).toLocaleString('en-US')}k ₫` : `${n.toLocaleString('en-US')} ₫`;
}
