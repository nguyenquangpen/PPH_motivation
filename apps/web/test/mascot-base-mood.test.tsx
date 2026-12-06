import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import type { NotificationDto } from '@pph/shared';
import { MASCOT_ANIMALS, DEFAULT_SETTINGS } from '@pph/shared';
import { Layout } from '../src/components/Layout';
import { GREET_KEY } from '../src/mascot/Mascot';
import { moodAnims } from '../src/mascot/animals';
import { DEATH_TOTAL_MS, WALK_FOR_MS, WALK_MAX_MS, WALK_MIN_MS, chooseBaseMood, nextWalkDelay } from '../src/mascot/baseMood';
import { FEED_MS } from '../src/mascot/useMascotFeed';
import { clearSpriteCache } from '../src/mascot/useSprite';
import { makeTask, mockFetch, renderWithProviders } from './helpers';

// Ticket 43 — Sócc persistent moods (Phase 8).
describe('chooseBaseMood (pure)', () => {
  it('overdue wins over everything', () => {
    expect(chooseBaseMood(1, 0, 0)).toBe('hurt');
    expect(chooseBaseMood(3, 5, 5)).toBe('hurt');
  });
  it('runs only when today has tasks and all are done', () => {
    expect(chooseBaseMood(0, 2, 2)).toBe('run');
    expect(chooseBaseMood(0, 1, 2)).toBe('idle');
    expect(chooseBaseMood(0, 0, 3)).toBe('idle');
  });
  it('a day with no tasks is Idle, not Run', () => {
    expect(chooseBaseMood(0, 0, 0)).toBe('idle');
  });
  it('walk delay is 2-5 minutes', () => {
    expect(nextWalkDelay(() => 0)).toBe(WALK_MIN_MS);
    expect(nextWalkDelay(() => 1)).toBe(WALK_MAX_MS);
  });
});

describe('animation chains for all 5 animals', () => {
  it('hurt, run, walk and death exist and end in Idle', () => {
    for (const a of MASCOT_ANIMALS) {
      expect(moodAnims(a, 'hurt')[0], a).toBe('Hurt');
      expect(moodAnims(a, 'death')[0], a).toBe('Death');
      expect(moodAnims(a, 'run').length, a).toBeGreaterThan(1);
      expect(moodAnims(a, 'walk').length, a).toBeGreaterThan(1);
      for (const s of ['hurt', 'run', 'walk', 'death'] as const) expect(moodAnims(a, s).at(-1), `${a}/${s}`).toBe('Idle');
    }
    expect(moodAnims('black_grouse', 'run')).not.toContain('Run');
  });
});

const setVisibility = (v: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
function stubImages() {
  class FakeImage {
    naturalWidth = 128; onload: (() => void) | null = null; onerror: (() => void) | null = null;
    set src(_v: string) { queueMicrotask(() => this.onload?.()); }
  }
  vi.stubGlobal('Image', FakeImage);
}
type Data = { overdue: ReturnType<typeof makeTask>[]; today: ReturnType<typeof makeTask>[]; notifs: NotificationDto[] };
function server(d: Data) {
  mockFetch(
    (c) => (c.url === '/api/v1/settings' && c.method === 'GET' ? { body: { ...DEFAULT_SETTINGS } } : undefined),
    (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: c.url.includes('missed=true') ? d.overdue : c.url.includes('due=today') ? d.today : [] } : undefined),
    (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/notifications') ? { body: { items: d.notifs, unreadCount: d.notifs.length } } : undefined),
  );
}
const penalty = (id: string): NotificationDto => ({
  id, type: 'XP_PENALIZED', objectType: null, objectId: null, title: 'Bị trừ 15 XP và 5.000₫: Việc A', body: null, read: false, createdAt: '2026-12-03T10:00:00.000Z', silent: false,
});
const layout = () => renderWithProviders(<Routes><Route element={<Layout />}><Route index element={<p>Trang</p>} /></Route></Routes>);
const sprite = () => screen.getByTestId('mascot-sprite').style.backgroundImage;
const base = () => screen.getByTestId('mascot').getAttribute('data-base-mood');

beforeEach(() => { localStorage.clear(); localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA')); setVisibility('visible'); clearSpriteCache(); stubImages(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('base mood on screen', () => {
  it('overdue task: Hurt; done everything today: Run; empty day: Idle', async () => {
    server({ overdue: [makeTask({ id: 'o' })], today: [], notifs: [] });
    layout();
    await waitFor(() => expect(sprite()).toContain('Fox_Hurt.png'));
    expect(base()).toBe('hurt');
  });

  it('Run when all of today is done', async () => {
    server({ overdue: [], today: [makeTask({ id: 'a', status: 'COMPLETED' }), makeTask({ id: 'b', status: 'COMPLETED' })], notifs: [] });
    layout();
    await waitFor(() => expect(sprite()).toContain('Fox_Run.png'));
    expect(base()).toBe('run');
  });

  it('Idle on a day with no tasks', async () => {
    server({ overdue: [], today: [], notifs: [] });
    layout();
    await waitFor(() => expect(sprite()).toContain('Fox_Idle.png'));
    expect(base()).toBe('idle');
  });

  it('walks 4 s after a random 2-5 min while Idle, then goes back to Idle', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    server({ overdue: [], today: [], notifs: [] });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    layout();
    await waitFor(() => expect(base()).toBe('idle'));
    await act(async () => { await vi.advanceTimersByTimeAsync(WALK_MIN_MS - 1000); });
    expect(base()).toBe('idle');
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(base()).toBe('walk');
    await waitFor(() => expect(sprite()).toContain('Fox_walk.png'));
    await act(async () => { await vi.advanceTimersByTimeAsync(WALK_FOR_MS + 100); });
    expect(base()).toBe('idle');
  });

  it('no walking while the base mood is not Idle', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    server({ overdue: [makeTask({ id: 'o' })], today: [], notifs: [] });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    layout();
    await waitFor(() => expect(base()).toBe('hurt'));
    await act(async () => { await vi.advanceTimersByTimeAsync(WALK_MAX_MS + 10_000); });
    expect(base()).toBe('hurt');
  });
});

describe('Death on a new penalty', () => {
  it('plays Death once, holds, then returns to the base mood; an old penalty does not trigger', async () => {
    const d: Data = { overdue: [], today: [], notifs: [penalty('old')] };
    server(d);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    layout();
    await waitFor(() => expect(sprite()).toContain('Fox_Idle.png'));
    expect(base()).toBe('idle');
    d.notifs = [penalty('new'), penalty('old')];
    await act(async () => { await vi.advanceTimersByTimeAsync(FEED_MS + 500); });
    await waitFor(() => expect(base()).toBe('death'));
    expect(sprite()).toContain('Fox_Death.png');
    expect(screen.getByTestId('mascot-sprite')).toHaveAttribute('data-once', 'true');
    // the penalty bubble (event mood) does not hide Death
    await act(async () => { await vi.advanceTimersByTimeAsync(DEATH_TOTAL_MS + 200); });
    expect(base()).toBe('idle');
  });
});
