import { useEffect, useRef, useState } from 'react';
import { MoreIcon } from './icons';

export type MenuItem = { label: string; onClick: () => void; danger?: boolean };

/** Small "⋯" popup menu (Edit / Delete ...). */
export function KebabMenu({ items, label = 'Actions' }: { items: MenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  if (items.length === 0) return null;
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open}
        className="grid h-9 w-9 place-items-center rounded-full text-mut transition-colors duration-150 hover:bg-surface hover:text-ink"
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon size={20} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-10 z-20 min-w-[120px] rounded-ctl bg-white py-1 shadow-card ring-1 ring-black/5">
          {items.map((it) => (
            <button
              key={it.label} type="button" role="menuitem"
              className={`block w-full px-4 py-2 text-left text-sm font-semibold hover:bg-surface ${it.danger ? 'text-red-text' : 'text-ink'}`}
              onClick={() => { setOpen(false); it.onClick(); }}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
