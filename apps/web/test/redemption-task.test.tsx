import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { RewardsPage } from '../src/pages/Rewards';
import { TaskMenu } from '../src/components/TaskMenu';
import { mockFetch, renderWithProviders, makeTask, settingsHandler } from './helpers';

const redemption = makeTask({ id: 'r-1', kind: 'REDEMPTION', title: 'Chuộc lỗi: 2 phút plank', priority: 'LOW', status: 'TODO' });
const rewardsMocks = (tasks: unknown[]) => [
  settingsHandler,
  (c: { url: string }) => (c.url === '/api/v1/budget' ? { body: { month: '2026-12', leftVnd: 245_000, monthlyVnd: 300_000, rolledOverVnd: 0 } } : undefined),
  (c: { url: string }) => (c.url === '/api/v1/xp/summary' ? { body: { lifetimeXp: 0, spendableXp: 5000, level: 1, xpPerLevel: 1000, xpToday: 0, pool: 0, poolTarget: 0 } } : undefined),
  (c: { url: string }) => (c.url === '/api/v1/shop/items' ? { body: [] } : undefined),
  (c: { url: string }) => (c.url === '/api/v1/shop/redemptions' ? { body: [] } : undefined),
  (c: { url: string }) => (c.url.startsWith('/api/v1/xp/transactions') ? { body: { items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 } } : undefined),
  (c: { url: string }) => (c.url.startsWith('/api/v1/tasks') ? { body: tasks } : undefined),
] as Parameters<typeof mockFetch>;

describe('Redemption task UI', () => {
  it('Rewards shows a banner linking to the open redemption task', async () => {
    mockFetch(...rewardsMocks([redemption]));
    renderWithProviders(<RewardsPage />);
    expect(await screen.findByText('Finish your redemption task to unlock the shop')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Chuộc lỗi: 2 phút plank' })[0]!.getAttribute('href')).toBe('/tasks/r-1');
  });

  it('Rewards shows no banner without a redemption task', async () => {
    mockFetch(...rewardsMocks([makeTask()]));
    renderWithProviders(<RewardsPage />);
    await screen.findByText(/Budget:/);
    expect(screen.queryByText('Finish your redemption task to unlock the shop')).toBeNull();
  });

  it('the task menu has no Cancel for a redemption task', async () => {
    mockFetch(settingsHandler);
    const { user } = renderWithProviders(<TaskMenu task={redemption} />) as any;
    const btn = screen.getByRole('button', { name: /Menu for/ });
    (user ? await user.click(btn) : btn.click());
    expect(await screen.findByRole('menuitem', { name: 'Edit' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Cancel' })).toBeNull();
  });
});
