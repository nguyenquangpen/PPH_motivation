import { describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers.js';

/** Gọi thẳng app.inject: KHÔNG tự thêm X-PPH-Client, để kiểm tra đúng hành vi hardening. */
const raw = (t: ReturnType<typeof createTestApp>, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS', url: string, headers: Record<string, string> = {}, payload?: unknown) =>
  t.app.inject({ method, url, headers, payload: payload as any });

const task = { title: 'Task A', priority: 'MEDIUM', contribution: 100, estimatedDuration: 60 };

describe('Overhaul 08 — API local chỉ nhận host loopback và header X-PPH-Client', () => {
  it.each(['127.0.0.1:4317', 'localhost:4317', 'localhost', '[::1]:4317', 'LOCALHOST:5173', '127.0.0.1:1'])('Host %s được chấp nhận (bỏ qua port)', async (host) => {
    const t = createTestApp();
    const r = await raw(t, 'GET', '/api/v1/health', { host });
    expect(r.statusCode).toBe(200);
  });

  it.each(['evil.example.com', 'evil.example.com:4317', '127.0.0.1.evil.com', 'localhost.evil.com:4317', '192.168.1.5:4317', '0.0.0.0:4317'])(
    'Host "%s" bị từ chối 403 (DNS rebinding)', async (host) => {
      const t = createTestApp();
      const r = await raw(t, 'GET', '/api/v1/health', { host });
      expect(r.statusCode).toBe(403);
      expect(r.json().error.code).toBe('FORBIDDEN');
    });

  it('Host lạ bị từ chối cả với route không phải API', async () => {
    const t = createTestApp();
    const r = await raw(t, 'GET', '/', { host: 'evil.example.com' });
    expect(r.statusCode).toBe(403);
  });

  it.each([
    ['POST', '/api/v1/tasks', task],
    ['PUT', '/api/v1/settings', {}],
    ['PATCH', '/api/v1/tasks/nope', { title: 'x' }],
    ['DELETE', '/api/v1/tasks/nope', undefined],
  ] as const)('%s thiếu X-PPH-Client → 403', async (method, url, body) => {
    const t = createTestApp();
    const r = await raw(t, method, url, { host: '127.0.0.1:4317' }, body);
    expect(r.statusCode).toBe(403);
    expect(r.json().error.code).toBe('FORBIDDEN');
  });

  it('Header rỗng cũng bị từ chối; có giá trị bất kỳ thì được qua', async () => {
    const t = createTestApp();
    const empty = await raw(t, 'POST', '/api/v1/tasks', { 'x-pph-client': '', 'content-type': 'application/json' }, task);
    expect(empty.statusCode).toBe(403);
    const ok = await raw(t, 'POST', '/api/v1/tasks', { 'x-pph-client': 'whatever', 'content-type': 'application/json' }, task);
    expect(ok.statusCode).toBe(201);
  });

  it('GET không cần X-PPH-Client', async () => {
    const t = createTestApp();
    const r = await raw(t, 'GET', '/api/v1/tasks');
    expect(r.statusCode).toBe(200);
  });

  it('Endpoint ingest tích hợp được miễn header (dùng API key)', async () => {
    const t = createTestApp();
    const r = await raw(t, 'POST', '/api/v1/integrations/events', { 'content-type': 'application/json' }, {});
    // không phải 403 do thiếu header: bị chặn tiếp theo bởi xác thực API key
    expect(r.statusCode).not.toBe(403);
    expect([400, 401]).toContain(r.statusCode);
  });

  it('Không có CORS header nới lỏng, preflight không được cho phép', async () => {
    const t = createTestApp();
    const get = await raw(t, 'GET', '/api/v1/health', { origin: 'https://evil.example.com' });
    expect(get.headers['access-control-allow-origin']).toBeUndefined();
    const pre = await raw(t, 'OPTIONS', '/api/v1/tasks', {
      origin: 'https://evil.example.com', 'access-control-request-method': 'POST', 'access-control-request-headers': 'x-pph-client',
    });
    expect(pre.headers['access-control-allow-origin']).toBeUndefined();
    expect(pre.headers['access-control-allow-headers']).toBeUndefined();
  });
});
