import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskForm } from '../src/components/TaskForm';
import { expectedXp, expectedXpLabel } from '../src/lib/xp';
import { makeGoal, makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

describe('Task edit form', () => {
  it('chỉ gửi trường đã sửa: không gửi deadline cũ (đã qua)', async () => {
    const calls = mockFetch(settingsHandler, (c) =>
      c.method === 'PATCH' && c.url === '/api/v1/tasks/t-1' ? { body: makeTask({ title: 'Tên mới' }) } : undefined);
    renderWithProviders(<TaskForm task={makeTask({ deadline: '2020-01-01T10:00:00.000Z', status: 'TODO' })} />);
    const title = await screen.findByLabelText('Tiêu đề');
    await userEvent.clear(title);
    await userEvent.type(title, 'Tên mới');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ title: 'Tên mới' });
  });
});

describe('Completed task edit (ticket 17)', () => {
  it('Goal và thời lượng mở khóa, gửi PATCH trực tiếp không cần hoàn tác', async () => {
    const goal = makeGoal({ id: 'g2', title: 'Goal mới' });
    const calls = mockFetch(settingsHandler, (c) => (c.url.startsWith('/api/v1/goals') ? { body: [goal] } : undefined), (c) =>
      c.method === 'PATCH' ? { body: makeTask({ status: 'COMPLETED' }) } : undefined);
    renderWithProviders(<TaskForm task={makeTask({ status: 'COMPLETED', completedAt: '2026-11-05T02:00:00.000Z', goalId: null })} />);
    await screen.findByText(/Thời điểm hoàn thành và Streak không đổi/);
    const more = screen.queryByRole('button', { name: /Trường tùy chọn/ });
    if (more && !screen.queryByRole('combobox', { name: 'Goal' })) await userEvent.click(more);
    const sel = await screen.findByRole('combobox', { name: 'Goal' });
    expect(sel).toBeEnabled();
    await waitFor(() => expect(within(sel).getByRole('option', { name: /Goal mới/ })).toBeInTheDocument());
    await userEvent.selectOptions(sel, 'g2');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect((calls.find((c) => c.method === 'PATCH')!.body as any).goalId).toBe('g2');
  });
});

describe('Overdue task edit (ticket 15)', () => {
  it('changing the deadline of an overdue task opens Missed Review instead of PATCHing the deadline', async () => {
    const calls = mockFetch(settingsHandler, (c) => (c.url === '/api/v1/missed-reasons' ? { body: [{ id: 'r1', name: 'Trì hoãn', exempt: false, isSystem: false }] } : undefined));
    renderWithProviders(<TaskForm task={makeTask({ deadline: '2020-01-01T10:00:00.000Z', status: 'TODO', missed: true, priority: 'MEDIUM' })} />);
    await userEvent.selectOptions(await screen.findByLabelText('Loại deadline'), 'date');
    fireEvent.change(screen.getByLabelText('Ngày deadline'), { target: { value: '2030-02-03' } });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    const dlg = await screen.findByRole('dialog', { name: /Review Task quá hạn/ });
    expect(within(dlg).getByRole('button', { name: 'Deadline mới' })).toHaveTextContent('03/02/2030');
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
  });
});

describe('Task create form', () => {
  it('has no Contribution field and offers exactly three priorities', async () => {
    mockFetch(settingsHandler);
    renderWithProviders(<TaskForm />);
    await screen.findByRole('radiogroup', { name: 'Độ ưu tiên' });
    expect(screen.queryByLabelText('Đóng góp (Contribution)')).toBeNull();
    expect(screen.queryByRole('button', { name: /Major|Medium|Minor/ })).toBeNull();
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Thấp', 'Trung bình', 'Cao']);
    expect(screen.getByRole('radio', { name: 'Trung bình' })).toHaveAttribute('aria-checked', 'true');
  });

  it('picking a priority updates the XP preview (priority × Goal level; duration is irrelevant)', async () => {
    mockFetch(settingsHandler, (c) => (c.url === '/api/v1/goals' ? { body: [makeGoal({ id: 'g-gen', isSystem: true, xpLevel: 'LOW' })] } : undefined));
    renderWithProviders(<TaskForm />);
    await userEvent.click(await screen.findByRole('button', { name: /Trường tùy chọn/ }));
    await userEvent.selectOptions(await screen.findByLabelText('Loại deadline'), 'date');
    fireEvent.change(screen.getByLabelText('Ngày deadline'), { target: { value: '2030-01-10' } });
    await userEvent.click(await screen.findByRole('radio', { name: 'Cao' }));
    expect(screen.getByRole('radio', { name: 'Cao' })).toHaveAttribute('aria-checked', 'true');
    const est = screen.getByLabelText('Thời lượng ước tính (phút)');
    await userEvent.clear(est);
    await userEvent.type(est, '120');
    // Không chọn Goal → "Việc chung" (Thấp ×0.5): Cao 20 → 10
    await waitFor(() => expect(screen.getByTestId('expected-xp')).toHaveTextContent('10 XP'));
    await userEvent.click(screen.getByRole('radio', { name: 'Thấp' }));
    expect(screen.getByTestId('expected-xp')).toHaveTextContent('3 XP');
  });

  it('shows the exact XP for the chosen Goal level and ignores the Pool', async () => {
    mockFetch(settingsHandler, (c) => (c.url === '/api/v1/goals'
      ? { body: [makeGoal({ id: 'g-gen', isSystem: true, xpLevel: 'LOW' }), makeGoal({ id: 'g-jp', title: 'Tiếng Nhật', xpLevel: 'HIGH' })] }
      : undefined));
    renderWithProviders(<TaskForm />);
    await userEvent.click(await screen.findByRole('button', { name: /Trường tùy chọn/ }));
    await userEvent.selectOptions(await screen.findByLabelText('Loại deadline'), 'date');
    fireEvent.change(screen.getByLabelText('Ngày deadline'), { target: { value: '2030-01-10' } });
    await userEvent.click(screen.getByRole('radio', { name: 'Cao' }));
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Goal' }), 'g-jp');
    await waitFor(() => expect(screen.getByTestId('expected-xp')).toHaveTextContent('30 XP'));
    expect(screen.getByTestId('expected-xp')).not.toHaveTextContent(/Pool/);
  });

  it('"Cao" is locked until a deadline is chosen, and lowering the deadline unlocks nothing', async () => {
    mockFetch(settingsHandler);
    renderWithProviders(<TaskForm />);
    const high = await screen.findByRole('radio', { name: 'Cao' });
    expect(high).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /Trường tùy chọn/ }));
    await userEvent.selectOptions(screen.getByLabelText('Loại deadline'), 'date');
    expect(screen.getByRole('radio', { name: 'Cao' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Ngày deadline'), { target: { value: '2030-01-10' } });
    expect(screen.getByRole('radio', { name: 'Cao' })).toBeEnabled();
    await userEvent.click(screen.getByRole('radio', { name: 'Cao' }));
    expect(screen.getByRole('radio', { name: 'Cao' })).toHaveAttribute('aria-checked', 'true');
    // bỏ deadline → tự hạ về Trung bình
    await userEvent.selectOptions(screen.getByLabelText('Loại deadline'), 'none');
    expect(screen.getByRole('radio', { name: 'Trung bình' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Cao' })).toBeDisabled();
  });

  it('shows a one-click suggestion to lower to Trung bình when the daily High limit is hit', async () => {
    mockFetch(settingsHandler, (c) => (c.method === 'POST' && c.url === '/api/v1/tasks'
      ? { status: 422, body: { error: { code: 'HIGH_PRIORITY_LIMIT', message: 'Ngày 2030-01-10 đã có 3 Task Cao — hãy hạ Task này xuống Trung bình', details: { date: '2030-01-10' } } } }
      : undefined));
    renderWithProviders(<TaskForm />);
    await userEvent.type(await screen.findByLabelText('Tiêu đề'), 'Việc thứ tư');
    await userEvent.click(screen.getByRole('button', { name: /Trường tùy chọn/ }));
    await userEvent.selectOptions(screen.getByLabelText('Loại deadline'), 'date');
    fireEvent.change(screen.getByLabelText('Ngày deadline'), { target: { value: '2030-01-10' } });
    await userEvent.click(screen.getByRole('radio', { name: 'Cao' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tạo Task' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Hạ xuống Trung bình' }));
    expect(screen.getByRole('radio', { name: 'Trung bình' })).toHaveAttribute('aria-checked', 'true');
  });

  it('submits without a contribution value', async () => {
    const calls = mockFetch(settingsHandler);
    renderWithProviders(<TaskForm />);
    await userEvent.type(await screen.findByLabelText('Tiêu đề'), 'Học kanji');
    await userEvent.click(screen.getByRole('button', { name: /Trường tùy chọn/ }));
    await userEvent.selectOptions(screen.getByLabelText('Loại deadline'), 'date');
    fireEvent.change(screen.getByLabelText('Ngày deadline'), { target: { value: '2030-01-10' } });
    await userEvent.click(screen.getByRole('radio', { name: 'Cao' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tạo Task' }));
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
