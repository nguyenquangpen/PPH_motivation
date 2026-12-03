import { describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers.js';

const level = (t: TestApp, goalId: string, l: 'HIGH' | 'NORMAL' | 'LOW') => t.db.prepare('UPDATE goals SET xp_level = ? WHERE id = ?').run(l, goalId);
const future = (t: TestApp, days: number) => new Date(new Date(t.ctx.nowIso()).getTime() + days * 86_400_000).toISOString();
const rewards = (t: TestApp, id: string) => t.f.xpTx().filter((x: any) => x.source_id === id);
const net = (t: TestApp, id: string) => rewards(t, id).reduce((s: number, x: any) => s + x.lifetime_delta, 0);

describe('Ticket 17 — sửa trực tiếp Task đã hoàn thành', () => {
  it('đổi Goal: đảo XP/Contribution cũ, ghi mới theo mức Goal mới, giữ completed_at; lý do nêu tên Task', async () => {
    const t = createTestApp();
    const a = t.f.goal(); const b = t.f.goal({ title: 'Goal B' });
    level(t, a, 'NORMAL'); level(t, b, 'HIGH');
    const task = t.f.task({ title: 'Viết báo cáo', goalId: a, contribution: 100 });
    t.f.complete(task.id);
    const completedAt = t.s.tasks.get(task.id).completedAt;
    expect(net(t, task.id)).toBe(10);
    const res = await t.api.patch(`/api/v1/tasks/${task.id}`, { goalId: b });
    expect(res.status).toBe(200);
    expect(res.body.completedAt).toBe(completedAt);
    expect(res.body.xpReceived).toBe(15);
    expect(net(t, task.id)).toBe(15);
    const txs = rewards(t, task.id) as any[];
    expect(txs.map((x) => x.type)).toEqual(['TASK_REWARD', 'REWARD_REVERSAL', 'TASK_REWARD']);
    for (const x of txs.slice(1)) expect(x.reason).toContain('Viết báo cáo');
    expect(t.s.goals.progress(a).completedContribution).toBe(0);
    expect(t.s.goals.progress(b).completedContribution).toBe(100);
  });

  it('đổi ưu tiên: XP và Contribution tính lại theo công thức v2', async () => {
    const t = createTestApp();
    const g = t.f.goal(); level(t, g, 'NORMAL');
    const task = t.f.task({ goalId: g, deadline: future(t, 3) });
    t.f.complete(task.id);
    expect(net(t, task.id)).toBe(10);
    const res = await t.api.patch(`/api/v1/tasks/${task.id}`, { priority: 'HIGH' });
    expect(res.status).toBe(200);
    expect(net(t, task.id)).toBe(20);
  });

  it('giá trị không đổi → không phát sinh bút toán', async () => {
    const t = createTestApp();
    const g = t.f.goal();
    const task = t.f.task({ goalId: g });
    t.f.complete(task.id);
    const before = t.f.xpTx().length;
    const res = await t.api.patch(`/api/v1/tasks/${task.id}`, { goalId: g, priority: 'MEDIUM', estimatedDuration: 60, milestoneIds: [] });
    expect(res.status).toBe(200);
    expect(t.f.xpTx()).toHaveLength(before);
    expect(t.db.prepare("SELECT COUNT(*) c FROM activity_log WHERE type = 'TASK_ADJUSTED'").get()).toEqual({ c: 0 });
  });

  it('đổi thời lượng không đụng tới XP', async () => {
    const t = createTestApp();
    const task = t.f.task({ goalId: t.f.goal() });
    t.f.complete(task.id);
    const before = t.f.xpTx().length;
    const res = await t.api.patch(`/api/v1/tasks/${task.id}`, { estimatedDuration: 200, actualDuration: 90 });
    expect(res.status).toBe(200);
    expect(res.body.estimatedDuration).toBe(200);
    expect(res.body.actualDuration).toBe(90);
    expect(t.f.xpTx()).toHaveLength(before);
  });

  it('chuyển Goal: Milestone Goal cũ mở lại và đảo thưởng, Milestone Goal mới đạt và nhận thưởng', async () => {
    const t = createTestApp();
    const a = t.f.goal(); const b = t.f.goal({ title: 'Goal B' });
    const ma = t.f.milestone(a, { threshold: 100, rewardXp: 300 });
    const mb = t.f.milestone(b, { threshold: 100, rewardXp: 200 });
    const task = t.f.task({ goalId: a, contribution: 100 });
    t.f.complete(task.id);
    const st = (id: string) => (t.db.prepare('SELECT status FROM milestones WHERE id = ?').get(id) as any).status;
    expect(st(ma)).toBe('COMPLETED');
    expect(st(mb)).toBe('PENDING');
    const res = await t.api.patch(`/api/v1/tasks/${task.id}`, { goalId: b });
    expect(res.status).toBe(200);
    expect(st(ma)).toBe('PENDING');
    expect(st(mb)).toBe('COMPLETED');
    const bySrc = (id: string) => (t.f.xpTx() as any[]).filter((x) => x.source_id === id).reduce((s, x) => s + x.lifetime_delta, 0);
    expect(bySrc(ma)).toBe(0);
    expect(bySrc(mb)).toBe(200);
  });

  it('hồi quy: hoàn thành trước hạn → qua deadline + Grace → điều chỉnh → scheduler: không phạt, Streak và completed_at như cũ', async () => {
    const t = createTestApp();
    t.f.balances(100, 100);
    const a = t.f.goal(); const b = t.f.goal({ title: 'Goal B' });
    level(t, b, 'HIGH');
    const deadline = new Date(new Date(t.ctx.nowIso()).getTime() + 2 * 3600_000).toISOString();
    const task = t.f.task({ goalId: a, deadline });
    t.f.complete(task.id);
    const completedAt = t.s.tasks.get(task.id).completedAt;
    t.clock.set(new Date(new Date(deadline).getTime() + 40 * 3600_000).toISOString()); // > deadline + Grace 12h
    const streakBefore = JSON.stringify(t.s.streak.get().calendar.filter((d) => d.state === 'ACTIVE'));
    const res = await t.api.patch(`/api/v1/tasks/${task.id}`, { goalId: b, priority: 'HIGH' });
    expect(res.status).toBe(200);
    t.f.tick();
    expect(t.f.xpTx('PENALTY')).toHaveLength(0);
    expect(t.s.tasks.get(task.id).completedAt).toBe(completedAt);
    expect(JSON.stringify(t.s.streak.get().calendar.filter((d) => d.state === 'ACTIVE'))).toBe(streakBefore);
  });
});
