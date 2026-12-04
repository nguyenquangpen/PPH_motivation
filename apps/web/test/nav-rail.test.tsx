import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { AppRoutes } from '../src/App';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

// Ticket 27 — thanh biểu tượng bên trái.
const quiet = (c: { method: string; url: string }) =>
  c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [makeTask()] } : undefined;

describe('Icon rail', () => {
  it('has Dashboard, Tasks, Goals, Rewards and Settings only, each with a title tooltip; no Activity', async () => {
    mockFetch(settingsHandler, quiet);
    renderWithProviders(<AppRoutes />, '/rewards');
    const rail = screen.getByRole('navigation', { name: 'Main' });
    const links = within(rail as HTMLElement).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual(['Dashboard', 'Tasks', 'Goals', 'Rewards', 'Settings']);
    for (const a of links) expect(a).toHaveAttribute('title', a.getAttribute('aria-label')!);
    expect(screen.queryByRole('link', { name: /Activity/i })).toBeNull();
    expect(screen.getByText('Productivity Hub')).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('redirects /activity to the dashboard', async () => {
    mockFetch(settingsHandler, quiet);
    renderWithProviders(<AppRoutes />, '/activity');
    expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening)/ })).toBeInTheDocument();
  });
});
