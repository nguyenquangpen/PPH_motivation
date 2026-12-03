import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect } from 'vitest';
import { buildApp } from '../../src/app.js';
import { FixedClock } from '../../src/core/clock.js';
import { bdd, createTestApp, type TestApp } from '../helpers.js';

const scenario = bdd('f15-missed-task-penalty.json');
const HOUR = 3600_000;
const iso = (base: string, hours: number) => new Date(new Date(base).getTime() + hours * HOUR).toISOString();

const highGoal = (t: TestApp) => {
  const g = t.f.goal();
  t.db.prepare("UPDATE goals SET xp_level = 'HIGH' WHERE id = ?").run(g);
  return g;
};
const penalties = (t: TestApp, taskId: string) => t.f.xpTx('PENALTY').filter((p) => p.source_id === taskId);
const activePenalties = (t: TestApp, taskId: string) => penalties(t, taskId).filter((p) => !t.s.ledger.isReversed(p.id));
const review = (t: TestApp, id: string, tag: string, action = 'KEEP', newDeadline?: string) =>
  t.api.post(`/api/v1/tasks/${id}/missed-review`, { reasonTagId: t.f.tagId(tag), action, newDeadline });

describe('F-15 Missed Task & Penalty', () => {
  scenario('[F-15] Biên Missed', () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ deadline: '2026-11-06T10:00:00.000Z' }); // 17:00 Asia/Ho_Chi_Minh
    t.clock.set('2026-11-06T10:00:00.000Z');
    expect(t.s.tasks.get(id).missed).toBe(false);
    t.clock.set('2026-11-06T10:01:00.000Z');
    expect(t.s.tasks.get(id).missed).toBe(true);
  });

  scenario('[F-15] Cảnh báo Missed', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ status: 'IN_PROGRESS', deadline: iso(t.ctx.nowIso(), -1 / 60) });
    t.f.tick();
    t.f.tick();
    expect(t.f.count("notifications WHERE type = 'TASK_MISSED' AND object_id = ?", id)).toBe(0); // ticket 18: không còn thông báo TASK_MISSED
    const queue = await t.api.get('/api/v1/tasks?missed=true');
    expect(queue.body.map((x: { id: string }) => x.id)).toContain(id);
    expect(t.s.tasks.get(id).status).toBe('IN_PROGRESS');
  });

  scenario('[F-15] Task không deadline', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ deadline: null });
    t.clock.advanceDays(30);
    t.f.tick();
    const queue = await t.api.get('/api/v1/tasks?missed=true');
    expect(queue.body.map((x: { id: string }) => x.id)).not.toContain(id);
    expect(t.s.penalty.missedReviewCount()).toBe(0);
  });

  scenario('[F-15] Phạt sau Grace khi chưa có lý do', () => {
    const t = createTestApp();
    t.f.balances(1500, 300);
    const level = t.s.ledger.level();
    const id = t.f.taskRaw({ goalId: highGoal(t), deadline: iso(t.ctx.nowIso(), -1) }); // MEDIUM × Goal Cao = 15
    t.clock.advanceHours(10); // deadline + 11h
    t.f.tick();
    expect(penalties(t, id)).toHaveLength(0);
    t.clock.advanceHours(1); // deadline + 12h
    t.f.tick();
    expect(penalties(t, id).map((p) => [p.lifetime_delta, p.spendable_delta])).toEqual([[-15, -15]]);
    expect(t.s.ledger.balances()).toEqual({ lifetime: 1485, spendable: 285 });
    expect(t.s.ledger.level()).toBe(level);
  });

  scenario('[F-15] Phạt theo ưu tiên × mức Goal', () => {
    const t = createTestApp();
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ contribution: 10, estimated: 30, deadline: iso(t.ctx.nowIso(), -1) }); // Việc chung: 10 × 0.5 = 5
    expect(t.s.tasks.get(id).expectedXp.nominalXp).toBe(5);
    t.clock.advanceHours(12);
    t.f.tick();
    expect(penalties(t, id).map((p) => [p.lifetime_delta, p.spendable_delta])).toEqual([[-5, -5]]);
  });

  scenario('[F-15] Phạt dừng ở XP khả dụng bằng 0', () => {
    const t = createTestApp();
    t.f.balances(500, 8);
    const id = t.f.taskRaw({ goalId: highGoal(t), deadline: iso(t.ctx.nowIso(), -1) });
    t.clock.advanceHours(12);
    t.f.tick();
    expect(penalties(t, id).map((p) => [p.lifetime_delta, p.spendable_delta])).toEqual([[-8, -8]]);
    expect(t.s.ledger.balances()).toEqual({ lifetime: 492, spendable: 0 });
    const act = t.f.activity().find((a) => a.type === 'TASK_PENALIZED')!;
    expect(JSON.parse(act.after_json!)).toMatchObject({ nominal: 15, applied: 8 });
    expect(act.message).toContain('15');
    expect(act.message).toContain('thực trừ 8');
  });

  scenario('[F-15] Tụt Cấp phát level.down và xp.penalized', () => {
    const t = createTestApp();
    t.f.balances(1005, 1005);
    expect(t.s.ledger.level()).toBe(2);
    const seen: { penalized: unknown[]; down: unknown[] } = { penalized: [], down: [] };
    t.ctx.events.on('xp.penalized', (p) => seen.penalized.push(p));
    t.ctx.events.on('level.down', (p) => seen.down.push(p));
    const id = t.f.taskRaw({ title: 'Học kanji', goalId: highGoal(t), deadline: iso(t.ctx.nowIso(), -1) });
    t.clock.advanceHours(12);
    t.f.tick();
    expect(t.s.ledger.balances().lifetime).toBe(990);
    expect(t.s.ledger.level()).toBe(1);
    expect(seen.penalized).toEqual([expect.objectContaining({ taskId: id, title: 'Học kanji', amount: 15, nominal: 15, levelBefore: 2, levelAfter: 1 })]);
    expect(seen.down).toEqual([{ levelBefore: 2, levelAfter: 1, taskId: id }]);
    expect(t.f.activity().some((a) => a.type === 'LEVEL_DOWN')).toBe(true);
  });

  scenario('[F-15] Grace mặc định 12 giờ (migration)', () => {
    const t = createTestApp();
    expect(t.s.settings.get().gracePeriodHours).toBe(12);
    t.db.prepare("INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES ('gracePeriodHours', '24', ?)").run(t.ctx.nowIso());
    t.db.exec(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'migrations', '011_penalty_grace_12h.sql'), 'utf8'));
    t.s.settings.invalidate();
    expect(t.s.settings.get().gracePeriodHours).toBe(12);
  });

  scenario('[F-15] Hoàn phạt kiểu cũ đảo đúng giao dịch', async () => {
    const t = createTestApp();
    t.f.balances(300, 300);
    const id = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -1), reasonTagId: t.f.tagId('Trì hoãn') });
    const old = t.f.xp('PENALTY', 20, 'TASK', id); // phạt luật cũ: chỉ Spendable
    t.db.prepare('INSERT INTO penalty_evaluations (task_id, deadline, evaluated_at, penalty_transaction_id) VALUES (?, ?, ?, ?)').run(id, t.s.tasks.get(id).deadline, t.ctx.nowIso(), old.id);
    expect(t.s.ledger.balances()).toEqual({ lifetime: 300, spendable: 280 });
    expect((await review(t, id, 'Bất khả kháng')).status).toBe(200);
    expect(t.f.xpTx('PENALTY_REVERSAL').map((r) => [r.lifetime_delta, r.spendable_delta])).toEqual([[0, 20]]);
    expect(t.s.ledger.balances()).toEqual({ lifetime: 300, spendable: 300 });
  });

  scenario('[F-15] Lý do miễn trừ trước Grace', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -1) });
    expect((await review(t, id, 'Bất khả kháng')).status).toBe(200);
    t.clock.advanceHours(12);
    t.f.tick();
    expect(penalties(t, id)).toHaveLength(0);
  });

  scenario('[F-15] Lý do không miễn trừ trước Grace', async () => {
    const t = createTestApp();
    t.f.balances(100, 100);
    const deadline = iso(t.ctx.nowIso(), -2);
    const id = t.f.taskRaw({ deadline });
    expect((await review(t, id, 'Trì hoãn')).status).toBe(200);
    expect(penalties(t, id)).toHaveLength(0);
    t.clock.set(iso(deadline, 12));
    t.clock.advanceMinutes(-1);
    t.f.tick();
    expect(penalties(t, id)).toHaveLength(0);
    t.clock.set(iso(deadline, 12));
    t.f.tick();
    expect(penalties(t, id)).toHaveLength(1);
  });

  scenario('[F-15] Hoàn phạt khi đổi sang lý do miễn trừ', async () => {
    const t = createTestApp();
    t.f.balances(150, 150);
    const id = t.f.taskRaw({ contribution: 100, estimated: 120, deadline: iso(t.ctx.nowIso(), -1), reasonTagId: t.f.tagId('Trì hoãn') });
    t.clock.advanceHours(12);
    t.f.tick();
    expect(penalties(t, id).map((p) => p.spendable_delta)).toEqual([-5]);
    expect(t.s.ledger.balances()).toEqual({ lifetime: 145, spendable: 145 });
    expect((await review(t, id, 'Bất khả kháng')).status).toBe(200);
    const rev = t.f.xpTx('PENALTY_REVERSAL');
    expect(rev.map((r) => [r.lifetime_delta, r.spendable_delta])).toEqual([[5, 5]]);
    expect(rev[0]!.reversed_transaction_id).toBe(penalties(t, id)[0]!.id);
    expect(t.s.ledger.balances()).toEqual({ lifetime: 150, spendable: 150 });
  });

  scenario('[F-15] Đổi lại lý do không miễn', async () => {
    const t = createTestApp();
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ contribution: 100, estimated: 120, deadline: iso(t.ctx.nowIso(), -1), reasonTagId: t.f.tagId('Trì hoãn') });
    t.clock.advanceHours(12);
    t.f.tick();
    await review(t, id, 'Bất khả kháng');
    expect(t.f.xpTx('PENALTY_REVERSAL')).toHaveLength(1);
    expect(activePenalties(t, id)).toHaveLength(0);
    expect((await review(t, id, 'Trì hoãn')).status).toBe(200);
    expect(penalties(t, id)).toHaveLength(2);
    expect(activePenalties(t, id)).toHaveLength(1);
    // đổi lặp lại cùng tag không phạt thêm; tick không phạt thêm
    await review(t, id, 'Trì hoãn');
    t.f.tick();
    expect(activePenalties(t, id)).toHaveLength(1);
  });

  scenario('[F-15] Goal Paused tự miễn', () => {
    const t = createTestApp();
    const g = t.f.goal({ status: 'PAUSED' });
    const id = t.f.taskRaw({ goalId: g, deadline: iso(t.ctx.nowIso(), -1) });
    t.clock.advanceHours(12);
    t.f.tick();
    expect(penalties(t, id)).toHaveLength(0);
    const tagId = t.s.tasks.get(id).missedReasonTagId!;
    expect(t.s.penalty.getTag(tagId).name).toBe('Goal đang Paused');
  });

  scenario('[F-15] Penalty tắt', async () => {
    const t = createTestApp();
    t.f.settings({ penaltyEnabled: false });
    const id = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -1) });
    t.clock.advanceHours(12);
    t.f.tick();
    expect(penalties(t, id)).toHaveLength(0);
    const queue = await t.api.get('/api/v1/tasks?missed=true');
    expect(queue.body.map((x: { id: string }) => x.id)).toContain(id);
  });

  scenario('[F-15] Tắt Penalty không hồi tố', async () => {
    const t = createTestApp();
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ contribution: 100, estimated: 120, deadline: iso(t.ctx.nowIso(), -1) });
    t.clock.advanceHours(12);
    t.f.tick();
    expect(penalties(t, id).map((p) => p.spendable_delta)).toEqual([-5]);
    expect((await t.api.put('/api/v1/settings', { penaltyEnabled: false })).status).toBe(200);
    t.f.tick();
    expect(activePenalties(t, id).map((p) => p.spendable_delta)).toEqual([-5]);
    expect(t.f.xpTx('PENALTY_REVERSAL')).toHaveLength(0);
  });

  scenario('[F-15] Grace = 0', () => {
    const t = createTestApp();
    t.f.settings({ gracePeriodHours: 0 });
    const id = t.f.taskRaw({ contribution: 100, estimated: 60, deadline: iso(t.ctx.nowIso(), 1) });
    expect(t.s.tasks.get(id).expectedXp.nominalXp).toBe(5);
    t.f.balances(100, 100);
    t.clock.advanceHours(1); // đúng deadline → chưa Missed
    t.f.tick();
    expect(penalties(t, id)).toHaveLength(0);
    t.clock.advanceMinutes(1);
    expect(t.s.tasks.get(id).missed).toBe(true);
    t.f.tick();
    expect(penalties(t, id).map((p) => p.spendable_delta)).toEqual([-5]);
  });

  scenario('[F-15] Dời deadline', async () => {
    const t = createTestApp(); // 2026-11-06 10:00 Asia/Ho_Chi_Minh
    const id = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -1) });
    const res = await review(t, id, 'Bất khả kháng', 'RESCHEDULE', '2026-11-08T17:00:00+07:00');
    expect(res.status).toBe(200);
    expect(res.body.deadline).toBe('2026-11-08T10:00:00.000Z');
    expect(res.body.missed).toBe(false);
    const queue = await t.api.get('/api/v1/tasks?missed=true');
    expect(queue.body.map((x: { id: string }) => x.id)).not.toContain(id);
    t.clock.advanceHours(12); // Grace của deadline cũ đã hết
    t.f.tick();
    expect(penalties(t, id)).toHaveLength(0);
  });

  scenario('[F-15] Dời deadline về quá khứ', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -2) });
    const res = await review(t, id, 'Ước lượng sai', 'RESCHEDULE', '2026-11-06T09:00:00+07:00');
    expect(res.status).toBe(400);
    expect(t.s.tasks.get(id).missed).toBe(true);
  });

  scenario('[F-15] Bỏ lỡ lại sau khi dời', async () => {
    const t = createTestApp();
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ contribution: 100, estimated: 120, deadline: iso(t.ctx.nowIso(), -1) });
    t.clock.advanceHours(12);
    t.f.tick();
    const first = penalties(t, id);
    expect(first).toHaveLength(1);
    const deadline2 = iso(t.ctx.nowIso(), 5);
    expect((await review(t, id, 'Trì hoãn', 'RESCHEDULE', deadline2)).status).toBe(200); // đã bị phạt → không phạt thêm cho deadline cũ
    t.clock.advanceHours(5 + 12);
    t.f.tick();
    t.f.tick();
    const all = penalties(t, id);
    expect(all).toHaveLength(2);
    expect(t.s.ledger.isReversed(first[0]!.id)).toBe(false);
    expect(t.s.penalty.activePenaltyId(id, deadline2)).toBe(all[1]!.id);
  });

  scenario('[F-15] Đánh giá bù khi khởi động lại', () => {
    const t = createTestApp();
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -1) });
    t.f.tick(); // Hub đang chạy, chưa hết Grace
    expect(penalties(t, id)).toHaveLength(0);
    // Hub tắt; khởi động lại 2 ngày sau deadline + 24h
    const clock = new FixedClock(iso(t.ctx.nowIso(), 11 + 48));
    const restarted = buildApp(t.db, clock);
    restarted.ctx.scheduler.tick(restarted.ctx.nowIso());
    restarted.ctx.scheduler.tick(restarted.ctx.nowIso());
    expect(penalties(t, id)).toHaveLength(1);
  });

  scenario('[F-15] Đánh giá lặp', () => {
    const t = createTestApp();
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -13) });
    t.f.tick();
    t.f.tick();
    t.db.transaction(() => t.s.penalty.evaluateDue())();
    expect(penalties(t, id)).toHaveLength(1);
  });

  scenario('[F-15] Trừ 0 vẫn ghi đánh giá', () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -1) }); // Spendable = 0
    t.clock.advanceHours(12);
    t.f.tick();
    expect(t.f.xpTx('PENALTY')).toHaveLength(0);
    const act = t.f.activity().find((a) => a.type === 'TASK_PENALIZED')!;
    expect(JSON.parse(act.after_json!)).toMatchObject({ nominal: 5, applied: 0 });
    expect(act.message).toContain('thực trừ 0');
    expect(t.f.count('penalty_evaluations WHERE task_id = ?', id)).toBe(1);
  });
});
