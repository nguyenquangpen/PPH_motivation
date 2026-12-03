-- Phase 5 / ticket 23: lịch riêng "PPH" trên Google
ALTER TABLE calendar_connection ADD COLUMN pph_calendar_id TEXT;
ALTER TABLE calendar_connection ADD COLUMN pph_account TEXT;
ALTER TABLE calendar_connection ADD COLUMN pph_migrated INTEGER NOT NULL DEFAULT 0;
-- Lịch chứa Event của mapping ('primary' cho Event cũ trước khi có lịch PPH)
ALTER TABLE calendar_mappings ADD COLUMN calendar_id TEXT NOT NULL DEFAULT 'primary';
