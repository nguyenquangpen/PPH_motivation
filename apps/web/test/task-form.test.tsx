import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_SETTINGS } from '@pph/shared';
import { TaskForm } from '../src/components/TaskForm';
import { expectedXp, expectedXpLabel } from '../src/lib/xp';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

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

  it('picking a priority updates the XP preview (Contribution derived 20/50/100)', async () => {
    mockFetch(settingsHandler);
    renderWithProviders(<TaskForm />);
    await userEvent.click(await screen.findByRole('radio', { name: 'Cao' }));
    expect(screen.getByRole('radio', { name: 'Cao' })).toHaveAttribute('aria-checked', 'true');
    const est = screen.getByLabelText('Thời lượng ước tính (phút)');
    await userEvent.clear(est);
    await userEvent.type(est, '120');
    expect(screen.getByTestId('expected-xp')).toHaveTextContent('200 XP');
    await userEvent.click(screen.getByRole('radio', { name: 'Thấp' }));
    expect(screen.getByTestId('expected-xp')).toHaveTextContent('40 XP');
  });

  it('submits without a contribution value', async () => {
    const calls = mockFetch(settingsHandler);
    renderWithProviders(<TaskForm />);
    await userEvent.type(await screen.findByLabelText('Tiêu đề'), 'Học kanji');
    await userEvent.click(screen.getByRole('radio', { name: 'Cao' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tạo Task' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url === '/api/v1/tasks')).toBe(true));
    const post = calls.find((c) => c.method === 'POST' && c.url === '/api/v1/tasks')!;
    expect(JSON.stringify(post.body)).not.toContain('contribution');
    expect(JSON.parse(JSON.stringify(post.body)).priority).toBe('HIGH');
  });

  it('matches the F-07 examples', () => {
    const s = DEFAULT_SETTINGS;
    expect(expectedXp(100, 120, null, s).immediateXp).toBe(200);
    expect(expectedXp(100, 15, null, s).immediateXp).toBe(50);
    expect(expectedXp(100, 600, null, s).immediateXp).toBe(200);
    expect(expectedXp(100, 120, 45, s).immediateXp).toBe(75);
    expect(expectedXp(50, 60, 90, s).immediateXp).toBe(50);
    expect(expectedXpLabel(expectedXp(19, 60, null, s))).toBe('0 XP + 19 vào Pool');
  });
});
