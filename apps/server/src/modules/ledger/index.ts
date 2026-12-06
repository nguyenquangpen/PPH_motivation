import { z } from 'zod';
import type { DashboardXpItemDto, XpSummaryDto } from '@pph/shared';
import type { HubModule } from '../../core/context.js';
import { BudgetService } from './budget.js';
import { LedgerService } from './service.js';

export const ledgerModule: HubModule = {
  name: 'ledger',
  init(ctx) {
    ctx.services.ledger = new LedgerService(ctx);
    ctx.services.budget = new BudgetService(ctx);
  },
  wire(ctx) {
    ctx.scheduler.register({ name: 'ledger.settle_pool', run: () => ctx.services.ledger.settlePool() });
    ctx.scheduler.register({ name: 'budget.allowance', run: (now) => ctx.services.budget.ensureAllowances(now) });
  },
  routes(app, ctx) {
    app.get('/api/v1/budget', async () => ctx.db.transaction(() => ctx.services.budget.summary())());
    app.get('/api/v1/xp/summary', async (): Promise<XpSummaryDto> => {
      const l = ctx.services.ledger;
      const s = ctx.services.settings.get();
      const b = l.balances();
      return {
        lifetimeXp: b.lifetime, spendableXp: b.spendable, level: l.levelOf(b.lifetime), xpPerLevel: s.xpPerLevel,
        xpToday: l.xpToday(), pool: l.pool(), poolTarget: s.poolTarget,
      };
    });
    app.get('/api/v1/xp/transactions', async (req) => {
      const q = z
        .object({
          type: z.string().optional(), sourceType: z.string().optional(), sourceId: z.string().optional(),
          from: z.string().optional(), to: z.string().optional(), page: z.coerce.number().int().min(1).optional(),
        })
        .parse(req.query);
      const r = ctx.services.ledger.listXp(q);
      const db = ctx.db;
      const title = (sql: string, id: string | null): string | null =>
        id ? ((db.prepare(sql).get(id) as { t: string } | undefined)?.t ?? null) : null;
      const items: DashboardXpItemDto[] = r.items.map((x) => {
        let sourceTitle: string | null = null;
        if (x.sourceType === 'TASK') sourceTitle = title('SELECT title t FROM tasks WHERE id = ?', x.sourceId);
        else if (x.sourceType === 'GOAL') sourceTitle = title('SELECT title t FROM goals WHERE id = ?', x.sourceId);
        else if (x.sourceType === 'MILESTONE') sourceTitle = title('SELECT title t FROM milestones WHERE id = ?', x.sourceId);
        else if (x.sourceType === 'REDEMPTION') sourceTitle = title('SELECT item_name t FROM redemptions WHERE id = ?', x.sourceId);
        return { ...x, sourceTitle };
      });
      return { ...r, items };
    });
    app.get('/api/v1/xp/daily', async (req) => {
      const q = z.object({ from: z.string(), to: z.string() }).parse(req.query);
      return ctx.services.ledger.dailyXp(q.from, q.to);
    });
    app.get('/api/v1/xp/reconciliation', async () => ctx.services.ledger.reconciliation());
  },
};
