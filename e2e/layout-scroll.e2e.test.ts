/**
 * E2E (U39): the Tasks board with many overdue tasks scrolls as ONE document - the rail stays pinned,
 * the layout box covers the whole scroll height and no inner element scrolls on its own.
 * Real API (SQLite :memory:) + real Vite dev server, Microsoft Edge headless.
 */
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright-core';
import { createServer, type ViteDevServer } from 'vite';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../apps/server/src/app.js';
import { SystemClock } from '../apps/server/src/core/clock.js';
import { openDb } from '../apps/server/src/core/db.js';

const ROOT = resolve(import.meta.dirname, '..');
let api: FastifyInstance;
let vite: ViteDevServer;
let browser: Browser;
let baseUrl: string;

beforeAll(async () => {
  const db = openDb(':memory:');
  const built = buildApp(db, new SystemClock());
  api = built.app;
  const ctx = built.ctx;
  await api.listen({ host: '127.0.0.1', port: 0 });
  const apiPort = (api.server.address() as { port: number }).port;
  const ids = Array.from({ length: 30 }, (_, i) =>
    ctx.db.transaction(() => ctx.services.tasks.create({ title: `Overdue task ${i}`, priority: 'MEDIUM', contribution: 10, estimatedDuration: 30, deadline: new Date(Date.now() + 864e5).toISOString() }))().id,
  );
  // The API refuses past deadlines: age them directly in the DB
  const upd = db.prepare('UPDATE tasks SET deadline = ? WHERE id = ?');
  ids.forEach((id, i) => upd.run(new Date(Date.now() - ((i % 4) + 1) * 864e5).toISOString(), id));
  vite = await createServer({
    configFile: join(ROOT, 'apps', 'web', 'vite.config.ts'), root: join(ROOT, 'apps', 'web'), logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, strictPort: false, proxy: { '/api': { target: `http://127.0.0.1:${apiPort}` } } },
  });
  await vite.listen();
  baseUrl = vite.resolvedUrls!.local[0]!.replace(/\/$/, '');
  browser = await chromium.launch({ channel: 'msedge', headless: true });
});

afterAll(async () => {
  await browser?.close();
  await vite?.close();
  await api?.close();
});

it('[U39] Board with many overdue tasks scrolls as one document; rail and layout never end early', async () => {
  for (const viewport of [{ width: 1919, height: 980 }, { width: 1366, height: 768 }]) {
    const page = await (await browser.newContext({ viewport, locale: 'en-GB' })).newPage();
    await page.goto(`${baseUrl}/tasks`);
    await page.getByText('Overdue task 0').first().waitFor();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const m = await page.evaluate(() => {
      const rail = document.querySelector('nav')!.getBoundingClientRect();
      const layout = document.getElementById('root')!.firstElementChild!.getBoundingClientRect();
      const scrollers = [...document.querySelectorAll('main *')].filter((e) => {
        const o = getComputedStyle(e).overflowY;
        return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1;
      }).length;
      return { sy: window.scrollY, railTop: rail.top, railH: rail.height, layoutBottom: layout.bottom + window.scrollY, docH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollers };
    });
    expect(m.sy).toBeGreaterThan(viewport.height); // the page really scrolls
    expect(m.railTop).toBe(0);
    expect(m.railH).toBe(viewport.height);
    expect(m.layoutBottom).toBeGreaterThanOrEqual(m.docH - 1);
    expect(m.scrollers).toBe(0);
    await page.context().close();
  }
});
