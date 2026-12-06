import { ErrorCode, type BudgetDto } from '@pph/shared';
import type { AppContext } from '../../core/context.js';
import { conflict, notFound } from '../../core/errors.js';
import { newId } from '../../core/ids.js';
import { localDate, monthOf } from '../../core/time.js';

export type BudgetKind = 'ALLOWANCE' | 'REDEEM' | 'PENALTY' | 'REVERSAL';

type EntryRow = {
  id: string; kind: BudgetKind; amount_vnd: number; source_type: string; source_id: string | null;
  reversed_entry_id: string | null; reason: string | null; created_at: string;
};

const START_KEY = '__budget_start_month';

const nextMonth = (m: string): string => {
  const [y, mo] = m.split('-').map(Number) as [number, number];
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
};

/**
 * Ngân sách thưởng (Phase 8). Sổ bút toán: số dư = tổng amount_vnd, không bao giờ âm.
 * ALLOWANCE mỗi tháng địa phương (chống trùng theo khóa tháng, bù khi khởi động); đổi số tiền trong Settings chỉ áp dụng từ tháng sau.
 */
export class BudgetService {
  constructor(private ctx: AppContext) {}

  /** Thêm ALLOWANCE cho mọi tháng từ tháng cài đặt đến tháng hiện tại còn thiếu. Idempotent. */
  ensureAllowances(nowIso: string = this.ctx.nowIso()): void {
    const db = this.ctx.db;
    const current = monthOf(localDate(nowIso, this.ctx.tz()));
    const last = (db.prepare("SELECT MAX(source_id) m FROM budget_ledger WHERE kind = 'ALLOWANCE'").get() as { m: string | null }).m;
    if (last && last >= current) return;
    let start = (db.prepare('SELECT value FROM settings WHERE key = ?').get(START_KEY) as { value: string } | undefined)?.value;
    if (!start) {
      start = current;
      db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)').run(START_KEY, start, nowIso);
    }
    const amount = this.ctx.services.settings.get().monthlyBudgetVnd;
    const has = db.prepare("SELECT 1 FROM budget_ledger WHERE kind = 'ALLOWANCE' AND source_id = ?");
    for (let m = start; m <= current; m = nextMonth(m)) {
      if (has.get(m)) continue;
      this.insert('ALLOWANCE', amount, 'MONTH', m, null, `Ngân sách tháng ${m}`, nowIso);
    }
  }

  /** Số dư hiện tại (₫). */
  balance(): number {
    this.ensureAllowances();
    return this.rawBalance();
  }

  summary(): BudgetDto {
    this.ensureAllowances();
    const month = monthOf(localDate(this.ctx.nowIso(), this.ctx.tz()));
    const db = this.ctx.db;
    const a = db.prepare("SELECT rowid r, amount_vnd v FROM budget_ledger WHERE kind = 'ALLOWANCE' AND source_id = ?").get(month) as
      { r: number; v: number } | undefined;
    const rolled = a
      ? (db.prepare('SELECT COALESCE(SUM(amount_vnd),0) s FROM budget_ledger WHERE rowid < ?').get(a.r) as { s: number }).s
      : 0;
    return { month, leftVnd: this.rawBalance(), monthlyVnd: a?.v ?? 0, rolledOverVnd: rolled };
  }

  /** Bút toán trừ tiền (amount > 0 là số tiền trừ). Không bao giờ để số dư âm. */
  spend(kind: 'REDEEM' | 'PENALTY', amount: number, sourceType: string, sourceId: string | null, reason: string): string {
    return this.insert(kind, -amount, sourceType, sourceId, null, reason, this.ctx.nowIso());
  }

  /** Đảo một bút toán đúng một lần (REVERSAL cộng lại số tiền đã trừ). */
  reverse(entryId: string, reason: string): string {
    const orig = this.ctx.db.prepare('SELECT * FROM budget_ledger WHERE id = ?').get(entryId) as EntryRow | undefined;
    if (!orig) throw notFound('Bút toán ngân sách');
    if (orig.kind === 'REVERSAL' || orig.kind === 'ALLOWANCE') throw conflict(ErrorCode.CONFLICT, 'Không thể đảo bút toán này');
    if (this.isReversed(entryId)) throw conflict(ErrorCode.ALREADY_REVERSED, 'Bút toán đã được đảo');
    return this.insert('REVERSAL', -orig.amount_vnd, orig.source_type, orig.source_id, entryId, reason, this.ctx.nowIso());
  }

  isReversed(entryId: string): boolean {
    return !!this.ctx.db.prepare('SELECT 1 FROM budget_ledger WHERE reversed_entry_id = ?').get(entryId);
  }

  private rawBalance(): number {
    return (this.ctx.db.prepare('SELECT COALESCE(SUM(amount_vnd),0) s FROM budget_ledger').get() as { s: number }).s;
  }

  private insert(kind: BudgetKind, amount: number, sourceType: string, sourceId: string | null, reversedId: string | null,
    reason: string | null, at: string): string {
    if (amount < 0 && this.rawBalance() + amount < 0) throw new Error('Ngân sách không được âm');
    const id = newId();
    this.ctx.db
      .prepare('INSERT INTO budget_ledger (id, kind, amount_vnd, source_type, source_id, reversed_entry_id, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, kind, amount, sourceType, sourceId, reversedId, reason, at);
    return id;
  }
}
