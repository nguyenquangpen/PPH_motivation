import { describe, expect, it } from 'vitest';
import type { GoalDto } from '@pph/shared';
import { connectedApp, local, mapping, pull, push } from './calendar-setup.js';

const T19 = local('2026-11-10T19:00');
const T20 = local('2026-11-10T20:30');
type App = Awaited<ReturnType<typeof connectedApp>>;

const pphId = (t: App) =>
  (t.db.prepare('SELECT pph_calendar_id FROM calendar_connection WHERE id = 1').get() as { pph_calendar_id: string }).pph_calendar_id;
const setColor = (t: App, goalId: string, color: string | null) => t.db.prepare('UPDATE goals SET color = ? WHERE id = ?').run(color, goalId);
const tasks = (t: App) => t.db.prepare('SELECT * FROM tasks WHERE deleted_at IS NULL').all() as
  { id: string; title: string; priority: string; deadline: string | null; goal_id: string; status: string; estimated_duration: number }[];
const generalId = (t: App) => (t.db.prepare('SELECT id FROM goals WHERE is_system = 1').get() as { id: string }).id;

/** Kết nối + một lần pull để lịch PPH tồn tại */
async function ready(): Promise<App> {
  const t = await connectedApp();
  await push(t);
  await pull(t);
  return t;
}
const ownerEvent = (t: App, o: { title?: string; start?: string; end?: string; colorId?: string; allDay?: boolean; calendarId?: string } = {}) =>
  t.fake.owner.addExternalEvent({ calendarId: o.calendarId ?? pphId(t), title: o.title ?? 'Gọi khách', start: o.start ?? T19, end: o.end ?? T20, allDay: o.allDay, colorId: o.colorId })[0]!;

describe('Ticket 24: Event trong lịch PPH tự thành Task', () => {
  it('Event thường → Task TODO, ưu tiên Trung bình, hạn = giờ kết thúc, phiên LINKED + mapping, một giao dịch', async () => {
    const t = await ready();
    const eventId = ownerEvent(t);
    await pull(t);
    const [task] = tasks(t);
    expect(tasks(t)).toHaveLength(1);
    expect(task).toMatchObject({ title: 'Gọi khách', priority: 'MEDIUM', status: 'TODO', deadline: T20, goal_id: generalId(t), estimated_duration: 90 });
    const sessions = t.db.prepare('SELECT * FROM task_sessions WHERE task_id = ?').all(task!.id) as { id: string; start: string; end: string; source: string }[];
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ start: T19, end: T20, source: 'LINKED' });
    const m = t.db.prepare('SELECT * FROM calendar_mappings WHERE session_id = ?').get(sessions[0]!.id) as { event_id: string; calendar_id: string; status: string };
    expect(m).toMatchObject({ event_id: eventId, calendar_id: pphId(t), status: 'SYNCED' });
    // Không đẩy ngược Event mới lên Google
    await push(t);
    expect(t.fake.hubEvents()).toHaveLength(0);
  });

  it('idempotent: pull nhiều lần, tải lại toàn bộ (410) và Task đã xóa vẫn không tạo lại', async () => {
    const t = await ready();
    const eventId = ownerEvent(t);
    await pull(t);
    await pull(t);
    t.fake.invalidateSyncTokens();
    await pull(t);
    t.db.prepare('UPDATE calendar_connection SET sync_tokens = ?').run('{}');
    await pull(t);
    expect(tasks(t)).toHaveLength(1);
    const taskId = tasks(t)[0]!.id;
    expect((await t.api.del('/api/v1/tasks/' + taskId)).status).toBe(200);
    t.db.prepare('UPDATE calendar_connection SET sync_tokens = ?').run('{}');
    await pull(t);
    expect(t.db.prepare('SELECT COUNT(*) c FROM tasks').get()).toEqual({ c: 1 });
    expect(t.db.prepare('SELECT COUNT(*) c FROM calendar_mappings WHERE event_id = ?').get(eventId)).toEqual({ c: 1 });
  });

  it('Event đã nhập thành Task là giờ làm của chính Task, không bị tính là giờ bận', async () => {
    const t = await ready();
    ownerEvent(t);
    await pull(t);
    expect(t.s.calendar.busy(local('2026-11-10T00:00'), local('2026-11-11T00:00'))).toEqual([]);
  });

  it('khởi động lại app (cùng DB) không tạo lại Task', async () => {
    const t = await ready();
    ownerEvent(t);
    await pull(t);
    t.db.prepare('UPDATE calendar_connection SET sync_tokens = ?, last_pull_at = NULL').run('{}');
    await pull(t);
    expect(tasks(t)).toHaveLength(1);
  });

  it('màu khớp đúng một Goal → Goal đó', async () => {
    const t = await ready();
    const red = t.f.goal({ title: 'Học tiếng Nhật' });
    setColor(t, red, '#dc2127'); // Google colorId 11
    ownerEvent(t, { colorId: '11' });
    await pull(t);
    expect(tasks(t)[0]!.goal_id).toBe(red);
  });

  it('màu trùng hai Goal, không khớp Goal nào hoặc không có màu → "Việc chung"', async () => {
    const t = await ready();
    const a = t.f.goal({ title: 'A' });
    const b = t.f.goal({ title: 'B' });
    setColor(t, a, '#dc2127');
    setColor(t, b, '#dc2127');
    const c = t.f.goal({ title: 'C', status: 'PAUSED' });
    setColor(t, c, '#51b749'); // Goal không Active không được tính
    ownerEvent(t, { title: 'trùng', colorId: '11' });
    ownerEvent(t, { title: 'không khớp', colorId: '3' });
    ownerEvent(t, { title: 'không màu' });
    ownerEvent(t, { title: 'goal tạm dừng', colorId: '10' });
    await pull(t);
    const rows = tasks(t);
    expect(rows).toHaveLength(4);
    for (const r of rows) expect(r.goal_id).toBe(generalId(t));
  });

  it('bỏ qua Event cả ngày, Event đã hủy, Event lịch chính, Event đã qua và Event do Hub tạo', async () => {
    const t = await ready();
    ownerEvent(t, { title: 'Sinh nhật', allDay: true, start: local('2026-11-10T00:00'), end: local('2026-11-11T00:00') });
    const gone = ownerEvent(t, { title: 'Đã hủy' });
    t.fake.owner.deleteEvent(gone);
    ownerEvent(t, { title: 'Việc cá nhân', calendarId: 'primary' });
    ownerEvent(t, { title: 'Đã qua', start: local('2026-11-08T09:00'), end: local('2026-11-08T10:00') });
    const task = t.f.task({ title: 'Của Hub' });
    await t.api.post('/api/v1/tasks/' + task.id + '/sessions', { start: T19, end: T20 });
    await push(t);
    await pull(t);
    await pull(t);
    expect(tasks(t).map((x) => x.title)).toEqual(['Của Hub']);
  });

  it('Event cả ngày được chuyển từ Event thường lúc sau cũng không thành Task mới', async () => {
    const t = await ready();
    const id = ownerEvent(t);
    t.fake.owner.convertToAllDay(id);
    await pull(t);
    expect(tasks(t)).toHaveLength(0);
  });

  it('ghi Activity "Tạo Task từ Google Calendar" kèm id Event', async () => {
    const t = await ready();
    const eventId = ownerEvent(t);
    await pull(t);
    const a = t.f.activity().find((x) => x.type === 'TASK_IMPORTED_FROM_GOOGLE')!;
    expect(a.message).toContain('Tạo Task từ Google Calendar');
    expect(JSON.parse(a.after_json!)).toMatchObject({ eventId, calendarId: pphId(t) });
  });

  it('Event dài hơn 24 giờ hoặc tiêu đề rỗng không làm hỏng lần đồng bộ', async () => {
    const t = await ready();
    ownerEvent(t, { title: 'Quá dài', start: local('2026-11-10T08:00'), end: local('2026-11-12T08:00') });
    ownerEvent(t, { title: '   ' });
    await pull(t);
    expect(tasks(t).map((x) => x.title)).toEqual(['(Không có tiêu đề)']);
    expect(t.s.calendar.status().status).toBe('ACTIVE');
  });
});

describe('Ticket 24: Goal hiện màu Google và cảnh báo trùng màu', () => {
  it('GoalDto có googleColorId; trùng màu thì googleColorShared + danh sách Goal trùng', async () => {
    const t = await ready();
    t.db.transaction(() => t.s.goals.ensureGeneralGoal())();
    const a = t.f.goal({ title: 'A' });
    const b = t.f.goal({ title: 'B' });
    const c = t.f.goal({ title: 'C' });
    setColor(t, a, '#dc2127');
    setColor(t, b, 'red');
    setColor(t, c, '#51b749');
    const goals = (await t.api.get<GoalDto[]>('/api/v1/goals')).body;
    const by = (id: string) => goals.find((g) => g.id === id)!;
    expect(by(a)).toMatchObject({ googleColorId: '11', googleColorShared: true, googleColorSharedWith: ['B'] });
    expect(by(b)).toMatchObject({ googleColorId: '11', googleColorShared: true, googleColorSharedWith: ['A'] });
    expect(by(c)).toMatchObject({ googleColorId: '10', googleColorShared: false, googleColorSharedWith: [] });
    const sys = goals.find((g) => g.isSystem)!;
    expect(sys.googleColorId).toBeNull();
    expect((await t.api.get<GoalDto>('/api/v1/goals/' + a)).body.googleColorShared).toBe(true);
  });
});
