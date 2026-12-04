import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { TaskDrawer } from '../src/components/TaskDrawer';
import { TaskDetailPage } from '../src/pages/TaskDetail';
import { TasksPage } from '../src/pages/Tasks';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

type H = Parameters<typeof mockFetch>[number];

const FUTURE = '2099-01-01T00:00:00.000Z';
const PAST = '2020-01-01T00:00:00.000Z';
const done = (over = {}) =>
  makeTask({ id: 'u1', title: 'Finished task', status: 'COMPLETED', completedAt: '2026-11-05T02:00:00.000Z', xpReceived: 120, deadline: FUTURE, ...over });

const handlers = (t: ReturnType<typeof done>, extra: H[] = []): H[] => [
  settingsHandler,
  (c) => (c.method === 'POST' && c.url === '/api/v1/tasks/u1/undo' ? { body: { ...t, status: 'IN_PROGRESS', completedAt: null } } : undefined),
  (c) => (c.method === 'GET' && c.url === '/api/v1/tasks/u1' ? { body: { ...t, history: [] } } : undefined),
  (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [t] } : undefined),
  (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
  (c) => (c.url.startsWith('/api/v1/sessions') || c.url.includes('/sessions') ? { body: [] } : undefined),
  ...extra,
];
const undoCalls = (calls: { method: string; url: string }[]) => calls.filter((c) => c.url === '/api/v1/tasks/u1/undo');

describe('Undo confirmation (ticket 07)', () => {
  it('drawer: asks for confirmation and states the XP reversed; Keep as is does nothing; only Confirm calls undo', async () => {
    const calls = mockFetch(...handlers(done()));
    renderWithProviders(<TaskDrawer id="u1" onClose={() => {}} />);
    await userEvent.click(await screen.findByRole('button', { name: /Undo/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Undo task' });
    expect(dlg).toHaveTextContent('120 XP');
    expect(undoCalls(calls)).toHaveLength(0);

    await userEvent.click(within(dlg).getByRole('button', { name: 'Keep as is' }));
    expect(screen.queryByRole('dialog', { name: 'Undo task' })).not.toBeInTheDocument();
    expect(undoCalls(calls)).toHaveLength(0);

    await userEvent.click(screen.getByRole('button', { name: /Undo/ }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Undo task' })).getByRole('button', { name: 'Confirm undo' }));
    await waitFor(() => expect(undoCalls(calls)).toHaveLength(1));
  });

  it('detail page: same confirmation dialog', async () => {
    const calls = mockFetch(...handlers(done()));
    renderWithProviders(<Routes><Route path="/tasks/:id" element={<TaskDetailPage />} /></Routes>, '/tasks/u1');
    await userEvent.click(await screen.findByRole('button', { name: /Undo/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Undo task' });
    expect(dlg).toHaveTextContent('120 XP');
    expect(undoCalls(calls)).toHaveLength(0);
    await userEvent.click(within(dlg).getByRole('button', { name: 'Confirm undo' }));
    await waitFor(() => expect(undoCalls(calls)).toHaveLength(1));
  });

  it('Bảng: kéo thẻ khỏi "Hoàn thành" sang "Đang làm" hiện hộp xác nhận; Hủy không gọi undo', async () => {
    const calls = mockFetch(...handlers(done()));
    renderWithProviders(<TasksPage />, '/tasks');
    await userEvent.click(await screen.findByRole('button', { name: 'Tất cả ngày' }));
    const card = (await screen.findByText('Finished task')).closest('li')!;
    fireEvent.dragStart(card);
    fireEvent.drop(screen.getByRole('region', { name: 'Đang làm' }));
    const dlg = await screen.findByRole('dialog', { name: 'Undo task' });
    expect(dlg).toHaveTextContent('120 XP');
    expect(undoCalls(calls)).toHaveLength(0);
    await userEvent.click(within(dlg).getByRole('button', { name: 'Keep as is' }));
    expect(undoCalls(calls)).toHaveLength(0);
    expect(screen.getByRole('region', { name: 'Hoàn thành' })).toHaveTextContent('Finished task');
  });

  it('past deadline + grace: warns about the penalty with the estimated XP (100% of 60 XP)', async () => {
    mockFetch(...handlers(done({ deadline: PAST, expectedXp: { isSmall: false, nominalXp: 60, immediateXp: 60, poolContribution: 0 } })));
    renderWithProviders(<TaskDrawer id="u1" onClose={() => {}} />);
    await userEvent.click(await screen.findByRole('button', { name: /Undo/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Undo task' });
    expect(within(dlg).getByRole('alert')).toHaveTextContent(/missed/);
    expect(within(dlg).getByRole('alert')).toHaveTextContent(/deducted/);
    expect(within(dlg).getByRole('alert')).toHaveTextContent('60 XP');
  });

  it('penalty estimate is capped by the XP balance left after the reward is reversed', async () => {
    mockFetch(...handlers(done({ deadline: PAST, xpReceived: 60, expectedXp: { isSmall: false, nominalXp: 60, immediateXp: 60, poolContribution: 0 } }), [
      (c) => (c.url === '/api/v1/xp/summary' ? { body: { lifetimeXp: 500, spendableXp: 80, level: 1, xpPerLevel: 1000, xpToday: 0, pool: 0, poolTarget: 100 } } : undefined),
    ]));
    renderWithProviders(<TaskDrawer id="u1" onClose={() => {}} />);
    await userEvent.click(await screen.findByRole('button', { name: /Undo/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Undo task' });
    // balance 80 − reversed 60 = 20 → penalty at most 20 XP, not 60
    await waitFor(() => expect(within(dlg).getByRole('alert')).toHaveTextContent('20 XP'));
    expect(within(dlg).getByRole('alert')).toHaveTextContent(/both your XP balance and lifetime XP/);
  });

  it('before the deadline: no penalty warning', async () => {
    mockFetch(...handlers(done()));
    renderWithProviders(<TaskDrawer id="u1" onClose={() => {}} />);
    await userEvent.click(await screen.findByRole('button', { name: /Undo/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Undo task' });
    expect(within(dlg).queryByRole('alert')).not.toBeInTheDocument();
  });
});
