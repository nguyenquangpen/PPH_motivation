-- Ticket 18: chỉ SESSION_START và XP_PENALIZED được bật pop-up; các loại khác vẫn ghi (nguồn sự kiện cho Sócc) nhưng silent.
ALTER TABLE notifications ADD COLUMN silent INTEGER NOT NULL DEFAULT 0;
UPDATE notifications SET silent = 1 WHERE type NOT IN ('SESSION_START', 'XP_PENALIZED');
