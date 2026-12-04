import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { SettingsPage } from '../src/pages/Settings';
import { mockFetch, renderWithProviders, settingsHandler } from './helpers';

describe('Settings page (simplified)', () => {
  it('shows only plain options — no numeric XP knobs — and the penalty switch PUTs penaltyEnabled', async () => {
    const calls = mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && (c.url === '/api/v1/missed-reasons' || c.url === '/api/v1/categories' || c.url.startsWith('/api/v1/checkins')) ? { body: [] } : undefined),
      (c) => (c.method === 'PUT' && c.url === '/api/v1/settings' ? { body: c.body } : undefined),
    );
    renderWithProviders(<SettingsPage />);
    const sw = await screen.findByRole('switch', { name: 'XP penalty for missed tasks' });
    expect(sw).toBeChecked();
    expect(screen.getByText(/loses all of its XP/)).toBeInTheDocument();

    const general = screen.getByRole('heading', { name: 'General' }).closest('section')!;
    expect(within(general).queryAllByRole('spinbutton')).toHaveLength(0);
    expect(screen.queryByText(/XP per level|Multiplier|Pool target|Penalty percent|Schedule warning threshold/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Restore defaults' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Time zone' })).not.toBeInTheDocument();

    await userEvent.click(sw);
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.url === '/api/v1/settings')).toBe(true));
    expect(calls.find((c) => c.method === 'PUT' && c.url === '/api/v1/settings')!.body).toEqual({ penaltyEnabled: false });
  });

  const routes = (route: string) => renderWithProviders(<Routes><Route path="/settings" element={<SettingsPage />} /></Routes>, route);
  const quiet = (c: { method: string; url: string }) => (c.method === 'GET' && c.url !== '/api/v1/settings' ? { body: [] } : undefined);

  it('defaults to the General tab and switches tabs by hash', async () => {
    mockFetch(settingsHandler, quiet);
    routes('/settings');
    expect(await screen.findByRole('tab', { name: 'General' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['General', 'Character', 'Working hours', 'Google', 'Integrations', 'Advanced']);
    expect(await screen.findByRole('heading', { name: 'General' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Advanced' }));
    expect(screen.getByRole('tab', { name: 'Advanced' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('heading', { name: 'Missed reasons' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Goal categories' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "Today's check-in" })).toBeInTheDocument();
  });

  it.each([
    ['#character', 'Character', 'Character'],
    ['#hours', 'Working hours', 'Working hours'],
    ['#google', 'Google', 'Google Calendar'],
    ['#integrations', 'Integrations', 'Registered apps'],
    ['#advanced', 'Advanced', 'Missed reasons'],
    ['#nonsense', 'General', 'General'],
  ])('opens the tab named by %s', async (hash, tab, heading) => {
    mockFetch(settingsHandler, quiet);
    routes('/settings' + hash);
    expect(await screen.findByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
    await waitFor(() => expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument());
  });

  it('shows the OAuth client fields only until configured, with a link to reopen them', async () => {
    mockFetch(
      settingsHandler,
      (c) => (c.url === '/api/v1/calendar/status' ? { body: { status: 'NOT_CONNECTED', lastSuccessAt: null, pendingChanges: 0, accountEmail: null, error: null } } : undefined),
      (c) => (c.url.endsWith('/oauth-client') ? { body: { clientId: 'abc.apps.googleusercontent.com', hasSecret: true } } : undefined),
      quiet,
    );
    routes('/settings#google');
    const change = await screen.findByRole('button', { name: 'Change OAuth client' });
    expect(screen.queryByLabelText('Client ID')).not.toBeInTheDocument();
    await userEvent.click(change);
    expect(await screen.findByLabelText('Client ID')).toHaveValue('abc.apps.googleusercontent.com');
  });
});
