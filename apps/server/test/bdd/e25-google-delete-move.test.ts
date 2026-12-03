import { describe, expect, it } from 'vitest';
import { connectedApp, local, mapping, pull, push, syncedSession, addSession } from './calendar-setup.js';

const T19 = local('2026-11-10T19:00');
const T20 = local('2026-11-10T20:30');
type App = Awaited<ReturnType<typeof connectedApp>>;

const pphId = (t: App) =>
  (t.db.prepare('SELECT pph_calendar_id FROM calendar_connection WHERE id = 1').get() as { pph_calendar_id: string }).pph_calendar_id;
const taskRow = (t: App, id: string) =>
  t.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as { id: string; title: string; status: string; deadline: string | null; deleted_at: string | null };
const penalties = (t: App, taskId: string) => t.f.xpTx('PENALTY').filter((p) => p.source_id === taskId);

async function ready(): Promise<App> {
  const t = await connectedApp();
  await push(t);
  await pull(t);
  t.f.balances(100, 100);
  return t;
}
/** Event của Owner trong lịch PPH → Task đã nhập; trả về id Task, Event, phiên */
async function imported(t: App, title = 'Gọi khách') {
  const eventId = t.fake.owner.addExternalEvent({ calendarId: pphId(t), title, start: T19, end: T20 })[0]!;
  await pull(t);
  const m = t.db.prepare('SELECT session_id FROM calendar_mappings WHERE event_id = ?').get(eventId) as { session_id: string };
  const s = t.db.prepare('SELECT task_id FROM task_sessions WHERE id = ?').get(m.session_id) as { task_id: string };
  return { eventId, taskId: s.task_id, sessionId: m.session_id };
}
const pastDeadline = (t: App) => t.clock.set(local('2026-11-10T21:00'));

describe('Ticket 25: xóa/dời Event trên Google theo luật phạt', () => {
  it('xóa Event của Task nhập chưa quá hạn → xóa Task, không phạt', async () => {
    const t = await ready();
    const { eventId, taskId, sessionId } = await imported(t);
    t.fake.owner.deleteEvent(eventId);
    await pull(t);
    expect(taskRow(t, taskId).deleted_at).not.toBeNull();
    expect(penalties(t, taskId)).toHaveLength(0);
    expect(mapping(t, sessionId)!.status).toBe('DETACHED');
    // pull lại toàn bộ không nhập lại
    t.db.prepare('UPDATE calendar_connection SET sync_tokens = ?').run('{}');
    await pull(t);
    expect(t.db.prepare('SELECT COUNT(*) c FROM tasks WHERE deleted_at IS NULL').get()).toEqual({ c: 0 });
  });

  it('xóa Event của Task do Hub tạo (chưa quá hạn) → xóa Task, không phạt', async () => {
    const t = await ready();
    const { taskId, eventId } = await syncedSession(t, { title: 'T', start: T19, end: T20 });
    await pull(t);
    t.fake.owner.deleteEvent(eventId);
    await pull(t);
    await push(t);
    expect(taskRow(t, taskId).deleted_at).not.toBeNull();
    expect(penalties(t, taskId)).toHaveLength(0);
  });

  it('xóa Event của Task quá hạn → như hủy không lý do → phạt', async () => {
    const t = await ready();
    const { eventId, taskId } = await imported(t);
    pastDeadline(t);
    t.fake.owner.deleteEvent(eventId);
    await pull(t);
    expect(taskRow(t, taskId)).toMatchObject({ status: 'CANCELLED', deleted_at: null });
    expect(penalties(t, taskId)).toHaveLength(1);
  });

  it('xóa một trong nhiều Event của cùng Task → chỉ gỡ phiên, Task còn', async () => {
    const t = await ready();
    const { eventId, taskId } = await imported(t);
    await addSession(t, taskId, local('2026-11-11T19:00'), local('2026-11-11T20:00'));
    t.fake.owner.deleteEvent(eventId);
    await pull(t);
    expect(taskRow(t, taskId)).toMatchObject({ status: 'TODO', deleted_at: null });
  });

  it('dời Event của Task chưa quá hạn → dời phiên và deadline', async () => {
    const t = await ready();
    const { eventId, taskId, sessionId } = await imported(t);
    const ns = local('2026-11-12T09:00');
    const ne = local('2026-11-12T10:00');
    t.fake.owner.moveEvent(eventId, ns, ne);
    await pull(t);
    const s = t.db.prepare('SELECT start, end FROM task_sessions WHERE id = ?').get(sessionId);
    expect(s).toEqual({ start: ns, end: ne });
    expect(taskRow(t, taskId).deadline).toBe(ne);
  });

  it('dời Event của Task quá hạn → chỉ dời phiên, giữ deadline, Task vẫn Missed, không phạt ngay', async () => {
    const t = await ready();
    const { eventId, taskId, sessionId } = await imported(t);
    pastDeadline(t);
    const ns = local('2026-11-12T09:00');
    const ne = local('2026-11-12T10:00');
    t.fake.owner.moveEvent(eventId, ns, ne);
    await pull(t);
    expect(t.db.prepare('SELECT start, end FROM task_sessions WHERE id = ?').get(sessionId)).toEqual({ start: ns, end: ne });
    expect(taskRow(t, taskId)).toMatchObject({ deadline: T20, status: 'TODO' });
    expect(t.s.tasks.get(taskId).missed).toBe(true);
    expect(penalties(t, taskId)).toHaveLength(0);
  });

  it('đổi tên Event trong PPH → đổi tên Task nhập từ PPH', async () => {
    const t = await ready();
    const { eventId, taskId } = await imported(t);
    t.fake.owner.renameEvent(eventId, 'Gọi khách hàng VIP');
    await pull(t);
    expect(taskRow(t, taskId).title).toBe('Gọi khách hàng VIP');
  });
});
