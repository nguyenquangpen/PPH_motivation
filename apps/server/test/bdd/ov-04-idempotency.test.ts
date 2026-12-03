import { describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers.js';

const task = { title: 'Task A', priority: 'MEDIUM', contribution: 100, estimatedDuration: 60 };

describe('Overhaul 04 — idempotency cho mọi API tạo mới', () => {
  it('Task: cùng key + cùng request → trả về Task gốc, không tạo mới', async () => {
    const t = createTestApp();
    const a = await t.api.post('/api/v1/tasks', task, 'plan-w49-task-1');
    const b = await t.api.post('/api/v1/tasks', task, 'plan-w49-task-1');
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);
    expect(t.f.count('tasks')).toBe(1);
  });

  it('Phiên làm việc: tạo hai lần cùng key chỉ ra một phiên', async () => {
    const t = createTestApp();
    const tk = t.f.task();
    const body = { start: '2026-11-07T02:00:00.000Z', end: '2026-11-07T03:00:00.000Z' };
    const a = await t.api.post(`/api/v1/tasks/${tk.id}/sessions`, body, 'plan-w49-sess-1');
    const b = await t.api.post(`/api/v1/tasks/${tk.id}/sessions`, body, 'plan-w49-sess-1');
    expect(a.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);
    expect(t.f.count('task_sessions')).toBe(1);
  });

  it.each([
    ['goal', '/api/v1/goals', () => ({ title: 'G', categoryId: undefined as unknown, targetContribution: 100 }), 'goals'],
    ['shop item', '/api/v1/shop/items', () => ({ name: 'Item', priceXp: 100 }), 'reward_items'],
    ['reason tag', '/api/v1/missed-reasons', () => ({ name: 'Lý do X', exempt: false }), 'missed_reason_tags'],
    ['integration app', '/api/v1/integrations/apps', () => ({ name: 'App X', appId: 'app-x' }), 'integration_apps'],
  ])('%s: cùng key không tạo trùng', async (_n, url, mk, table) => {
    const t = createTestApp();
    const body: any = mk();
    if ('categoryId' in body) body.categoryId = t.f.categoryId();
    const before = t.f.count(table);
    const a = await t.api.post(url, body, 'k-' + table);
    const b = await t.api.post(url, body, 'k-' + table);
    expect(a.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);
    expect(t.f.count(table)).toBe(before + 1);
  });

  it('Category và Milestone: cùng key không tạo trùng', async () => {
    const t = createTestApp();
    const c1 = await t.api.post('/api/v1/categories', { name: 'Cat X' }, 'k-cat');
    const c2 = await t.api.post('/api/v1/categories', { name: 'Cat X' }, 'k-cat');
    expect(c2.status).toBe(201);
    expect(c2.body.id).toBe(c1.body.id);
    const g = t.f.goal();
    const m = { title: 'M1', conditionType: 'CONTRIBUTION_THRESHOLD', threshold: 10 };
    const m1 = await t.api.post(`/api/v1/goals/${g}/milestones`, m, 'k-ms');
    const m2 = await t.api.post(`/api/v1/goals/${g}/milestones`, m, 'k-ms');
    expect(m1.status).toBe(201);
    expect(m2.body.id).toBe(m1.body.id);
  });

  it('Cùng key nhưng khác body → 422 IDEMPOTENCY_KEY_REUSED', async () => {
    const t = createTestApp();
    await t.api.post('/api/v1/tasks', task, 'k-reuse');
    const r = await t.api.post('/api/v1/tasks', { ...task, title: 'Khác' }, 'k-reuse');
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(t.f.count('tasks')).toBe(1);
  });

  it('Cùng key nhưng khác route → 422 IDEMPOTENCY_KEY_REUSED', async () => {
    const t = createTestApp();
    await t.api.post('/api/v1/tasks', task, 'k-route');
    const r = await t.api.post('/api/v1/shop/items', { name: 'I', priceXp: 100 }, 'k-route');
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('Cùng key nhưng khác method → 422 IDEMPOTENCY_KEY_REUSED', async () => {
    const t = createTestApp();
    const a = await t.api.post('/api/v1/tasks', task, 'k-method');
    const r = await t.api.del(`/api/v1/tasks/${a.body.id}`, 'k-method');
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('Tạo API key tích hợp không lưu response (chứa key dạng rõ)', async () => {
    const t = createTestApp();
    const app = await t.api.post('/api/v1/integrations/apps', { name: 'Japanese', appId: 'japanese-app' });
    const k = await t.api.post(`/api/v1/integrations/apps/${app.body.id}/keys`, { name: 'Key 1' }, 'k-apikey');
    expect(k.status).toBe(201);
    const plain = JSON.stringify(k.body);
    const rows = t.db.prepare('SELECT response FROM operations').all() as { response: string }[];
    const secretField = Object.values(k.body).find((v) => typeof v === 'string' && (v as string).length >= 20) as string | undefined;
    expect(secretField).toBeDefined();
    expect(plain).toContain(secretField!);
    for (const r of rows) expect(r.response).not.toContain(secretField!);
  });

  it('Job xóa bản ghi idempotency cũ hơn 30 ngày', async () => {
    const t = createTestApp('2026-11-06T03:00:00.000Z');
    await t.api.post('/api/v1/tasks', task, 'k-old');
    t.db.prepare("UPDATE operations SET created_at = '2026-09-01T00:00:00.000Z' WHERE key = 'k-old'").run();
    await t.api.post('/api/v1/tasks', { ...task, title: 'Mới' }, 'k-new');
    t.f.tick();
    expect(t.f.count("operations WHERE key = 'k-old'")).toBe(0);
    expect(t.f.count("operations WHERE key = 'k-new'")).toBe(1);
  });
});
