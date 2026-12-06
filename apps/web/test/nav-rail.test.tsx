import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { AppRoutes } from '../src/App';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

// Ticket 27 — thanh biểu tượng bên trái.
const quiet = (c: { method: string; url: string }) =>
  c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [makeTask()] } : undefined;

describe('Icon rail', () => {
  it('has Rewards, Tasks, Goals, Dashboard and Settings in that order, each with a title tooltip; no Activity', async () => {
    mockFetch(settingsHandler, quiet);
    renderWithProviders(<AppRoutes />, '/');
    const rail = screen.getByRole('navigation', { name: 'Main' });
    const links = within(rail as HTMLElement).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual(['Rewards', 'Tasks', 'Goals', 'Dashboard', 'Settings']);
    for (const a of links) expect(a).toHaveAttribute('title', a.getAttribute('aria-label')!);
    expect(screen.queryByRole('link', { name: /Activity/i })).toBeNull();
    expect(screen.queryByText('Productivity Hub')).toBeNull();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('redirects /activity to /dashboard', async () => {
    mockFetch(settingsHandler, quiet);
    renderWithProviders(<AppRoutes />, '/activity');
    expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening)/ })).toBeInTheDocument();
  });
});
