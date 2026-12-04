import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { DEFAULT_SETTINGS, MASCOT_ANIMALS } from '@pph/shared';
import { Layout } from '../src/components/Layout';
import { CharacterSection } from '../src/pages/Settings';
import { GREET_KEY } from '../src/mascot/Mascot';
import { ANIMALS, moodAnims } from '../src/mascot/animals';
import { mascotBus } from '../src/mascot/events';
import { LINES, fillLine, pickLine } from '../src/mascot/lines';
import { clearSpriteCache } from '../src/mascot/useSprite';
import { mockFetch, renderWithProviders } from './helpers';

// Ticket 26 — chọn nhân vật trong Cài đặt (Phase 6).
const setVisibility = (v: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
const noTasks = (c: { method: string; url: string }) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [] } : undefined);

/** Ảnh giả: chỉ các URL thoả `exists` tải được (rộng 128px = 4 khung). Ghi lại mọi URL đã yêu cầu. */
function stubImages(exists: (url: string) => boolean) {
  const requested: string[] = [];
  class FakeImage {
    naturalWidth = 128; onload: (() => void) | null = null; onerror: (() => void) | null = null;
    set src(v: string) { requested.push(v); queueMicrotask(() => (exists(v) ? this.onload?.() : this.onerror?.())); }
  }
  vi.stubGlobal('Image', FakeImage);
  return requested;
}

/** Máy chủ giả có nhớ Cài đặt: PUT cập nhật, GET trả lại. */
function settingsServer(initial: Record<string, unknown> = {}) {
  let state: Record<string, unknown> = { ...DEFAULT_SETTINGS, ...initial };
  const calls = mockFetch(
    (c) => (c.url === '/api/v1/settings' && c.method === 'PUT' ? { body: (state = { ...state, ...(c.body as object) }) } : undefined),
    (c) => (c.url === '/api/v1/settings' && c.method === 'GET' ? { body: state } : undefined),
    noTasks,
  );
  return calls;
}
const layout = (ui: React.ReactNode) =>
  renderWithProviders(<Routes><Route element={<Layout />}><Route index element={ui} /></Route></Routes>);

beforeEach(() => { localStorage.clear(); localStorage.setItem(GREET_KEY, new Date().toLocaleDateString('en-CA')); setVisibility('visible'); clearSpriteCache(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('ánh xạ trạng thái theo con vật', () => {
  it('có đủ 5 con, mỗi con có vui/buồn/nói/đi và luôn có Idle làm chỗ dựa', () => {
    expect(Object.keys(ANIMALS).sort()).toEqual([...MASCOT_ANIMALS].sort());
    for (const a of MASCOT_ANIMALS) {
      for (const m of ['happy', 'sad', 'talk', 'walk'] as const) expect(moodAnims(a, m).length, `${a}/${m}`).toBeGreaterThan(0);
      expect(moodAnims(a, 'talk')).toContain('Idle');
    }
  });

  it('Gà gô đen không có Run: vui dùng Flight/Walk; Cáo đi bộ dùng file "walk" viết thường', () => {
    expect(moodAnims('black_grouse', 'happy')).not.toContain('Run');
    expect(moodAnims('black_grouse', 'happy')[0]).toBe('Flight');
    expect(moodAnims('fox', 'walk')[0]).toBe('walk');
    expect(moodAnims('fox', 'happy')[0]).toBe('Run');
    expect(moodAnims('boar', 'sad')[0]).toBe('Hurt');
  });
});

describe('lời thoại dùng tên', () => {
  it('{name} được thay bằng tên đã đặt, mặc định "Sócc"; không câu nào còn cứng "Sócc" hay "cáo"', () => {
    expect(fillLine('Chào, {name} đây!', { name: 'Mochi' })).toBe('Chào, Mochi đây!');
    expect(fillLine('Chào, {name} đây!', {})).toBe('Chào, Sócc đây!');
    for (const [state, lines] of Object.entries(LINES)) {
      for (const l of lines) expect(/Sócc|cáo/i.test(l), `${state}: ${l}`).toBe(false);
    }
    expect(Object.values(LINES).flat().some((l) => l.includes('{name}'))).toBe(true);
    for (let i = 0; i < 100; i++) expect(pickLine('clicked', {}, null)).not.toMatch(/Sócc|cáo/i);
  });
});

describe('nhân vật trên màn hình', () => {
  it('dùng sprite và tên của con đã chọn; bong bóng nói bằng tên mới', async () => {
    localStorage.removeItem(GREET_KEY);
    const requested = stubImages(() => true);
    settingsServer({ mascotAnimal: 'hare', mascotName: 'Mochi' });
    layout(<p>Trang</p>);
    const m = await screen.findByTestId('mascot');
    expect(m).toHaveAttribute('aria-label', 'Mochi');
    expect((await screen.findByTestId('mascot-sprite')).style.backgroundImage).toContain('/mascot/sprites/hare/Hare_Idle.png');
    expect(requested.some((u) => u.includes('/fox/'))).toBe(false);
  });

  it('Gà gô đen: trạng thái vui nạp Flight (không đòi file Run)', async () => {
    const requested = stubImages((u) => !u.includes('Run'));
    settingsServer({ mascotAnimal: 'black_grouse' });
    layout(<p>Trang</p>);
    await screen.findByTestId('mascot-sprite');
    act(() => mascotBus.emit({ state: 'task_done', mood: 'happy', vars: { task: 'A', xp: 5 } }));
    await waitFor(() => expect(screen.getByTestId('mascot-sprite').style.backgroundImage).toContain('/black_grouse/Black_grouse_Flight.png'));
    expect(requested.some((u) => u.includes('Run'))).toBe(false);
  });

  it('thiếu file của mood thì lùi về Idle của chính con đó', async () => {
    stubImages((u) => u.endsWith('Hare_Idle.png'));
    settingsServer({ mascotAnimal: 'hare' });
    layout(<p>Trang</p>);
    await screen.findByTestId('mascot-sprite');
    act(() => mascotBus.emit({ state: 'penalty', mood: 'sad', vars: {} }));
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('mascot-sprite').style.backgroundImage).toContain('Hare_Idle.png');
  });
});

describe('lưới chọn nhân vật trong Cài đặt', () => {
  it('hiện 5 con; con thiếu sprite bị mờ và không chọn được', async () => {
    stubImages((u) => u.includes('/fox/') || u.includes('/hare/'));
    settingsServer();
    renderWithProviders(<CharacterSection />);
    const grid = await screen.findByRole('radiogroup', { name: 'Choose character' });
    expect(grid.querySelectorAll('[role="radio"]')).toHaveLength(5);
    await screen.findByTestId('animal-sprite-hare');
    expect(screen.getByTestId('animal-sprite-hare').style.backgroundImage).toContain('/hare/Hare_Idle.png');
    await waitFor(() => expect(screen.getByRole('radio', { name: /Deer/ })).toHaveAttribute('aria-disabled', 'true'));
    expect(screen.getByRole('radio', { name: /Hare/ })).not.toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('radio', { name: /Fox/ })).toBeChecked();
  });

  it('chọn con khác thì lưu và nhân vật trên màn hình đổi ngay, không tải lại', async () => {
    stubImages(() => true);
    const calls = settingsServer();
    layout(<CharacterSection />);
    expect((await screen.findByTestId('mascot-sprite')).style.backgroundImage).toContain('/fox/Fox_Idle.png');
    const hare = await screen.findByRole('radio', { name: /Hare/ });
    await waitFor(() => expect(hare).not.toHaveAttribute('aria-disabled', 'true'));
    fireEvent.click(hare);
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ mascotAnimal: 'hare' }));
    await waitFor(() => expect(screen.getByTestId('mascot-sprite').style.backgroundImage).toContain('/hare/Hare_Idle.png'));
    expect(screen.getByRole('radio', { name: /Hare/ })).toBeChecked();
  });

  it('con thiếu sprite không gửi PUT khi bấm', async () => {
    stubImages((u) => u.includes('/fox/'));
    const calls = settingsServer();
    renderWithProviders(<CharacterSection />);
    const deer = await screen.findByRole('radio', { name: /Deer/ });
    await waitFor(() => expect(deer).toHaveAttribute('aria-disabled', 'true'));
    fireEvent.click(deer);
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);
  });

  it('đổi tên: lưu và hiện ngay trên màn hình; tên rỗng không lưu', async () => {
    stubImages(() => true);
    const calls = settingsServer();
    layout(<CharacterSection />);
    const input = await screen.findByLabelText('Character name');
    expect(input).toHaveValue('Sócc');
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);
    fireEvent.change(input, { target: { value: 'Mochi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ mascotName: 'Mochi' }));
    await waitFor(() => expect(screen.getByTestId('mascot')).toHaveAttribute('aria-label', 'Mochi'));
  });
});
