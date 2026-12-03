import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GoalForm } from '../src/components/GoalForm';
import { makeDashboard, mockFetch, renderWithProviders } from './helpers';

const goal = makeDashboard().goals[0]!;
const cats = (c: { method: string; url: string }) =>
  c.method === 'GET' && c.url === '/api/v1/categories' ? { body: [{ id: 'c-1', name: 'Education', color: null, goalCount: 1 }] } : undefined;

describe('Goal XP level in the Goal form', () => {
  it('defaults to Bình thường for a new Goal and offers three levels', async () => {
    mockFetch(cats);
    renderWithProviders(<GoalForm />);
    const select = (await screen.findByLabelText(/^Mức XP/)) as HTMLSelectElement;
    expect(select.value).toBe('NORMAL');
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['Cao', 'Bình thường', 'Thấp']);
  });

  it('shows the current level and saves a change', async () => {
    const calls = mockFetch(cats, (c) => (c.method === 'PATCH' ? { body: { ...goal, xpLevel: 'HIGH' } } : undefined));
    renderWithProviders(<GoalForm goal={goal} />);
    const select = (await screen.findByLabelText(/^Mức XP/)) as HTMLSelectElement;
    expect(select.value).toBe('NORMAL');
    await screen.findByRole('option', { name: 'Education' });
    await userEvent.selectOptions(select, 'HIGH');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect((calls.find((c) => c.method === 'PATCH')!.body as any).xpLevel).toBe('HIGH');
  });
});
