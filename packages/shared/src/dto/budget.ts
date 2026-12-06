/** Ngân sách thưởng (VNĐ): Left = số dư; Monthly = ALLOWANCE của tháng này; RolledOver = số dư ngay trước ALLOWANCE tháng này. */
export type BudgetDto = { month: string; leftVnd: number; monthlyVnd: number; rolledOverVnd: number };

/** Gợi ý giá XP từ giá tiền: 20 XP / 1.000 ₫ (làm tròn). */
export const XP_PER_1000_VND = 20;
export const suggestXpFromVnd = (vnd: number): number => Math.round((vnd / 1000) * XP_PER_1000_VND);
