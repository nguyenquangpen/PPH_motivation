import { describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers.js';

const HOUR = 3600_000;
const iso = (base: string, hours: number) => new Date(new Date(base).getTime() + hours * HOUR).toISOString();
const pen = (t: TestApp, id: string) => t.f.xpTx('PENALTY').filter((p) => p.source_id === id);
const review = (t: TestApp, id: string, tag: string, action: string, newDeadline?: string) =>
  t.api.post(`/api/v1/tasks/${id}/missed-review`, { reasonTagId: t.f.tagId(tag), action, newDeadline });
/** Task Missed (quá deadline `hoursAgo` giờ), Goal Cao → XP danh nghĩa 15, người dùng có sẵn 100 XP. */
const missed = (t: TestApp, hoursAgo: number) => {
  t.f.balances(100, 100);
  const g = t.f.goal();
  t.db.prepare("UPDATE goals SET xp_level = 'HIGH' WHERE id = ?").run(g);
  return t.f.taskRaw({ goalId: g, deadline: iso(t.ctx.nowIso(), -hoursAgo) });
};

describe('Ticket 15 — đổi deadline Task quá hạn phải qua Missed Review (D5)', () => {
  it('PATCH đổi hoặc xóa deadline Task Missed → 422 REASON_REQUIRED', async () => {
    const t = createTestApp();
    const id = missed(t, 1);
    const future = await t.api.patch(`/api/v1/tasks/${id}`, { deadline: iso(t.ctx.nowIso(), 48) });
    expect(future.status).toBe(422);
    expect(future.body.error.code).toBe('REASON_REQUIRED');
    const clear = await t.api.patch(`/api/v1/tasks/${id}`, { deadline: null });
    expect(clear.status).toBe(422);
    expect(clear.body.error.code).toBe('REASON_REQUIRED');
    expect(t.s.tasks.get(id).deadline).toBe(iso(t.ctx.nowIso(), -1));
  });

  it('sửa trường khác hoặc gửi lại đúng deadline cũ vẫn được; Task chưa quá hạn đổi deadline tự do', async () => {
    const t = createTestApp();
    const id = missed(t, 1);
    const same = await t.api.patch(`/api/v1/tasks/${id}`, { title: 'Đổi tên', deadline: iso(t.ctx.nowIso(), -1) });
    expect(same.status).toBe(200);
    const ok = t.f.task({ deadline: iso(t.ctx.nowIso(), 5) });
    expect((await t.api.patch(`/api/v1/tasks/${ok.id}`, { deadline: iso(t.ctx.nowIso(), 9) })).status).toBe(200);
  });

  it('qua Missed Review thì dời được', async () => {
    const t = createTestApp();
    const id = missed(t, 1);
    const r = await review(t, id, 'Bất khả kháng', 'RESCHEDULE', iso(t.ctx.nowIso(), 48));
    expect(r.status).toBe(200);
    expect(r.body.missed).toBe(false);
  });
});

describe('Ticket 15 — chốt phạt ngay khi dời/hủy (D6)', () => {
  it('RESCHEDULE với lý do không miễn: phạt ngay, không đợi Grace; không phạt lặp khi Grace cũ hết', async () => {
    const t = createTestApp();
    const id = missed(t, 1); // còn trong Grace 12h
    expect((await review(t, id, 'Trì hoãn', 'RESCHEDULE', iso(t.ctx.nowIso(), 48))).status).toBe(200);
    expect(pen(t, id).map((p) => [p.lifetime_delta, p.spendable_delta])).toEqual([[-15, -15]]);
    t.clock.advanceHours(24);
    t.f.tick();
    expect(pen(t, id)).toHaveLength(1);
    // quá hạn lần mới → bị đánh giá cho deadline mới
    t.clock.advanceHours(48);
    t.f.tick();
    expect(pen(t, id)).toHaveLength(2);
  });

  it('RESCHEDULE với lý do miễn: không phạt, cả khi Grace cũ hết', async () => {
    const t = createTestApp();
    const id = missed(t, 1);
    expect((await review(t, id, 'Bất khả kháng', 'RESCHEDULE', iso(t.ctx.nowIso(), 48))).status).toBe(200);
    t.clock.advanceHours(24);
    t.f.tick();
    expect(pen(t, id)).toHaveLength(0);
  });

  it('CANCEL: lý do không miễn → phạt ngay; lý do miễn → không phạt', async () => {
    const t = createTestApp();
    const a = missed(t, 1);
    const b = t.f.taskRaw({ deadline: iso(t.ctx.nowIso(), -1) });
    expect((await t.api.post(`/api/v1/tasks/${a}/cancel`, { reasonTagId: t.f.tagId('Trì hoãn') })).status).toBe(200);
    expect((await t.api.post(`/api/v1/tasks/${b}/cancel`, { reasonTagId: t.f.tagId('Bất khả kháng') })).status).toBe(200);
    expect(pen(t, a)).toHaveLength(1);
    expect(pen(t, b)).toHaveLength(0);
  });

  it('KEEP chờ hết Grace mới phạt', async () => {
    const t = createTestApp();
    const id = missed(t, 1);
    expect((await review(t, id, 'Trì hoãn', 'KEEP')).status).toBe(200);
    expect(pen(t, id)).toHaveLength(0);
    t.clock.advanceHours(10);
    t.f.tick();
    expect(pen(t, id)).toHaveLength(0);
    t.clock.advanceHours(1);
    t.f.tick();
    expect(pen(t, id)).toHaveLength(1);
  });

  it('hoàn thành trong Grace không bị phạt', async () => {
    const t = createTestApp();
    const id = missed(t, 1);
    await t.api.post(`/api/v1/tasks/${id}/complete`);
    t.clock.advanceHours(24);
    t.f.tick();
    expect(pen(t, id)).toHaveLength(0);
  });

  it('RESCHEDULE khi Task đã bị phạt: không phạt lần hai', async () => {
    const t = createTestApp();
    const id = missed(t, 13); // quá Grace
    t.f.tick();
    expect(pen(t, id)).toHaveLength(1);
    await review(t, id, 'Trì hoãn', 'RESCHEDULE', iso(t.ctx.nowIso(), 48));
    expect(pen(t, id)).toHaveLength(1);
  });
});

describe('Ticket 15 — bỏ tự miễn phạt "lịch không khả thi" (D7)', () => {
  it('Task Missed có phiên không khả thi vẫn bị phạt và không tự gán tag; chọn tay tag đó vẫn miễn', async () => {
    const t = createTestApp('2026-11-09T01:00:00.000Z');
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ estimated: 120, deadline: '2026-11-08T00:00:00.000Z' });
    t.db.transaction(() => t.s.sessions.create(id, { start: '2026-11-07T09:00:00+07:00', end: '2026-11-07T09:30:00+07:00' }))();
    expect(t.s.scheduling.isInfeasible(id)).toBe(true);
    t.f.tick();
    expect(pen(t, id)).toHaveLength(1);
    expect(t.s.tasks.get(id).missedReasonTagId).toBeNull();
    // chọn tay → hoàn phạt
    expect((await review(t, id, 'Lịch quá tải/Assistant đề xuất sai', 'KEEP')).status).toBe(200);
    expect(t.f.xpTx('PENALTY_REVERSAL')).toHaveLength(1);
  });
});
