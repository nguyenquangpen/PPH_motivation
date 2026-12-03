import { taskXp, type ExpectedXp, type Priority, type Settings, type XpLevel } from '@pph/shared';
import type { AppContext } from '../../core/context.js';

/** round half up cho số dương (XP luôn ≥ 0) */
export const roundHalfUp = (n: number): number => Math.floor(n + 0.5 + 1e-9);

/**
 * Công thức XP (overhaul v0.2): XP = XP gốc theo ưu tiên Task × trọng số mức XP của Goal. Hàm thuần, không ghi DB.
 * Thời lượng không ảnh hưởng; không còn Pool.
 */
export class XpService {
  constructor(private ctx: AppContext) {}

  /** XP danh nghĩa của Task theo mức XP của Goal tại thời điểm gọi. */
  nominalXp(priority: Priority, level: XpLevel): number {
    return taskXp(priority, level);
  }

  /** XP dự kiến hiển thị. Các trường isSmall/poolContribution giữ lại cho tương thích (luôn false/0). */
  expected(priority: Priority, level: XpLevel): ExpectedXp {
    const n = this.nominalXp(priority, level);
    return { isSmall: false, nominalXp: n, immediateXp: n, poolContribution: 0 };
  }

  /**
   * Luật cũ (Contribution × Multiplier × hệ số thời lượng, Task nhỏ vào Pool). CHỈ còn dùng cho sự kiện app tích hợp
   * vì XP của sự kiện tích hợp chưa được Owner chốt (phase-2 "Chưa chốt"). Task thường không dùng.
   */
  legacyNominalXp(contribution: number, estimated: number, s: Settings = this.ctx.services.settings.get()): number {
    const factor = Math.min(Math.max(estimated / s.refDuration, s.minFactor), s.maxFactor);
    return roundHalfUp(contribution * s.multiplier * factor);
  }

  legacyIsSmall(contribution: number, s: Settings = this.ctx.services.settings.get()): boolean {
    return contribution < s.smallThreshold;
  }
}
