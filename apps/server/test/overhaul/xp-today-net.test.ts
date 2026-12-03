import { describe, expect, it } from 'vitest';
import type { XpSummaryDto } from '@pph/shared';
import { createTestApp } from '../helpers.js';

// "XP hôm nay" phải là XP kiếm được ròng: hoàn tác hoặc điều chỉnh Task không được làm số này lớn hơn thực tế.
const xpToday = async (t: ReturnType<typeof createTestApp>) => (await t.api.get<XpSummaryDto>('/api/v1/xp/summary')).body.xpToday;

describe('XP hôm nay (ròng)', () => {
  it('hoàn tác một Task đã hoàn thành đưa XP hôm nay về 0', async () => {
    const t = createTestApp();
    const task = t.f.task();
    t.f.complete(task.id);
    expect(await xpToday(t)).toBeGreaterThan(0);
    const res = await t.api.post(`/api/v1/tasks/${task.id}/undo`);
    expect(res.status).toBe(200);
    expect(await xpToday(t)).toBe(0);
  });

  it('phạt không trừ vào XP hôm nay (giữ hành vi cũ: chỉ đếm XP kiếm được)', async () => {
    const t = createTestApp();
    t.f.xp('TASK_REWARD', 200);
    t.f.xp('PENALTY', 50);
    expect(await xpToday(t)).toBe(200);
  });
});
