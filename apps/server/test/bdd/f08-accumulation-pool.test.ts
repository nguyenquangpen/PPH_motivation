import { describe, expect } from 'vitest';
import { newId } from '../../src/core/ids.js';
import { bdd, createTestApp, type TestApp } from '../helpers.js';

const scenario = bdd('f08-accumulation-pool.json');

/** Task đã hoàn thành theo luật cũ (có thể là Task nhỏ đã vào Pool) — dựng thẳng vào DB. */
function legacyCompleted(t: TestApp, o: { title: string; contribution: number; small: boolean }) {
  const id = t.f.taskRaw({ title: o.title, contribution: o.contribution, status: 'COMPLETED' });
  const goalId = t.f.goal();
  const now = t.ctx.nowIso();
  t.db.prepare('UPDATE tasks SET goal_id = ?, completed_at = ? WHERE id = ?').run(goalId, now, id);
  const contribId = t.s.ledger.addContribution(goalId, id, o.contribution);
  let xpTx: string | null = null;
  let poolId: string | null = null;
  if (o.small) {
    poolId = newId();
    t.db.prepare("INSERT INTO pool_ledger (id, type, amount, task_id, created_at) VALUES (?, 'ADD', ?, ?, ?)").run(poolId, o.contribution, id, now);
  } else xpTx = t.f.xp('TASK_REWARD', o.contribution, 'TASK', id).id;
  t.db
    .prepare(
      `INSERT INTO task_completions (id, task_id, completed_at, contribution, goal_id, is_small, contribution_entry_id, xp_transaction_id, pool_entry_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(newId(), id, now, o.contribution, goalId, o.small ? 1 : 0, contribId, xpTx, poolId);
  return id;
}

describe('F-08 Pool → tất toán một lần', () => {
  scenario('[F-08] Tất toán Pool dương theo tỉ lệ cũ', () => {
    const t = createTestApp();
    t.f.pool(70);
    t.f.tick();
    const pr = t.f.xpTx('POOL_REWARD');
    expect(pr).toHaveLength(1);
    expect(pr[0]!.lifetime_delta).toBe(84);
    expect(pr[0]!.spendable_delta).toBe(84);
    expect(t.db.prepare("SELECT reason FROM xp_transactions WHERE type = 'POOL_REWARD'").get()).toEqual({ reason: 'Tất toán Pool' });
    expect(t.s.ledger.pool()).toBe(0);
    expect(t.f.activity().filter((a) => a.type === 'POOL_SETTLED')).toHaveLength(1);
  });

  scenario('[F-08] Tất toán làm tròn half-up', () => {
    const t = createTestApp();
    t.f.pool(33);
    t.f.tick();
    expect(t.f.xpTx('POOL_REWARD')[0]!.lifetime_delta).toBe(40);
  });

  scenario('[F-08] Pool âm về 0 miễn phí', () => {
    const t = createTestApp();
    t.f.pool(-10);
    t.f.tick();
    expect(t.f.xpTx()).toHaveLength(0);
    expect(t.s.ledger.pool()).toBe(0);
    expect(t.f.activity().filter((a) => a.type === 'POOL_SETTLED')).toHaveLength(1);
  });

  scenario('[F-08] Tất toán chỉ chạy một lần', () => {
    const t = createTestApp();
    t.f.pool(70);
    t.f.tick();
    t.f.pool(50);
    t.f.tick();
    t.f.tick();
    expect(t.f.xpTx('POOL_REWARD')).toHaveLength(1);
    expect(t.f.activity().filter((a) => a.type === 'POOL_SETTLED')).toHaveLength(1);
  });

  scenario('[F-08] DB mới không phát sinh tất toán', () => {
    const t = createTestApp();
    t.f.tick();
    expect(t.f.xpTx()).toHaveLength(0);
    expect(t.f.activity().filter((a) => a.type === 'POOL_SETTLED')).toHaveLength(0);
  });

  scenario('[F-08] Hoàn tác Task theo luật cũ sau tất toán', () => {
    const t = createTestApp();
    const a = legacyCompleted(t, { title: 'A', contribution: 100, small: false });
    const b = legacyCompleted(t, { title: 'B', contribution: 10, small: true });
    t.f.tick(); // Pool 10 → 12 XP
    expect(t.s.ledger.pool()).toBe(0);
    const rows = t.f.count('pool_ledger');
    t.f.undo(a);
    t.f.undo(b);
    expect(t.f.xpTx('REWARD_REVERSAL')).toHaveLength(1);
    expect(t.s.ledger.pool()).toBe(0);
    expect(t.f.count('pool_ledger')).toBe(rows);
    expect(t.s.ledger.balances().lifetime).toBe(12); // chỉ còn phần Tất toán Pool
  });

  scenario('[F-08] Pool về 0 trên API sau tất toán', async () => {
    const t = createTestApp();
    t.f.pool(35);
    t.f.tick();
    const res = await t.api.get('/api/v1/xp/summary');
    expect(res.body.pool).toBe(0);
  });
});
