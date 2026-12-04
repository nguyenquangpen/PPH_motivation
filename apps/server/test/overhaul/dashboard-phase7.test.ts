import { describe, expect, it } from 'vitest';
import type { DashboardDto } from '@pph/shared';
import { createTestApp, type TestApp } from '../helpers.js';

const local = (s: string) => new Date(`${s}:00+07:00`).toISOString();
const dash = async (t: TestApp) => (await t.api.get<DashboardDto>('/api/v1/dashboard')).body;
const session = (t: TestApp, taskId: string, start: string, end: string) =>
  t.api.post(`/api/v1/tasks/${taskId}/sessions`, { start: local(start), end: local(end) });

describe('Phase 7 dashboard — today.total', () => {
  it('counts done today + open due today + open overdue; excludes cancelled and future tasks', async () => {
    const t = createTestApp(); // 2026-11-06 10:00 +07:00
    const done = t.f.task({ title: 'Done', deadline: local('2026-11-06T22:00') });
    t.f.complete(done.id);
    t.f.task({ title: 'Open today', deadline: local('2026-11-06T22:00') });
    t.f.taskRaw({ title: 'Overdue', deadline: local('2026-11-05T18:00') });
    t.f.taskRaw({ title: 'Cancelled', deadline: local('2026-11-06T20:00'), status: 'CANCELLED' });
    t.f.task({ title: 'Tomorrow', deadline: local('2026-11-07T10:00') });
    const d = await dash(t);
    expect(d.today.completedToday).toBe(1);
    expect(d.today.total).toBe(3);
    expect(d.today.completed.map((x) => x.title)).toEqual(['Done']);
  });

  it('is 0 on an empty day', async () => {
    const t = createTestApp();
    expect((await dash(t)).today.total).toBe(0);
  });
});

describe('Phase 7 dashboard — upNext', () => {
  it('lists the next 5 sessions in time order, skipping past sessions and completed/cancelled Tasks', async () => {
    const t = createTestApp(); // 10:00 +07:00
    const a = t.f.task({ title: 'A' });
    const b = t.f.task({ title: 'B' });
    const gone = t.f.task({ title: 'Done task' });
    expect((await session(t, a.id, '2026-11-06T19:00', '2026-11-06T20:00')).status).toBe(201);
    expect((await session(t, b.id, '2026-11-06T12:00', '2026-11-06T13:00')).status).toBe(201);
    for (const day of ['07', '08', '09', '10']) await session(t, a.id, `2026-11-${day}T09:00`, `2026-11-${day}T10:00`);
    await session(t, gone.id, '2026-11-06T11:00', '2026-11-06T11:30');
    t.f.complete(gone.id);
    const d = await dash(t);
    expect(d.upNext).toHaveLength(5);
    expect(d.upNext.every((i) => i.kind === 'SESSION')).toBe(true);
    expect(d.upNext.map((i) => i.title).slice(0, 2)).toEqual(['B', 'A']);
    expect(d.upNext.map((i) => i.start)).toEqual([...d.upNext.map((i) => i.start)].sort());
    expect(d.upNext.map((i) => i.title)).not.toContain('Done task');
  });

  it('fills with the next open deadlines when fewer than 5 sessions, one entry per Task, never cancelled or completed', async () => {
    const t = createTestApp();
    const withSession = t.f.task({ title: 'Has session', deadline: local('2026-11-06T23:00') });
    await session(t, withSession.id, '2026-11-06T19:00', '2026-11-06T20:00');
    t.f.task({ title: 'Later', deadline: local('2026-11-09T10:00') });
    t.f.task({ title: 'Sooner', deadline: local('2026-11-07T10:00') });
    t.f.taskRaw({ title: 'Cancelled', deadline: local('2026-11-08T10:00'), status: 'CANCELLED' });
    t.f.taskRaw({ title: 'Past deadline', deadline: local('2026-11-05T10:00') });
    const d = await dash(t);
    expect(d.upNext.map((i) => [i.kind, i.title])).toEqual([
      ['SESSION', 'Has session'], ['DEADLINE', 'Has session'.replace('Has session', 'Sooner')], ['DEADLINE', 'Later'],
    ].map(([k, n]) => [k, n]));
    expect(d.upNext[1]!.end).toBeNull();
  });
});

describe('Phase 7 dashboard — recent XP source title', () => {
  it('carries the title of the Task / Goal behind each transaction', async () => {
    const t = createTestApp();
    const task = t.f.task({ title: 'Write report' });
    t.f.complete(task.id);
    const goal = t.f.goal({ title: 'Learn Japanese' });
    t.f.xp('GOAL_REWARD', 100, 'GOAL', goal);
    t.f.xp('POOL_REWARD', 5, 'POOL', null);
    const recent = (await dash(t)).reward.recent;
    expect(recent.find((x) => x.sourceType === 'GOAL')!.sourceTitle).toBe('Learn Japanese');
    expect(recent.find((x) => x.sourceType === 'TASK')!.sourceTitle).toBe('Write report');
    expect(recent.find((x) => x.sourceType === 'POOL')!.sourceTitle).toBeNull();
  });
});
