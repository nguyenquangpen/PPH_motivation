import { describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers.js';

const status = async (t: ReturnType<typeof createTestApp>, id: string) => (await t.api.get(`/api/v1/goals/${id}`)).body.status as string;

describe('Overhaul 05 — Goal tự chuyển Đang thực hiện', () => {
  it('Bắt đầu Task của Goal NOT_STARTED → ACTIVE, ghi activity tự động', async () => {
    const t = createTestApp();
    const g = t.f.goal({ status: 'NOT_STARTED' });
    const task = t.f.task({ goalId: g });
    expect(await status(t, g)).toBe('NOT_STARTED');
    await t.api.post(`/api/v1/tasks/${task.id}/start`);
    expect(await status(t, g)).toBe('ACTIVE');
    const act = t.f.activity().filter((a) => a.type === 'GOAL_STATUS_CHANGED' && a.goal_id === g);
    expect(act).toHaveLength(1);
    expect(JSON.parse(act[0]!.after_json!)).toMatchObject({ status: 'ACTIVE', auto: true });
    expect(act[0]!.message).toContain('tự động');
  });

  it('Hoàn thành thẳng Task (không bắt đầu) cũng kích hoạt Goal', async () => {
    const t = createTestApp();
    const g = t.f.goal({ status: 'NOT_STARTED' });
    const task = t.f.task({ goalId: g, contribution: 0 });
    await t.api.post(`/api/v1/tasks/${task.id}/complete`);
    expect(await status(t, g)).toBe('ACTIVE');
  });

  it('Goal nhận Contribution (kể cả từ tích hợp, qua ledger) → ACTIVE', async () => {
    const t = createTestApp();
    const g = t.f.goal({ status: 'NOT_STARTED' });
    t.db.transaction(() => t.s.ledger.addContribution(g, null, 5))();
    expect(await status(t, g)).toBe('ACTIVE');
  });

  it.each(['PAUSED', 'ARCHIVED', 'COMPLETED'])('Goal %s không bao giờ tự đổi', async (st) => {
    const t = createTestApp();
    const g = t.f.goal({ status: st });
    const task = t.f.task({ goalId: g, contribution: 10 });
    await t.api.post(`/api/v1/tasks/${task.id}/start`);
    await t.api.post(`/api/v1/tasks/${task.id}/complete`);
    t.db.transaction(() => t.s.ledger.addContribution(g, null, 5))();
    expect(await status(t, g)).toBe(st);
  });

  it('Goal đã ACTIVE không ghi thêm activity đổi trạng thái', async () => {
    const t = createTestApp();
    const g = t.f.goal({ status: 'ACTIVE' });
    const task = t.f.task({ goalId: g });
    await t.api.post(`/api/v1/tasks/${task.id}/start`);
    expect(t.f.activity().filter((a) => a.type === 'GOAL_STATUS_CHANGED')).toHaveLength(0);
  });

  it('Migration một lần kích hoạt Goal đã có tiến độ nhưng còn NOT_STARTED', async () => {
    const t = createTestApp();
    const withContribution = t.f.goal({ title: 'A', status: 'NOT_STARTED' });
    const withStartedTask = t.f.goal({ title: 'B', status: 'NOT_STARTED' });
    const untouched = t.f.goal({ title: 'C', status: 'NOT_STARTED' });
    const paused = t.f.goal({ title: 'D', status: 'PAUSED' });
    t.db.prepare("INSERT INTO contribution_ledger (id, goal_id, task_id, type, amount, created_at) VALUES ('c1', ?, NULL, 'ADD', 5, ?)").run(withContribution, t.ctx.nowIso());
    t.f.taskRaw({ goalId: withStartedTask, status: 'IN_PROGRESS' });
    t.f.taskRaw({ goalId: paused, status: 'IN_PROGRESS' });
    // chạy lại đúng câu lệnh migration 005
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const sql = readFileSync(join(import.meta.dirname, '..', '..', 'src', 'migrations', '005_goal_auto_activation.sql'), 'utf8');
    t.db.exec(sql);
    expect(await status(t, withContribution)).toBe('ACTIVE');
    expect(await status(t, withStartedTask)).toBe('ACTIVE');
    expect(await status(t, untouched)).toBe('NOT_STARTED');
    expect(await status(t, paused)).toBe('PAUSED');
    expect(t.f.activity().filter((a) => a.type === 'GOAL_STATUS_CHANGED' && JSON.parse(a.after_json!).auto)).toHaveLength(2);
  });
});
