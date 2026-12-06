import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../src/App';
import { makeDashboard, mockFetch, renderWithProviders, settingsHandler } from './helpers';

// Ticket 39 — Rewards is the home page; Dashboard moves to /dashboard.
const handlers = [
  settingsHandler,
  (c: { method: string; url: string }) => (c.url === '/api/v1/dashboard' ? { body: makeDashboard() } : undefined),
  (c: { method: string; url: string }) => (c.url === '/api/v1/xp/summary' ? { body: { lifetimeXp: 250, spendableXp: 120, level: 3, xpPerLevel: 100, xpToday: 0, pool: 0, poolTarget: 0 } } : undefined),
  (c: { method: string; url: string }) => (c.url === '/api/v1/shop/items' ? { body: [] } : undefined),
  (c: { method: string; url: string }) => (c.url === '/api/v1/shop/redemptions' ? { body: [] } : undefined),
  (c: { method: string; url: string }) => (c.url.startsWith('/api/v1/xp/transactions') ? { body: { items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 } } : undefined),
  (c: { method: string; url: string }) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [] } : undefined),
];

const railLink = (name: string) => within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name });

describe('Rewards as home page', () => {
  Element.prototype.scrollIntoView = () => {};

  it('shows Rewards at / with its rail icon selected and no "Productivity Hub" text', async () => {
    mockFetch(...handlers);
    renderWithProviders(<AppRoutes />, '/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Rewards' })).toBeInTheDocument();
    expect(railLink('Rewards')).toHaveAttribute('aria-current', 'page');
    expect(railLink('Dashboard')).not.toHaveAttribute('aria-current');
    expect(screen.queryByText('Productivity Hub')).toBeNull();
  });

  it('shows the Dashboard at /dashboard with its rail icon selected', async () => {
    mockFetch(...handlers);
    renderWithProviders(<AppRoutes />, '/dashboard');
    expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening)/ })).toBeInTheDocument();
    expect(railLink('Dashboard')).toHaveAttribute('aria-current', 'page');
    expect(railLink('Rewards')).not.toHaveAttribute('aria-current');
  });

  it('redirects the old /rewards link to the root, keeping the hash', async () => {
    mockFetch(...handlers);
    renderWithProviders(<AppRoutes />, '/rewards#transactions');
    expect(await screen.findByRole('heading', { level: 1, name: 'Rewards' })).toBeInTheDocument();
    expect(railLink('Rewards')).toHaveAttribute('aria-current', 'page');
    // the #transactions deep link opens the history
    expect(await screen.findByRole('button', { name: 'Hide XP history' })).toBeInTheDocument();
  });

  it('Not Found links back to Rewards', async () => {
    mockFetch(...handlers);
    renderWithProviders(<AppRoutes />, '/nope');
    const a = await screen.findByRole('link', { name: 'Back to Rewards' });
    expect(a).toHaveAttribute('href', '/');
  });

  it('keeps XP history collapsed until opened; filters only show when open', async () => {
    const calls = mockFetch(...handlers);
    renderWithProviders(<AppRoutes />, '/');
    const show = await screen.findByRole('button', { name: 'Show XP history' });
    expect(screen.queryByRole('group', { name: 'Filter XP history' })).toBeNull();
    expect(calls.some((c) => c.url.startsWith('/api/v1/xp/transactions'))).toBe(false);
    await userEvent.click(show);
    expect(screen.getByRole('group', { name: 'Filter XP history' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hide XP history' }));
    expect(screen.queryByRole('group', { name: 'Filter XP history' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Show XP history' })).toBeInTheDocument();
  });
});
