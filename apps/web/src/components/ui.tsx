import { createContext, type CSSProperties, useCallback, useContext, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { UseQueryResult } from '@tanstack/react-query';
import { errorMessage, isNotFound } from '../api/client';
import { CloseIcon } from './icons';

// ---------- Progress bar ----------
export function ProgressBar({ percent, overflow = 0, size = 'md', warn = false }: {
  percent: number; overflow?: number; size?: 'sm' | 'md' | 'lg'; warn?: boolean;
}) {
  const p = Math.max(0, Math.min(100, percent));
  const h = size === 'lg' ? 'h-4' : size === 'sm' ? 'h-2' : 'h-3';
  const color = p >= 100 ? 'bg-grn' : warn ? 'bg-org' : 'bg-pri';
  return (
    <div className="flex items-center gap-2">
      <div
        className={`relative w-full overflow-hidden rounded-full bg-surface ${h}`}
        role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}
      >
        <div className={`${h} ${color} bar-fill rounded-full`} style={{ width: `${p}%` }} />
      </div>
      <span className="w-14 shrink-0 text-right text-xs font-semibold tabular-nums">{p.toFixed(1)}%</span>
      {overflow > 0 && (
        <span className="shrink-0 rounded bg-grn-soft px-2 py-0.5 text-xs font-semibold text-grn-text">
          +{overflow} over target
        </span>
      )}
    </div>
  );
}

// ---------- Progress ring (goal cards) ----------
export function ProgressRing({ percent, warn = false, size = 56 }: { percent: number; warn?: boolean; size?: number }) {
  const p = Math.max(0, Math.min(100, percent));
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = p >= 100 ? 'stroke-grn' : warn ? 'stroke-org' : 'stroke-pri';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-surface" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className={`${color} ring-fill`} style={{ '--ring-c': c } as CSSProperties} strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums">{Math.round(p)}%</span>
    </div>
  );
}

// ---------- Badge ----------
const BADGE: Record<string, string> = {
  gray: 'bg-surface text-ink',
  green: 'bg-grn-soft text-grn-text',
  red: 'bg-[#fff1f1] text-red-text',
  amber: 'bg-org-soft text-org-text',
  blue: 'bg-pri-soft text-pri',
};
export function Badge({ children, color = 'gray', title }: { children: ReactNode; color?: keyof typeof BADGE | string; title?: string }) {
  return (
    <span title={title} className={`inline-block whitespace-nowrap rounded-pill px-2.5 py-0.5 text-xs font-semibold ${BADGE[color] ?? BADGE.gray}`}>
      {children}
    </span>
  );
}

/** Marks the redemption task created by a penalty. */
export function RedemptionBadge() {
  return <Badge color="red" title="Created by a penalty: 0 XP, cannot be cancelled or deleted">Redemption</Badge>;
}

// ---------- Messages ----------
export function ErrorText({ error, id }: { error: unknown; id?: string }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="rounded-ctl bg-[#fff1f1] px-3 py-2 text-sm text-red-text">
      {errorMessage(error)}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty-slot my-1">{children}</p>;
}

// ---------- Loading / error states ----------
/** Pulsing placeholder block (motion is switched off by prefers-reduced-motion). */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-ctl bg-[#e3e6f2] ${className}`} />;
}

/** Wraps skeleton blocks: announces "Loading…" to screen readers once. */
export function LoadingBlock({ children, label = 'Loading…', className = '' }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** A few rounded rows: default pending state for lists and tables. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <LoadingBlock className="flex flex-col gap-3 py-1">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-14" />)}
    </LoadingBlock>
  );
}

/** A grid of pulsing cards: pending state for card pages (Goals, Rewards, Dashboard). */
export function CardGridSkeleton({ count = 3, className = 'grid grid-cols-1 gap-[18px] md:grid-cols-2 xl:grid-cols-3', height = 'h-36' }: { count?: number; className?: string; height?: string }) {
  return (
    <LoadingBlock className={className}>
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} className={`${height} rounded-card`} />)}
    </LoadingBlock>
  );
}

/** Error panel: message + Retry. `card` = standalone card, otherwise a soft inline panel (for use inside cards). */
export function ErrorCard({ error, onRetry, card = false, title = 'Could not load this' }: {
  error: unknown; onRetry?: () => void; card?: boolean; title?: string;
}) {
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${card ? 'card' : 'rounded-ctl bg-[#fff1f1] px-4 py-3'}`}>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{title}</p>
        <p className="text-sm text-red-text">{errorMessage(error)}</p>
      </div>
      {onRetry && <button type="button" className="btn-ghost btn-sm" onClick={onRetry}>Retry</button>}
    </div>
  );
}

/** Renders loading / error / not-available states for a query, otherwise the children. */
export function QueryView<T>({ q, children, unavailable, skeleton }: {
  q: UseQueryResult<T>; children: (data: T) => ReactNode; unavailable?: string; skeleton?: ReactNode;
}) {
  if (q.isPending) return <>{skeleton ?? <ListSkeleton />}</>;
  if (q.isError) {
    if (isNotFound(q.error)) return <Empty>{unavailable ?? 'No data yet or not available.'}</Empty>;
    return <ErrorCard error={q.error} onRetry={() => void q.refetch()} />;
  }
  return <>{children(q.data as T)}</>;
}

// ---------- Modal ----------
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const focusables = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null || n === document.activeElement);

/**
 * Dialog focus management: moves focus into the dialog on open, returns it to the opener on close,
 * and returns an onKeyDown handler that keeps Tab / Shift+Tab inside the dialog.
 */
export function useDialogFocus(ref: RefObject<HTMLElement>) {
  // Captured during the first render: children with autoFocus take focus at commit time, before effects run.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.contains(document.activeElement)) {
      const list = focusables(el);
      (list.find((n) => n.getAttribute('aria-label') !== 'Close') ?? list[0] ?? el).focus({ preventScroll: true });
    }
    return () => { if (opener && opener !== document.body && document.contains(opener)) opener.focus({ preventScroll: true }); };
  }, [ref, opener]);
  return (e: ReactKeyboardEvent<HTMLElement>) => {
    const el = ref.current;
    if (e.key !== 'Tab' || e.defaultPrevented || !el) return;
    const list = focusables(el);
    if (list.length === 0) { e.preventDefault(); el.focus(); return; }
    const first = list[0]!;
    const last = list[list.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === el)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  };
}

/** Escape closes only the topmost dialog (inner dialogs register their listener first and mark the event handled). */
export function useEscapeClose(onClose: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, enabled]);
}

export function Modal({ title, onClose, children, width = 'max-w-lg' }: {
  title: string; onClose: () => void; children: ReactNode; width?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEscapeClose(onClose);
  const onKeyDown = useDialogFocus(ref);
  // Portal to <body>: a dialog opened from inside a card (menu) must not be clipped/offset by the card's hover transform
  return createPortal(
    <div className="anim-fade fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-[#15172e]/40 p-6 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onKeyDown={onKeyDown}
        className={`card anim-pop w-full ${width} mt-10 outline-none`} onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id={titleId} className="text-lg font-extrabold tracking-tight">{title}</h2>
          <button className="btn-icon border border-[#e3e5ef] bg-white" onClick={onClose} aria-label="Close"><CloseIcon size={16} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Form field ----------
export function Field({ label, children, hint, className = '' }: { label: string; children: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs muted">{hint}</span>}
    </label>
  );
}

// ---------- Pagination ----------
export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / Math.max(pageSize, 1)));
  return (
    <div className="mt-3 flex items-center justify-end gap-2 text-sm">
      <span className="muted">Page {page}/{pages} · {total} items</span>
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹ Previous</button>
      <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next ›</button>
    </div>
  );
}

// ---------- Toasts ----------
type Toast = { id: number; text: string; kind: 'ok' | 'error' };
const ToastCtx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[70] flex w-80 flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id} role={t.kind === 'error' ? 'alert' : 'status'}
            className={`toast-item rounded-ctl px-3 py-2 text-sm shadow-lg ${t.kind === 'error' ? 'bg-red-text text-white' : 'bg-night text-white'}`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
