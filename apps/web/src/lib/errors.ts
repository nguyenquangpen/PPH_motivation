import { ErrorCode } from '@pph/shared';

/** English user-facing messages for server error codes (the server's own text may be in another language). */
const MESSAGES: Record<string, string> = {
  [ErrorCode.VALIDATION]: 'Some of the information is not valid. Please check it and try again.',
  [ErrorCode.NOT_FOUND]: 'Not found. It may have been deleted.',
  [ErrorCode.CONFLICT]: 'This conflicts with the current state. Refresh and try again.',
  [ErrorCode.DUPLICATE_NAME]: 'That name is already in use.',
  [ErrorCode.IN_USE]: 'This is still in use, so it cannot be removed.',
  [ErrorCode.TASK_INVALID_TRANSITION]: 'The task cannot move to that status.',
  [ErrorCode.TASK_LOCKED]: 'This task is finished, so it can no longer be changed.',
  [ErrorCode.REASON_REQUIRED]: 'Choose a reason first, because the task is overdue.',
  [ErrorCode.HIGH_PRIORITY_LIMIT]: 'That day already has 3 High tasks. Lower this one to Medium.',
  [ErrorCode.HIGH_NEEDS_DEADLINE]: 'High priority tasks need a deadline.',
  [ErrorCode.GOAL_COMPLETE_VIA_ENDPOINT]: 'Use "Mark as done" on the Goal to complete it.',
  [ErrorCode.GOAL_SYSTEM_PROTECTED]: 'The General goal cannot be changed or deleted.',
  [ErrorCode.CONFIRM_REQUIRED]: 'Please confirm to continue.',
  [ErrorCode.INSUFFICIENT_XP]: 'Not enough XP for this reward.',
  [ErrorCode.ITEM_LOCKED]: 'This reward is locked.',
  [ErrorCode.OUT_OF_BUDGET]: 'Out of budget this month.',
  [ErrorCode.SHOP_LOCKED]: 'Finish your redemption task to unlock the shop.',
  [ErrorCode.REDEMPTION_PROTECTED]: 'A redemption task cannot be cancelled or deleted. Finish it instead.',
  [ErrorCode.ALREADY_REVERSED]: 'This was already undone.',
  [ErrorCode.SYSTEM_TAG]: 'Built-in reasons cannot be deleted.',
  [ErrorCode.FORBIDDEN]: 'You are not allowed to do that.',
  [ErrorCode.UNAUTHORIZED]: 'You are not signed in.',
  [ErrorCode.IDEMPOTENCY_KEY_REUSED]: 'That request was already sent. Please try again.',
  NETWORK: 'Cannot reach the server.',
  HTTP_ERROR: 'The server returned an error. Please try again.',
};

/** Message for a server error code; unknown codes get a generic sentence that includes the code. */
export function messageForCode(code: string, details?: Record<string, unknown>): string {
  if (code === ErrorCode.INSUFFICIENT_XP && typeof details?.missingXp === 'number') {
    return `Not enough XP: ${details.missingXp} more needed.`;
  }
  return MESSAGES[code] ?? `Something went wrong (${code}).`;
}
