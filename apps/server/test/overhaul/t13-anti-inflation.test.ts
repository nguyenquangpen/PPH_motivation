import { describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers.js';

const mk = (t: TestApp, o: Record<string, unknown> = {}) =>
  t.api.post('/api/v1/tasks', { title: 'T', priority: 'MEDIUM', estimatedDuration: 30, ...o });
const high = (t: TestApp, deadline: string, title = 'H') => mk(t, { title, priority: 'HIGH', deadline });

describe('Ticket 13 — giới hạn Task Cao', () => {
  it('3 Task Cao cùng ngày được, Task thứ 4 → 422 HIGH_PRIORITY_LIMIT kèm ngày và 3 Task đang có', async () => {
    const t = createTestApp();
    for (const n of [1, 2, 3]) expect((await high(t, '2026-11-10', 'H' + n)).status).toBe(201);
    const r = await high(t, '2026-11-10T08:00:00+07:00', 'H4');
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('HIGH_PRIORITY_LIMIT');
    expect(r.body.error.details.date).toBe('2026-11-10');
    expect(r.body.error.details.tasks.map((x: any) => x.title).sort()).toEqual(['H1', 'H2', 'H3']);
    expect((await high(t, '2026-11-11', 'H5')).status).toBe(201); // ngày khác
    expect((await mk(t, { title: 'M', deadline: '2026-11-10' })).status).toBe(201); // Trung bình không bị giới hạn
  });

  it('ngày tính theo múi giờ Owner: 23:59 ICT và 00:30 ICT hôm sau là hai ngày khác nhau', async () => {
    const t = createTestApp();
    for (const n of [1, 2, 3]) await high(t, '2026-11-10', 'H' + n);
    expect((await high(t, '2026-11-11T00:30:00+07:00', 'next')).status).toBe(201);
    expect((await high(t, '2026-11-10T20:00:00Z', 'same-utc-diff-local')).status).toBe(201); // 03:00 ngày 11 ICT
  });

  it('đổi ưu tiên sang Cao hoặc dời deadline vào ngày đầy → 422; Task hủy/xóa không tính; Task đã xong vẫn tính', async () => {
    const t = createTestApp();
    const ids: string[] = [];
    for (const n of [1, 2, 3]) ids.push((await high(t, '2026-11-10', 'H' + n)).body.id);
    const m = (await mk(t, { title: 'M', deadline: '2026-11-10' })).body.id;
    const patch = await t.api.patch('/api/v1/tasks/' + m, { priority: 'HIGH' });
    expect(patch.status).toBe(422);
    expect(patch.body.error.code).toBe('HIGH_PRIORITY_LIMIT');
    const other = (await high(t, '2026-11-12', 'O')).body.id;
    const move = await t.api.patch('/api/v1/tasks/' + other, { deadline: '2026-11-10' });
    expect(move.status).toBe(422);
    expect(move.body.error.code).toBe('HIGH_PRIORITY_LIMIT');
    // hủy một Task → còn chỗ
    await t.api.post('/api/v1/tasks/' + ids[0] + '/cancel', {});
    expect((await t.api.patch('/api/v1/tasks/' + m, { priority: 'HIGH' })).status).toBe(200);
    // Task đã hoàn thành vẫn chiếm chỗ
    await t.api.post('/api/v1/tasks/' + ids[1] + '/complete');
    expect((await high(t, '2026-11-10', 'again')).status).toBe(422);
    // sửa tiêu đề Task Cao đang có không bị chặn
    expect((await t.api.patch('/api/v1/tasks/' + ids[2], { title: 'H3b' })).status).toBe(200);
  });
});

describe('Ticket 13 — Task Cao phải có hạn', () => {
  it('tạo Cao không deadline → 422 HIGH_NEEDS_DEADLINE; có deadline thì được', async () => {
    const t = createTestApp();
    const r = await mk(t, { priority: 'HIGH' });
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('HIGH_NEEDS_DEADLINE');
    expect((await mk(t, { priority: 'HIGH', deadline: null })).status).toBe(422);
    expect((await mk(t, { priority: 'HIGH', deadline: '2026-11-10' })).status).toBe(201);
  });

  it('đổi sang Cao khi chưa có hạn, hoặc xóa hạn của Task Cao → 422', async () => {
    const t = createTestApp();
    const m = (await mk(t)).body.id;
    const r1 = await t.api.patch('/api/v1/tasks/' + m, { priority: 'HIGH' });
    expect(r1.status).toBe(422);
    expect(r1.body.error.code).toBe('HIGH_NEEDS_DEADLINE');
    expect((await t.api.patch('/api/v1/tasks/' + m, { priority: 'HIGH', deadline: '2026-11-10' })).status).toBe(200);
    const r2 = await t.api.patch('/api/v1/tasks/' + m, { deadline: null });
    expect(r2.status).toBe(422);
    expect(r2.body.error.code).toBe('HIGH_NEEDS_DEADLINE');
    expect((await t.api.patch('/api/v1/tasks/' + m, { priority: 'MEDIUM', deadline: null })).status).toBe(200);
  });

  it('Task Cao cũ (từ Khẩn cấp, không hạn) vẫn sửa được tiêu đề', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ title: 'Legacy' });
    t.db.prepare("UPDATE tasks SET priority = 'HIGH' WHERE id = ?").run(id);
    expect((await t.api.patch('/api/v1/tasks/' + id, { title: 'Legacy 2' })).status).toBe(200);
  });
});

describe('Ticket 13 — mỗi Goal mỗi ngày chỉ 3 lần hoàn thành đầu tiên có XP', () => {
  const doneTask = (t: TestApp, goalId: string, title: string, priority = 'MEDIUM') => {
    const task = t.f.task({ title, goalId, priority });
    t.f.complete(task.id);
    return task.id;
  };

  it('lần thứ 4+ của cùng Goal: 0 XP, vẫn cộng tiến độ và Streak, có thông điệp', async () => {
    const t = createTestApp();
    const g = t.f.goal();
    const ids = ['a', 'b', 'c', 'd'].map((n) => doneTask(t, g, n));
    expect(t.f.xpTx('TASK_REWARD')).toHaveLength(3);
    expect(t.s.ledger.goalContribution(g)).toBe(4 * 100); // helper f.task đặt Contribution 100
    expect(t.s.streak.get().current).toBe(1);
    const d = (await t.api.get('/api/v1/tasks/' + ids[3])).body;
    expect(d.status).toBe('COMPLETED');
    expect(d.xpReceived).toBe(0);
    expect(t.f.activity().some((a) => a.message.includes('0 XP') && a.message.includes('đủ 3 việc có XP'))).toBe(true);
    expect(t.s.ledger.balances().lifetime).toBe(30);
  });

  it('Goal khác vẫn có XP; sang ngày mới (múi giờ Owner) được tính lại', async () => {
    const t = createTestApp('2026-11-06T15:00:00.000Z'); // 22:00 ICT
    const g1 = t.f.goal({ title: 'G1' });
    const g2 = t.f.goal({ title: 'G2' });
    for (const n of ['a', 'b', 'c', 'd']) doneTask(t, g1, n);
    doneTask(t, g2, 'x');
    expect(t.f.xpTx('TASK_REWARD')).toHaveLength(4);
    t.clock.set('2026-11-06T17:30:00.000Z'); // 00:30 ICT ngày sau
    doneTask(t, g1, 'e');
    expect(t.f.xpTx('TASK_REWARD')).toHaveLength(5);
  });

  it('phạt dùng XP danh nghĩa đầy đủ kể cả khi lần hoàn thành bị giới hạn không có XP', () => {
    const t = createTestApp();
    const g = t.f.goal();
    for (const n of ['a', 'b', 'c']) doneTask(t, g, n);
    const missed = t.f.taskRaw({ goalId: g, deadline: new Date(Date.now() - 1).toISOString() });
    expect(t.s.penalty.penaltyAmount(t.s.tasks.row(missed))).toBe(10);
  });

  it('hoàn tác một lần có XP không "nâng" lần bị giới hạn sau đó', async () => {
    const t = createTestApp();
    const g = t.f.goal();
    const [a, , , d] = ['a', 'b', 'c', 'd'].map((n) => doneTask(t, g, n));
    t.f.undo(a!);
    expect(t.f.xpTx('TASK_REWARD')).toHaveLength(3);
    expect((await t.api.get('/api/v1/tasks/' + d)).body.xpReceived).toBe(0);
    // chỗ trống còn 1 → Task kế tiếp được thưởng
    doneTask(t, g, 'e');
    expect(t.f.xpTx('TASK_REWARD')).toHaveLength(4);
    expect(t.f.xpTx('TASK_REWARD').filter((x) => x.source_id === d)).toHaveLength(0);
  });
});
