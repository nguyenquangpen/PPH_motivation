import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskForm } from '../src/components/TaskForm';
import { expectedXp, expectedXpLabel } from '../src/lib/xp';
import { makeGoal, makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

describe('Task edit form', () => {
  it('sends only the edited fields: not the old (past) deadline', async () => {
    const calls = mockFetch(settingsHandler, (c) =>
      c.method === 'PATCH' && c.url === '/api/v1/tasks/t-1' ? { body: makeTask({ title: 'New name' }) } : undefined);
    renderWithProviders(<TaskForm task={makeTask({ deadline: '2020-01-01T10:00:00.000Z', status: 'TODO' })} />);
    const title = await screen.findByLabelText('Title');
    await userEvent.clear(title);
    await userEvent.type(title, 'New name');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ title: 'New name' });
  });
});

describe('Completed task edit (ticket 17)', () => {
  it('Goal and duration are unlocked; sends PATCH directly without undoing', async () => {
    const goal = makeGoal({ id: 'g2', title: 'New goal' });
    const calls = mockFetch(settingsHandler, (c) => (c.url.startsWith('/api/v1/goals') ? { body: [goal] } : undefined), (c) =>
      c.method === 'PATCH' ? { body: makeTask({ status: 'COMPLETED' }) } : undefined);
    renderWithProviders(<TaskForm task={makeTask({ status: 'COMPLETED', completedAt: '2026-11-05T02:00:00.000Z', goalId: null })} />);
    await screen.findByText(/The completion time and streak stay the same/);
    const sel = await screen.findByRole('combobox', { name: 'Goal' });
    expect(sel).toBeEnabled();
    await waitFor(() => expect(within(sel).getByRole('option', { name: /New goal/ })).toBeInTheDocument());
    await userEvent.selectOptions(sel, 'g2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect((calls.find((c) => c.method === 'PATCH')!.body as any).goalId).toBe('g2');
  });
});

describe('Overdue task edit (ticket 15)', () => {
  it('changing the deadline of an overdue task opens Missed Review instead of PATCHing the deadline', async () => {
    const calls = mockFetch(settingsHandler, (c) => (c.url === '/api/v1/missed-reasons' ? { body: [{ id: 'r1', name: 'Procrastination', exempt: false, isSystem: false }] } : undefined));
    renderWithProviders(<TaskForm task={makeTask({ deadline: '2020-01-01T10:00:00.000Z', status: 'TODO', missed: true, priority: 'MEDIUM' })} />);
    await userEvent.selectOptions(await screen.findByLabelText('Deadline type'), 'date');
    fireEvent.change(screen.getByLabelText('Deadline date'), { target: { value: '2030-02-03' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const dlg = await screen.findByRole('dialog', { name: /Review overdue task/ });
    expect(within(dlg).getByRole('button', { name: 'New deadline' })).toHaveTextContent('03 Feb 2030');
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
  });
});

describe('Task form layout (ticket 32)', () => {
  it('shows only title, priority, deadline and Goal; estimate, description and milestones sit under More options', async () => {
    mockFetch(settingsHandler, (c) => (c.url === '/api/v1/goals' ? { body: [makeGoal({ id: 'g-jp', title: 'Japanese' })] } : undefined));
    renderWithProviders(<TaskForm />);
    expect(await screen.findByLabelText('Title')).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Priority' })).toBeInTheDocument();
    expect(screen.getByLabelText('Deadline type')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Goal' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Estimate (minutes)')).toBeNull();
    expect(screen.queryByLabelText('Description')).toBeNull();
    // chip instead of the formula, plus the short High rule
    expect(screen.getByTestId('expected-xp')).toHaveTextContent(/^XP: \d+$/);
    expect(screen.getByText(/High needs a deadline \(max 3 per day\)/)).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole('combobox', { name: 'Goal' })).getByRole('option', { name: 'Japanese' })).toBeInTheDocument());
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Goal' }), 'g-jp');
    await userEvent.click(screen.getByRole('button', { name: /More options/ }));
    expect(screen.getByLabelText('Estimate (minutes)')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toBeInTheDocument();
    expect(await screen.findByText('Milestones')).toBeInTheDocument();
  });
});

describe('Task create form', () => {
  it('has no Contribution field and offers exactly three priorities', async () => {
    mockFetch(settingsHandler);
    renderWithProviders(<TaskForm />);
    await screen.findByRole('radiogroup', { name: 'Priority' });
    expect(screen.queryByLabelText('Contribution')).toBeNull();
    expect(screen.queryByRole('button', { name: /Major|Medium|Minor/ })).toBeNull();
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Low', 'Medium', 'High']);
    expect(screen.getByRole('radio', { name: 'Medium' })).toHaveAttribute('aria-checked', 'true');
  });

  it('picking a priority updates the XP preview (priority × Goal level; duration is irrelevant)', async () => {
    mockFetch(settingsHandler, (c) => (c.url === '/api/v1/goals' ? { body: [makeGoal({ id: 'g-gen', isSystem: true, xpLevel: 'LOW' })] } : undefined));
    renderWithProviders(<TaskForm />);
    await userEvent.selectOptions(await screen.findByLabelText('Deadline type'), 'date');
    fireEvent.change(screen.getByLabelText('Deadline date'), { target: { value: '2030-01-10' } });
    await userEvent.click(await screen.findByRole('radio', { name: 'High' }));
    expect(screen.getByRole('radio', { name: 'High' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('button', { name: /More options/ }));
    const est = screen.getByLabelText('Estimate (minutes)');
    await userEvent.clear(est);
    await userEvent.type(est, '120');
    // No Goal chosen → General (Low ×0.5): High 20 → 10
    await waitFor(() => expect(screen.getByTestId('expected-xp')).toHaveTextContent('XP: 10'));
    await userEvent.click(screen.getByRole('radio', { name: 'Low' }));
    expect(screen.getByTestId('expected-xp')).toHaveTextContent('XP: 3');
  });

  it('shows the exact XP for the chosen Goal level and ignores the Pool', async () => {
    mockFetch(settingsHandler, (c) => (c.url === '/api/v1/goals'
      ? { body: [makeGoal({ id: 'g-gen', isSystem: true, xpLevel: 'LOW' }), makeGoal({ id: 'g-jp', title: 'Japanese', xpLevel: 'HIGH' })] }
      : undefined));
    renderWithProviders(<TaskForm />);
    await userEvent.selectOptions(await screen.findByLabelText('Deadline type'), 'date');
    fireEvent.change(screen.getByLabelText('Deadline date'), { target: { value: '2030-01-10' } });
    await userEvent.click(screen.getByRole('radio', { name: 'High' }));
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Goal' }), 'g-jp');
    await waitFor(() => expect(screen.getByTestId('expected-xp')).toHaveTextContent('XP: 30'));
    expect(screen.getByTestId('expected-xp')).not.toHaveTextContent(/Pool/);
  });

  it('"Cao" is locked until a deadline is chosen, and lowering the deadline unlocks nothing', async () => {
    mockFetch(settingsHandler);
    renderWithProviders(<TaskForm />);
    const high = await screen.findByRole('radio', { name: 'High' });
    expect(high).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText('Deadline type'), 'date');
    expect(screen.getByRole('radio', { name: 'High' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Deadline date'), { target: { value: '2030-01-10' } });
    expect(screen.getByRole('radio', { name: 'High' })).toBeEnabled();
    await userEvent.click(screen.getByRole('radio', { name: 'High' }));
    expect(screen.getByRole('radio', { name: 'High' })).toHaveAttribute('aria-checked', 'true');
    // removing the deadline drops it back to Medium
    await userEvent.selectOptions(screen.getByLabelText('Deadline type'), 'none');
    expect(screen.getByRole('radio', { name: 'Medium' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'High' })).toBeDisabled();
  });

  it('shows a one-click suggestion to lower to Medium when the daily High limit is hit', async () => {
    mockFetch(settingsHandler, (c) => (c.method === 'POST' && c.url === '/api/v1/tasks'
      ? { status: 422, body: { error: { code: 'HIGH_PRIORITY_LIMIT', message: 'Ngày 2030-01-10 đã có 3 Task Cao — hãy hạ Task này xuống Trung bình', details: { date: '2030-01-10' } } } }
      : undefined));
    renderWithProviders(<TaskForm />);
    await userEvent.type(await screen.findByLabelText('Title'), 'Fourth task');
    await userEvent.selectOptions(screen.getByLabelText('Deadline type'), 'date');
    fireEvent.change(screen.getByLabelText('Deadline date'), { target: { value: '2030-01-10' } });
    await userEvent.click(screen.getByRole('radio', { name: 'High' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create task' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That day already has 3 High tasks');
    await userEvent.click(await screen.findByRole('button', { name: 'Lower to Medium' }));
    expect(screen.getByRole('radio', { name: 'Medium' })).toHaveAttribute('aria-checked', 'true');
  });

  it('submits without a contribution value', async () => {
    const calls = mockFetch(settingsHandler);
    renderWithProviders(<TaskForm />);
    await userEvent.type(await screen.findByLabelText('Title'), 'Study kanji');
    await userEvent.selectOptions(screen.getByLabelText('Deadline type'), 'date');
    fireEvent.change(screen.getByLabelText('Deadline date'), { target: { value: '2030-01-10' } });
    await userEvent.click(screen.getByRole('radio', { name: 'High' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create task' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url === '/api/v1/tasks')).toBe(true));
    const post = calls.find((c) => c.method === 'POST' && c.url === '/api/v1/tasks')!;
    expect(JSON.stringify(post.body)).not.toContain('contribution');
    expect(JSON.parse(JSON.stringify(post.body)).priority).toBe('HIGH');
  });

  it('matches the v0.2 table (base 5/10/20 × weight 1.5/1/0.5)', () => {
    expect(expectedXp('HIGH', 'HIGH').immediateXp).toBe(30);
    expect(expectedXp('MEDIUM', 'NORMAL').immediateXp).toBe(10);
    expect(expectedXp('LOW', 'HIGH').immediateXp).toBe(8);
    expect(expectedXp('LOW', 'LOW').immediateXp).toBe(3);
    expect(expectedXpLabel(expectedXp('HIGH', 'NORMAL'))).toBe('20 XP');
  });
});
