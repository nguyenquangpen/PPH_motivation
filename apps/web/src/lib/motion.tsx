import { useEffect, useRef, useState } from 'react';

/**
 * Shared motion helpers. Everything is pure CSS keyframes/transitions (see index.css) except the few things CSS cannot do:
 * count-up numbers, the "+N XP" flash and the ghost of a card that leaves its column.
 * All JS-driven motion goes through canAnimate(): false in jsdom (no Web Animations API) and under prefers-reduced-motion,
 * so tests and reduced-motion users get the final state immediately and no state ever waits for an animation to end.
 */
export function canAnimate(): boolean {
  if (typeof window === 'undefined' || typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Eased count from the number currently shown to `target` (from 0 on first mount). */
export function useCountUp(target: number, ms = 600): number {
  const [value, setValue] = useState(() => (canAnimate() ? 0 : target));
  const shown = useRef(value);
  useEffect(() => {
    if (!canAnimate()) { shown.current = target; setValue(target); return; }
    const from = shown.current;
    if (from === target) return;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const v = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      shown.current = v;
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

/** Renders a number that counts up (plain text, no wrapper element). */
export function CountUp({ value, format = (n: number) => n.toLocaleString('en-US') }: { value: number; format?: (n: number) => string }) {
  return <>{format(useCountUp(value))}</>;
}

/** Small floating "+N XP" next to a balance whenever the value goes up (not on first render). */
export function XpFlash({ value }: { value: number }) {
  const prev = useRef(value);
  const [flash, setFlash] = useState<{ n: number; k: number } | null>(null);
  useEffect(() => {
    const gain = value - prev.current;
    prev.current = value;
    if (gain <= 0 || !canAnimate()) return;
    setFlash({ n: gain, k: Date.now() });
    const t = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(t);
  }, [value]);
  if (!flash) return null;
  return <span key={flash.k} aria-hidden="true" className="xp-flash ml-2 inline-block text-[13px] font-bold text-grn-text">+{flash.n.toLocaleString('en-US')} XP</span>;
}

// ---------- Task cards changing column ----------
const moved = new Map<string, string>();

/** True for a few seconds after a task was completed/started from `fromStatus`: its card in the new column gets a highlight pulse. */
export function arrivedClass(id: string, status: string): string {
  const from = moved.get(id);
  return from !== undefined && from !== status ? 'arrive-pulse' : '';
}

/**
 * The card is about to change column (complete / start). Remember it for the arrival highlight and fly a ghost copy of the
 * card out where it was: check circle pops, title is struck through, then it fades up and away. Fire-and-forget DOM only.
 */
export function ghostLeave(id: string, complete: boolean): void {
  const sel = `[data-task-id="${id.replace(/["\\]/g, '')}"]`;
  const el = typeof document !== 'undefined' ? document.querySelector<HTMLElement>(sel) : null;
  moved.set(id, el?.dataset.taskStatus ?? '');
  setTimeout(() => moved.delete(id), 6000);
  if (!el || !canAnimate()) return;
  const r = el.getBoundingClientRect();
  const g = el.cloneNode(true) as HTMLElement;
  g.removeAttribute('data-task-id');
  g.removeAttribute('tabindex');
  g.removeAttribute('draggable');
  g.setAttribute('aria-hidden', 'true');
  g.setAttribute('inert', '');
  g.classList.remove('arrive-pulse');
  Object.assign(g.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '55', pointerEvents: 'none', opacity: '1' });
  if (complete) {
    const chk = g.querySelector<HTMLElement>('[data-check]');
    if (chk) {
      chk.style.backgroundColor = '#16794a'; chk.style.borderColor = '#16794a'; chk.style.color = '#fff';
      chk.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.55)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    }
    const title = g.querySelector<HTMLElement>('[data-title]');
    if (title) {
      title.style.textDecoration = 'line-through'; title.style.color = '#5f6584';
      title.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 300, easing: 'ease-out' });
    }
  }
  document.body.appendChild(g);
  const done = () => g.remove();
  const a = g.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 1, transform: 'scale(1.02)', offset: complete ? 0.5 : 0.15 },
      { opacity: 0, transform: 'translateY(-10px) scale(.95)' },
    ],
    { duration: complete ? 700 : 420, easing: 'ease-out', fill: 'forwards' },
  );
  a.onfinish = done;
  a.oncancel = done;
  setTimeout(done, 1500);
}
