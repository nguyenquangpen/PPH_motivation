import { describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers.js';

const PAST = '2026-11-05T10:00:00.000Z';

describe('Overhaul 03 — sửa Task quá hạn/đã xong không báo lỗi deadline', () => {
  it('Task quá hạn: sửa tiêu đề kèm deadline cũ được chấp nhận, không phát deadline_changed', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ deadline: PAST });
    const seen: unknown[] = [];
    t.ctx.events.on('task.deadline_changed', (p) => seen.push(p));
    const res = await t.api.patch(`/api/v1/tasks/${id}`, { title: 'Tên mới', deadline: PAST });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Tên mới');
    expect(res.body.deadline).toBe(PAST);
    expect(seen).toHaveLength(0);
  });

  it('Task đã xong: sửa tiêu đề kèm deadline cũ (đã qua) được chấp nhận', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ deadline: PAST, status: 'COMPLETED' });
    const res = await t.api.patch(`/api/v1/tasks/${id}`, { title: 'Sửa sau khi xong', deadline: PAST });
    expect(res.status).toBe(200);
  });

  it('Đổi sang deadline trong quá khứ vẫn bị từ chối, lỗi nêu trường deadline', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ deadline: PAST });
    const res = await t.api.patch(`/api/v1/tasks/${id}`, { deadline: '2026-11-04T10:00:00.000Z' });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain('deadline');
  });
});
