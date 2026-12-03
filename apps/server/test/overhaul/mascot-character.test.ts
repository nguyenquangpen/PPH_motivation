import { expect, it } from 'vitest';
import { createTestApp } from '../helpers.js';

// Ticket 26 — chọn nhân vật và đặt tên
it('mặc định là Cáo tên "Sócc"; đổi con và tên được lưu', async () => {
  const t = createTestApp();
  const s = (await t.api.get('/api/v1/settings')).body;
  expect(s.mascotAnimal).toBe('fox');
  expect(s.mascotName).toBe('Sócc');
  const r = await t.api.put('/api/v1/settings', { mascotAnimal: 'black_grouse', mascotName: '  Gà Gô  ' });
  expect(r.status).toBe(200);
  const after = (await t.api.get('/api/v1/settings')).body;
  expect(after.mascotAnimal).toBe('black_grouse');
  expect(after.mascotName).toBe('Gà Gô');
});

it('từ chối con vật lạ và tên rỗng/quá dài', async () => {
  const t = createTestApp();
  expect((await t.api.put('/api/v1/settings', { mascotAnimal: 'dragon' })).status).toBe(400);
  expect((await t.api.put('/api/v1/settings', { mascotName: '   ' })).status).toBe(400);
  expect((await t.api.put('/api/v1/settings', { mascotName: 'x'.repeat(21) })).status).toBe(400);
});
