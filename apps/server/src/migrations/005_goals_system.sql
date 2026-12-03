-- Overhaul ticket 10: Goal hệ thống "Việc chung" (tạo bởi GoalService.ensureGeneralGoal, tối đa một).
ALTER TABLE goals ADD COLUMN is_system INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX ux_goals_single_system ON goals(is_system) WHERE is_system = 1;
