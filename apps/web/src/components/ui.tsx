import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { errorMessage, isNotFound } from '../api/client';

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
        <div className={`${h} ${color} rounded-full transition-all`} style={{ width: `${p}%` }} />
      </div>
      <span className="w-14 shrink-0 text-right text-xs font-semibold tabular-nums">{p.toFixed(1)}%</span>
      {overflow > 0 && (
        <span className="shrink-0 rounded bg-grn-soft px-2 py-0.5 text-xs font-semibold text-[#1f8a56]">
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
          className={`${color} transition-all`} strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums">{Math.round(p)}%</span>
    </div>
  );
}

// ---------- Badge ----------
const BADGE: Record<string, string> = {
  gray: 'bg-surface text-ink',
  green: 'bg-grn-soft text-[#1f8a56]',
  red: 'bg-[#fff1f1] text-[#b4232a]',
  amber: 'bg-org-soft text-[#b86a14]',
  blue: 'bg-pri-soft text-pri',
};
export function Badge({ children, color = 'gray', title }: { children: ReactNode; color?: keyof typeof BADGE | string; title?: string }) {
  return (
    <span title={title} className={`inline-block whitespace-nowrap rounded-pill px-2.5 py-0.5 text-xs font-semibold ${BADGE[color] ?? BADGE.gray}`}>
      {children}
    </span>
  );
}

// ---------- Messages ----------
export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-ctl bg-[#fff1f1] px-3 py-2 text-sm text-[#b4232a]">
      {errorMessage(error)}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty-slot my-1">{children}</p>;
}

/** Renders loading / error / not-available states for a query, otherwise the children. */
export function QueryView<T>({ q, children, unavailable }: {
  q: UseQueryResult<T>; children: (data: T) => ReactNode; unavailable?: string;
}) {
  if (q.isPending) return <p className="py-3 text-sm muted">Loading…</p>;
  if (q.isError) {
    if (isNotFound(q.error)) return <Empty>{unavailable ?? 'No data yet or not available.'}</Empty>;
    return <ErrorText error={q.error} />;
  }
  return <>{children(q.data as T)}</>;
}

// ---------- Modal ----------
export function Modal({ title, onClose, children, width = 'max-w-lg' }: {
  title: string; onClose: () => void; children: ReactNode; width?: string;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-[#15172e]/40 p-6 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={`card w-full ${width} mt-10`} onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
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
            className={`rounded-ctl px-3 py-2 text-sm shadow-lg ${t.kind === 'error' ? 'bg-red text-white' : 'bg-night text-white'}`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
