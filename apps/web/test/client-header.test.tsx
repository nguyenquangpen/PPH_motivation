import { describe, expect, it } from 'vitest';
import { request } from '../src/api/client';
import { mockFetch } from './helpers';

describe('API client (ticket 08)', () => {
  it('luôn gửi header X-PPH-Client, cho cả GET và ghi', async () => {
    const calls = mockFetch((c) => ({ body: { ok: true, url: c.url } }));
    await request('/health');
    await request('/tasks', { method: 'POST', body: { title: 'x' } });
    await request('/tasks/1', { method: 'DELETE' });
    expect(calls).toHaveLength(3);
    for (const c of calls) expect(c.headers['X-PPH-Client']).toBe('pph-web');
  });
});
