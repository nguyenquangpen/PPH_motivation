import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { AppRoutes } from '../src/App';
import { mockFetch, renderWithProviders, settingsHandler } from './helpers';

describe('/integrations legacy route', () => {
  it('redirects to /settings#integrations and shows the Integrations tab', async () => {
    mockFetch(settingsHandler, (c) => (c.method === 'GET' && c.url !== '/api/v1/settings' ? { body: [] } : undefined));
    renderWithProviders(<AppRoutes />, '/integrations');
    const tab = await screen.findByRole('tab', { name: 'Integrations' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });
});
