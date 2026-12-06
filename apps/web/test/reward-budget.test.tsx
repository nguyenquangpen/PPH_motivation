import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RewardsPage } from '../src/pages/Rewards';
import { GeneralSection } from '../src/pages/Settings';
import { fmtVnd } from '../src/lib/format';
import { mockFetch, renderWithProviders, settingsHandler } from './helpers';

const item = (o: Record<string, unknown>) => ({ description: null, icon: null, unlockType: null, unlockValue: null, missingXp: 0, lockReason: null, ...o });
const rewardsMocks = (items: unknown[], budget = { month: '2026-12', leftVnd: 245_000, monthlyVnd: 300_000, rolledOverVnd: 40_000 }) => [
  settingsHandler,
  (c: { url: string }) => (c.url === '/api/v1/budget' ? { body: budget } : undefined),
  (c: { url: string }) => (c.url === '/api/v1/xp/summary' ? { body: { lifetimeXp: 0, spendableXp: 5000, level: 1, xpPerLevel: 1000, xpToday: 0, pool: 0, poolTarget: 0 } } : undefined),
  (c: { url: string }) => (c.url === '/api/v1/shop/items' ? { body: items } : undefined),
  (c: { url: string }) => (c.url === '/api/v1/shop/redemptions' ? { body: [] } : undefined),
  (c: { url: string }) => (c.url.startsWith('/api/v1/xp/transactions') ? { body: { items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 } } : undefined),
] as Parameters<typeof mockFetch>;

describe('fmtVnd', () => {
  it('uses k for whole thousands', () => {
    expect(fmtVnd(245_000)).toBe('245k ₫');
    expect(fmtVnd(0)).toBe('0 ₫');
    expect(fmtVnd(1_500)).toBe('1,500 ₫');
    expect(fmtVnd(1_500_000)).toBe('1,500k ₫');
  });
});

describe('Rewards budget', () => {
  it('shows the budget card with the rolled-over part, and locks out-of-budget items', async () => {
    mockFetch(...rewardsMocks([
      item({ id: 'i1', name: 'Coffee', priceXp: 100, priceVnd: 40_000, state: 'AVAILABLE' }),
      item({ id: 'i2', name: 'Trip', priceXp: 1000, priceVnd: 600_000, state: 'OUT_OF_BUDGET' }),
    ]));
    renderWithProviders(<RewardsPage />);
    expect(await screen.findByText(/Budget: 245k ₫ left of 300k ₫/)).toHaveTextContent('(+40k ₫ rolled over)');
    expect(await screen.findByText('Out of budget this month')).toBeInTheDocument();
    const buttons = await screen.findAllByRole('button', { name: 'Redeem' });
    expect(buttons[0]).toBeEnabled();
    expect(buttons[1]).toBeDisabled();
  });

  it('hides the rolled-over part when it is zero', async () => {
    mockFetch(...rewardsMocks([], { month: '2026-11', leftVnd: 300_000, monthlyVnd: 300_000, rolledOverVnd: 0 }));
    renderWithProviders(<RewardsPage />);
    expect(await screen.findByText(/Budget: 300k ₫ left of 300k ₫/)).not.toHaveTextContent('rolled over');
  });

  it('suggests the XP price from the cost (20 XP per 1,000 ₫) and keeps it editable', async () => {
    const calls = mockFetch(
      ...rewardsMocks([]),
      (c) => (c.method === 'POST' && c.url === '/api/v1/shop/items' ? { status: 201, body: item({ id: 'n', name: 'Cake', priceXp: 100, priceVnd: 50_000, state: 'AVAILABLE' }) } : undefined),
    );
    renderWithProviders(<RewardsPage />);
    await userEvent.click(await screen.findByRole('button', { name: '+ Add item' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Cake');
    await userEvent.type(within(dialog).getByLabelText('Cost (₫)'), '50000');
    expect(within(dialog).getByLabelText('Price (XP)')).toHaveValue(1000);
    await userEvent.clear(within(dialog).getByLabelText('Price (XP)'));
    await userEvent.type(within(dialog).getByLabelText('Price (XP)'), '900');
    await userEvent.clear(within(dialog).getByLabelText('Cost (₫)'));
    await userEvent.type(within(dialog).getByLabelText('Cost (₫)'), '60000');
    expect(within(dialog).getByLabelText('Price (XP)')).toHaveValue(900); // edited by hand: no longer overwritten
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ name: 'Cake', priceXp: 900, priceVnd: 60_000 }));
  });
});

describe('Settings budget field', () => {
  it('has exactly one monthly budget field and PUTs monthlyBudgetVnd', async () => {
    const calls = mockFetch(settingsHandler, (c) => (c.method === 'PUT' && c.url === '/api/v1/settings' ? { body: c.body } : undefined));
    renderWithProviders(<GeneralSection />);
    const input = await screen.findByLabelText('Monthly reward budget (₫)');
    expect(input).toHaveValue('300000');
    await userEvent.clear(input);
    await userEvent.type(input, '450000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ monthlyBudgetVnd: 450_000 }));
  });
});
