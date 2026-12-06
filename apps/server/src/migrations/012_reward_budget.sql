-- Phase 8 ticket 40: ngân sách thưởng tiền thật (VNĐ).
-- Giá tiền món thưởng; điền một lần cho món hiện có: price_xp >= 800 -> price_xp * 50 (800 XP = 40k, 12.000 XP = 600k), còn lại 0.
ALTER TABLE reward_items ADD COLUMN price_vnd INTEGER NOT NULL DEFAULT 0;
UPDATE reward_items SET price_vnd = price_xp * 50 WHERE price_xp >= 800;

-- Sổ ngân sách dạng bút toán; số dư = tổng amount_vnd (không lưu số dư ở nơi khác).
CREATE TABLE budget_ledger (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('ALLOWANCE', 'REDEEM', 'PENALTY', 'REVERSAL')),
  amount_vnd INTEGER NOT NULL,
  source_type TEXT NOT NULL,
  source_id TEXT,
  reversed_entry_id TEXT,
  reason TEXT,
  created_at TEXT NOT NULL
);
-- Mỗi tháng địa phương đúng một ALLOWANCE (source_id = 'YYYY-MM').
CREATE UNIQUE INDEX ux_budget_allowance_month ON budget_ledger (source_id) WHERE kind = 'ALLOWANCE';
CREATE UNIQUE INDEX ux_budget_reversed_entry ON budget_ledger (reversed_entry_id) WHERE reversed_entry_id IS NOT NULL;

ALTER TABLE redemptions ADD COLUMN price_vnd INTEGER NOT NULL DEFAULT 0;
ALTER TABLE redemptions ADD COLUMN budget_entry_id TEXT;
