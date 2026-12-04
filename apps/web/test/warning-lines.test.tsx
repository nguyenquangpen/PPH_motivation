import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { DEFAULT_SETTINGS } from '@pph/shared';
import { Layout } from '../src/components/Layout';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

// Ticket 19 — dòng cảnh báo đầu trang, bỏ chuông (Phase 6, seam B).
const tasks = (n: number) => (c: { method: string; url: string }) =>
  c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: Array.from({ length: n }, (_, i) => makeTask({ id: `t-${i}` })) } : undefined;
const calendar = (status: string, error: string | null = null) => (c: { method: string; url: string }) =>
  c.url === '/api/v1/calendar/status' ? { body: { status, error, accountEmail: null, lastSuccessAt: null, lastPullAt: null, busyCalendarIds: [], pendingChanges: 0 } } : undefined;

const page = () =>
  renderWithProviders(
    <Routes><Route element={<Layout />}><Route index element={<p>Nội dung trang</p>} /></Route></Routes>,
  );

describe('Warning lines', () => {
  it('shows the overdue count as plain text', async () => {
    mockFetch(settingsHandler, tasks(3), calendar('ACTIVE'));
    page();
    const line = await screen.findByText('You have 3 overdue tasks');
    expect(line.closest('a')).toBeNull();
    expect(line.closest('button')).toBeNull();
    expect(screen.getByText('Nội dung trang')).toBeInTheDocument();
  });

  it('shows the Google sync error line', async () => {
    mockFetch(settingsHandler, tasks(0), calendar('ERROR', 'Phiên đăng nhập Google đã hết hạn'));
    page();
    expect(await screen.findByText(/Đồng bộ Google lỗi/)).toHaveTextContent('Phiên đăng nhập Google đã hết hạn');
    expect(screen.queryByText(/overdue task/)).toBeNull();
  });

  it('is hidden when there is nothing to warn about', async () => {
    const calls = mockFetch(settingsHandler, tasks(0), calendar('ACTIVE'));
    page();
    await screen.findByText('Nội dung trang');
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.some((c) => c.url.startsWith('/api/v1/tasks'))).toBe(true);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/quá hạn/)).toBeNull();
  });

  it('has no notification bell, and the list is fetched only as Sócc\'s event feed (not when Sócc is off)', async () => {
    const calls = mockFetch((c) => (c.method === 'GET' && c.url === '/api/v1/settings' ? { body: { ...DEFAULT_SETTINGS, mascotEnabled: false } } : undefined), tasks(1), calendar('ACTIVE'));
    page();
    await screen.findByText('You have 1 overdue task');
    expect(screen.queryByLabelText(/Thông báo/)).toBeNull();
    expect(calls.some((c) => c.url.includes('/notifications'))).toBe(false);
  });
});
