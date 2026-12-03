import type { Settings, TaskDto } from '@pph/shared';

const HOUR_MS = 3_600_000;

export type UndoImpact = {
  /** XP đã nhận sẽ bị đảo. */
  reversedXp: number;
  /** Task nhỏ: phần đã cộng vào Pool sẽ bị đảo. */
  reversedPool: number;
  /** Deadline đã qua → sau hoàn tác Task lập tức là "bỏ lỡ". */
  missedNow: boolean;
  /** Đã qua deadline + Grace và phạt đang bật → job sẽ phạt ở lần chạy kế tiếp. */
  penaltyApplies: boolean;
  /** Số XP phạt ước tính (chỉ có nghĩa khi penaltyApplies). */
  penaltyEstimate: number;
};

/** Ước tính hậu quả của hoàn tác để hiện trong hộp xác nhận (cùng công thức server hiện hành). */
export function undoImpact(t: TaskDto, s: Settings, nowMs: number = Date.now()): UndoImpact {
  const deadlineMs = t.deadline ? Date.parse(t.deadline) : null;
  const missedNow = deadlineMs !== null && nowMs > deadlineMs;
  const pastGrace = deadlineMs !== null && nowMs > deadlineMs + s.gracePeriodHours * HOUR_MS;
  const penaltyApplies = missedNow && pastGrace && s.penaltyEnabled;
  return {
    reversedXp: t.xpReceived ?? 0,
    reversedPool: t.expectedXp?.isSmall ? t.expectedXp.poolContribution : 0,
    missedNow,
    penaltyApplies,
    penaltyEstimate: penaltyApplies ? Math.ceil((s.penaltyPercent * (t.expectedXp?.nominalXp ?? 0)) / 100) : 0,
  };
}
