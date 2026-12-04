import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DateTime } from 'luxon';
import { TasksPage } from '../src/pages/Tasks';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

type H = Parameters<typeof mockFetch>[number];
const tomorrow = DateTime.now().plus({ days: 1 }).set({ hour: 12, minute: 0, second: 0, millisecond: 0 }).toUTC().toISO()!;
const tasks = [
  makeTask({ id: 'a', title: 'Việc không hạn', deadline: null }),
  makeTask({ id: 'b', title: 'Việc đã xong', status: 'COMPLETED', completedAt: '2026-11-05T02:00:00.000Z' }),
  makeTask({ id: 'c', title: 'Việc quá hạn', missed: true }),
  makeTask({ id: 'd', title: 'Việc ngày mai', deadline: tomorrow }),
];
const base: H[] = [
  settingsHandler,
  (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks/a') ? { body: { ...tasks[0], history: [] } } : undefined),
  (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: tasks } : undefined),
  (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
];

describe('Tasks list and board (Outcrowd style)', () => {
  it('defaults to "Today": overdue pinned, later tasks hidden; tabs switch', async () => {
    mockFetch(...base);
    renderWithProviders(<TasksPage />, '/tasks?view=list');
    expect(await screen.findByText('Việc quá hạn')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Today/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText('Việc ngày mai')).not.toBeInTheDocument();
    expect(screen.queryByText('Việc đã xong')).not.toBeInTheDocument();
    // No-deadline tasks sit in the "No deadline" group right on the Today tab
    const none = screen.getByRole('region', { name: 'No deadline' });
    expect(none).toHaveTextContent('Việc không hạn');

    await userEvent.click(screen.getByRole('tab', { name: /Upcoming/ }));
    expect(await screen.findByText('Việc ngày mai')).toBeInTheDocument();
    expect(screen.queryByText('Việc không hạn')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'No deadline' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: /Done/ }));
    expect(await screen.findByText('Việc đã xong')).toBeInTheDocument();
  });

  it('old ?missed=true link still shows the overdue task', async () => {
    mockFetch(...base);
    renderWithProviders(<TasksPage />, '/tasks?missed=true');
    expect(await screen.findByText('Việc quá hạn')).toBeInTheDocument();
  });

  it('clicking a row opens the detail drawer', async () => {
    mockFetch(...base);
    renderWithProviders(<TasksPage />, '/tasks?tab=today');
    await userEvent.click(await screen.findByText('Việc không hạn'));
    expect(await screen.findByRole('dialog', { name: 'Task details' })).toBeInTheDocument();
  });

  it('dragging a normal task onto "Tomorrow" PATCHes its deadline', async () => {
    const calls = mockFetch(
      ...base,
      (c) => (c.method === 'PATCH' && c.url === '/api/v1/tasks/a' ? { body: tasks[0] } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks?view=list');
    const row = (await screen.findByText('Việc không hạn')).closest('li')!;
    fireEvent.dragStart(row);
    fireEvent.drop(await screen.findByText('Tomorrow'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH' && c.url === '/api/v1/tasks/a')).toBe(true));
    const patch = calls.find((c) => c.method === 'PATCH')!;
    expect(JSON.stringify(patch.body)).toContain(DateTime.now().plus({ days: 1 }).toISODate()!.slice(0, 7));
  });

  it('dragging an OVERDUE task opens Missed Review with the new date pre-filled instead of PATCHing', async () => {
    const calls = mockFetch(
      ...base,
      (c) => (c.url === '/api/v1/missed-reasons' ? { body: [{ id: 'r1', name: 'Trì hoãn', exempt: false, isSystem: false }] } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks?view=list');
    const row = (await screen.findByText('Việc quá hạn')).closest('li')!;
    fireEvent.dragStart(row);
    fireEvent.drop(await screen.findByText('Tomorrow'));
    const dlg = await screen.findByRole('dialog', { name: /Review overdue task/ });
    expect(dlg).toHaveTextContent(/deducts all of this task's XP right away/);
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    expect(within(dlg).getByRole('button', { name: 'New deadline' })).toHaveTextContent(DateTime.now().plus({ days: 1 }).setLocale('en').toFormat('dd MMM yyyy'));
  });

  it('board: columns by status; dragging a TODO card to "In Progress" calls start; backwards is refused', async () => {
    const inProgress = makeTask({ id: 'e', title: 'Việc đang làm', status: 'IN_PROGRESS' });
    const all = [...tasks.map((x) => (x.id === 'b' ? { ...x, completedAt: new Date().toISOString() } : x)), inProgress];
    const calls = mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: all } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
      (c) => (c.method === 'POST' && c.url === '/api/v1/tasks/c/start' ? { body: { ...tasks[2], status: 'IN_PROGRESS' } } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks');
    const todo = await screen.findByRole('region', { name: 'To Do' });
    expect(await screen.findByText('Việc quá hạn')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'In Progress' })).toHaveTextContent('Việc đang làm');
    expect(screen.getByRole('region', { name: 'Done' })).toHaveTextContent('Việc đã xong');

    // backwards: In Progress → To Do is refused (no request)
    fireEvent.dragStart(screen.getByText('Việc đang làm').closest('li')!);
    fireEvent.drop(todo);
    expect(await screen.findByText(/Cannot move back/)).toBeInTheDocument();

    fireEvent.dragStart(screen.getByText('Việc quá hạn').closest('li')!);
    fireEvent.drop(screen.getByRole('region', { name: 'In Progress' }));
    await waitFor(() => expect(calls.some((c) => c.url === '/api/v1/tasks/c/start')).toBe(true));
  });

  it('board: To Do shows today, overdue and no-deadline tasks plus a link to later ones; no date picker or refresh button', async () => {
    const todayLate = DateTime.now().set({ hour: 23, minute: 30, second: 0, millisecond: 0 }).toUTC().toISO()!;
    const all = [
      makeTask({ id: 'x', title: 'Việc hôm nay', deadline: todayLate }),
      makeTask({ id: 'y', title: 'Việc ngày mai', deadline: tomorrow }),
      makeTask({ id: 'z', title: 'Việc không hạn', deadline: null }),
      makeTask({ id: 'o', title: 'Việc quá hạn', deadline: '2020-01-01T00:00:00.000Z', missed: true }),
    ];
    mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: all } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks');
    const todo = await screen.findByRole('region', { name: 'To Do' });
    expect(await screen.findByText('Việc hôm nay')).toBeInTheDocument();
    expect(todo).not.toHaveTextContent('Việc ngày mai');
    expect(todo).toHaveTextContent('Việc không hạn');
    expect(todo).toHaveTextContent('Việc quá hạn');
    expect(todo).toHaveTextContent('No deadline');
    expect(todo).toHaveTextContent('1 later task');
    expect(screen.queryByLabelText('Ngày')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Refresh/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Làm mới/ })).not.toBeInTheDocument();

    // the link goes to the List view's Upcoming tab, where tomorrow's task lives
    await userEvent.click(within(todo).getByRole('button', { name: /1 later task/ }));
    expect(await screen.findByRole('tab', { name: /Upcoming/ })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Việc ngày mai')).toBeInTheDocument();
  });

  it('board: Done and Cancelled show only today\'s tasks, with a View all link', async () => {
    const all = [
      makeTask({ id: 'd1', title: 'Xong hôm nay', status: 'COMPLETED', completedAt: new Date().toISOString() }),
      makeTask({ id: 'd2', title: 'Xong cũ', status: 'COMPLETED', completedAt: '2026-11-05T02:00:00.000Z' }),
      makeTask({ id: 'c1', title: 'Hủy cũ', status: 'CANCELLED', updatedAt: '2026-11-05T02:00:00.000Z' }),
    ];
    mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: all } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks');
    const done = await screen.findByRole('region', { name: 'Done' });
    expect(await within(done).findByText('Xong hôm nay')).toBeInTheDocument();
    expect(done).not.toHaveTextContent('Xong cũ');
    expect(within(done).getByRole('button', { name: 'View all' })).toBeInTheDocument();
    const cancelled = screen.getByRole('region', { name: 'Cancelled' });
    expect(cancelled).not.toHaveTextContent('Hủy cũ');
    expect(within(cancelled).getByRole('button', { name: 'View all' })).toBeInTheDocument();
    await userEvent.click(within(done).getByRole('button', { name: 'View all' }));
    expect(await screen.findByText('Xong cũ')).toBeInTheDocument();
  });

  it('board: card variants — HIGH is a dark card with fire, overdue deadline is red, description and ⋯ menu', async () => {
    const all = [
      makeTask({ id: 'h', title: 'Việc cao', priority: 'HIGH', deadline: null, description: 'Mô tả ngắn' }),
      makeTask({ id: 'm', title: 'Việc thường', priority: 'MEDIUM', deadline: '2020-01-01T00:00:00.000Z', missed: true }),
    ];
    mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: all } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks');
    const high = (await screen.findByText('Việc cao')).closest('li')!;
    expect(high).toHaveAttribute('data-variant', 'high');
    expect(within(high).getByRole('img', { name: 'High priority' })).toBeInTheDocument();
    expect(within(high).getByRole('img', { name: 'High priority' }).querySelector('svg')).not.toBeNull(); // SVG flame icon, not an emoji
    expect(high).toHaveTextContent('Mô tả ngắn');
    const normal = screen.getByText('Việc thường').closest('li')!;
    expect(normal).toHaveAttribute('data-variant', 'normal');
    expect(within(normal).queryByRole('img', { name: 'High priority' })).not.toBeInTheDocument();
    // overdue: red + warning icon + text cue ("Overdue:"), not colour alone
    const due = within(normal).getByText(/Overdue:/).parentElement!;
    expect(due).toHaveClass('text-red-text');
    expect(due.querySelector('svg')).not.toBeNull();

    await userEvent.click(within(normal).getByRole('button', { name: /Menu for/ }));
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Done yesterday' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Cancel' })).toBeInTheDocument();
    // opening the menu must not open the drawer
    expect(screen.queryByRole('dialog', { name: 'Chi tiết Task' })).not.toBeInTheDocument();
  });

  it('board: the ⊕ of a column opens the new-task form', async () => {
    mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [] } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks');
    await userEvent.click(await screen.findByRole('button', { name: 'New task in In Progress' }));
    expect(await screen.findByRole('dialog', { name: 'New task' })).toBeInTheDocument();
  });

  it('board: card shows the next work session of the task', async () => {
    const start = DateTime.now().plus({ days: 2 }).set({ hour: 19, minute: 0, second: 0, millisecond: 0 });
    const session = { id: 's1', taskId: 'a', start: start.toUTC().toISO()!, end: start.plus({ hours: 1 }).toUTC().toISO()!, minutes: 60, source: 'HUB', calendar: 'NONE' };
    mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && c.url === '/api/v1/tasks/a/sessions' ? { body: [session] } : undefined),
      (c) => (c.method === 'GET' && c.url.includes('/sessions') ? { body: [] } : undefined),
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [tasks[0]] } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks');
    expect(await screen.findByText(/\d\d:\d\d – \d\d:\d\d/)).toBeInTheDocument();
  });

  it('list: rescheduling warns when a session ends up after the new deadline', async () => {
    const far = DateTime.now().plus({ days: 5 }).toUTC().toISO()!;
    const withSession = makeTask({ id: 'q', title: 'Việc có phiên', missed: false, deadline: null });
    const moved = { ...withSession, deadline: DateTime.now().plus({ days: 1 }).set({ hour: 23, minute: 59 }).toUTC().toISO()!, missed: false };
    mockFetch(
      settingsHandler,
      (c) => (c.method === 'GET' && c.url === '/api/v1/tasks/q/sessions' ? { body: [{ id: 's', taskId: 'q', start: far, end: far, minutes: 60, source: 'HUB', calendar: 'NONE' }] } : undefined),
      (c) => (c.method === 'PATCH' && c.url === '/api/v1/tasks/q' ? { body: moved } : undefined),
      (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [withSession] } : undefined),
      (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined),
    );
    renderWithProviders(<TasksPage />, '/tasks?view=list');
    fireEvent.dragStart((await screen.findByText('Việc có phiên')).closest('li')!);
    fireEvent.drop(await screen.findByText('Tomorrow'));
    expect(await screen.findByText(/has 1 session after the new deadline/)).toBeInTheDocument();
  });
});
