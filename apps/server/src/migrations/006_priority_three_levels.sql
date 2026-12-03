-- Overhaul ticket 09: ưu tiên Task chỉ còn LOW/MEDIUM/HIGH; "Khẩn cấp" (CRITICAL) gộp vào HIGH.
-- Contribution đã lưu của Task cũ giữ nguyên.
UPDATE tasks SET priority = 'HIGH' WHERE priority = 'CRITICAL';
