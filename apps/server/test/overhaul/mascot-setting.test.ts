import { expect, it } from 'vitest';
import { createTestApp } from '../helpers.js';

it('mascotEnabled mặc định bật, đổi được qua API và được nhớ', async () => {
  const t = createTestApp();
  expect((await t.api.get('/api/v1/settings')).body.mascotEnabled).toBe(true);
  const r = await t.api.put('/api/v1/settings', { mascotEnabled: false });
  expect(r.status).toBe(200);
  expect((await t.api.get('/api/v1/settings')).body.mascotEnabled).toBe(false);
  expect((await t.api.put('/api/v1/settings', { mascotEnabled: 'x' })).status).toBe(400);
});
