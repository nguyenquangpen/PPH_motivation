import type { DB } from './db.js';
import { ErrorCode } from '@pph/shared';
import { rule } from './errors.js';

/** Dấu vân tay của request gắn với một Idempotency-Key. */
export type OperationBinding = { method: string; route: string; bodyHash: string };

/**
 * Chạy fn đúng một lần cho mỗi operation key. Gọi lại với cùng key trả về kết quả đã lưu.
 * Phải được gọi BÊN TRONG transaction để lưu kết quả và thay đổi nghiệp vụ cùng lúc.
 * key undefined → luôn chạy (không chống trùng).
 * binding: nếu key đã dùng cho method/route/body khác → 422 IDEMPOTENCY_KEY_REUSED.
 * storeResponse=false: chỉ chạy fn, không lưu gì (response chứa bí mật dạng rõ).
 */
export function withOperation<T>(db: DB, key: string | undefined, nowIso: string, fn: () => T, binding?: OperationBinding, storeResponse = true): T {
  if (!key || !storeResponse) return fn();
  const existing = db.prepare('SELECT response, method, route, body_hash FROM operations WHERE key = ?').get(key) as
    | { response: string; method: string | null; route: string | null; body_hash: string | null }
    | undefined;
  if (existing) {
    const legacy = existing.method === null;
    if (binding && !legacy && (existing.method !== binding.method || existing.route !== binding.route || existing.body_hash !== binding.bodyHash)) {
      throw rule(ErrorCode.IDEMPOTENCY_KEY_REUSED, 'Idempotency-Key đã được dùng cho một request khác (method, route hoặc body khác)');
    }
    return JSON.parse(existing.response) as T;
  }
  const result = fn();
  db.prepare('INSERT INTO operations (key, response, created_at, method, route, body_hash) VALUES (?, ?, ?, ?, ?, ?)').run(
    key,
    JSON.stringify(result ?? null),
    nowIso,
    binding?.method ?? null,
    binding?.route ?? null,
    binding?.bodyHash ?? null,
  );
  return result;
}

/** Xóa bản ghi idempotency cũ hơn `days` ngày. */
export function purgeOperations(db: DB, nowIso: string, days = 30): number {
  const cutoff = new Date(new Date(nowIso).getTime() - days * 86_400_000).toISOString();
  return db.prepare('DELETE FROM operations WHERE created_at < ?').run(cutoff).changes;
}
