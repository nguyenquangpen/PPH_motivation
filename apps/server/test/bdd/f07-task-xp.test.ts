import { describe, expect } from 'vitest';
import { bdd, createTestApp, type TestApp } from '../helpers.js';

const scenario = bdd('f07-task-xp.json');

const setLevel = (t: TestApp, goalId: string, level: string) => t.db.prepare('UPDATE goals SET xp_level = ? WHERE id = ?').run(level, goalId);

const matrix: [string, string, string, number][] = [["[F-07] XP: ưu tiên Thấp, Goal Cao → 8","LOW","HIGH",8],["[F-07] XP: ưu tiên Thấp, Goal Bình thường → 5","LOW","NORMAL",5],["[F-07] XP: ưu tiên Thấp, Goal Thấp → 3","LOW","LOW",3],["[F-07] XP: ưu tiên Trung bình, Goal Cao → 15","MEDIUM","HIGH",15],["[F-07] XP: ưu tiên Trung bình, Goal Bình thường → 10","MEDIUM","NORMAL",10],["[F-07] XP: ưu tiên Trung bình, Goal Thấp → 5","MEDIUM","LOW",5],["[F-07] XP: ưu tiên Cao, Goal Cao → 30","HIGH","HIGH",30],["[F-07] XP: ưu tiên Cao, Goal Bình thường → 20","HIGH","NORMAL",20],["[F-07] XP: ưu tiên Cao, Goal Thấp → 10","HIGH","LOW",10]];

describe('F-07 Task XP (luật v0.2: ưu tiên × mức Goal)', () => {
  for (const [name, priority, level, xp] of matrix) {
    scenario(name, () => {
      const t = createTestApp();
      const goal = t.f.goal();
      setLevel(t, goal, level);
      const task = t.f.task({ priority, goalId: goal });
      t.f.start(task.id);
      t.f.complete(task.id);
      const rewards = t.f.xpTx('TASK_REWARD');
      expect(rewards).toHaveLength(1);
      expect(rewards[0]!.lifetime_delta).toBe(xp);
      expect(rewards[0]!.spendable_delta).toBe(xp);
    });
  }

  scenario('[F-07] Thời lượng không ảnh hưởng XP', () => {
    const t = createTestApp();
    const goal = t.f.goal();
    const a = t.f.task({ title: 'A', estimated: 600, goalId: goal });
    const b = t.f.task({ title: 'B', estimated: 5, goalId: goal });
    t.f.complete(a.id);
    t.f.complete(b.id, 300);
    expect(t.f.xpTx('TASK_REWARD').map((x) => x.lifetime_delta)).toEqual([10, 10]);
  });

  scenario('[F-07] Mọi lần hoàn thành thưởng ngay, không ghi Pool', () => {
    const t = createTestApp();
    const task = t.f.task({ priority: 'LOW', contribution: 5 });
    t.f.complete(task.id);
    expect(t.f.xpTx('TASK_REWARD')).toHaveLength(1);
    expect(t.f.count('pool_ledger')).toBe(0);
    expect(t.f.count('task_completions WHERE is_small = 1')).toBe(0);
  });

  scenario('[F-07] Task không chọn Goal tính theo "Việc chung" (Thấp)', () => {
    const t = createTestApp();
    const task = t.f.task({ priority: 'MEDIUM', goalId: null });
    expect(t.s.tasks.get(task.id).goalId).toBe(t.s.goals.ensureGeneralGoal());
    t.f.complete(task.id);
    expect(t.f.xpTx('TASK_REWARD')[0]!.lifetime_delta).toBe(5);
  });

  scenario('[F-07] Đổi mức Goal chỉ ảnh hưởng lần hoàn thành sau', () => {
    const t = createTestApp();
    const goal = t.f.goal();
    const a = t.f.task({ title: 'A', priority: 'HIGH', goalId: goal });
    const b = t.f.task({ title: 'B', priority: 'HIGH', goalId: goal });
    t.f.complete(a.id);
    setLevel(t, goal, 'HIGH');
    t.f.complete(b.id);
    const r = t.f.xpTx('TASK_REWARD');
    expect(r.find((x) => x.source_id === a.id)!.lifetime_delta).toBe(20);
    expect(r.find((x) => x.source_id === b.id)!.lifetime_delta).toBe(30);
  });

  scenario('[F-07] Setting cũ bị bỏ qua', () => {
    const t = createTestApp();
    t.f.settings({ multiplier: 3, smallThreshold: 500, refDuration: 10, minFactor: 1, maxFactor: 5, poolTarget: 5 });
    const goal = t.f.goal();
    const task = t.f.task({ priority: 'MEDIUM', goalId: goal, estimated: 240 });
    t.f.complete(task.id);
    expect(t.f.xpTx('TASK_REWARD')[0]!.lifetime_delta).toBe(10);
    expect(t.f.xpTx('POOL_REWARD')).toHaveLength(0);
  });

  scenario('[F-07] Hiển thị XP dự kiến', async () => {
    const t = createTestApp();
    const hi = t.f.goal({ title: 'JP' });
    setLevel(t, hi, 'HIGH');
    const lo = t.f.goal({ title: 'Chores' });
    setLevel(t, lo, 'LOW');
    t.f.task({ title: 'A', priority: 'HIGH', goalId: hi, estimated: 120 });
    t.f.task({ title: 'B', priority: 'LOW', goalId: lo, estimated: 30 });
    const res = await t.api.get('/api/v1/tasks');
    const a = res.body.find((x: any) => x.title === 'A');
    const b = res.body.find((x: any) => x.title === 'B');
    expect(a.expectedXp).toEqual({ isSmall: false, nominalXp: 30, immediateXp: 30, poolContribution: 0 });
    expect(b.expectedXp).toMatchObject({ nominalXp: 3, immediateXp: 3 });
  });
});
