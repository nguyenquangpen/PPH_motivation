import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { DEFAULT_SETTINGS } from '@pph/shared';
import { Layout } from '../src/components/Layout';
import { Mascot, GREET_KEY, POS_KEY, DEFAULT_POS } from '../src/mascot/Mascot';
import { LINES, fillLine, pickLine } from '../src/mascot/lines';
import { clearSpriteCache } from '../src/mascot/useSprite';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

// Ticket 20 — Sócc cơ bản (Phase 6, seam B).
// Vite đọc mọi file lời thoại trong thư mục (file mới thêm cũng bị kiểm tra)
const FILES = (import.meta as unknown as { glob: (p: string, o: object) => Record<string, { default: unknown }> })
  .glob('../src/mascot/lines/*.json', { eager: true });
const MIN = 60_000;
const noTasks = (c: { method: string; url: string }) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [] } : undefined);
const overdue = (n: number) => (c: { method: string; url: string }) =>
  c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: Array.from({ length: n }, (_, i) => makeTask({ id: `t${i}` })) } : undefined;
const bubble = () => screen.queryByTestId('mascot-bubble');
const allLines = () => Object.values(LINES).flat().map((l) => l);
const matches = (text: string, state: keyof typeof LINES) =>
  LINES[state].some((l) => new RegExp('^' + l.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(task|xp|level|n|name)\}/g, '.+') + '$').test(text));
const setVisibility = (v: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });

beforeEach(() => { localStorage.clear(); setVisibility('visible'); clearSpriteCache(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Sócc line files', () => {
  it('every state file parses, has >= 10 Vietnamese lines, and only known placeholders', () => {
    const files = Object.keys(FILES).map((p) => p.split('/').pop()!);
    expect(files.sort()).toEqual(['clicked.json', 'greeting.json', 'idle_chatter.json', 'level_down.json', 'level_up.json', 'milestone_goal_done.json', 'overdue.json', 'penalty.json', 'session_start.json', 'task_done.json']);
    for (const f of files) {
      const lines = FILES[`../src/mascot/lines/${f}`]!.default;
      expect(Array.isArray(lines), f).toBe(true);
      const arr = lines as string[];
      expect(arr.length, f).toBeGreaterThanOrEqual(10);
      expect(new Set(arr).size, `${f} có câu trùng`).toBe(arr.length);
      for (const l of arr) {
        expect(typeof l).toBe('string');
        expect(l.trim().length).toBeGreaterThan(0);
        expect([...l.matchAll(/\{(\w+)\}/g)].every((m) => ["task", "xp", "level", "n", "name"].includes(m[1]!)), l).toBe(true);
      }
    }
    expect(allLines().some((l) => l.includes('{n}'))).toBe(true);
  });

  it('fills placeholders and skips lines whose values are missing', () => {
    expect(fillLine('Có {n} việc: {task} (+{xp} XP)', { n: 3, task: 'A', xp: 5 })).toBe('Có 3 việc: A (+5 XP)');
    for (let i = 0; i < 200; i++) expect(fillLine(pickLine('clicked', {}, null, Math.random)!, {})).not.toContain('{');
  });

  it('never repeats the last line of the same state', () => {
    let last: string | null = null;
    for (let i = 0; i < 300; i++) {
      const next: string = pickLine('idle_chatter', { n: 2 }, last)!;
      expect(next).not.toBe(last);
      last = next;
    }
  });
});

describe('Sócc', () => {
  const page = (extra: ReturnType<typeof overdue>[] = [noTasks], settings: Record<string, unknown> = {}) => {
    mockFetch((c) => (c.method === 'GET' && c.url === '/api/v1/settings' ? { body: { ...DEFAULT_SETTINGS, ...settings } } : undefined), ...extra);
    return renderWithProviders(<Routes><Route element={<Layout />}><Route index element={<p>Trang</p>} /></Route></Routes>);
  };

  it('renders the committed placeholder when no sprite exists', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    page();
    expect(await screen.findByTestId('mascot')).toBeInTheDocument();
    expect(screen.getByTestId('mascot-placeholder')).toBeInTheDocument();
    expect(screen.queryByTestId('mascot-sprite')).toBeNull();
  });

  it('uses the sprite sheet (32px frames, frames = width / 32) when the file exists', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    class FakeImage {
      naturalWidth = 128; onload: (() => void) | null = null; onerror: (() => void) | null = null;
      set src(_v: string) { queueMicrotask(() => this.onload?.()); }
    }
    vi.stubGlobal('Image', FakeImage);
    page();
    const sprite = await screen.findByTestId('mascot-sprite');
    expect(sprite.style.backgroundImage).toContain('/mascot/sprites/fox/Fox_Idle.png');
    expect(sprite.style.getPropertyValue('--frames')).toBe('4');
    expect(screen.queryByTestId('mascot-placeholder')).toBeNull();
  });

  it('falls back to the placeholder when the sprite file is not an image', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    class BadImage { naturalWidth = 0; onload: (() => void) | null = null; onerror: (() => void) | null = null; set src(_v: string) { queueMicrotask(() => this.onerror?.()); } }
    vi.stubGlobal('Image', BadImage);
    page();
    expect(await screen.findByTestId('mascot-placeholder')).toBeInTheDocument();
  });

  it('greets on the first open of the day only', async () => {
    const view = page();
    const b = await screen.findByTestId('mascot-bubble');
    expect(matches(b.textContent ?? '', 'greeting')).toBe(true);
    expect(localStorage.getItem(GREET_KEY)).toBe(new Date().toLocaleDateString('en-CA'));
    view.unmount();
    page();
    await screen.findByTestId('mascot');
    expect(bubble()).toBeNull();
  });

  it('speaks a "clicked" line on click, never twice in a row', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    page();
    const m = await screen.findByTestId('mascot');
    let prev = '';
    for (let i = 0; i < 12; i++) {
      fireEvent.mouseDown(m, { button: 0, clientX: 10, clientY: 10 });
      fireEvent.mouseUp(window, { clientX: 10, clientY: 10 });
      const text = screen.getByTestId('mascot-bubble').textContent ?? '';
      expect(matches(text, 'clicked')).toBe(true);
      expect(text).not.toBe(prev);
      prev = text;
    }
  });

  it('fills {n} with the overdue count', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    page([overdue(4)]);
    const m = await screen.findByTestId('mascot');
    await screen.findByText('You have 4 overdue tasks');
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      fireEvent.mouseDown(m, { button: 0 });
      fireEvent.mouseUp(window);
      seen.add(screen.getByTestId('mascot-bubble').textContent ?? '');
    }
    expect([...seen].some((t) => t.includes('4 việc quá hạn'))).toBe(true);
    expect([...seen].every((t) => !t.includes('{'))).toBe(true);
  });

  it('can be dragged and remembers its position', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    page();
    const m = await screen.findByTestId('mascot');
    expect(m.style.left).toBe(`${DEFAULT_POS.left}px`); // default: inside the 84px icon rail
    expect(DEFAULT_POS.left + 64).toBeLessThanOrEqual(84);
    expect(m.style.bottom).toBe(`${DEFAULT_POS.bottom}px`);
    fireEvent.mouseDown(m, { button: 0, clientX: 500, clientY: 400 });
    fireEvent.mouseMove(window, { clientX: 550, clientY: 380 });
    fireEvent.mouseUp(window, { clientX: 550, clientY: 380 });
    expect(m.style.left).toBe('60px');
    expect(m.style.bottom).toBe(`${DEFAULT_POS.bottom + 20}px`);
    expect(JSON.parse(localStorage.getItem(POS_KEY)!)).toEqual({ left: 60, bottom: DEFAULT_POS.bottom + 20 });
    expect(bubble()).toBeNull(); // kéo không tính là bấm
  });

  it('restores the saved position on mount', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    localStorage.setItem(POS_KEY, JSON.stringify({ left: 120, bottom: 200 }));
    page();
    const m = await screen.findByTestId('mascot');
    expect(m.style.left).toBe('120px');
    expect(m.style.bottom).toBe('200px');
  });

  it('ignores the old right/bottom position key', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    localStorage.setItem('pph.mascot.pos', JSON.stringify({ right: 120, bottom: 200 }));
    page();
    const m = await screen.findByTestId('mascot');
    expect(m.style.left).toBe(`${DEFAULT_POS.left}px`);
    expect(m.style.bottom).toBe(`${DEFAULT_POS.bottom}px`);
  });

  it('opens the bubble towards the screen centre', async () => {
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
    localStorage.setItem(POS_KEY, JSON.stringify({ left: 1000, bottom: 100 }));
    page();
    const m = await screen.findByTestId('mascot');
    fireEvent.mouseDown(m, { button: 0 });
    fireEvent.mouseUp(window);
    expect(screen.getByTestId('mascot-bubble').dataset.side).toBe('left'); // jsdom width 1024
  });

  it('is hidden when mascotEnabled is off, shown by default', async () => {
    const view = page([noTasks], { mascotEnabled: false });
    await screen.findByText('Trang');
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId('mascot')).toBeNull();
    view.unmount();
    page();
    expect(await screen.findByTestId('mascot')).toBeInTheDocument();
  });
});

describe('Sócc bubble auto-hide (fake timers)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockFetch(settingsHandler, noTasks);
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
  });
  const click = () => { fireEvent.mouseDown(screen.getByTestId('mascot'), { button: 0 }); fireEvent.mouseUp(window); };

  it('hides after about 4.5 seconds', async () => {
    renderWithProviders(<Mascot />);
    click();
    await act(async () => { await vi.advanceTimersByTimeAsync(4400); });
    expect(bubble()).not.toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(bubble()).toBeNull();
  });

  it('stays while hovered and restarts the countdown on leave', async () => {
    renderWithProviders(<Mascot />);
    click();
    fireEvent.mouseEnter(bubble()!);
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(bubble()).not.toBeNull();
    fireEvent.mouseLeave(bubble()!);
    await act(async () => { await vi.advanceTimersByTimeAsync(4400); });
    expect(bubble()).not.toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(bubble()).toBeNull();
  });
});

describe('Sócc idle chatter (fake timers)', () => {
  const mount = () => renderWithProviders(<Mascot />);
  beforeEach(() => {
    vi.useFakeTimers();
    mockFetch(settingsHandler, noTasks);
    localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA'));
  });

  it('talks no earlier than 10 min and no later than 30 min', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(10 * MIN - 1000); });
    expect(bubble()).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(matches(bubble()!.textContent ?? '', 'idle_chatter')).toBe(true);
  });

  it('upper bound is 30 minutes', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9999);
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(29 * MIN); });
    expect(bubble()).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1.01 * MIN); });
    expect(bubble()).not.toBeNull();
  });

  it('stays silent while the window is hidden, and restarts the timer', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    mount();
    setVisibility('hidden');
    await act(async () => { await vi.advanceTimersByTimeAsync(11 * MIN); });
    expect(bubble()).toBeNull();
    setVisibility('visible');
    await act(async () => { await vi.advanceTimersByTimeAsync(5 * MIN); });
    expect(bubble()).toBeNull(); // hẹn lại 10 phút từ lần trước
    await act(async () => { await vi.advanceTimersByTimeAsync(5.05 * MIN); }); // act gộp: hẹn lại lúc phút 11 → nói lúc phút 21; kiểm tra phút 21.05
    expect(bubble()).not.toBeNull();
  });

  it('restarts the timer after any speech (click)', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(9 * MIN); });
    const m = screen.getByTestId('mascot');
    fireEvent.mouseDown(m, { button: 0 });
    fireEvent.mouseUp(window);
    await act(async () => { await vi.advanceTimersByTimeAsync(9 * MIN); }); // bubble của click đã ẩn sau 4.5s
    expect(bubble()).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1.05 * MIN); }); // t = 19.05 phút; hẹn lại 10 phút từ lúc bấm (phút 9)
    expect(bubble()).not.toBeNull();
  });
});
