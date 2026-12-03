import { describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers.js';

const goalBody = (t: ReturnType<typeof createTestApp>, o: Record<string, unknown> = {}) =>
  ({ title: 'Tiếng Nhật', categoryId: t.f.categoryId('Education'), targetContribution: 1000, ...o });

describe('Ticket 11 — mức XP của Goal', () => {
  it('Mặc định NORMAL', async () => {
    const t = createTestApp();
    const r = await t.api.post('/api/v1/goals', goalBody(t));
    expect(r.status).toBe(201);
    expect(r.body.xpLevel).toBe('NORMAL');
    expect((await t.api.get('/api/v1/goals/' + r.body.id)).body.xpLevel).toBe('NORMAL');
  });

  it('Đặt được khi tạo và sửa được; giá trị lạ bị từ chối', async () => {
    const t = createTestApp();
    const r = await t.api.post('/api/v1/goals', goalBody(t, { xpLevel: 'HIGH' }));
    expect(r.body.xpLevel).toBe('HIGH');
    const u = await t.api.patch('/api/v1/goals/' + r.body.id, { xpLevel: 'LOW' });
    expect(u.status).toBe(200);
    expect(u.body.xpLevel).toBe('LOW');
    expect((await t.api.patch('/api/v1/goals/' + r.body.id, { xpLevel: 'ULTRA' })).status).toBe(400);
    expect((await t.api.post('/api/v1/goals', goalBody(t, { xpLevel: 'ULTRA' }))).status).toBe(400);
  });

  it('Goal có sẵn từ trước (insert không chỉ định) là NORMAL', async () => {
    const t = createTestApp();
    const id = t.f.goal();
    expect((await t.api.get('/api/v1/goals/' + id)).body.xpLevel).toBe('NORMAL');
  });

  it('"Việc chung" cố định LOW và không đổi được', async () => {
    const t = createTestApp();
    await t.api.post('/api/v1/tasks', { title: 'T', priority: 'LOW', estimatedDuration: 30 });
    const g = (await t.api.get('/api/v1/goals')).body.find((x: any) => x.isSystem);
    expect(g.xpLevel).toBe('LOW');
    expect((await t.api.patch('/api/v1/goals/' + g.id, { xpLevel: 'HIGH' })).status).toBe(422);
    expect((await t.api.get('/api/v1/goals/' + g.id)).body.xpLevel).toBe('LOW');
  });

  it('Activity ghi lại khi đổi mức; không ghi khi giữ nguyên', async () => {
    const t = createTestApp();
    const r = await t.api.post('/api/v1/goals', goalBody(t));
    await t.api.patch('/api/v1/goals/' + r.body.id, { xpLevel: 'HIGH' });
    const rows = t.f.activity().filter((a) => a.type === 'GOAL_UPDATED' && a.goal_id === r.body.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.message).toContain('Cao');
    expect(JSON.parse(rows[0]!.before_json!)).toEqual({ xpLevel: 'NORMAL' });
    expect(JSON.parse(rows[0]!.after_json!)).toEqual({ xpLevel: 'HIGH' });
    await t.api.patch('/api/v1/goals/' + r.body.id, { xpLevel: 'HIGH', title: 'Tiếng Nhật N3' });
    expect(t.f.activity().filter((a) => a.message.includes('Mức XP'))).toHaveLength(1);
  });
});
