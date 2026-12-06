import { describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers.js';

// Phase 8 ticket 42 — Task chuộc lỗi + khóa cửa hàng. Đồng hồ cố định (10:00 giờ VN), DB in-memory.
const HOUR = 3600_000;
const iso = (base: string, hours: number) => new Date(new Date(base).getTime() + hours * HOUR).toISOString();
const miss = (t: TestApp, title = 'Học kanji') => t.f.taskRaw({ title, deadline: iso(t.ctx.nowIso(), -1) });
const pass = (t: TestApp, hours = 12) => { t.clock.advanceHours(hours); t.f.tick(); };
type Row = { id: string; kind: string; title: string; priority: string; contribution: number; goal_id: string; deadline: string; status: string; created_at: string };
const redemptions = (t: TestApp) => t.db.prepare("SELECT * FROM tasks WHERE kind = 'REDEMPTION' ORDER BY rowid").all() as Row[];
const addItem = async (t: TestApp) => (await t.api.post('/api/v1/shop/items', { name: 'Trà sữa', priceXp: 10 })).body.id as string;
const DEFAULTS = ['30 cái chống đẩy', '50 cái squat', '25 phút dọn phòng', '2 phút plank'];

describe('Ticket 42 — tạo Task chuộc lỗi', () => {
  it('migration: cột kind mặc định NORMAL', () => {
    const t = createTestApp();
    const id = t.f.taskRaw();
    expect((t.db.prepare('SELECT kind FROM tasks WHERE id = ?').get(id) as { kind: string }).kind).toBe('NORMAL');
    expect(t.s.tasks.get(id).kind).toBe('NORMAL');
  });

  it('phạt → đúng một Task chuộc lỗi: LOW, 0 contribution, hạn +24h, Goal "Việc chung" khi không có Sức khỏe', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    miss(t);
    pass(t);
    const r = redemptions(t);
    expect(r).toHaveLength(1);
    expect(DEFAULTS.map((d) => 'Chuộc lỗi: ' + d)).toContain(r[0]!.title);
    expect(r[0]).toMatchObject({ priority: 'LOW', contribution: 0, status: 'TODO' });
    expect(r[0]!.deadline).toBe(iso(r[0]!.created_at, 24));
    const general = t.db.prepare('SELECT id FROM goals WHERE is_system = 1').get() as { id: string };
    expect(r[0]!.goal_id).toBe(general.id);
    expect(t.s.tasks.get(r[0]!.id).kind).toBe('REDEMPTION');
  });

  it('dùng Goal "Sức khỏe" nếu có (không phân biệt dấu/hoa thường)', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    const health = t.f.goal({ title: 'SỨC KHỎE' });
    miss(t);
    pass(t);
    expect(redemptions(t)[0]!.goal_id).toBe(health);
  });

  it('nhiều phạt trong cùng ngày địa phương chỉ tạo một Task; sang ngày khác (sau khi xong) tạo Task mới', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    miss(t, 'A'); miss(t, 'B');
    pass(t);
    expect(redemptions(t)).toHaveLength(1);
    miss(t, 'C');
    pass(t, 0.5); t.f.tick();
    t.clock.advanceHours(0); // vẫn cùng ngày
    expect(redemptions(t)).toHaveLength(1);
    t.f.complete(redemptions(t)[0]!.id);
    miss(t, 'D');
    pass(t, 24);
    expect(redemptions(t)).toHaveLength(2);
  });

  it('lấy việc từ Settings (redemptionChoices)', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    t.f.settings({ redemptionChoices: ['10 phút thiền'] });
    miss(t);
    pass(t);
    expect(redemptions(t)[0]!.title).toBe('Chuộc lỗi: 10 phút thiền');
  });

  it('phạt 0 XP (và 0 ₫) vẫn tính là ngày có phạt', () => {
    const t = createTestApp();
    t.f.balances(0, 0);
    t.s.budget.spend('REDEEM', t.s.budget.balance(), 'TEST', null, 'setup');
    const events: any[] = [];
    t.ctx.events.on('penalty.applied', (p: any) => events.push(p));
    miss(t);
    pass(t);
    expect(events).toMatchObject([{ xpApplied: 0, budgetApplied: 0 }]);
    expect(redemptions(t)).toHaveLength(1);
    expect(events[0].redemptionTaskId).toBe(redemptions(t)[0]!.id);
  });

  it('thông báo phạt nêu Task chuộc lỗi và hạn', () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    t.f.settings({ redemptionChoices: ['30 cái chống đẩy'] });
    miss(t);
    pass(t);
    const n = t.db.prepare("SELECT title, body FROM notifications WHERE type = 'XP_PENALIZED'").all() as { title: string; body: string }[];
    expect(n).toHaveLength(1);
    expect(n[0]!.body).toBe('Task quá hạn bị phạt. Chuộc lỗi: 30 cái chống đẩy trước 22:00 mai');
  });

  it('Settings: redemptionChoices phải có 1–20 mục', async () => {
    const t = createTestApp();
    expect((await t.api.put('/api/v1/settings', { redemptionChoices: [] })).status).toBeGreaterThanOrEqual(400);
    expect((await t.api.put('/api/v1/settings', { redemptionChoices: Array.from({ length: 21 }, (_, i) => 'x' + i) })).status).toBeGreaterThanOrEqual(400);
    const ok = await t.api.put('/api/v1/settings', { redemptionChoices: ['a', 'b'] });
    expect(ok.status).toBe(200);
    expect(t.s.settings.get().redemptionChoices).toEqual(['a', 'b']);
  });
});

describe('Ticket 42 — hoàn thành, hủy/xóa, bỏ lỡ, khóa cửa hàng', () => {
  const setup = () => {
    const t = createTestApp();
    t.f.balances(500, 500);
    const goal = t.f.goal({ title: 'Sức khỏe', target: 1000 });
    miss(t);
    pass(t);
    const r = redemptions(t)[0]!;
    return { t, r, goal };
  };

  it('hoàn thành: 0 XP, không giao dịch XP, không tính tiến độ Goal, không tính giới hạn ngày', () => {
    const { t, r, goal } = setup();
    const before = t.s.ledger.balances();
    const dto = t.f.complete(r.id);
    expect(dto).toMatchObject({ kind: 'REDEMPTION', status: 'COMPLETED', xpReceived: 0 });
    expect(t.s.ledger.balances()).toEqual(before);
    expect(t.f.xpTx('TASK_REWARD').filter((x) => x.source_id === r.id)).toHaveLength(0);
    expect(t.f.count('contribution_ledger WHERE goal_id = ?', goal)).toBe(0);
    // chưa tiêu hao lượt có XP trong ngày của Goal: Task thường cùng Goal vẫn nhận XP
    const normal = t.f.task({ goalId: goal });
    expect(t.f.complete(normal.id).xpReceived).toBeGreaterThan(0);
  });

  it('hủy/xóa bị từ chối với REDEMPTION_PROTECTED; Task giữ nguyên', async () => {
    const { t, r } = setup();
    const c = await t.api.post(`/api/v1/tasks/${r.id}/cancel`, { reasonTagId: t.f.tagId('Trì hoãn') });
    expect(c.status).toBe(422);
    expect(c.body.error.code).toBe('REDEMPTION_PROTECTED');
    const d = await t.api.del(`/api/v1/tasks/${r.id}`);
    expect(d.status).toBe(422);
    expect(d.body.error.code).toBe('REDEMPTION_PROTECTED');
    expect(t.s.tasks.get(r.id).status).toBe('TODO');
    expect(() => t.s.tasks.cancel(r.id, { withoutReason: true })).toThrow();
    // Missed Review → CANCEL cũng bị chặn
    expect(() => t.s.tasks.missedReview(r.id, { reasonTagId: t.f.tagId('Bất khả kháng'), action: 'CANCEL' })).toThrow();
  });

  it('cửa hàng khóa khi còn Task chuộc lỗi: redeem trả SHOP_LOCKED, hoàn thành thì mở', async () => {
    const { t, r } = setup();
    const item = await addItem(t);
    const locked = await t.api.post(`/api/v1/shop/items/${item}/redeem`);
    expect(locked.status).toBe(422);
    expect(locked.body.error.code).toBe('SHOP_LOCKED');
    const list = (await t.api.get('/api/v1/shop/items')).body as { state: string; lockReason: string }[];
    expect(list[0]).toMatchObject({ state: 'LOCKED', lockReason: 'Finish your redemption task to unlock the shop' });
    t.f.complete(r.id);
    const ok = await t.api.post(`/api/v1/shop/items/${item}/redeem`);
    expect(ok.status).toBe(200);
  });

  it('bỏ lỡ Task chuộc lỗi: không phạt XP/ngân sách, không Task mới, shop vẫn khóa, hoàn thành muộn vẫn được', async () => {
    const { t, r } = setup();
    const xpBefore = t.f.xpTx('PENALTY').length;
    const budBefore = t.s.budget.balance();
    pass(t, 24 + 12);
    expect(t.f.xpTx('PENALTY')).toHaveLength(xpBefore);
    expect(t.s.budget.balance()).toBe(budBefore);
    expect(redemptions(t)).toHaveLength(1);
    expect(t.s.tasks.get(r.id)).toMatchObject({ status: 'TODO', missed: true });
    const item = await addItem(t);
    expect((await t.api.post(`/api/v1/shop/items/${item}/redeem`)).body.error.code).toBe('SHOP_LOCKED');
    t.f.complete(r.id);
    expect((await t.api.post(`/api/v1/shop/items/${item}/redeem`)).status).toBe(200);
    // đã xong muộn: không sinh Task mới trong những lần job sau
    t.f.tick();
    expect(redemptions(t)).toHaveLength(1);
  });

  it('Task chuộc lỗi vẫn là Task thường có hạn: gắn được phiên lịch (đồng bộ Google qua phiên)', async () => {
    const { t, r } = setup();
    const start = iso(t.ctx.nowIso(), 1);
    const res = await t.api.post(`/api/v1/tasks/${r.id}/sessions`, { start, end: iso(start, 0.25) });
    expect(res.status).toBe(201);
    expect(t.s.tasks.get(r.id).deadline).toBe(r.deadline);
  });

  it('không đổi được ưu tiên / Goal của Task chuộc lỗi', async () => {
    const { t, r } = setup();
    const res = await t.api.patch(`/api/v1/tasks/${r.id}`, { priority: 'HIGH' });
    expect(res.body.error.code).toBe('REDEMPTION_PROTECTED');
  });
});
