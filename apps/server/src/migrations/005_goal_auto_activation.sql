-- Overhaul ticket 05: Goal "Chưa bắt đầu" nhưng đã có tiến độ → "Đang thực hiện" (một lần khi nâng cấp).
CREATE TEMP TABLE _goal_auto AS
SELECT g.id AS id, g.title AS title FROM goals g
WHERE g.status = 'NOT_STARTED' AND g.deleted_at IS NULL AND (
  EXISTS (SELECT 1 FROM contribution_ledger c WHERE c.goal_id = g.id)
  OR EXISTS (SELECT 1 FROM tasks t WHERE t.goal_id = g.id AND t.status IN ('IN_PROGRESS', 'COMPLETED'))
  OR EXISTS (SELECT 1 FROM tasks t JOIN task_status_history h ON h.task_id = t.id
             WHERE t.goal_id = g.id AND h.to_status IN ('IN_PROGRESS', 'COMPLETED'))
);
INSERT INTO activity_log (id, type, message, goal_id, before_json, after_json, created_at)
SELECT lower(hex(randomblob(16))), 'GOAL_STATUS_CHANGED',
       'Goal ' || title || ': Chưa bắt đầu → Đang thực hiện (tự động)', id,
       '{"status":"NOT_STARTED"}', '{"status":"ACTIVE","auto":true}', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM _goal_auto;
UPDATE goals SET status = 'ACTIVE', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id IN (SELECT id FROM _goal_auto);
DROP TABLE _goal_auto;
