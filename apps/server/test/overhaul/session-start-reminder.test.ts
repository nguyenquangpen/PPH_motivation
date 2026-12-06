import { describe, expect, it } from 'vitest';
import type { NotificationListDto } from '@pph/shared';
import { createTestApp, type TestApp } from '../helpers.js';
import { addSession, moveSession } from '../bdd/calendar-setup.js';

// Ticket 18 — chỉ nhắc khi đến giờ phiên làm việc (Phase 6, seam A). Đồng hồ cố định, DB in-memory.
const local = (s: string) => new Date(`${s}:00+07:00`).toISOString();
const ofType = (t: TestApp, type: string) =>
  (t.db.prepare('SELECT * FROM notifications WHERE type = ? ORDER BY rowid').all(type) as { title: string; body: string | null; silent: number; object_id: string }[]);

describe('Ticket 18 — SESSION_START', () => {
  it('báo đúng một lần khi đến giờ bắt đầu, không báo trước giờ', async () => {
    const t = createTestApp(local('2026-11-10T18:30'));
    const task = t.f.task({ title: 'Tiếng Nhật – ngữ pháp' });
    const s = await addSession(t, task.id, local('2026-11-10T19:00'), local('2026-11-10T20:00'));
    t.f.tick();
    expect(ofType(t, 'SESSION_START')).toHaveLength(0);
    t.clock.set(local('2026-11-10T19:00'));
    t.f.tick();
    t.f.tick();
    t.clock.set(local('2026-11-10T19:03'));
    t.f.tick();
    const rows = ofType(t, 'SESSION_START');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.title).toBe('Đến giờ: Tiếng Nhật – ngữ pháp (19:00–20:00)');
    expect(rows[0]!.object_id).toBe(task.id);
    expect(rows[0]!.silent).toBe(0);
    expect(s.id).toBeTruthy();
  });

  it('không nhắc phiên đã bắt đầu quá 5 phút (vd. mở app muộn)', async () => {
    const t = createTestApp(local('2026-11-10T18:00'));
    const task = t.f.task();
    await addSession(t, task.id, local('2026-11-10T19:00'), local('2026-11-10T20:00'));
    t.clock.set(local('2026-11-10T19:30'));
    t.f.tick();
    expect(ofType(t, 'SESSION_START')).toHaveLength(0);
  });

  it('Task không có phiên thì không được nhắc, kể cả có deadline gần hay đã quá hạn', () => {
    const t = createTestApp(local('2026-11-10T10:00'));
    t.f.task({ deadline: local('2026-11-10T20:00') });
    t.f.taskRaw({ deadline: local('2026-11-09T20:00') });
    t.f.tick();
    t.clock.advanceHours(5);
    t.f.tick();
    expect(ofType(t, 'SESSION_START')).toHaveLength(0); // (phạt quá hạn của Task kia có thông báo riêng — ticket 41)
  });

  it('dời phiên thì báo theo giờ mới', async () => {
    const t = createTestApp(local('2026-11-10T18:50'));
    const task = t.f.task();
    const s = await addSession(t, task.id, local('2026-11-10T19:00'), local('2026-11-10T20:00'));
    t.clock.set(local('2026-11-10T19:00'));
    t.f.tick();
    expect(ofType(t, 'SESSION_START')).toHaveLength(1);
    await moveSession(t, s.id, local('2026-11-10T21:00'), local('2026-11-10T22:00'));
    t.f.tick();
    expect(ofType(t, 'SESSION_START')).toHaveLength(1);
    t.clock.set(local('2026-11-10T21:01'));
    t.f.tick();
    t.f.tick();
    const rows = ofType(t, 'SESSION_START');
    expect(rows).toHaveLength(2);
    expect(rows[1]!.title).toContain('21:00–22:00');
  });

  it('không nhắc Task đã xong hoặc phiên đã xóa', async () => {
    const t = createTestApp(local('2026-11-10T18:50'));
    const done = t.f.task({ title: 'Xong rồi' });
    const gone = t.f.task({ title: 'Đã xóa phiên' });
    await addSession(t, done.id, local('2026-11-10T19:00'), local('2026-11-10T20:00'));
    const s2 = await addSession(t, gone.id, local('2026-11-10T19:00'), local('2026-11-10T20:00'));
    t.f.complete(done.id);
    expect((await t.api.del(`/api/v1/sessions/${s2.id}`)).status).toBeLessThan(300);
    t.clock.set(local('2026-11-10T19:01'));
    t.f.tick();
    expect(ofType(t, 'SESSION_START')).toHaveLength(0);
  });

  it('không còn job TASK_DEADLINE_SOON / TASK_MISSED', () => {
    const t = createTestApp(local('2026-11-10T10:00'));
    t.f.task({ deadline: local('2026-11-10T20:00') });
    t.f.taskRaw({ deadline: local('2026-11-09T20:00') });
    t.f.tick();
    expect(t.f.count("notifications WHERE type IN ('TASK_DEADLINE_SOON','TASK_MISSED')")).toBe(0);
  });

  it('các loại khác vẫn được ghi nhưng đánh dấu silent; chỉ SESSION_START/XP_PENALIZED không silent', async () => {
    const t = createTestApp();
    t.s.notifications.notify({ type: 'LEVEL_UP', dedupeKey: 'a', title: 'Lên Level 2' });
    t.s.notifications.notify({ type: 'XP_PENALIZED', dedupeKey: 'b', title: 'Bị trừ 50 XP' });
    t.s.notifications.notify({ type: 'SESSION_START', dedupeKey: 'c', title: 'Đến giờ' });
    const r = await t.api.get<NotificationListDto>('/api/v1/notifications');
    const by = Object.fromEntries(r.body.items.map((n) => [n.type, n.silent]));
    expect(by).toEqual({ LEVEL_UP: true, XP_PENALIZED: false, SESSION_START: false });
  });
});

it('hub chỉ gọi onNotification cho thông báo không silent', async () => {
  const { shouldToast } = await import('../../src/modules/notifications/policy.js');
  expect(shouldToast('SESSION_START')).toBe(true);
  expect(shouldToast('XP_PENALIZED')).toBe(true);
  expect(shouldToast('LEVEL_UP')).toBe(false);
  expect(shouldToast('CALENDAR_SYNC_ERROR')).toBe(false);
});
