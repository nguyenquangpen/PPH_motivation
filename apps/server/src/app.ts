import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { ErrorCode } from '@pph/shared';
import type { AppContext, AppOptions, Services } from './core/context.js';
import type { Clock } from './core/clock.js';
import type { DB } from './core/db.js';
import { DomainError } from './core/errors.js';
import { EventBus } from './core/events.js';
import { purgeOperations } from './core/idempotency.js';
import { Scheduler } from './core/scheduler.js';
import { seedIfEmpty } from './core/seed.js';
import { MODULES } from './modules/index.js';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Hostname (chữ thường, không port, không ngoặc IPv6) của header Host; thiếu → ''. */
function hostnameOf(host: string | undefined): string {
  if (!host) return '';
  const h = host.trim().toLowerCase();
  if (h.startsWith('[')) return h.slice(1, Math.max(h.indexOf(']'), 1));
  const i = h.lastIndexOf(':');
  return i === -1 ? h : h.slice(0, i);
}

const isApiPath = (url: string): boolean => url.split('?')[0]!.startsWith('/api/');

/** Endpoint ingest của app tích hợp xác thực bằng API key nên miễn X-PPH-Client (app tiếng Nhật gọi không có header). */
const isClientHeaderExempt = (method: string, url: string): boolean =>
  method === 'POST' && url.split('?')[0] === '/api/v1/integrations/events';

export function buildContext(db: DB, clock: Clock, options: AppOptions = {}): AppContext {
  const ctx: AppContext = {
    db,
    clock,
    events: new EventBus(),
    scheduler: new Scheduler(db),
    services: {} as Services,
    options,
    nowIso: () => clock.now().toISOString(),
    tz: () => ctx.services.settings.get().timezone,
  };
  seedIfEmpty(db, ctx.nowIso(), { timezone: options.initialTimezone });
  for (const m of MODULES) m.init(ctx);
  for (const m of MODULES) m.wire?.(ctx);
  // Bản ghi idempotency chỉ giữ 30 ngày.
  ctx.scheduler.register({ name: 'idempotency.purge', run: (now) => void purgeOperations(db, now, 30) });
  return ctx;
}

export function buildApp(db: DB, clock: Clock, options: AppOptions = {}): { app: FastifyInstance; ctx: AppContext } {
  const ctx = buildContext(db, clock, options);
  const app = Fastify({ logger: false });

  // NFR-009: chỉ chấp nhận kết nối từ chính laptop
  app.addHook('onRequest', async (req, reply) => {
    if (!LOOPBACK.has(req.ip)) {
      return reply.code(403).send({ error: { code: ErrorCode.FORBIDDEN, message: 'Chỉ truy cập từ localhost' } });
    }
    // Chống DNS rebinding: chỉ nhận tên host loopback (bỏ qua port, để proxy Vite dev vẫn chạy).
    if (!LOOPBACK_HOSTS.has(hostnameOf(req.headers.host))) {
      return reply.code(403).send({ error: { code: ErrorCode.FORBIDDEN, message: 'Host không hợp lệ' } });
    }
    // Chống CSRF: request ghi dưới /api phải có X-PPH-Client (trình duyệt cross-site không thêm được nếu không có CORS preflight).
    if (WRITE_METHODS.has(req.method) && isApiPath(req.url) && !isClientHeaderExempt(req.method, req.url)) {
      const h = req.headers['x-pph-client'];
      if (typeof h !== 'string' || h.trim() === '') {
        return reply.code(403).send({ error: { code: ErrorCode.FORBIDDEN, message: 'Thiếu header X-PPH-Client' } });
      }
    }
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof DomainError) {
      return reply.code(err.httpStatus).send({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: { code: ErrorCode.VALIDATION, message: 'Dữ liệu không hợp lệ', details: { issues: err.issues } } });
    }
    const fe = err as { statusCode?: number; message: string };
    if (fe.statusCode && fe.statusCode < 500) {
      return reply.code(fe.statusCode).send({ error: { code: ErrorCode.VALIDATION, message: fe.message } });
    }
    console.error(err);
    return reply.code(500).send({ error: { code: 'INTERNAL', message: 'Lỗi hệ thống' } });
  });

  app.get('/api/v1/health', async () => ({ ok: true, now: ctx.nowIso() }));
  for (const m of MODULES) m.routes?.(app, ctx);
  return { app, ctx };
}
