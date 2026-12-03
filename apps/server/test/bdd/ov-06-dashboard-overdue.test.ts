import { describe, expect, it } from 'vitest';
import type { DashboardDto } from '@pph/shared';
import { createTestApp } from '../helpers.js';

const local = (s: string) => new Date(`${s}:00+07:00`).toISOString();

describe('Overhaul 06 — Tổng quan liệt kê Task quá hạn tách riêng', () => {
  it('today.overdue chứa Task mở đã quá hạn, tách khỏi danh sách đến hạn hôm nay', async () => {
    const t = createTestApp(); // 2026-11-06 10:00 +07:00
    const overdueOld = t.f.taskRaw({ title: 'Quá hạn hôm qua', deadline: local('2026-11-05T18:00') });
    const overdueToday = t.f.taskRaw({ title: 'Quá hạn sáng nay', deadline: local('2026-11-06T09:00') });
    const dueLater = t.f.task({ title: 'Đến hạn tối nay', deadline: local('2026-11-06T22:00') });
    const done = t.f.taskRaw({ title: 'Đã xong', deadline: local('2026-11-05T18:00'), status: 'COMPLETED' });
    const res = await t.api.get<DashboardDto>('/api/v1/dashboard');
    const d = res.body.today;
    expect(d.overdue.map((x) => x.id).sort()).toEqual([overdueOld, overdueToday].sort());
    expect(d.overdue.map((x) => x.id)).not.toContain(done);
    expect(d.tasks.map((x) => x.id)).toEqual([dueLater.id]);
    expect(d.dueToday).toBe(1);
    expect(d.missed).toBe(2);
  });
});
