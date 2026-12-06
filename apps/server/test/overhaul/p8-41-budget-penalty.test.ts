import { describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers.js';

// Phase 8 ticket 41 — phạt trừ ngân sách. Đồng hồ cố định, DB in-memory. Ngân sách khởi đầu 300.000₫.
const HOUR = 3600_000;
const iso = (base: string, hours: number) => new Date(new Date(base).getTime() + hours * HOUR).toISOString();
const miss = (t: TestApp, priority: 'LOW' | 'MEDIUM' | 'HIGH', title = 'Học kanji', tag: string | null = null) => {
  const id = t.f.taskRaw({ title, deadline: iso(t.ctx.nowIso(), -1), reasonTagId: tag ? t.f.tagId(tag) : null });
  t.db.prepare('UPDATE tasks SET priority = ? WHERE id = ?').run(priority, id);
  return id;
};
const pass = (t: TestApp) => { t.clock.advanceHours(12); t.f.tick(); };
const budgetRows = (t: TestApp, kind?: string) =>
  (t.db.prepare('SELECT * FROM budget_ledger ORDER BY rowid').all() as { id: string; kind: string; amount_vnd: number; source_id: string | null; reversed_entry_id: string | null }[])
    .filter((r) => !kind || r.kind === kind);
const events = (t: TestApp) => {
  const out: any[] = [];
  t.ctx.events.on('penalty.applied', (p: any) => out.push(p));
  return out;
};
const notifs = (t: TestApp) => t.db.prepare("SELECT * FROM notifications WHERE type = 'XP_PENALIZED' ORDER BY rowid").all() as { title: string; silent: number }[];

describe('Ticket 41 — phạt ngân sách theo ưu tiên', () => {
  it.each([['LOW', 2000], ['MEDIUM', 5000], ['HIGH', 10000]] as const)('%s trừ %i₫ sau grace và phát penalty.applied', (pr, vnd) => {
    const t = createTestApp();
    t.f.balances(500, 500);
    const ev = events(t);
    const id = miss(t, pr);
    pass(t);
    expect(t.s.budget.balance()).toBe(300_000 - vnd);
    expect(budgetRows(t, 'PENALTY')).toMatchObject([{ amount_vnd: -vnd, source_id: id }]);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ taskId: id, title: 'Học kanji', budgetApplied: vnd });
    expect(ev[0].xpApplied).toBeGreaterThan(0);
  });

  it('một thông báo duy nhất nêu cả XP và ₫', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    miss(t, 'MEDIUM');
    pass(t);
    const n = notifs(t);
    expect(n).toHaveLength(1);
    expect(n[0]!.title).toMatch(/^Bị trừ \d+ XP và 5\.000₫: Học kanji$/);
    expect(n[0]!.silent).toBe(0);
  });

  it('XP = 0 vẫn trừ ngân sách, phát event với xpApplied = 0, thông báo chỉ nêu ₫', () => {
    const t = createTestApp();
    t.f.balances(0, 0);
    const ev = events(t);
    miss(t, 'HIGH');
    pass(t);
    expect(t.f.xpTx('PENALTY').filter((p) => p.source_id !== null && !t.s.ledger.isReversed(p.id))).toHaveLength(0);
    expect(t.s.budget.balance()).toBe(290_000);
    expect(ev).toMatchObject([{ xpApplied: 0, budgetApplied: 10000 }]);
    expect(notifs(t).map((n) => n.title)).toEqual(['Bị trừ 10.000₫: Học kanji']);
  });

  it('sàn 0: thực trừ = min(mức, số dư), không âm; số dư 0 vẫn phát event', () => {
    const t = createTestApp();
    t.f.balances(0, 0);
    const ev = events(t);
    t.s.budget.balance();
    t.s.budget.spend('REDEEM', 297_000, 'TEST', null, 'setup'); // còn 3.000
    miss(t, 'HIGH', 'A');
    pass(t);
    expect(t.s.budget.balance()).toBe(0);
    expect(budgetRows(t, 'PENALTY').map((r) => r.amount_vnd)).toEqual([-3000]);
    miss(t, 'HIGH', 'B');
    pass(t);
    expect(t.s.budget.balance()).toBe(0);
    expect(budgetRows(t, 'PENALTY')).toHaveLength(1);
    expect(ev.map((e) => e.budgetApplied)).toEqual([3000, 0]);
    // Lần 2 không trừ gì nên không có "Bị trừ", nhưng rơi vào ngày mới → có Task chuộc lỗi mới (ticket 42) và thông báo nêu Task đó.
    expect(notifs(t).map((n) => n.title)).toEqual(['Bị trừ 3.000₫: A', 'Bỏ lỡ B']);
  });

  it('không trùng: chạy job nhiều lần chỉ một khoản trừ cho (task, deadline)', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    miss(t, 'LOW');
    pass(t); t.f.tick(); t.f.tick(); t.s.penalty.evaluateDue(t.ctx.nowIso());
    expect(budgetRows(t, 'PENALTY')).toHaveLength(1);
    expect(t.s.budget.balance()).toBe(298_000);
  });

  it('lý do miễn từ trước: không trừ ngân sách', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    miss(t, 'HIGH', 'Học kanji', 'Bất khả kháng');
    pass(t);
    expect(budgetRows(t, 'PENALTY')).toHaveLength(0);
    expect(notifs(t)).toHaveLength(0);
  });

  it('đổi lý do sang miễn → hoàn cả XP và ngân sách; đổi về không miễn → phạt lại', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    const id = miss(t, 'MEDIUM');
    pass(t);
    expect(t.s.budget.balance()).toBe(295_000);
    t.s.tasks.setReasonTag(id, t.f.tagId('Bất khả kháng'));
    expect(t.s.budget.balance()).toBe(300_000);
    expect(budgetRows(t, 'REVERSAL')).toHaveLength(1);
    expect(t.f.xpTx('PENALTY').filter((p) => p.source_id === id && !t.s.ledger.isReversed(p.id))).toHaveLength(0);
    t.s.tasks.setReasonTag(id, t.f.tagId('Trì hoãn'));
    expect(t.s.budget.balance()).toBe(295_000);
    expect(budgetRows(t, 'PENALTY').filter((r) => !t.s.budget.isReversed(r.id))).toHaveLength(1);
  });

  it('hoàn ngân sách độc lập với giao dịch XP (XP = 0)', () => {
    const t = createTestApp();
    t.f.balances(0, 0);
    const id = miss(t, 'HIGH');
    pass(t);
    expect(t.s.budget.balance()).toBe(290_000);
    t.s.tasks.setReasonTag(id, t.f.tagId('Bất khả kháng'));
    expect(t.s.budget.balance()).toBe(300_000);
  });

  it('hủy Task (đã bị phạt) với lý do miễn → hoàn cả XP và ngân sách', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    const id = miss(t, 'MEDIUM');
    pass(t);
    const spendable = t.s.ledger.balances().spendable;
    expect(t.s.budget.balance()).toBe(295_000);
    t.s.tasks.cancel(id, { reasonTagId: t.f.tagId('Bất khả kháng') });
    expect(t.s.budget.balance()).toBe(300_000);
    expect(t.s.ledger.balances().spendable).toBe(500);
    expect(spendable).toBeLessThan(500);
  });

  it('hủy Task quá hạn (chưa qua grace) với lý do không miễn → phạt ngay cả ngân sách', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    const id = miss(t, 'LOW');
    t.s.tasks.cancel(id, { reasonTagId: t.f.tagId('Trì hoãn') });
    expect(t.s.budget.balance()).toBe(298_000);
    pass(t);
    expect(budgetRows(t, 'PENALTY')).toHaveLength(1);
  });

  it('dời deadline với lý do không miễn → trừ ngay; lý do miễn → không trừ', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    const a = miss(t, 'MEDIUM', 'A');
    const b = miss(t, 'MEDIUM', 'B');
    const nd = iso(t.ctx.nowIso(), 48);
    t.s.tasks.missedReview(a, { reasonTagId: t.f.tagId('Trì hoãn'), action: 'RESCHEDULE', newDeadline: nd });
    t.s.tasks.missedReview(b, { reasonTagId: t.f.tagId('Bất khả kháng'), action: 'RESCHEDULE', newDeadline: nd });
    expect(budgetRows(t, 'PENALTY')).toMatchObject([{ amount_vnd: -5000, source_id: a }]);
  });
});
