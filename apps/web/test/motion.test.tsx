import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { arrivedClass, canAnimate, CountUp, ghostLeave, XpFlash } from '../src/lib/motion';
import { AppRoutes } from '../src/App';
import { makeTask, mockFetch, renderWithProviders, settingsHandler } from './helpers';

const css = readFileSync(resolve(import.meta.dirname, '../src/index.css'), 'utf8');

afterEach(() => {
  vi.useRealTimers();
  delete (Element.prototype as { animate?: unknown }).animate;
});

describe('Motion helpers (jsdom has no Web Animations API: final state is shown at once)', () => {
  it('canAnimate is false without element.animate, so numbers are final immediately', () => {
    expect(canAnimate()).toBe(false);
    render(<p data-testid="n"><CountUp value={1300} /></p>);
    expect(screen.getByTestId('n')).toHaveTextContent('1,300');
  });

  it('count-up runs 0 -> value in ~600ms, then tweens from the shown value on update (no state waits for it)', () => {
    vi.useFakeTimers();
    (Element.prototype as { animate?: unknown }).animate = () => ({});
    const { rerender } = render(<p data-testid="n"><CountUp value={100} /></p>);
    expect(screen.getByTestId('n')).toHaveTextContent('0');
    act(() => { vi.advanceTimersByTime(300); });
    const mid = Number(screen.getByTestId('n').textContent);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(100);
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.getByTestId('n')).toHaveTextContent('100');
    rerender(<p data-testid="n"><CountUp value={150} /></p>);
    act(() => { vi.advanceTimersByTime(1); });
    expect(Number(screen.getByTestId('n').textContent)).toBeGreaterThanOrEqual(100);
    act(() => { vi.advanceTimersByTime(700); });
    expect(screen.getByTestId('n')).toHaveTextContent('150');
  });

  it('"+N XP" flash appears only when the value rises after the first render', () => {
    vi.useFakeTimers();
    (Element.prototype as { animate?: unknown }).animate = () => ({});
    const { rerender } = render(<div><XpFlash value={100} /></div>);
    expect(screen.queryByText(/XP/)).toBeNull();
    rerender(<div><XpFlash value={115} /></div>);
    expect(screen.getByText('+15 XP')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1500); });
    expect(screen.queryByText(/XP/)).toBeNull();
    rerender(<div><XpFlash value={90} /></div>);
    expect(screen.queryByText(/XP/)).toBeNull();
  });

  it('ghostLeave flies a copy of the card out and removes it; the arrival pulse targets the new column only', () => {
    let finish: (() => void) | undefined;
    const anims: string[] = [];
    (Element.prototype as { animate?: unknown }).animate = function (this: HTMLElement) {
      const a: { onfinish?: () => void; oncancel?: () => void } = {};
      anims.push(this.tagName);
      finish = () => a.onfinish?.();
      return a;
    };
    document.body.innerHTML = '<ul><li data-task-id="x1" data-task-status="TODO"><span data-check></span><p data-title>Hello</p></li></ul>';
    ghostLeave('x1', true);
    const ghost = document.querySelector('body > li');
    expect(ghost).not.toBeNull();
    expect(ghost).toHaveAttribute('aria-hidden', 'true');
    expect(ghost).not.toHaveAttribute('data-task-id');
    expect(anims.length).toBeGreaterThanOrEqual(3);
    finish!();
    expect(document.querySelector('body > li')).toBeNull();
    expect(arrivedClass('x1', 'TODO')).toBe('');
    expect(arrivedClass('x1', 'COMPLETED')).toBe('arrive-pulse');
    document.body.innerHTML = '';
  });
});

describe('Motion CSS', () => {
  it('defines the keyframes and caps the stagger delay at 400ms', () => {
    for (const k of ['rise-in', 'fade-in', 'pop-in', 'slide-in-right', 'toast-in', 'toast-out', 'bar-grow', 'bar-rise', 'ring-grow', 'arrive-pulse', 'xp-float']) expect(css).toContain('@keyframes ' + k);
    expect(css).toMatch(/\.stagger > \*\s*\{[^}]*animation-delay: 400ms/);
    expect(css).toMatch(/\.stagger > :nth-child\(8\)\s*\{ animation-delay: 350ms/);
  });

  it('keeps the global prefers-reduced-motion switch (duration, delay, and looping/forwards animations off)', () => {
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(block).toMatch(/animation-duration: 0\.01ms !important/);
    expect(block).toMatch(/animation-delay: 0ms !important/);
    expect(block).toMatch(/\.toast-item[^}]*animation: none !important/);
  });

  it('never depends on animationend in code', () => {
    const lib = readFileSync(resolve(import.meta.dirname, '../src/lib/motion.tsx'), 'utf8');
    expect(lib).not.toMatch(/animationend/);
  });
});

describe('Motion wiring', () => {
  it('page content is wrapped for the route-enter animation and board cards use the stagger container', async () => {
    mockFetch(settingsHandler, (c) => (c.method === 'GET' && c.url.startsWith('/api/v1/tasks') ? { body: [makeTask({ id: 'a', title: 'Card A', missed: true })] } : undefined), (c) => (c.url.startsWith('/api/v1/goals') ? { body: [] } : undefined));
    const { container } = renderWithProviders(<AppRoutes />, '/tasks');
    const card = await screen.findByText('Card A');
    expect(container.querySelector('main > .page-enter')).not.toBeNull();
    expect(card.closest('ul')!.className).toContain('stagger');
    expect(card.closest('li')).toHaveAttribute('data-task-id', 'a');
  });
});
