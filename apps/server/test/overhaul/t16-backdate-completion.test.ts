import { describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers.js';

const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`).toISOString();
/** Tạo Task lúc 4/11 10:00 ICT rồi chuyển đồng hồ sang 6/11 10:00 ICT ("sáng hôm sau"). */
const setup = (nowTime = '10:00') => {
  const t = createTestApp(at('2026-11-04', '10:00'));
  const mk = (o: Parameters<TestApp['f']['task']>[0] = {}) => t.f.task(o);
  return { t, mk, advance: () => t.clock.set(at('2026-11-06', nowTime)) };
};
const done = (t: TestApp, id: string, completedAt?: string) => t.api.post(`/api/v1/tasks/${id}/complete`, completedAt ? { completedAt } : {});

describe('Ticket 16 — hoàn thành lùi về hôm qua', () => {
  it('ghi nhận đúng thời điểm đã chọn ở Task, bản ghi hoàn thành và Streak', async () => {
    const { t, mk, advance } = setup();
    const task = mk();
    advance();
    const res = await done(t, task.id, at('2026-11-05', '21:00'));
    expect(res.status).toBe(200);
    expect(res.body.completedAt).toBe(at('2026-11-05', '21:00'));
    expect((t.db.prepare('SELECT completed_at FROM task_completions').get() as any).completed_at).toBe(at('2026-11-05', '21:00'));
    const cal = t.s.streak.get().calendar;
    expect(cal.find((d) => d.date === '2026-11-05')!.state).toBe('ACTIVE');
    expect(cal.find((d) => d.date === '2026-11-06')!.state).toBe('EMPTY');
    expect(t.s.tasks.count({ completedToday: true })).toBe(0);
    expect(t.f.xpTx('TASK_REWARD')).toHaveLength(1);
  });

  it('chỉ nhận trong [đầu ngày hôm qua, bây giờ] và không trước lúc tạo Task', async () => {
    const { t, mk, advance } = setup();
    const task = mk();
    advance();
    for (const bad of [at('2026-11-04', '23:59'), at('2026-11-06', '10:01'), at('2026-11-07', '09:00')]) {
      const r = await done(t, task.id, bad);
      expect(r.status).toBe(422);
    }
    expect(t.s.tasks.get(task.id).status).not.toBe('COMPLETED');
    expect(t.f.xpTx()).toHaveLength(0);
    expect((await done(t, task.id, at('2026-11-05', '00:00'))).status).toBe(200); // đúng đầu ngày hôm qua
  });

  it('không được trước lúc tạo Task', async () => {
    const t = createTestApp(at('2026-11-05', '12:00'));
    const task = t.f.task();
    t.clock.set(at('2026-11-06', '09:00'));
    expect((await done(t, task.id, at('2026-11-05', '09:00'))).status).toBe(422);
    expect((await done(t, task.id, at('2026-11-05', '13:00'))).status).toBe(200);
  });

  it('không gửi completedAt thì giữ nguyên hành vi cũ (bây giờ)', async () => {
    const { t, mk, advance } = setup();
    const task = mk();
    advance();
    expect((await done(t, task.id)).body.completedAt).toBe(t.ctx.nowIso());
  });

  it('≤ deadline và deadline chưa được đánh giá → đúng hạn, không bị phạt sau đó', async () => {
    const t = createTestApp(at('2026-11-04', '10:00'));
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ deadline: at('2026-11-05', '22:00') });
    t.clock.set(at('2026-11-06', '09:00')); // deadline + 11h, còn trong Grace 12h
    t.f.tick();
    expect(t.f.xpTx('PENALTY')).toHaveLength(0);
    expect((await done(t, id, at('2026-11-05', '21:00'))).status).toBe(200);
    t.clock.set(at('2026-11-07', '09:00'));
    t.f.tick();
    expect(t.f.xpTx('PENALTY')).toHaveLength(0);
  });

  it('phạt đã trừ không bị đảo khi hoàn thành lùi', async () => {
    const t = createTestApp(at('2026-11-04', '10:00'));
    t.f.balances(100, 100);
    const id = t.f.taskRaw({ deadline: at('2026-11-05', '22:00') });
    t.clock.set(at('2026-11-06', '11:00')); // deadline + 13h > Grace
    t.f.tick();
    expect(t.f.xpTx('PENALTY')).toHaveLength(1);
    expect((await done(t, id, at('2026-11-05', '21:00'))).status).toBe(200);
    expect(t.f.xpTx('PENALTY_REVERSAL')).toHaveLength(0);
    expect(t.s.ledger.isReversed(t.f.xpTx('PENALTY')[0]!.id)).toBe(false);
  });

  it('Freeze đã tiêu cho ngày đó được hoàn kèm activity; Streak liền mạch', async () => {
    const t = createTestApp(at('2026-11-03', '10:00'));
    const a = t.f.task({ title: 'A' });
    const b = t.f.task({ title: 'B' });
    const c = t.f.task({ title: 'C' });
    t.f.complete(a.id); // 3/11
    t.clock.set(at('2026-11-04', '10:00'));
    t.f.complete(b.id); // 4/11
    t.clock.set(at('2026-11-06', '10:00'));
    t.f.tick(); // 5/11 không hoạt động → dùng Freeze
    expect(t.f.count("streak_freezes WHERE date = '2026-11-05'")).toBe(1);
    expect(t.s.streak.get().freezesLeft).toBe(1);
    expect((await done(t, c.id, at('2026-11-05', '21:00'))).status).toBe(200);
    expect(t.f.count("streak_freezes WHERE date = '2026-11-05'")).toBe(0);
    expect(t.s.streak.get().freezesLeft).toBe(2);
    expect(t.f.activity().filter((x) => x.type === 'STREAK_FREEZE_REFUNDED')).toHaveLength(1);
    expect(t.s.streak.get().current).toBe(3);
    t.f.tick();
    expect(t.f.count('streak_freezes')).toBe(0);
  });

  it('giới hạn 3 lần có XP mỗi Goal mỗi ngày dùng ngày đã chọn', async () => {
    const { t, mk, advance } = setup();
    const g = t.f.goal();
    const tasks = [1, 2, 3, 4, 5].map((n) => mk({ title: 'T' + n, goalId: g }));
    advance();
    for (const x of tasks.slice(0, 3)) await done(t, x.id, at('2026-11-05', '20:00'));
    await done(t, tasks[3]!.id, at('2026-11-05', '21:00')); // thứ 4 của hôm qua → 0 XP
    await done(t, tasks[4]!.id); // hôm nay vẫn còn lượt
    expect(t.f.xpTx('TASK_REWARD')).toHaveLength(4);
    expect(t.f.xpTx('TASK_REWARD').some((x) => x.source_id === tasks[3]!.id)).toBe(false);
  });
});
