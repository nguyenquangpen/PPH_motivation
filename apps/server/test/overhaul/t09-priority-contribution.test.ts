import { cpSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { migrate } from '../../src/core/db.js';
import { createTestApp } from '../helpers.js';

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'migrations');

const body = (o: Record<string, unknown> = {}) => ({ title: 'Task', priority: 'MEDIUM', estimatedDuration: 60, deadline: '2026-11-20', ...o });

describe('Ticket 09 — ưu tiên 3 mức, Contribution tự tính', () => {
  it('Contribution tự gán 20/50/100 theo ưu tiên, bỏ qua contribution client gửi', async () => {
    const t = createTestApp();
    const got: Record<string, number> = {};
    for (const priority of ['LOW', 'MEDIUM', 'HIGH']) {
      const r = await t.api.post('/api/v1/tasks', body({ priority, contribution: 7 }));
      expect(r.status).toBe(201);
      got[priority] = r.body.contribution;
    }
    expect(got).toEqual({ LOW: 20, MEDIUM: 50, HIGH: 100 });
  });

  it('Tạo Task không gửi contribution vẫn hợp lệ', async () => {
    const t = createTestApp();
    const r = await t.api.post('/api/v1/tasks', body({ priority: 'HIGH' }));
    expect(r.status).toBe(201);
    expect(r.body.contribution).toBe(100);
  });

  it('API từ chối CRITICAL bằng 422 (tạo và sửa)', async () => {
    const t = createTestApp();
    const r = await t.api.post('/api/v1/tasks', body({ priority: 'CRITICAL' }));
    expect(r.status).toBe(422);
    const ok = await t.api.post('/api/v1/tasks', body());
    const u = await t.api.patch('/api/v1/tasks/' + ok.body.id, { priority: 'CRITICAL' });
    expect(u.status).toBe(422);
    expect((await t.api.get('/api/v1/tasks/' + ok.body.id)).body.priority).toBe('MEDIUM');
  });

  it('Đổi ưu tiên Task đang mở thì tính lại Contribution; contribution gửi kèm bị bỏ qua', async () => {
    const t = createTestApp();
    const c = await t.api.post('/api/v1/tasks', body({ priority: 'LOW' }));
    expect(c.body.contribution).toBe(20);
    const u = await t.api.patch('/api/v1/tasks/' + c.body.id, { priority: 'HIGH', contribution: 5 });
    expect(u.status).toBe(200);
    expect(u.body.contribution).toBe(100);
    const same = await t.api.patch('/api/v1/tasks/' + c.body.id, { title: 'Đổi tên', contribution: 5 });
    expect(same.body.contribution).toBe(100);
  });

  it('Task cũ giữ Contribution đã lưu cho tới khi đổi ưu tiên', async () => {
    const t = createTestApp();
    const id = t.f.taskRaw({ contribution: 30 });
    const a = await t.api.patch('/api/v1/tasks/' + id, { title: 'Sửa tên' });
    expect(a.body.contribution).toBe(30);
    const b = await t.api.patch('/api/v1/tasks/' + id, { priority: 'LOW' });
    expect(b.body.contribution).toBe(20);
  });

  it('Task đã hoàn thành: đổi ưu tiên không làm đổi Contribution đã ghi', async () => {
    const t = createTestApp();
    const c = await t.api.post('/api/v1/tasks', body({ priority: 'HIGH' }));
    t.f.complete(c.body.id);
    const u = await t.api.patch('/api/v1/tasks/' + c.body.id, { priority: 'LOW' });
    expect(u.status).toBe(200);
    expect(u.body.contribution).toBe(100);
  });

  it('Migration đổi CRITICAL thành HIGH, giữ nguyên Contribution đã lưu', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pph-mig-'));
    for (const f of readdirSync(MIGRATIONS).filter((n) => n < '004')) cpSync(join(MIGRATIONS, f), join(dir, f));
    const db = new Database(':memory:');
    migrate(db, dir);
    db.prepare("INSERT INTO tasks (id, title, priority, contribution, estimated_duration, status, created_at, updated_at) VALUES ('t1','x','CRITICAL',77,30,'TODO','2026-01-01','2026-01-01')").run();
    migrate(db, MIGRATIONS);
    const r = db.prepare("SELECT priority, contribution FROM tasks WHERE id='t1'").get() as { priority: string; contribution: number };
    expect(r).toEqual({ priority: 'HIGH', contribution: 77 });
  });
});
