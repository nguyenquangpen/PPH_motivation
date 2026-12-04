import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CompleteButton } from '../src/components/taskActions';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

describe('Ticket 13 — message when the daily XP limit is reached', () => {
  it('capped completion explains 0 XP', async () => {
    mockFetch(settingsHandler, (c) => (c.method === 'POST' && c.url === '/api/v1/tasks/t-1/complete'
      ? { body: makeTask({ status: 'COMPLETED', xpReceived: 0 }) } : undefined));
    renderWithProviders(<CompleteButton task={makeTask()} />);
    await userEvent.click(screen.getByRole('button', { name: /Complete/ }));
    expect(await screen.findByText(/0 XP — 3 tasks already earned XP for this Goal today/)).toBeInTheDocument();
  });

  it('normal completion shows the XP received', async () => {
    mockFetch(settingsHandler, (c) => (c.method === 'POST' && c.url === '/api/v1/tasks/t-1/complete'
      ? { body: makeTask({ status: 'COMPLETED', xpReceived: 30 }) } : undefined));
    renderWithProviders(<CompleteButton task={makeTask()} />);
    await userEvent.click(screen.getByRole('button', { name: /Complete/ }));
    expect(await screen.findByText(/\+30 XP/)).toBeInTheDocument();
  });
});
