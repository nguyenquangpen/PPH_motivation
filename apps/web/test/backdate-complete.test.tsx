import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskDrawer } from '../src/components/TaskDrawer';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

describe('Hoàn thành lùi (ticket 16)', () => {
  it('"Đã xong hôm qua" gửi completedAt thuộc hôm qua; hạn 19:00 → mặc định 19:00 hôm qua', async () => {
    const t = makeTask({ id: 'b1', title: 'Việc quên bấm', status: 'IN_PROGRESS', deadline: '2099-01-01T12:00:00.000Z' });
    const calls = mockFetch(
      settingsHandler,
      (c) => (c.method === 'POST' && c.url === '/api/v1/tasks/b1/complete' ? { body: { ...t, status: 'COMPLETED' } } : undefined),
      (c) => (c.method === 'GET' && c.url === '/api/v1/tasks/b1' ? { body: { ...t, history: [] } } : undefined),
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [t] } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
      (c) => (c.url.includes('/sessions') ? { body: [] } : undefined),
    );
    renderWithProviders(<TaskDrawer id="b1" onClose={() => {}} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Đã xong hôm qua' }));
    const dlg = await screen.findByRole('dialog', { name: 'Đã xong hôm qua' });
    await userEvent.click(within(dlg).getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(calls.some((c) => c.url === '/api/v1/tasks/b1/complete')).toBe(true));
    const body = calls.find((c) => c.url === '/api/v1/tasks/b1/complete')!.body as { completedAt: string };
    const diffH = (Date.now() - new Date(body.completedAt).getTime()) / 3_600_000;
    expect(diffH).toBeGreaterThan(0);
    expect(diffH).toBeLessThan(48);
    expect(new Date(body.completedAt).toISOString().slice(11, 16)).toBe('12:00');
  });
});
