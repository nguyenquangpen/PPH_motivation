import { useCallback, useEffect, useRef, useState } from 'react';
import { useOverdue, useSettings } from '../api/queries';
import { MOOD_ICON, mascotBus, type MascotEvent, type Mood } from './events';
import { useBaseMood, useMascotFeed } from './useMascotFeed';
import { DEATH_TOTAL_MS, WALK_FOR_MS, nextWalkDelay } from './baseMood';
import { FoxPlaceholder } from './FoxPlaceholder';
import { fillLine, pickLine, type LineState, type LineVars } from './lines';
import { moodAnims, type SpriteState } from './animals';
import { SpriteView } from './SpriteView';
import { useSprite, useSpriteChain } from './useSprite';

export const POS_KEY = 'pph.mascot.pos.v2'; // left/bottom; the old 'pph.mascot.pos' (right/bottom) is ignored
export const GREET_KEY = 'pph.mascot.lastGreeting';
const SIZE = 64; // 32px × 2
const IDLE_MIN_MS = 10 * 60_000;
const IDLE_MAX_MS = 30 * 60_000;
const BUBBLE_MS = 4_500;
const BUBBLE_W = 230;
const BUBBLE_GAP = 14;
const QUEUE_MAX = 3;
const MOOD_CLASS: Partial<Record<Mood, string>> = { happy: 'mascot-hop', alert: 'mascot-hop', sad: 'mascot-shake' };

type Pos = { left: number; bottom: number };
// Default: bottom of the 84px icon rail, just above the Settings icon
export const DEFAULT_POS: Pos = { left: 10, bottom: 80 };

const clampPos = (p: Pos): Pos => ({
  left: Math.max(0, Math.min(p.left, Math.max(0, window.innerWidth - SIZE))),
  bottom: Math.max(0, Math.min(p.bottom, Math.max(0, window.innerHeight - SIZE))),
});
function loadPos(): Pos {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null') as Pos | null;
    if (p && Number.isFinite(p.left) && Number.isFinite(p.bottom)) return clampPos(p);
  } catch { /* dùng mặc định */ }
  return DEFAULT_POS;
}
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD theo giờ máy

/** Sócc — chú cáo huấn luyện viên: đứng chân thanh biểu tượng bên trái, kéo được, bấm thì nói, tự nói linh tinh 10–30 phút/lần khi cửa sổ đang hiển thị. */
export function Mascot() {
  const { count: overdue, loaded: overdueLoaded } = useOverdue();
  const { settings } = useSettings();
  const animal = settings.mascotAnimal;
  const name = settings.mascotName;
  const vars: LineVars = { name, ...(overdue > 0 ? { n: overdue } : {}) };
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
  const hovered = useRef(false);
  const hideFn = useRef<() => void>(() => {});
  // Hovering the bubble keeps it open; leaving restarts the countdown
  const onBubbleEnter = () => { hovered.current = true; clearTimeout(hideTimer.current); };
  const onBubbleLeave = () => {
    hovered.current = false;
    if (showing.current) { clearTimeout(hideTimer.current); hideTimer.current = setTimeout(hideFn.current, BUBBLE_MS); }
  };

  const say = useCallback((state: LineState, extra: LineVars = {}, m: Mood = 'talk') => {
    const v = { ...varsRef.current, ...extra };
    const line = pickLine(state, v, last.current[state] ?? null);
    if (!line) return;
    last.current[state] = line;
    setBubble(fillLine(line, v));
    setMood(m);
    showing.current = true;
    clearTimeout(hideTimer.current);
    hideFn.current = () => {
      showing.current = false;
      setBubble(null);
      setMood('talk');
      const next = queue.current.shift();
      if (next) say(next.state, next.vars, next.mood);
    };
    hideTimer.current = hovered.current ? undefined : setTimeout(hideFn.current, BUBBLE_MS);
    setSpoken((n) => n + 1);
  }, []);
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  /** Sự kiện: nói ngay nếu đang rảnh, ngược lại xếp hàng (tối đa ${QUEUE_MAX} câu chờ) để không câu nào bị nuốt. */
  const announce = useCallback((e: MascotEvent) => {
    if (!showing.current) say(e.state, e.vars, e.mood);
    else if (queue.current.length < QUEUE_MAX) queue.current.push(e);
  }, [say]);
  useEffect(() => mascotBus.subscribe(announce), [announce]);
  // Death: a new penalty notification plays the Death sequence once (+ held last frame), then back to the base mood
  const [death, setDeath] = useState(0); // 0 = none; otherwise a counter that restarts the sprite
  const deathTimer = useRef<ReturnType<typeof setTimeout>>();
  const onFeed = useCallback((e: MascotEvent) => {
    if (e.state === 'penalty') {
      setDeath((n) => n + 1);
      clearTimeout(deathTimer.current);
      deathTimer.current = setTimeout(() => setDeath(0), DEATH_TOTAL_MS);
    }
    announce(e);
  }, [announce]);
  useEffect(() => () => clearTimeout(deathTimer.current), []);
  useMascotFeed(onFeed);

  // Base mood (Hurt / Run / Idle) + a random Walk every 2-5 min while Idle
  const base = useBaseMood();
  const [walking, setWalking] = useState(false);
  useEffect(() => {
    setWalking(false);
    if (base !== 'idle') return;
    let t: ReturnType<typeof setTimeout>;
    const arm = () => {
      t = setTimeout(() => {
        setWalking(true);
        t = setTimeout(() => { setWalking(false); arm(); }, WALK_FOR_MS);
      }, nextWalkDelay());
    };
    arm();
    return () => { clearTimeout(t); setWalking(false); };
  }, [base]);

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
      if (d.moved) setPos(clampPos({ left: d.start.left + dx, bottom: d.start.bottom - dy }));
    };
    const up = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (d.moved) {
        const p = clampPos({ left: d.start.left + (ev.clientX - d.x), bottom: d.start.bottom - (ev.clientY - d.y) });
        setPos(p);
        localStorage.setItem(POS_KEY, JSON.stringify(p));
      } else {
        say('clicked');
      }
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  const idleSheet = useSprite(animal, 'Idle');
  // Priority: Death > event mood (bubble) > base mood Hurt > Run > Idle/Walk
  const baseState: SpriteState = base === 'hurt' ? 'hurt' : base === 'run' ? 'run' : walking ? 'walk' : 'talk';
  const shown: Mood | SpriteState = death ? 'death' : mood !== 'talk' ? mood : baseState;
  const moodSheet = useSpriteChain(animal, moodAnims(animal, shown));
  const sheet = moodSheet ?? idleSheet;
  const icon = MOOD_ICON[mood];
  // Bubble opens sideways, always fully inside the viewport: prefer the side with room, else the roomier side
  const roomRight = window.innerWidth - (pos.left + SIZE + BUBBLE_GAP);
  const roomLeft = pos.left - BUBBLE_GAP;
  const bubbleRight = roomRight >= BUBBLE_W ? (roomLeft >= BUBBLE_W ? pos.left + SIZE / 2 < window.innerWidth / 2 : true) : roomLeft >= BUBBLE_W ? false : roomRight >= roomLeft;
  // Near the top of the window the bubble hangs below the head instead of above it
  const bubbleDown = window.innerHeight - pos.bottom - SIZE < 110;

  return (
    <div
      data-testid="mascot" aria-label={name} data-mood={mood} data-base-mood={death ? 'death' : walking && base === 'idle' ? 'walk' : base}
      className="fixed z-40 cursor-grab select-none active:cursor-grabbing"
      style={{ left: pos.left, bottom: pos.bottom, width: SIZE, height: SIZE }}
      onMouseDown={onMouseDown}
    >
      {bubble && (
        <div
          role="status" data-testid="mascot-bubble"
          data-side={bubbleRight ? 'right' : 'left'}
          onMouseEnter={onBubbleEnter} onMouseLeave={onBubbleLeave}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); hideFn.current(); }}
          title="Click to dismiss"
          style={{ maxWidth: Math.max(140, (bubbleRight ? roomRight : roomLeft) - 8) }}
          className={`bubble-pop absolute ${bubbleDown ? 'top-8' : 'bottom-8'} w-[230px] cursor-pointer rounded-[14px] bg-white px-3.5 py-2.5 text-[12.5px] leading-snug shadow-[0_8px_28px_rgba(40,40,90,.18)] ${bubbleRight ? 'left-[calc(100%+14px)]' : 'right-[calc(100%+14px)]'}`}
        >
          {bubble}
        </div>
      )}
      {icon && (
        <span data-testid="mascot-icon" aria-hidden className="absolute -top-2 right-0 animate-bounce text-xl">{icon}</span>
      )}
      <div className={MOOD_CLASS[mood]}>
      {sheet ? (
        <SpriteView key={death} sheet={sheet} size={SIZE} once={!!death && sheet.url.endsWith('_Death.png')} />
      ) : (
        <FoxPlaceholder size={SIZE} />
      )}
      </div>
    </div>
  );
}
