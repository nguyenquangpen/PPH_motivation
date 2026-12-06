-- Phase 8 ticket 42: loại Task (NORMAL | REDEMPTION). Task chuộc lỗi không cho XP, không hủy/xóa được.
ALTER TABLE tasks ADD COLUMN kind TEXT NOT NULL DEFAULT 'NORMAL';
