import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import type { AppContext } from './context.js';
import { withOperation } from './idempotency.js';

/** Header Idempotency-Key của request (nếu có). */
export const idemKey = (req: FastifyRequest): string | undefined => {
  const h = req.headers['idempotency-key'];
  return typeof h === 'string' && h.length > 0 ? h : undefined;
};

/**
 * Chạy fn trong transaction + idempotency theo header Idempotency-Key.
 * Key gắn với method + URL (gồm path param, query) + hash body; dùng lại cho request khác → 422.
 * opts.storeResponse=false: không lưu response (vd tạo API key chứa key dạng rõ).
 */
export function idempotent<T>(ctx: AppContext, req: FastifyRequest, fn: () => T, opts: { storeResponse?: boolean } = {}): T {
  const binding = {
    method: req.method,
    route: req.url,
    bodyHash: createHash('sha256').update(JSON.stringify(req.body ?? null)).digest('hex'),
  };
  return ctx.db.transaction(() => withOperation(ctx.db, idemKey(req), ctx.nowIso(), fn, binding, opts.storeResponse ?? true))();
}
