import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import type { NotificationDto, NotificationType } from '@pph/shared';
import { shouldShowWindowsToast } from '@pph/shared';
import { Mascot, GREET_KEY } from '../src/mascot/Mascot';
import { LINES } from '../src/mascot/lines';
import { eventFromCompletion, eventFromNotification, mascotBus } from '../src/mascot/events';
import { FEED_MS } from '../src/mascot/useMascotFeed';
import { CompleteButton } from '../src/components/taskActions';
import { clearSpriteCache } from '../src/mascot/useSprite';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

// Ticket 21 — Sócc phản ứng theo sự kiện (Phase 6, seam B).
const MIN = 60_000;
const bubble = () => screen.queryByTestId('mascot-bubble');
const text = () => bubble()?.textContent ?? '';
const matches = (t: string, state: keyof typeof LINES) =>
  LINES[state].some((l) => new RegExp('^' + l.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(task|xp|level|n|name)\}/g, '.+') + '$').test(t));
const setVisibility = (v: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
const notif = (type: NotificationType, over: Partial<NotificationDto> = {}): NotificationDto => ({
  id: 'n-' + Math.random().toString(36).slice(2), type, objectType: null, objectId: null, title: '', body: null, read: false,
  createdAt: '2026-12-03T10:00:00.000Z', silent: type !== 'SESSION_START' && type !== 'XP_PENALIZED', ...over,
});
const tasksHandler = (n: () => number) => (c: { method: string; url: string }) =>
  c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: Array.from({ length: n() }, (_, i) => makeTask({ id: 'o' + i })) } : undefined;
const feedHandler = (items: () => NotificationDto[]) => (c: { method: string; url: string }) =>
  c.method === 'GET' && c.url.startsWith('/api/v1/notifications') ? { body: { items: items(), unreadCount: items().length } } : undefined;

beforeEach(() => { localStorage.clear(); localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA')); setVisibility('visible'); clearSpriteCache(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('event line files', () => {
  it('every event state has its placeholders and still works with minimal values', async () => {
    const need: Record<string, string> = { session_start: '{task}', task_done: '{xp}', overdue: '{n}', milestone_goal_done: '{task}', level_up: '{level}', penalty: '{xp}', level_down: '{level}' };
    for (const [state, ph] of Object.entries(need)) {
      const lines = LINES[state as keyof typeof LINES];
      expect(lines.length, state).toBeGreaterThanOrEqual(10);
      expect(lines.some((l) => l.includes(ph)), state).toBe(true);
    }
    expect(LINES.task_done.some((l) => l.includes('{task}'))).toBe(true);
    // task_done khi Task nhỏ (không có XP tức thì) vẫn có câu dùng được
    const { pickLine } = await import('../src/mascot/lines');
    expect(pickLine('task_done', { task: 'A' }, null)).not.toBeNull();
    expect(pickLine('task_done', {}, null)).not.toBeNull();
    expect(pickLine('overdue', { n: 2 }, null)).not.toBeNull();
    expect(pickLine('level_up', { level: 3 }, null)).not.toBeNull();
    expect(pickLine('level_up', {}, null)).not.toBeNull();
    expect(pickLine('milestone_goal_done', {}, null)).not.toBeNull();
    expect(pickLine('session_start', {}, null)).not.toBeNull();
  });
});

describe('event mapping', () => {
  it('maps notifications to states and extracts values', () => {
    expect(eventFromNotification(notif('SESSION_START', { title: 'Đến giờ: Tiếng Nhật – ngữ pháp (19:00–20:00)' })))
      .toMatchObject({ state: 'session_start', vars: { task: 'Tiếng Nhật – ngữ pháp' } });
    expect(eventFromNotification(notif('LEVEL_UP', { objectId: '7', title: 'Lên Level 7' }))).toMatchObject({ state: 'level_up', vars: { level: 7 } });
    expect(eventFromNotification(notif('MILESTONE_COMPLETED', { title: 'Đạt Milestone N3 xong ngữ pháp' })))
      .toMatchObject({ state: 'milestone_goal_done', vars: { task: 'N3 xong ngữ pháp' } });
    expect(eventFromNotification(notif('GOAL_REACHED_100', { title: 'Goal Học N3 đã đạt mục tiêu — đánh dấu hoàn thành?' })))
      .toMatchObject({ state: 'milestone_goal_done', vars: { task: 'Học N3' } });
  });
  it('ignores types Sócc does not announce in this ticket', () => {
    for (const t of ['GOAL_BEHIND', 'GOAL_NEAR_DUE', 'POOL_REWARD', 'CALENDAR_SYNC_ERROR', 'TASK_MISSED'] as const) {
      expect(eventFromNotification(notif(t, { title: 'x' })), t).toBeNull();
    }
  });
  it('maps merged XP + ₫ penalty titles (ticket 41)', () => {
    expect(eventFromNotification(notif('XP_PENALIZED', { title: 'Bị trừ 15 XP và 5.000₫: Học kanji' }))?.vars).toEqual({ task: 'Học kanji', xp: 15 });
    expect(eventFromNotification(notif('XP_PENALIZED', { title: 'Bị trừ 10.000₫: Học kanji' }))?.vars).toEqual({ task: 'Học kanji' });
  });

  it('maps XP_PENALIZED to penalty (task + xp) and LEVEL_DOWN to level_down, both sad', () => {
    expect(eventFromNotification(notif('XP_PENALIZED', { title: 'Bị trừ 15 XP: Học kanji' })))
      .toEqual({ state: 'penalty', mood: 'sad', vars: { task: 'Học kanji', xp: 15 } });
    expect(eventFromNotification(notif('LEVEL_DOWN', { objectId: '4', title: 'Tụt xuống Level 4' })))
      .toEqual({ state: 'level_down', mood: 'sad', vars: { level: 4 } });
  });
  it('completion carries task and XP (none for small tasks)', () => {
    expect(eventFromCompletion(makeTask({ title: 'Viết', xpReceived: 40 }))).toMatchObject({ state: 'task_done', mood: 'happy', vars: { task: 'Viết', xp: 40 } });
    const small = eventFromCompletion(makeTask({ title: 'Nhỏ', xpReceived: null, expectedXp: { isSmall: true, nominalXp: 5, immediateXp: 0, poolContribution: 5 } }));
    expect(small.vars).toEqual({ task: 'Nhỏ' });
  });
});

describe('Windows notification policy (Sócc off or window hidden)', () => {
  it('toasts only loud types, and only when the window is hidden or Sócc is off', () => {
    const base = { silent: false, windowVisible: true, mascotEnabled: true };
    expect(shouldShowWindowsToast(base)).toBe(false);
    expect(shouldShowWindowsToast({ ...base, windowVisible: false })).toBe(true);
    expect(shouldShowWindowsToast({ ...base, mascotEnabled: false })).toBe(true);
    expect(shouldShowWindowsToast({ ...base, silent: true, windowVisible: false, mascotEnabled: false })).toBe(false);
  });
});

describe('Sócc reacts to events', () => {
  const mount = (...h: Parameters<typeof mockFetch>) => { mockFetch(settingsHandler, ...h); return renderWithProviders(<Mascot />); };

  it('speaks a task_done line with task and XP and shows a happy animation, then calms down', async () => {
    vi.useFakeTimers();
    mount(tasksHandler(() => 0), feedHandler(() => []));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    vi.spyOn(Math, 'random').mockReturnValue(0); // câu đầu tiên của task_done có cả {task} và {xp}
    act(() => mascotBus.emit(eventFromCompletion(makeTask({ title: 'Viết báo cáo', xpReceived: 40 }))));
    expect(matches(text(), 'task_done')).toBe(true);
    expect(text()).toContain('Viết báo cáo');
    expect(text()).toContain('40 XP');
    expect(screen.getByTestId('mascot').dataset.mood).toBe('happy');
    expect(screen.getByTestId('mascot-icon').textContent).toBe('🎉');
    await act(async () => { await vi.advanceTimersByTimeAsync(6_000); });
    expect(bubble()).toBeNull();
    expect(screen.getByTestId('mascot').dataset.mood).toBe('talk');
    expect(screen.queryByTestId('mascot-icon')).toBeNull();
  });

  it('queues events instead of dropping them', async () => {
    vi.useFakeTimers();
    mount(tasksHandler(() => 0), feedHandler(() => []));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    act(() => {
      mascotBus.emit(eventFromCompletion(makeTask({ title: 'A', xpReceived: 10 })));
      mascotBus.emit({ state: 'level_up', mood: 'happy', vars: { level: 4 } });
    });
    expect(matches(text(), 'task_done')).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(6_000); });
    expect(matches(text(), 'level_up')).toBe(true);
  });

  it('reacts to a completion made through the Complete button', async () => {
    const task = makeTask({ title: 'Dọn bàn', xpReceived: 25, status: 'COMPLETED' });
    mockFetch(settingsHandler, tasksHandler(() => 0), feedHandler(() => []),
      (c) => (c.method === 'POST' && c.url.endsWith('/complete') ? { body: task } : undefined));
    renderWithProviders(<><Mascot /><CompleteButton task={makeTask({ title: 'Dọn bàn' })} /></>);
    fireEvent.click(await screen.findByRole('button', { name: /complete/i }));
    await vi.waitFor(() => expect(matches(text(), 'task_done')).toBe(true));
  });

  it('announces new notifications from the feed (including silent ones) but not old ones', async () => {
    vi.useFakeTimers();
    const items: NotificationDto[] = [notif('LEVEL_UP', { objectId: '2', title: 'Lên Level 2' })];
    mount(tasksHandler(() => 0), feedHandler(() => items));
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(bubble()).toBeNull(); // thông báo có sẵn lúc mở app không phát lại
    items.unshift(notif('LEVEL_UP', { objectId: '3', title: 'Lên Level 3' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(FEED_MS + 100); });
    expect(matches(text(), 'level_up')).toBe(true);
    expect(text()).toContain('3');
    await act(async () => { await vi.advanceTimersByTimeAsync(FEED_MS + 100); });
    expect(bubble()).toBeNull(); // mỗi thông báo chỉ nói một lần
  });

  it('announces SESSION_START with the task title and an alert icon', async () => {
    vi.useFakeTimers();
    const items: NotificationDto[] = [];
    mount(tasksHandler(() => 0), feedHandler(() => items));
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    items.unshift(notif('SESSION_START', { title: 'Đến giờ: Tiếng Nhật (19:00–20:00)' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(FEED_MS + 100); });
    expect(matches(text(), 'session_start')).toBe(true);
    expect(screen.getByTestId('mascot-icon').textContent).toBe('⏰');
  });

  it('announces a penalty with task and XP, then the level drop, sad animation with a drop icon', async () => {
    vi.useFakeTimers();
    const items: NotificationDto[] = [];
    mount(tasksHandler(() => 0), feedHandler(() => items));
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    vi.spyOn(Math, 'random').mockReturnValue(0);
    items.unshift(notif('LEVEL_DOWN', { objectId: '4', title: 'Tụt xuống Level 4', createdAt: '2026-12-03T10:00:01.000Z' }));
    items.push(notif('XP_PENALIZED', { title: 'Bị trừ 15 XP: Học kanji' }));
    // danh sách mới nhất trước: [LEVEL_DOWN, XP_PENALIZED] → Sócc nói phạt trước, tụt Cấp sau
    await act(async () => { await vi.advanceTimersByTimeAsync(FEED_MS + 100); });
    expect(matches(text(), 'penalty')).toBe(true);
    expect(text()).toContain('Học kanji');
    expect(text()).toContain('15 XP');
    expect(screen.getByTestId('mascot').dataset.mood).toBe('sad');
    expect(screen.getByTestId('mascot-icon').textContent).toBe('💧');
    await act(async () => { await vi.advanceTimersByTimeAsync(6_000); });
    expect(matches(text(), 'level_down')).toBe(true);
    expect(text()).toContain('4');
  });

  it('says an overdue line with {n} when the overdue count goes up, sad animation', async () => {
    vi.useFakeTimers();
    let n = 2;
    mount(tasksHandler(() => n), feedHandler(() => []));
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(bubble()).toBeNull(); // số quá hạn có sẵn lúc mở app: không báo
    n = 3;
    await act(async () => { await vi.advanceTimersByTimeAsync(MIN + 100); });
    expect(matches(text(), 'overdue')).toBe(true);
    expect(screen.getByTestId('mascot').dataset.mood).toBe('sad');
    expect(screen.getByTestId('mascot-icon').textContent).toBe('💧');
  });
});
