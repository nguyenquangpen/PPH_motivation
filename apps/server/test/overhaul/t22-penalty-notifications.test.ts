import { describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers.js';

// Ticket 22 — phạt và tụt Cấp thành thông báo (Phase 6, seam A). Đồng hồ cố định, DB in-memory.
const HOUR = 3600_000;
const iso = (base: string, hours: number) => new Date(new Date(base).getTime() + hours * HOUR).toISOString();
const highGoal = (t: TestApp) => {
  const g = t.f.goal();
  t.db.prepare("UPDATE goals SET xp_level = 'HIGH' WHERE id = ?").run(g);
  return g;
};
const ofType = (t: TestApp, type: string) =>
  t.db.prepare('SELECT * FROM notifications WHERE type = ? ORDER BY rowid').all(type) as { title: string; body: string | null; silent: number; object_type: string; object_id: string }[];
const missTask = (t: TestApp, title: string) => {
  const id = t.f.taskRaw({ title, goalId: highGoal(t), deadline: iso(t.ctx.nowIso(), -1) });
  t.clock.advanceHours(12);
  t.f.tick();
  return id;
};

describe('Ticket 22 — XP_PENALIZED / LEVEL_DOWN', () => {
  it('bị phạt thì có thông báo XP_PENALIZED nêu tên Task và số XP, không silent', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    const id = missTask(t, 'Học kanji');
    const rows = ofType(t, 'XP_PENALIZED');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.title).toBe('Bị trừ 15 XP và 5.000₫: Học kanji');
    expect(rows[0]!.silent).toBe(0);
    expect(rows[0]!.object_type).toBe('TASK');
    expect(rows[0]!.object_id).toBe(id);
    expect(ofType(t, 'LEVEL_DOWN')).toHaveLength(0);
  });

  it('thực trừ 0 XP: thông báo chỉ nêu số ₫; trừ 0 cả hai thì không báo', () => {
    const t = createTestApp();
    t.f.balances(0, 0);
    missTask(t, 'Học kanji');
    expect(ofType(t, 'XP_PENALIZED').map((n) => n.title)).toEqual(['Bị trừ 5.000₫: Học kanji']);
  });

  it('tụt Cấp thì thêm LEVEL_DOWN (silent) mang Cấp mới', () => {
    const t = createTestApp();
    t.f.balances(1005, 1005);
    missTask(t, 'Học kanji');
    const down = ofType(t, 'LEVEL_DOWN');
    expect(down).toHaveLength(1);
    expect(down[0]!.silent).toBe(1);
    expect(down[0]!.object_id).toBe('1');
    expect(down[0]!.title).toBe('Tụt xuống Level 1');
    expect(ofType(t, 'XP_PENALIZED')).toHaveLength(1);
  });
});
