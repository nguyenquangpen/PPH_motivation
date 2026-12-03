import { describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers.js';

const body = (o: Record<string, unknown> = {}) => ({ title: 'Task', priority: 'MEDIUM', estimatedDuration: 60, ...o });
const general = async (t: ReturnType<typeof createTestApp>) =>
  (await t.api.get('/api/v1/goals')).body.find((g: any) => g.isSystem);

describe('Ticket 10 — Goal hệ thống "Việc chung"', () => {
  it('Task tạo không có Goal vào "Việc chung": ACTIVE, không target, không hạn, mức Thấp', async () => {
    const t = createTestApp();
    const r = await t.api.post('/api/v1/tasks', body());
    expect(r.status).toBe(201);
    const g = await general(t);
    expect(g).toMatchObject({ title: 'Việc chung', isSystem: true, status: 'ACTIVE', targetDate: null, startDate: null });
    expect(r.body.goalId).toBe(g.id);
  });

  it('Goal hệ thống chỉ tạo một lần', async () => {
    const t = createTestApp();
    await t.api.post('/api/v1/tasks', body());
    await t.api.post('/api/v1/tasks', body({ title: 'T2' }));
    t.db.transaction(() => t.s.goals.ensureGeneralGoal())();
    expect(t.f.count('goals WHERE is_system = 1')).toBe(1);
  });

  it('Nằm cuối danh sách Goal, kể cả khi Goal khác tạo sau', async () => {
    const t = createTestApp();
    await t.api.post('/api/v1/tasks', body());
    const mine = await t.api.post('/api/v1/goals', { title: 'Tiếng Nhật', categoryId: t.f.categoryId(), targetContribution: 500 });
    expect(mine.status).toBe(201);
    const list = (await t.api.get('/api/v1/goals')).body;
    expect(list.map((g: any) => g.title)).toEqual(['Tiếng Nhật', 'Việc chung']);
    expect(list[0].isSystem).toBe(false);
  });

  it('Không xóa, lưu trữ, hoàn thành, sửa, hay thêm Milestone được', async () => {
    const t = createTestApp();
    await t.api.post('/api/v1/tasks', body());
    const g = await general(t);
    expect((await t.api.del('/api/v1/goals/' + g.id)).status).toBe(422);
    expect((await t.api.patch('/api/v1/goals/' + g.id, { status: 'ARCHIVED' })).status).toBe(422);
    expect((await t.api.patch('/api/v1/goals/' + g.id, { title: 'Khác' })).status).toBe(422);
    expect((await t.api.post('/api/v1/goals/' + g.id + '/complete', { confirmBelow100: true })).status).toBe(422);
    const ms = await t.api.post('/api/v1/goals/' + g.id + '/milestones', { title: 'M', conditionType: 'LINKED_TASKS' });
    expect(ms.status).toBe(422);
    const after = await general(t);
    expect(after).toMatchObject({ title: 'Việc chung', status: 'ACTIVE' });
    expect(t.f.count('milestones')).toBe(0);
  });

  it('Thẻ không có thanh % (progress bằng 0, target 0) và hoàn thành Task vẫn chạy bình thường', async () => {
    const t = createTestApp();
    const task = await t.api.post('/api/v1/tasks', body());
    t.f.complete(task.body.id);
    const g = await general(t);
    expect(g.targetContribution).toBe(0);
    expect(g.progress.progressPercent).toBe(0);
    expect(g.progress.warnings).toEqual([]);
    const detail = await t.api.get('/api/v1/goals/' + g.id);
    expect(detail.status).toBe(200);
  });

  it('Sửa Task bỏ Goal (goalId null) hoặc Task cũ không Goal → gán "Việc chung"', async () => {
    const t = createTestApp();
    const mine = t.f.goal();
    const a = await t.api.post('/api/v1/tasks', body({ goalId: mine }));
    expect(a.body.goalId).toBe(mine);
    const u = await t.api.patch('/api/v1/tasks/' + a.body.id, { goalId: null });
    expect(u.body.goalId).toBe((await general(t)).id);
    const legacy = t.f.taskRaw({ goalId: null });
    const u2 = await t.api.patch('/api/v1/tasks/' + legacy, { title: 'Cũ' });
    expect(u2.body.goalId).toBe((await general(t)).id);
  });

  it('Startup chuyển các Task chưa có Goal vào "Việc chung" (không đụng Task đã xóa)', async () => {
    const t = createTestApp();
    const a = t.f.taskRaw({ goalId: null });
    const b = t.f.taskRaw({ goalId: null, status: 'COMPLETED' });
    const c = t.f.taskRaw({ goalId: null });
    t.db.prepare('UPDATE tasks SET deleted_at = ? WHERE id = ?').run(t.ctx.nowIso(), c);
    t.db.transaction(() => t.s.goals.adoptOrphanTasks())();
    const gid = (await general(t)).id;
    expect((await t.api.get('/api/v1/tasks/' + a)).body.goalId).toBe(gid);
    expect((await t.api.get('/api/v1/tasks/' + b)).body.goalId).toBe(gid);
    expect((t.db.prepare('SELECT goal_id FROM tasks WHERE id = ?').get(c) as any).goal_id).toBeNull();
    expect(t.f.count('goals WHERE is_system = 1')).toBe(1);
  });

  it('Không có Goal hệ thống cho tới khi cần (DB mới chưa có Task không Goal)', async () => {
    const t = createTestApp();
    expect(await general(t)).toBeUndefined();
  });
});
