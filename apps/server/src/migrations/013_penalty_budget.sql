-- Phase 8 ticket 41: phạt ngân sách gắn với (task, deadline) để đảo độc lập với giao dịch XP.
ALTER TABLE penalty_evaluations ADD COLUMN penalty_budget_entry_id TEXT;
