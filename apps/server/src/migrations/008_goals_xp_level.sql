-- Overhaul ticket 11: mức XP của Goal (HIGH / NORMAL / LOW), mặc định NORMAL.
ALTER TABLE goals ADD COLUMN xp_level TEXT NOT NULL DEFAULT 'NORMAL';
UPDATE goals SET xp_level = 'LOW' WHERE is_system = 1;
