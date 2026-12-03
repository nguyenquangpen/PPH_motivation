import type { Settings, TaskDto } from '@pph/shared';

const HOUR_MS = 3_600_000;

export type UndoImpact = {
  /** XP đã nhận sẽ bị đảo. */
  reversedXp: number;
  /** Deadline đã qua → sau hoàn tác Task lập tức là "bỏ lỡ". */
  missedNow: boolean;
  /** Đã qua deadline + Grace và phạt đang bật → job sẽ phạt ở lần chạy kế tiếp. */
  penaltyApplies: boolean;
  /** Số XP phạt ước tính (chỉ có nghĩa khi penaltyApplies). */
  penaltyEstimate: number;
};

/**
 * Ước tính hậu quả của hoàn tác để hiện trong hộp xác nhận (cùng luật phạt v0.2 với server):
 * phạt = min(XP danh nghĩa, XP khả dụng còn lại sau khi đảo thưởng), trừ cả XP khả dụng lẫn XP tích lũy.
 * `spendableXp` chưa biết → coi như đủ XP để trừ hết XP danh nghĩa.
 */
export function undoImpact(t: TaskDto, s: Settings, nowMs: number = Date.now(), spendableXp?: number): UndoImpact {
  const deadlineMs = t.deadline ? Date.parse(t.deadline) : null;
  const missedNow = deadlineMs !== null && nowMs > deadlineMs;
  const pastGrace = deadlineMs !== null && nowMs > deadlineMs + s.gracePeriodHours * HOUR_MS;
  const penaltyApplies = missedNow && pastGrace && s.penaltyEnabled;
  const reversedXp = t.xpReceived ?? 0;
  const nominal = t.expectedXp?.nominalXp ?? 0;
  const available = spendableXp === undefined ? Infinity : Math.max(spendableXp - reversedXp, 0);
  return {
    reversedXp,
    missedNow,
    penaltyApplies,
    penaltyEstimate: penaltyApplies ? Math.min(nominal, available) : 0,
  };
}
