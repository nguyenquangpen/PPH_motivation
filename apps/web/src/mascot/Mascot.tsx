import { useCallback, useEffect, useRef, useState } from 'react';
import { useOverdue } from '../api/queries';
import { MOOD_ICON, mascotBus, type MascotEvent, type Mood } from './events';
import { useMascotFeed } from './useMascotFeed';
import { FoxPlaceholder } from './FoxPlaceholder';
import { fillLine, pickLine, type LineState, type LineVars } from './lines';
import { FRAME, useSprite } from './useSprite';

export const POS_KEY = 'pph.mascot.pos';
export const GREET_KEY = 'pph.mascot.lastGreeting';
const SIZE = 96; // 32px × 3
const IDLE_MIN_MS = 10 * 60_000;
const IDLE_MAX_MS = 30 * 60_000;
const BUBBLE_MS = 8_000;
const QUEUE_MAX = 3;
const ANIM: Record<Mood, string> = { happy: 'Run', alert: 'Run', sad: 'Hurt', talk: 'Idle' };
const MOOD_CLASS: Partial<Record<Mood, string>> = { happy: 'mascot-hop', alert: 'mascot-hop', sad: 'mascot-shake' };

type Pos = { right: number; bottom: number };
const DEFAULT_POS: Pos = { right: 16, bottom: 16 };

const clampPos = (p: Pos): Pos => ({
  right: Math.max(0, Math.min(p.right, Math.max(0, window.innerWidth - SIZE))),
  bottom: Math.max(0, Math.min(p.bottom, Math.max(0, window.innerHeight - SIZE))),
});
function loadPos(): Pos {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null') as Pos | null;
    if (p && Number.isFinite(p.right) && Number.isFinite(p.bottom)) return clampPos(p);
  } catch { /* dùng mặc định */ }
  return DEFAULT_POS;
}
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD theo giờ máy

/** Sócc — chú cáo huấn luyện viên: đứng góc dưới phải, kéo được, bấm thì nói, tự nói linh tinh 10–30 phút/lần khi cửa sổ đang hiển thị. */
export function Mascot() {
  const { count: overdue, loaded: overdueLoaded } = useOverdue();
  const vars: LineVars = overdue > 0 ? { n: overdue } : {};
  const varsRef = useRef(vars);
  varsRef.current = vars;

  const [pos, setPos] = useState<Pos>(loadPos);
  const [bubble, setBubble] = useState<string | null>(null);
  const [spoken, setSpoken] = useState(0); // tăng sau mỗi lần nói → đặt lại bộ hẹn giờ nói linh tinh
  const last = useRef<Partial<Record<LineState, string>>>({});
  const [mood, setMood] = useState<Mood>('talk');
  const hideTimer = useRef<ReturnType<typeof setTimeout>>();
  const queue = useRef<MascotEvent[]>([]);
  const showing = useRef(false);

  const say = useCallback((state: LineState, extra: LineVars = {}, m: Mood = 'talk') => {
    const v = { ...varsRef.current, ...extra };
    const line = pickLine(state, v, last.current[state] ?? null);
    if (!line) return;
    last.current[state] = line;
    setBubble(fillLine(line, v));
    setMood(m);
    showing.current = true;
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      showing.current = false;
      setBubble(null);
      setMood('talk');
      const next = queue.current.shift();
      if (next) say(next.state, next.vars, next.mood);
    }, BUBBLE_MS);
    setSpoken((n) => n + 1);
  }, []);
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  /** Sự kiện: nói ngay nếu đang rảnh, ngược lại xếp hàng (tối đa ${QUEUE_MAX} câu chờ) để không câu nào bị nuốt. */
  const announce = useCallback((e: MascotEvent) => {
    if (!showing.current) say(e.state, e.vars, e.mood);
    else if (queue.current.length < QUEUE_MAX) queue.current.push(e);
  }, [say]);
  useEffect(() => mascotBus.subscribe(announce), [announce]);
  useMascotFeed(announce);

  // Số việc quá hạn tăng so với lần trước (không tính số có sẵn lúc mở app) → báo
  const prevOverdue = useRef<number | null>(null);
  useEffect(() => {
    if (!overdueLoaded) return;
    const prev = prevOverdue.current;
    prevOverdue.current = overdue;
    if (prev !== null && overdue > prev) announce({ state: 'overdue', mood: 'sad', vars: { n: overdue } });
  }, [overdue, overdueLoaded, announce]);

  // Chào lần mở app đầu tiên trong ngày
  useEffect(() => {
    const d = today();
    if (localStorage.getItem(GREET_KEY) === d) return;
    localStorage.setItem(GREET_KEY, d);
    say('greeting');
  }, [say]);

  // Tự nói linh tinh sau 10–30 phút ngẫu nhiên, chỉ khi cửa sổ đang hiển thị
  useEffect(() => {
    const delay = IDLE_MIN_MS + Math.random() * (IDLE_MAX_MS - IDLE_MIN_MS);
    const id = setTimeout(() => {
      if (document.visibilityState === 'visible') say('idle_chatter');
      else setSpoken((n) => n + 1);
    }, delay);
    return () => clearTimeout(id);
  }, [spoken, say]);

  // Kéo đi; di chuyển < 4px coi là bấm
  const drag = useRef<{ x: number; y: number; start: Pos; moved: boolean } | null>(null);
  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    drag.current = { x: e.clientX, y: e.clientY, start: pos, moved: false };
    const move = (ev: MouseEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = ev.clientX - d.x, dy = ev.clientY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
      if (d.moved) setPos(clampPos({ right: d.start.right - dx, bottom: d.start.bottom - dy }));
    };
    const up = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (d.moved) {
        const p = clampPos({ right: d.start.right - (ev.clientX - d.x), bottom: d.start.bottom - (ev.clientY - d.y) });
        setPos(p);
        localStorage.setItem(POS_KEY, JSON.stringify(p));
      } else {
        say('clicked');
      }
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  const idleSheet = useSprite('fox', 'Idle');
  const moodSheet = useSprite('fox', ANIM[mood]);
  const sheet = moodSheet ?? idleSheet;
  const icon = MOOD_ICON[mood];

  return (
    <div
      data-testid="mascot" aria-label="Sócc" data-mood={mood}
      className="fixed z-40 cursor-grab select-none active:cursor-grabbing"
      style={{ right: pos.right, bottom: pos.bottom, width: SIZE, height: SIZE }}
      onMouseDown={onMouseDown}
    >
      {bubble && (
        <div
          role="status" data-testid="mascot-bubble"
          className="absolute bottom-full right-0 mb-2 w-60 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          {bubble}
        </div>
      )}
      {icon && (
        <span data-testid="mascot-icon" aria-hidden className="absolute -top-2 right-0 animate-bounce text-xl">{icon}</span>
      )}
      <div className={MOOD_CLASS[mood]}>
      {sheet ? (
        <div
          data-testid="mascot-sprite" aria-hidden
          className="mascot-sprite"
          style={{
            width: FRAME, height: FRAME, transform: `scale(${SIZE / FRAME})`, transformOrigin: 'top left',
            backgroundImage: `url(${sheet.url})`, '--frames': sheet.frames,
          } as React.CSSProperties}
        />
      ) : (
        <FoxPlaceholder size={SIZE} />
      )}
      </div>
    </div>
  );
}
