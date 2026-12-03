import { PRIORITY_BASE_XP, taskXp, XP_LEVEL_WEIGHT, type ExpectedXp, type Priority, type XpLevel } from '@pph/shared';

/** Luật XP v0.2: XP = XP gốc theo ưu tiên × mức XP của Goal (cùng hàm với server). Thời lượng không ảnh hưởng. */
export const nominalXp = (priority: Priority, level: XpLevel): number => taskXp(priority, level);

export function expectedXp(priority: Priority, level: XpLevel): ExpectedXp {
  const n = nominalXp(priority, level);
  return { isSmall: false, nominalXp: n, immediateXp: n, poolContribution: 0 };
}

export const expectedXpLabel = (e: ExpectedXp): string => `${e.immediateXp} XP`;

/** Gợi ý ngắn cạnh ô chọn ưu tiên. */
export const XP_HELP = `XP = ${PRIORITY_BASE_XP.LOW}/${PRIORITY_BASE_XP.MEDIUM}/${PRIORITY_BASE_XP.HIGH} theo ưu tiên (Thấp/Trung bình/Cao) × mức Goal (Cao ×${XP_LEVEL_WEIGHT.HIGH}, Bình thường ×${XP_LEVEL_WEIGHT.NORMAL}, Thấp ×${XP_LEVEL_WEIGHT.LOW}).`;
