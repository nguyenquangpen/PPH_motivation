import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { AppRoutes } from '../src/App';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

// Single-scroll layout (U39): the page scrolls as ONE document; rail, background and layout never end early.
const css = readFileSync(resolve(import.meta.dirname, '../src/index.css'), 'utf8');

describe('Single-scroll layout', () => {
  it('html/body/#root use min-height, never a fixed 100% height', () => {
    expect(css).not.toMatch(/html,\s*body,\s*#root\s*\{\s*height:\s*100%/);
    expect(css).toMatch(/html,\s*body,\s*#root\s*\{\s*min-height:\s*100%/);
  });

  it('Layout root grows with content; the rail is sticky and full viewport height', () => {
    mockFetch(settingsHandler, (c) => (c.url.startsWith('/api/v1/tasks') ? { body: [] } : undefined), (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined));
    const { container } = renderWithProviders(<AppRoutes />, '/tasks');
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain('min-h-screen');
    expect(root.className).not.toMatch(/(^|\s)h-(full|screen)(\s|$)/);
    const rail = screen.getByRole('navigation', { name: 'Main' });
    expect(rail.className).toContain('sticky');
    expect(rail.className).toContain('h-screen');
  });

  it('board columns do not scroll on their own (no nested scroll) and overdue cards come first with a count', async () => {
    const many = Array.from({ length: 22 }, (_, i) => makeTask({ id: 'o' + i, title: 'Overdue ' + i, missed: true, goalId: null }));
    mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [makeTask({ id: 'nd', title: 'No deadline', deadline: null }), ...many] } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
    );
    const { container } = renderWithProviders(<AppRoutes />, '/tasks');
    const todo = await screen.findByRole('region', { name: 'To Do' });
    await screen.findByText('Overdue 0');
    expect(container.querySelector('.overflow-y-auto, [class*="max-h-["]')).toBeNull();
    const items = todo.querySelectorAll('ul > li');
    expect(items[0]).toHaveTextContent('Overdue · 22');
    expect(todo.textContent!.indexOf('No deadline')).toBeGreaterThan(todo.textContent!.indexOf('Overdue 21'));
  });
});
