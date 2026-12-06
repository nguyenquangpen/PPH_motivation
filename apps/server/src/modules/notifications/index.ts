import { z } from 'zod';
import type { NotificationListDto } from '@pph/shared';
import type { HubModule } from '../../core/context.js';
import { NotificationService } from './service.js';

/**
 * F-19. notify()/existsEver()/hideForObject() là CORE.
 * Rule: LEVEL_UP, POOL_REWARD (event xp.transaction_created); job SESSION_START (ticket 18).
 */
export const notificationsModule: HubModule = {
  name: 'notifications',
  init(ctx) {
    ctx.services.notifications = new NotificationService(ctx);
  },
  wire(ctx) {
    ctx.events.on('xp.transaction_created', (tx) => ctx.services.notifications.onXpTransaction(tx));
    ctx.events.on('penalty.applied', (p) => ctx.services.notifications.onPenalized(p));
    ctx.events.on('level.down', (p) => ctx.services.notifications.onLevelDown(p));
    ctx.scheduler.register({ name: 'notifications.session_start', run: (nowIso) => ctx.services.notifications.runSessionStart(nowIso) });
  },
  routes(app, ctx) {
    const svc = () => ctx.services.notifications;
    app.get('/api/v1/notifications', async (req): Promise<NotificationListDto> => {
      const q = z.object({ unread: z.enum(['true', 'false']).optional() }).parse(req.query);
      return { items: svc().list({ unreadOnly: q.unread === 'true' }), unreadCount: svc().unreadCount() };
    });
    app.post('/api/v1/notifications/read-all', async () => ctx.db.transaction(() => svc().readAll())());
    app.post('/api/v1/notifications/:id/read', async (req) => {
      const { id } = z.object({ id: z.string() }).parse(req.params);
      return ctx.db.transaction(() => svc().markRead(id))();
    });
  },
};
