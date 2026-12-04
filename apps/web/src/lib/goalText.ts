import { DateTime } from 'luxon';
import type { GoalDto, GoalStatus, MilestoneCondition, TaskStatus, XpLevel } from '@pph/shared';

/** The stored name of the system Goal stays "Việc chung"; the UI shows "General". */
export const goalName = (g: Pick<GoalDto, 'title' | 'isSystem'>): string => (g.isSystem ? 'General' : g.title);

/** 'YYYY-MM-DD' -> '17 Aug 2026' (no timezone shift). */
export function fmtDateEn(date: string | null | undefined): string {
  if (!date) return '—';
  const d = DateTime.fromISO(date).setLocale('en');
  return d.isValid ? d.toFormat('d LLL yyyy') : date;
}

/** ISO instant -> '17 Aug 2026 14:30' (24h) in the given timezone. */
export function fmtDateTimeEn(iso: string | null | undefined, tz: string): string {
  if (!iso) return '—';
  const d = DateTime.fromISO(iso, { setZone: true }).setZone(tz).setLocale('en');
  return d.isValid ? d.toFormat('d LLL yyyy HH:mm') : iso;
}

export const fmtN = (n: number | null | undefined): string => (n == null ? '—' : n.toLocaleString('en-US'));

export function daysLeftLabel(days: number | null | undefined): string {
  if (days == null) return 'No deadline';
  if (days < 0) return `${-days} day${days === -1 ? '' : 's'} overdue`;
  if (days === 0) return 'Due today';
  return `${days} day${days === 1 ? '' : 's'} left`;
}

export const GOAL_STATUS_EN: Record<GoalStatus, string> = {
  NOT_STARTED: 'Not started', ACTIVE: 'Active', PAUSED: 'Paused', COMPLETED: 'Completed', ARCHIVED: 'Archived',
};
export const XP_LEVEL_EN: Record<XpLevel, string> = { HIGH: 'High', NORMAL: 'Normal', LOW: 'Low' };
export const WARNING_EN: Record<string, string> = { BEHIND: 'Behind schedule', NEAR_DUE: 'Due soon' };
export const TASK_STATUS_EN: Record<TaskStatus, string> = {
  TODO: 'To Do', IN_PROGRESS: 'In Progress', COMPLETED: 'Done', CANCELLED: 'Cancelled',
};
export const MILESTONE_COND_EN: Record<MilestoneCondition, string> = {
  CONTRIBUTION_THRESHOLD: 'Contribution threshold', LINKED_TASKS: 'Linked tasks',
};
