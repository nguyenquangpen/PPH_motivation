import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GoalCard } from '../src/components/GoalCard';
import { TaskForm } from '../src/components/TaskForm';
import { makeDashboard, mockFetch, renderWithProviders, settingsHandler } from './helpers';

const base = makeDashboard().goals[0]!;
const general = { ...base, id: 'g-sys', title: 'Việc chung', isSystem: true, targetContribution: 0, targetDate: null, startDate: null,
  progress: { ...base.progress, completedContribution: 40, targetContribution: 0, progressPercent: 0, displayPercent: 0, overflowContribution: 0, remainingContribution: 0, expectedPercent: null, daysRemaining: null } };

describe('System Goal "Việc chung" (shown as General)', () => {
  it('card has no progress bar/ring and no target', () => {
    renderWithProviders(<GoalCard g={general} />);
    expect(screen.getByTestId('system-goal-card')).toHaveTextContent('General');
    expect(screen.getByTestId('system-goal-card')).not.toHaveTextContent('Việc chung');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/over target/)).toBeNull();
  });

  it('normal goal card still shows the progress ring', () => {
    renderWithProviders(<GoalCard g={base} />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('task form offers "Việc chung" as the default Goal and does not list it twice', async () => {
    mockFetch(settingsHandler, (c) => (c.url.startsWith('/api/v1/goals') ? { body: [base, general] } : undefined));
    renderWithProviders(<TaskForm defaultGoalId={undefined} task={undefined} />);
    await screen.findByRole('radiogroup', { name: 'Độ ưu tiên' });
    await userEvent.click(await screen.findByRole('button', { name: /Trường tùy chọn/ }));
    const select = (await screen.findByLabelText('Goal')) as HTMLSelectElement;
    const labels = Array.from(select.options).map((o) => o.textContent);
    expect(labels[0]).toBe('— Việc chung (mặc định) —');
    expect(labels.filter((l) => l === 'Việc chung')).toHaveLength(0);
    expect(labels).toContain(base.title);
  });
});
