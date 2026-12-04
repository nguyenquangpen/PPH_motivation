import type { XpSourceType, XpTxType } from '@pph/shared';

const MINUS = '−';

/** Signed XP amount with a true minus sign: +15, −10. */
export function fmtSigned(n: number): string {
  const abs = Math.abs(n).toLocaleString('en-US');
  return n > 0 ? `+${abs}` : n < 0 ? `${MINUS}${abs}` : '0';
}

export type XpSentenceInput = {
  type: XpTxType; lifetimeDelta: number; spendableDelta: number; sourceType?: XpSourceType; sourceTitle?: string | null;
};
export type XpSentence = {
  /** Sentence without the amount, e.g. "Done: Write report". */
  text: string;
  /** Signed amount that changed (lifetime when it moved, otherwise spendable). */
  delta: number;
  /** Full line as shown in lists: "Done: X +15", "Missed: X −10", "Undo: X", "Redeemed: X". */
  full: string;
};

const FALLBACK: Record<XpSourceType, string> = {
  TASK: 'Task', GOAL: 'Goal', MILESTONE: 'Milestone', REDEMPTION: 'Reward', POOL: 'Legacy points', INTEGRATION_EVENT: 'External event',
};

/** Shared by the Dashboard "Recent XP" card and the Rewards history: one English sentence per XP transaction. */
export function xpSentence(tx: XpSentenceInput): XpSentence {
  const delta = tx.lifetimeDelta !== 0 ? tx.lifetimeDelta : tx.spendableDelta;
  const name = tx.sourceTitle?.trim() || FALLBACK[tx.sourceType ?? 'TASK'];
  let label: string;
  let withAmount = true;
  switch (tx.type) {
    case 'TASK_REWARD': label = 'Done'; break;
    case 'MILESTONE_REWARD': label = 'Milestone'; break;
    case 'GOAL_REWARD': label = 'Goal reached'; break;
    case 'POOL_REWARD': label = 'Legacy points'; break;
    case 'PENALTY': label = 'Missed'; break;
    case 'PENALTY_REVERSAL': label = 'Penalty undone'; break;
    case 'REWARD_REVERSAL': label = 'Undo'; withAmount = false; break;
    case 'REDEEM': label = 'Redeemed'; withAmount = false; break;
    case 'REDEEM_REVERSAL': label = 'Refunded'; withAmount = false; break;
    default: label = 'XP'; break;
  }
  const text = `${label}: ${name}`;
  return { text, delta, full: withAmount ? `${text} ${fmtSigned(delta)}` : text };
}
