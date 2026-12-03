import { describe, expect, it } from 'vitest';
import { connectedApp, local, mapping, pull, push, syncedSession } from './calendar-setup.js';

const T19 = local('2026-11-10T19:00');
const T20 = local('2026-11-10T20:00');
const pphId = (t: Awaited<ReturnType<typeof connectedApp>>) =>
  (t.db.prepare('SELECT pph_calendar_id FROM calendar_connection WHERE id = 1').get() as { pph_calendar_id: string | null }).pph_calendar_id;

/** Trạng thái "trước nâng cấp": Event của Hub nằm trên lịch chính, chưa đánh dấu migrate */
function downgradeToPrimary(t: Awaited<ReturnType<typeof connectedApp>>): void {
  const id = pphId(t)!;
  for (const e of t.fake.hubEvents(id)) t.fake.owner.moveToCalendar(e.id, 'primary');
  t.db.prepare("UPDATE calendar_mappings SET calendar_id = 'primary'").run();
  t.db.prepare('UPDATE calendar_connection SET pph_migrated = 0').run();
}

describe('Ticket 23: lịch "PPH" trên Google', () => {
  it('tạo lịch PPH đúng một lần, lưu id, đúng múi giờ', async () => {
    const t = await connectedApp();
    await push(t);
    await pull(t);
    await push(t);
    const id = pphId(t);
    expect(id).toBeTruthy();
    const cals = (await t.s.calendar.listCalendars()).filter((c) => c.name === 'PPH');
    expect(cals).toHaveLength(1);
    expect(cals[0]!.id).toBe(id);
    expect(t.fake.countCalls('createCalendar')).toBe(1);
    expect(t.fake.calendarTimeZones.get(id!)).toBe(t.s.settings.get().timezone);
  });

  it('tạo lại lịch PPH nếu đã bị xóa, Event tương lai được dựng lại', async () => {
    const t = await connectedApp();
    const { session } = await syncedSession(t);
    const old = pphId(t)!;
    t.fake.owner.deleteCalendar(old);
    await pull(t);
    const fresh = pphId(t)!;
    expect(fresh).not.toBe(old);
    await push(t);
    expect(t.fake.countCalls('createCalendar')).toBe(2);
    expect(t.fake.hubEvents(fresh)).toHaveLength(1);
    expect(mapping(t, session.id)!.status).toBe('SYNCED');
  });

  it('Event mới của Hub đẩy vào lịch PPH, không vào lịch chính', async () => {
    const t = await connectedApp();
    const { eventId } = await syncedSession(t);
    const id = pphId(t)!;
    expect(t.fake.hubEvents(id).map((e) => e.id)).toEqual([eventId]);
    expect(t.fake.hubEvents('primary')).toHaveLength(0);
  });

  it('sửa/xóa phiên tác động đúng Event trong lịch PPH', async () => {
    const t = await connectedApp();
    const { session, eventId, taskId } = await syncedSession(t);
    expect((await t.api.patch(`/api/v1/sessions/${session.id}`, { start: local('2026-11-10T20:00'), end: local('2026-11-10T21:00') })).status).toBe(200);
    await push(t);
    expect(t.fake.findEvent(eventId)!.start).toBe(local('2026-11-10T20:00'));
    expect((await t.api.del(`/api/v1/sessions/${session.id}`)).status).toBe(200);
    await push(t);
    expect(t.fake.findEvent(eventId)).toBeUndefined();
    expect(taskId).toBeTruthy();
  });

  it('migration: Event tương lai trên lịch chính chuyển sang PPH', async () => {
    const t = await connectedApp();
    const { session } = await syncedSession(t);
    downgradeToPrimary(t);
    expect(t.fake.hubEvents('primary')).toHaveLength(1);
    await push(t);
    expect(t.fake.hubEvents('primary')).toHaveLength(0);
    const inPph = t.fake.hubEvents(pphId(t)!);
    expect(inPph).toHaveLength(1);
    expect(inPph[0]!.hubSessionId).toBe(session.id);
    expect(mapping(t, session.id)!.event_id).toBe(inPph[0]!.id);
    // chạy lại không tạo thêm
    await push(t);
    await pull(t);
    expect(t.fake.hubEvents(pphId(t)!)).toHaveLength(1);
  });

  it('migration không động vào Event đã qua giờ bắt đầu', async () => {
    const t = await connectedApp();
    const { session, eventId } = await syncedSession(t);
    downgradeToPrimary(t);
    t.clock.advanceMinutes(60 * 24 * 2); // sau giờ bắt đầu
    await push(t);
    expect(t.fake.hubEvents('primary').map((e) => e.hubSessionId)).toEqual([session.id]);
    expect(t.fake.hubEvents(pphId(t)!)).toHaveLength(0);
    expect(eventId).toBeTruthy();
  });

  it('Event trong lịch PPH luôn được kéo về và tính là giờ bận (kể cả khi Owner không chọn lịch nào)', async () => {
    const t = await connectedApp();
    await push(t);
    await pull(t);
    const id = pphId(t)!;
    // Event đã kết thúc trước 'bây giờ' (ticket 24: Event tương lai sẽ thành Task và không còn là giờ bận)
    t.fake.owner.addExternalEvent({ calendarId: id, title: 'Họp ngoài', start: local('2026-11-09T06:00'), end: local('2026-11-09T07:00') });
    await pull(t);
    expect(t.s.calendar.status().busyCalendarIds).not.toContain(id);
    const busy = t.s.calendar.busy(local('2026-11-09T00:00'), local('2026-11-10T00:00'));
    expect(busy).toEqual([{ start: local('2026-11-09T06:00'), end: local('2026-11-09T07:00') }]);
  });

  it('Event của Hub trong PPH không bị tính là giờ bận của chính nó', async () => {
    const t = await connectedApp();
    await syncedSession(t);
    await pull(t);
    expect(t.s.calendar.busy(local('2026-11-10T00:00'), local('2026-11-11T00:00'))).toEqual([]);
  });

  it('Owner xóa Event của Hub trong PPH → phiên bị gỡ như trước', async () => {
    const t = await connectedApp();
    const { session, eventId } = await syncedSession(t);
    await pull(t);
    t.fake.owner.deleteEvent(eventId);
    await pull(t);
    expect(mapping(t, session.id)!.status).toBe('DETACHED');
  });
});
