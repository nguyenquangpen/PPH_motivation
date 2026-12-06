import { describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers.js';
import { openDb, migrate } from '../../src/core/db.js';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Phase 8 ticket 40 — ngân sách thưởng tiền thật. Đồng hồ cố định (10:00 ICT ngày 06/11/2026), DB in-memory.
const budget = async (t: TestApp) => (await t.api.get('/api/v1/budget')).body as { month: string; leftVnd: number; monthlyVnd: number; rolledOverVnd: number };
const entries = (t: TestApp) => t.db.prepare('SELECT kind, amount_vnd, source_id, reversed_entry_id FROM budget_ledger ORDER BY rowid').all() as
  { kind: string; amount_vnd: number; source_id: string | null; reversed_entry_id: string | null }[];
const item = async (t: TestApp, priceXp: number, priceVnd?: number, name = 'Trà sữa') =>
  (await t.api.post('/api/v1/shop/items', { name, priceXp, ...(priceVnd !== undefined ? { priceVnd } : {}) })).body as { id: string; priceVnd: number; state: string };
const itemState = async (t: TestApp, id: string) => ((await t.api.get('/api/v1/shop/items')).body as { id: string; state: string }[]).find((i) => i.id === id)!;

describe('Ticket 40 — allowance và cộng dồn', () => {
  it('tháng đầu = tháng cài, mặc định 300k; gọi lại không tạo trùng', async () => {
    const t = createTestApp();
    expect(await budget(t)).toEqual({ month: '2026-11', leftVnd: 300_000, monthlyVnd: 300_000, rolledOverVnd: 0 });
    t.f.tick(); t.f.tick(); await budget(t);
    expect(entries(t)).toEqual([{ kind: 'ALLOWANCE', amount_vnd: 300_000, source_id: '2026-11', reversed_entry_id: null }]);
  });

  it('sang tháng mới: thêm ALLOWANCE và cộng dồn số dư cũ (Rolled over)', async () => {
    const t = createTestApp();
    t.f.balances(1000, 1000);
    const it = await item(t, 200, 100_000);
    expect((await t.api.post(`/api/v1/shop/items/${it.id}/redeem`)).status).toBe(200);
    expect((await budget(t)).leftVnd).toBe(200_000);
    t.clock.set('2026-12-01T03:00:00.000Z');
    t.f.tick();
    expect(await budget(t)).toEqual({ month: '2026-12', leftVnd: 500_000, monthlyVnd: 300_000, rolledOverVnd: 200_000 });
  });

  it('bù các tháng bỏ lỡ khi khởi động (app tắt nhiều tháng)', async () => {
    const t = createTestApp();
    await budget(t);
    t.clock.set('2027-02-10T03:00:00.000Z');
    t.f.tick();
    expect(entries(t).filter((e) => e.kind === 'ALLOWANCE').map((e) => e.source_id)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect((await budget(t)).leftVnd).toBe(1_200_000);
  });

  it('tháng theo giờ địa phương: 00:30 ICT ngày 1 đã là tháng mới dù UTC còn tháng cũ', async () => {
    const t = createTestApp('2026-11-30T16:59:00.000Z');
    expect((await budget(t)).month).toBe('2026-11');
    t.clock.set('2026-11-30T17:30:00.000Z');
    expect((await budget(t)).month).toBe('2026-12');
  });

  it('đổi số tiền chỉ áp dụng từ tháng sau', async () => {
    const t = createTestApp();
    await budget(t);
    expect((await t.api.put('/api/v1/settings', { monthlyBudgetVnd: 500_000 })).status).toBe(200);
    expect(await budget(t)).toMatchObject({ month: '2026-11', leftVnd: 300_000, monthlyVnd: 300_000 });
    t.clock.set('2026-12-02T03:00:00.000Z');
    t.f.tick();
    expect(await budget(t)).toMatchObject({ month: '2026-12', leftVnd: 800_000, monthlyVnd: 500_000, rolledOverVnd: 300_000 });
  });

  it('đổi số tiền trước khi có ALLOWANCE nào vẫn chốt tháng hiện tại bằng số cũ', async () => {
    const t = createTestApp();
    await t.api.put('/api/v1/settings', { monthlyBudgetVnd: 100_000 });
    expect(await budget(t)).toMatchObject({ leftVnd: 300_000, monthlyVnd: 300_000 });
  });

  it('settings: monthlyBudgetVnd mặc định 300000, số nguyên ≥ 0', async () => {
    const t = createTestApp();
    expect((await t.api.get('/api/v1/settings')).body.monthlyBudgetVnd).toBe(300_000);
    expect((await t.api.put('/api/v1/settings', { monthlyBudgetVnd: -1 })).status).toBe(400);
    expect((await t.api.put('/api/v1/settings', { monthlyBudgetVnd: 1.5 })).status).toBe(400);
    expect((await t.api.put('/api/v1/settings', { monthlyBudgetVnd: 0 })).status).toBe(200);
  });
});

describe('Ticket 40 — đổi thưởng và ngân sách', () => {
  it('đổi thưởng ghi REDEEM cùng lúc với XP; đảo thì hoàn cả XP và ngân sách', async () => {
    const t = createTestApp();
    t.f.balances(1000, 1000);
    const it = await item(t, 400, 20_000);
    const r = await t.api.post(`/api/v1/shop/items/${it.id}/redeem`);
    expect(r.status).toBe(200);
    expect(r.body.priceVnd).toBe(20_000);
    expect(t.f.xpTx('REDEEM')).toHaveLength(1);
    expect(entries(t).filter((e) => e.kind === 'REDEEM')).toEqual([{ kind: 'REDEEM', amount_vnd: -20_000, source_id: r.body.id, reversed_entry_id: null }]);
    expect((await budget(t)).leftVnd).toBe(280_000);
    const u = await t.api.post(`/api/v1/shop/redemptions/${r.body.id}/undo`);
    expect(u.status).toBe(200);
    expect((await budget(t)).leftVnd).toBe(300_000);
    expect(entries(t).at(-1)).toMatchObject({ kind: 'REVERSAL', amount_vnd: 20_000 });
    expect((await t.api.post(`/api/v1/shop/redemptions/${r.body.id}/undo`)).status).toBe(409);
    expect((await budget(t)).leftVnd).toBe(300_000);
  });

  it('món 0 ₫ không chạm ngân sách', async () => {
    const t = createTestApp();
    t.f.balances(1000, 1000);
    const it = await item(t, 200);
    expect(it.priceVnd).toBe(0);
    expect((await t.api.post(`/api/v1/shop/items/${it.id}/redeem`)).status).toBe(200);
    expect(entries(t).map((e) => e.kind)).toEqual(['ALLOWANCE']);
    expect((await budget(t)).leftVnd).toBe(300_000);
  });

  it('món đắt hơn ngân sách còn lại: OUT_OF_BUDGET, đổi bị từ chối, không trừ gì', async () => {
    const t = createTestApp();
    t.f.balances(100_000, 100_000);
    const it = await item(t, 1000, 350_000);
    expect(await itemState(t, it.id)).toMatchObject({ state: 'OUT_OF_BUDGET' });
    const r = await t.api.post(`/api/v1/shop/items/${it.id}/redeem`);
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('OUT_OF_BUDGET');
    expect(t.f.xpTx('REDEEM')).toHaveLength(0);
    expect((await budget(t)).leftVnd).toBe(300_000);
  });

  it('thứ tự trạng thái: LOCKED trước OUT_OF_BUDGET trước INSUFFICIENT_XP; đủ cả hai thì AVAILABLE', async () => {
    const t = createTestApp();
    const locked = (await t.api.post('/api/v1/shop/items', { name: 'A', priceXp: 100, priceVnd: 999_000, unlockType: 'LEVEL', unlockValue: '5' })).body;
    const oob = await item(t, 100, 999_000, 'B');
    const poor = await item(t, 100, 10_000, 'C');
    expect(await itemState(t, locked.id)).toMatchObject({ state: 'LOCKED' });
    expect(await itemState(t, oob.id)).toMatchObject({ state: 'OUT_OF_BUDGET' }); // XP = 0 nhưng hết tiền thắng
    expect(await itemState(t, poor.id)).toMatchObject({ state: 'INSUFFICIENT_XP' });
    t.f.balances(500, 500);
    expect(await itemState(t, poor.id)).toMatchObject({ state: 'AVAILABLE' });
  });

  it('ngân sách không bao giờ âm: hai món vừa đủ, món thứ ba bị khóa', async () => {
    const t = createTestApp();
    t.f.balances(5000, 5000);
    const a = await item(t, 100, 150_000, 'A');
    const b = await item(t, 100, 150_000, 'B');
    const c = await item(t, 100, 1_000, 'C');
    expect((await t.api.post(`/api/v1/shop/items/${a.id}/redeem`)).status).toBe(200);
    expect((await t.api.post(`/api/v1/shop/items/${b.id}/redeem`)).status).toBe(200);
    expect((await budget(t)).leftVnd).toBe(0);
    expect(await itemState(t, c.id)).toMatchObject({ state: 'OUT_OF_BUDGET' });
    expect((await t.api.post(`/api/v1/shop/items/${c.id}/redeem`)).status).toBe(422);
    expect((await budget(t)).leftVnd).toBe(0);
  });

  it('sửa món đổi được priceVnd', async () => {
    const t = createTestApp();
    const it = await item(t, 100, 10_000);
    const p = await t.api.patch(`/api/v1/shop/items/${it.id}`, { priceVnd: 40_000 });
    expect(p.body.priceVnd).toBe(40_000);
    expect((await t.api.patch(`/api/v1/shop/items/${it.id}`, { priceVnd: -5 })).status).toBe(400);
  });
});

describe('Ticket 40 — migration điền giá tiền', () => {
  it('price_xp >= 800 → ×50 ₫, còn lại 0 ₫ (800 XP = 40k, 12.000 XP = 600k, 200 XP = 0)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pph-mig-'));
    const src = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'migrations');
    const files = readdirSync(src).filter((f) => f.endsWith('.sql')).sort();
    const before = files.filter((f) => f < '012');
    mkdirSync(dir, { recursive: true });
    for (const f of before) writeFileSync(join(dir, f), readFileSync(join(src, f)));
    const db = openDb(':memory:', { migrationsDir: dir });
    const ins = db.prepare("INSERT INTO reward_items (id, name, price_xp, created_at, updated_at) VALUES (?, ?, ?, 'x', 'x')");
    ins.run('a', 'Nghỉ', 200); ins.run('b', 'Cafe', 800); ins.run('c', 'Du lịch', 12_000); ins.run('d', 'Gần', 799);
    for (const f of files.filter((x) => x >= '012')) writeFileSync(join(dir, f), readFileSync(join(src, f)));
    migrate(db, dir);
    const price = (id: string) => (db.prepare('SELECT price_vnd p FROM reward_items WHERE id = ?').get(id) as { p: number }).p;
    expect([price('a'), price('b'), price('c'), price('d')]).toEqual([0, 40_000, 600_000, 0]);
  });
});
