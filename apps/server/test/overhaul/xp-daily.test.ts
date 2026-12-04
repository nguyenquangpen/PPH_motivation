import { describe, expect, it } from 'vitest';
import type { XpDailyDto } from '@pph/shared';
import { createTestApp, type TestApp } from '../helpers.js';

const daily = async (t: TestApp, from: string, to: string) => t.api.get<XpDailyDto>(`/api/v1/xp/daily?from=${from}&to=${to}`);
const local = (s: string) => new Date(`${s}:00+07:00`).toISOString();
const setCreatedAt = (t: TestApp, id: string, iso: string) =>
  t.ctx.db.prepare('UPDATE xp_transactions SET created_at = ? WHERE id = ?').run(iso, id);
const day = (d: XpDailyDto, date: string) => d.days.find((x) => x.date === date)!;

describe('GET /api/v1/xp/daily (ticket 30)', () => {
  it('returns every day in range inclusive, empty days are 0', async () => {
    const t = createTestApp(); // 2026-11-06 10:00 +07:00
    const r = await daily(t, '2026-11-02', '2026-11-08');
    expect(r.status).toBe(200);
    expect(r.body.days.map((x) => x.date)).toEqual(['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']);
    expect(r.body.days.every((x) => x.earned === 0 && x.lost === 0)).toBe(true);
  });

  it('earned matches "XP earned today" and lost sums penalties', async () => {
    const t = createTestApp();
    t.f.xp('TASK_REWARD', 40);
    t.f.xp('GOAL_REWARD', 10, 'GOAL');
    t.f.xp('PENALTY', 15);
    const today = day((await daily(t, '2026-11-06', '2026-11-06')).body, '2026-11-06');
    expect(today).toEqual({ date: '2026-11-06', earned: 50, lost: 15 });
    expect(today.earned).toBe(t.ctx.services.ledger.xpToday());
  });

  it('assigns transactions to the Owner-timezone day at the boundary', async () => {
    const t = createTestApp();
    const a = t.f.xp('TASK_REWARD', 10)!;
    const b = t.f.xp('TASK_REWARD', 20)!;
    const p = t.f.xp('PENALTY', 5)!;
    setCreatedAt(t, a.id, local('2026-11-05T23:59')); // 16:59Z on the 5th -> local 5th
    setCreatedAt(t, b.id, local('2026-11-06T00:00')); // 17:00Z on the 5th -> local 6th (UTC date would say the 5th)
    setCreatedAt(t, p.id, local('2026-11-06T23:59'));
    const d = (await daily(t, '2026-11-05', '2026-11-07')).body;
    expect(day(d, '2026-11-05')).toMatchObject({ earned: 10, lost: 0 });
    expect(day(d, '2026-11-06')).toMatchObject({ earned: 20, lost: 5 });
    expect(day(d, '2026-11-07')).toMatchObject({ earned: 0, lost: 0 });
  });

  it('undoing a task today removes its XP from today, and undoing yesterday work never goes below 0', async () => {
    const t = createTestApp();
    const task = t.f.task({ title: 'A' });
    t.f.complete(task.id);
    let d = (await daily(t, '2026-11-06', '2026-11-06')).body;
    expect(day(d, '2026-11-06').earned).toBeGreaterThan(0);
    t.f.undo(task.id);
    d = (await daily(t, '2026-11-06', '2026-11-06')).body;
    expect(day(d, '2026-11-06').earned).toBe(0);

    // reward made "yesterday" then reversed today: yesterday keeps it, today is floored at 0
    const task2 = t.f.task({ title: 'B' });
    t.f.complete(task2.id);
    const reward = t.f.xpTx('TASK_REWARD').at(-1)!;
    setCreatedAt(t, reward.id, local('2026-11-05T12:00'));
    t.f.undo(task2.id);
    d = (await daily(t, '2026-11-05', '2026-11-06')).body;
    expect(day(d, '2026-11-05').earned).toBe(reward.lifetime_delta);
    expect(day(d, '2026-11-06').earned).toBe(0);
  });

  it('a reversed penalty is netted out of lost on the day of the reversal, never negative', async () => {
    const t = createTestApp();
    const p = t.f.xp('PENALTY', 30)!;
    setCreatedAt(t, p.id, local('2026-11-05T12:00'));
    t.ctx.db.transaction(() => t.ctx.services.ledger.reverseXp(p.id, 'test'))();
    const d = (await daily(t, '2026-11-05', '2026-11-06')).body;
    expect(day(d, '2026-11-05').lost).toBe(30);
    expect(day(d, '2026-11-06').lost).toBe(0);
  });

  it('rejects malformed or reversed ranges', async () => {
    const t = createTestApp();
    expect((await daily(t, 'nope', '2026-11-08')).status).toBe(400);
    expect((await daily(t, '2026-11-08', '2026-11-02')).status).toBe(400);
    expect((await daily(t, '2025-01-01', '2026-11-08')).status).toBe(400);
    expect((await t.api.get('/api/v1/xp/daily')).status).toBe(400);
  });
});
