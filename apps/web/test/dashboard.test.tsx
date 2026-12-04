import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DashboardPage } from '../src/pages/Dashboard';
import { makeDashboard, makeTask, mockFetch, renderWithProviders, settingsHandler, streakHandler } from './helpers';

const dashHandler = (body: unknown) => (c: { url: string; method: string }) => (c.method === 'GET' && c.url === '/api/v1/dashboard' ? { body } : undefined);

const dailyHandler = (log: string[] = []) => (c: { url: string; method: string }) => {
  const m = /^\/api\/v1\/xp\/daily\?from=([\d-]+)&to=([\d-]+)$/.exec(c.url);
  if (c.method !== 'GET' || !m) return undefined;
  log.push(`${m[1]}..${m[2]}`);
  const days: { date: string; earned: number; lost: number }[] = [];
  for (let d = new Date(`${m[1]}T00:00:00Z`); d <= new Date(`${m[2]}T00:00:00Z`); d = new Date(d.getTime() + 86_400_000)) {
    days.push({ date: d.toISOString().slice(0, 10), earned: days.length === 0 ? 100 : 0, lost: days.length === 1 ? 20 : 0 });
  }
  return { body: { from: m[1], to: m[2], days } };
};

describe('Dashboard', () => {
  it('renders greeting, four stat cards, goals and the bottom row from a DashboardDto', async () => {
    const d = makeDashboard();
    d.today.completedToday = 1;
    d.today.total = 4;
    d.upNext = [
      { kind: 'SESSION', taskId: 't-1', title: 'Kanji practice', goalId: 'g-1', goalColor: '#5b3fd1', start: '2026-11-06T12:00:00.000Z', end: '2026-11-06T13:00:00.000Z' },
      { kind: 'DEADLINE', taskId: 't-2', title: 'Read 20 pages', goalId: null, goalColor: null, start: '2026-11-07T01:00:00.000Z', end: null },
    ];
    mockFetch(settingsHandler, streakHandler, dashHandler(d), dailyHandler());
    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText('Viết báo cáo', { selector: 'a' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Good (morning|afternoon|evening) 👋$/);
    // Stat cards
    const today = screen.getByLabelText('Today');
    expect(within(today).getByText(/\/ 4 done/)).toBeInTheDocument();
    const xp = screen.getByLabelText('XP balance');
    expect(within(xp).getByText('1,300')).toBeInTheDocument();
    expect(within(xp).getByText('+75')).toBeInTheDocument();
    const level = screen.getByLabelText('Level');
    expect(within(level).getByText('Level 3')).toBeInTheDocument();
    expect(within(level).getByText(/45%/)).toBeInTheDocument();
    expect(within(level).getByText(/to Level 4/)).toBeInTheDocument();
    const streak = screen.getByLabelText('Streak');
    expect(within(streak).getByText(/Longest: 12 days · 2 rest days left/)).toBeInTheDocument();
    // Goals, XP chart, old blocks gone
    expect(screen.getByText('Học tiếng Nhật N3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'XP this week' })).toBeInTheDocument();
    expect(screen.queryByText('Cần review: 4')).toBeNull();
    expect(screen.queryByRole('region', { name: /overdue/i })).toBeNull();
    // Up next
    const up = screen.getByRole('heading', { name: 'Up next' }).closest('section')!;
    expect(within(up).getByText('Kanji practice')).toBeInTheDocument();
    expect(within(up).getByText(/due /)).toBeInTheDocument();
    // Recent XP uses the shared sentence
    const recent = screen.getByRole('heading', { name: 'Recent XP' }).closest('section')!;
    expect(within(recent).getByText('Done: Viết báo cáo')).toBeInTheDocument();
    expect(within(recent).getByText('+75')).toBeInTheDocument();
  });

  it("orders Today's tasks: overdue, then due today, then done today with XP", async () => {
    const d = makeDashboard();
    d.today.overdue = [makeTask({ id: 't-od', title: 'Việc quá hạn lâu', missed: true, deadline: '2026-11-01T10:00:00.000Z' })];
    d.today.completed = [makeTask({ id: 't-done', title: 'Việc đã xong', status: 'COMPLETED', xpReceived: 15 })];
    mockFetch(settingsHandler, streakHandler, dashHandler(d));
    renderWithProviders(<DashboardPage />);
    const section = (await screen.findByRole('heading', { name: "Today's tasks" })).closest('section')!;
    const titles = within(section).getAllByRole('link').map((a) => a.textContent).filter((x) => x && x !== 'View all');
    expect(titles).toEqual(['Việc quá hạn lâu', 'Viết báo cáo', 'Việc đã xong']);
    expect(within(section).getByText('Overdue')).toBeInTheDocument();
    expect(within(section).getByText('+15')).toBeInTheDocument();
    expect(within(section).queryByRole('button', { name: 'Complete Việc đã xong' })).toBeNull();
  });

  it('ticking a task calls POST /api/v1/tasks/:id/complete with an Idempotency-Key in one click', async () => {
    const calls = mockFetch(
      settingsHandler,
      streakHandler,
      dashHandler(makeDashboard()),
      (c) => (c.method === 'POST' && c.url === '/api/v1/tasks/t-1/complete'
        ? { body: makeTask({ status: 'COMPLETED', xpReceived: 50 }) } : undefined),
    );
    renderWithProviders(<DashboardPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Complete Viết báo cáo' }));

    await waitFor(() => expect(calls.some((c) => c.url === '/api/v1/tasks/t-1/complete')).toBe(true));
    const post = calls.find((c) => c.url === '/api/v1/tasks/t-1/complete')!;
    expect(post.method).toBe('POST');
    expect(post.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/i);
    await waitFor(() => expect(calls.filter((c) => c.url === '/api/v1/dashboard').length).toBeGreaterThan(1));
  });

  it('XP chart shows daily bars with Earned / Lost / Net and switches between Week and Month', async () => {
    const ranges: string[] = [];
    mockFetch(settingsHandler, streakHandler, dashHandler(makeDashboard()), dailyHandler(ranges));
    renderWithProviders(<DashboardPage />);

    expect(await screen.findByRole('heading', { name: 'XP this week' })).toBeInTheDocument();
    const bars = await screen.findByTestId('xp-bars');
    await waitFor(() => expect(bars.querySelectorAll('[data-date]')).toHaveLength(7));
    expect(ranges).toEqual(['2026-11-02..2026-11-08']); // Mon–Sun of the week of 2026-11-06
    const totals = screen.getByLabelText('Totals');
    expect(within(totals).getByText('Earned').nextSibling!.textContent).toBe('100');
    expect(within(totals).getByText('Lost').nextSibling!.textContent).toBe('−20');
    expect(within(totals).getByText('Net').nextSibling!.textContent).toBe('+80');
    // Lost bars are drawn in a strong red, not a pale tint
    expect(bars.querySelector('[data-kind="lost"]')!.className).toContain('bg-[#e5484d]');

    await userEvent.click(screen.getByRole('button', { name: 'Month' }));
    expect(await screen.findByRole('heading', { name: 'XP this month' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('xp-bars').querySelectorAll('[data-date]')).toHaveLength(30));
    expect(ranges).toContain('2026-11-01..2026-11-30');
    expect(screen.getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true');
  });
});
