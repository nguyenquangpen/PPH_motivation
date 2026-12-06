import { useState } from 'react';
import type { TaskDto } from '@pph/shared';
import { BackdateCompleteDialog, CancelDialog } from './taskActions';
import { TaskForm } from './TaskForm';
import { Modal } from './ui';
import { MoreIcon } from './icons';

/** The "⋯" menu of a task card: Edit / Done yesterday (open tasks only) / Cancel (open tasks only). */
export function TaskMenu({ task, dark = false }: { task: TaskDto; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<'edit' | 'backdate' | 'cancel' | null>(null);
  const active = task.status === 'TODO' || task.status === 'IN_PROGRESS';
  const redemption = task.kind === 'REDEMPTION';
  if (task.status === 'CANCELLED') return null;
  const pick = (d: 'edit' | 'backdate' | 'cancel') => { setOpen(false); setDialog(d); };
  const item = 'block w-full rounded-lg px-3 py-2 text-left text-[13px] font-semibold text-ink hover:bg-surface';
  return (
    // Stops clicks (also from portal dialogs) from reaching the card, which opens the drawer.
    <span className="relative shrink-0" onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }} onClick={(e) => e.stopPropagation()} onDragStart={(e) => e.preventDefault()}>
      <button
        type="button" aria-label={`Menu for ${task.title}`} aria-haspopup="menu" aria-expanded={open}
        className={`grid h-9 w-9 place-items-center rounded-full transition-colors duration-150 ${dark ? 'text-white hover:bg-white/10' : 'text-[#3b3f5c] hover:bg-surface'}`}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon size={20} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div role="menu" className="absolute right-0 top-full z-40 mt-1 min-w-[10rem] rounded-ctl bg-white p-1 shadow-card ring-1 ring-black/5">
            <button role="menuitem" className={item} onClick={() => pick('edit')}>Edit</button>
            {active && <button role="menuitem" className={item} onClick={() => pick('backdate')}>Done yesterday</button>}
            {active && !redemption && <button role="menuitem" className={`${item} !text-red-text`} onClick={() => pick('cancel')}>Cancel</button>}
          </div>
        </>
      )}
      {dialog === 'edit' && (
        <Modal title="Edit task" onClose={() => setDialog(null)} width="max-w-3xl">
          <TaskForm task={task} onDone={() => setDialog(null)} onCancel={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === 'backdate' && <BackdateCompleteDialog task={task} onClose={() => setDialog(null)} />}
      {dialog === 'cancel' && <CancelDialog task={task} onClose={() => setDialog(null)} />}
    </span>
  );
}
