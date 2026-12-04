import type { XpSourceType, XpTxType } from '../enums.js';

export type XpTransactionDto = {
  id: string; type: XpTxType; lifetimeDelta: number; spendableDelta: number;
  sourceType: XpSourceType; sourceId: string | null; reversedTransactionId: string | null;
  reason: string | null; createdAt: string;
};

export type XpSummaryDto = {
  lifetimeXp: number; spendableXp: number; level: number; xpPerLevel: number;
  xpToday: number; pool: number; poolTarget: number;
};

export type ReconciliationDto = {
  ok: boolean;
  checks: { name: string; stored: number; recomputed: number; diff: number }[];
};

/** Ticket 30: XP per local day. earned = same rule as "XP earned today" (floored at 0); lost = penalties net of penalty reversals (floored at 0, positive number). */
export type XpDailyDto = {
  from: string; to: string;
  days: { date: string; earned: number; lost: number }[];
};
