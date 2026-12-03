-- Overhaul ticket 04: gắn operation key với method + route + hash body để phát hiện dùng lại key cho request khác.
-- Bản ghi cũ (NULL) vẫn được chấp nhận như trước.
ALTER TABLE operations ADD COLUMN method TEXT;
ALTER TABLE operations ADD COLUMN route TEXT;
ALTER TABLE operations ADD COLUMN body_hash TEXT;
CREATE INDEX idx_operations_created_at ON operations (created_at);
