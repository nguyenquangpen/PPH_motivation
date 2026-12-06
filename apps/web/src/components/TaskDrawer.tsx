import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { qk, useGoals, useTimezone } from '../api/queries';
import { TaskForm } from './TaskForm';
import { BackdateCompleteDialog, CancelDialog, MissedReviewDialog, UndoConfirmDialog, useTaskActions } from './taskActions';
import { TaskSessions } from './TaskSessions';
import { Badge, ErrorText, Modal, QueryView, RedemptionBadge, useDialogFocus, useEscapeClose } from './ui';
import { CheckIcon, CloseIcon, PlayIcon, UndoIcon } from './icons';
import { fmtDateTime, PRIORITY_LABEL, TASK_STATUS_LABEL } from '../lib/format';
import { goalLabel } from '../lib/goalLabel';
import { expectedXpLabel } from '../lib/xp';
import { ResizeHandle, useResizable } from '../lib/useResizable';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <dt className="muted shrink-0">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium">{children}</dd>
    </div>
  );
}

/** Right-hand panel: the essentials of one task, its sessions and its actions. */
export function TaskDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const tz = useTimezone();
  const goals = useGoals();
  const q = useQuery({ queryKey: [...qk.task, id], queryFn: () => api.getTask(id) });
  const { start, complete, undo } = useTaskActions();
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [edit, setEdit] = useState(false);
  const [backdate, setBackdate] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [review, setReview] = useState(false);
  const rz = useResizable({ storageKey: 'pph.drawerWidth', initial: 576, min: 380, max: 1100, dir: -1 });

  const panelRef = useRef<HTMLElement>(null);
  // Escape closes the panel only when no dialog on top of it is open (inner dialogs mark the event handled first).
  useEscapeClose(onClose, !edit && !cancel && !review && !confirmUndo && !backdate);
  const onKeyDown = useDialogFocus(panelRef);

  return (
    <div className="anim-fade fixed inset-0 z-50 bg-[#15172e]/30" onMouseDown={onClose}>
      <aside
        ref={panelRef} role="dialog" aria-modal="true" aria-label="Task details" tabIndex={-1} onKeyDown={onKeyDown}
        className={`anim-drawer absolute right-0 top-0 h-full max-w-full rounded-l-card bg-white shadow-shell outline-none ${rz.dragging ? 'select-none' : ''}`}
        style={{ width: rz.width }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <ResizeHandle side="left" dragging={rz.dragging} {...rz.handleProps} />
        <div className="flex h-full flex-col overflow-y-auto p-5">
        <div className="mb-3 flex justify-end">
          <button className="btn-icon border border-[#e3e5ef] bg-white" onClick={onClose} aria-label="Close"><CloseIcon size={16} /></button>
        </div>
        <QueryView q={q} unavailable="Task not found.">
          {(t) => {
            const active = t.status === 'TODO' || t.status === 'IN_PROGRESS';
            const goal = (goals.data ?? []).find((g) => g.id === t.goalId);
            const err = start.error ?? complete.error ?? undo.error;
            return (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="break-words text-xl font-bold">{t.title}</h2>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge color={t.status === 'COMPLETED' ? 'green' : t.status === 'IN_PROGRESS' ? 'blue' : 'gray'}>{TASK_STATUS_LABEL[t.status]}</Badge>
                    {t.kind === 'REDEMPTION' && <RedemptionBadge />}
                    {t.missed && <Badge color="red">Overdue</Badge>}
                    {t.missedReasonTagName && <Badge color="amber">Reason: {t.missedReasonTagName}</Badge>}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {t.status === 'TODO' && <button className="btn-ghost" disabled={start.isPending} onClick={() => start.mutate(t.id)}><PlayIcon size={14} /> Start</button>}
                  {active && <button className="btn-success" disabled={complete.isPending} onClick={() => complete.mutate({ id: t.id })}><CheckIcon size={14} strokeWidth={2.4} /> Complete</button>}
                  {active && <button className="btn-ghost" onClick={() => setBackdate(true)}>Done yesterday</button>}
                  {t.missed && <button className="btn-ghost" onClick={() => setReview(true)}>Review overdue</button>}
                  {t.status === 'COMPLETED' && <button className="btn-ghost" disabled={undo.isPending} onClick={() => setConfirmUndo(true)}><UndoIcon size={14} /> Undo</button>}
                  <button className="btn-ghost" onClick={() => setEdit(true)}>Edit</button>
                  {active && t.kind !== 'REDEMPTION' && <button className="btn-ghost text-red-text" onClick={() => setCancel(true)}>Cancel</button>}
                </div>
                <ErrorText error={err} />

                {t.description && <p className="whitespace-pre-wrap rounded-xl bg-surface p-3 text-sm">{t.description}</p>}

                <dl className="divide-y divide-[#f0f1f7]">
                  <Row label="Deadline">{t.deadline ? fmtDateTime(t.deadline, tz) : 'None'}</Row>
                  <Row label="Goal">{t.goalId ? <Link className="link" to={`/goals/${t.goalId}`}>{goal ? goalLabel(goal) : 'View Goal'}</Link> : '—'}</Row>
                  <Row label="Priority">{PRIORITY_LABEL[t.priority]}</Row>
                  <Row label="XP">{t.xpReceived != null ? `Earned ${t.xpReceived} XP` : expectedXpLabel(t.expectedXp)}</Row>
                </dl>

                <TaskSessions taskId={t.id} estimated={t.estimatedDuration} locked={t.status === 'COMPLETED' || t.status === 'CANCELLED'} />

                <Link to={`/tasks/${t.id}`} className="link text-sm">Open full page →</Link>

                {backdate && <BackdateCompleteDialog task={t} onClose={() => setBackdate(false)} />}
                {edit && (
                  <Modal title="Edit task" onClose={() => setEdit(false)} width="max-w-3xl">
                    <TaskForm task={t} onDone={() => setEdit(false)} onCancel={() => setEdit(false)} />
                  </Modal>
                )}
                {cancel && <CancelDialog task={t} onClose={() => setCancel(false)} />}
                {review && <MissedReviewDialog task={t} onClose={() => setReview(false)} />}
                {confirmUndo && <UndoConfirmDialog task={t} onClose={() => setConfirmUndo(false)} />}
              </div>
            );
          }}
        </QueryView>
        </div>
      </aside>
    </div>
  );
}
