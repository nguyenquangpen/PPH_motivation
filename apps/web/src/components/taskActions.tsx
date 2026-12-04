import { CheckIcon } from './icons';
import { DateTimePicker } from './DateTimePicker';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import type { MissedReviewAction, TaskDto } from '@pph/shared';
import { api } from '../api/endpoints';
import { useQuery } from '@tanstack/react-query';
import { qk, TASK_CHANGE, useInvalidate, useReasons, useSettings, useTimezone } from '../api/queries';
import { errorMessage } from '../api/client';
import { localInputToIso } from '../lib/format';
import { undoImpact } from '../lib/undo';
import { ErrorText, Field, Modal, useToast } from './ui';
import { ghostLeave } from '../lib/motion';
import { eventFromCompletion, mascotBus } from '../mascot/events';

function completedMessage(t: TaskDto | undefined): string {
  if (!t) return 'Task completed';
  if (t.xpReceived === 0) return `Completed “${t.title}” · 0 XP — 3 tasks already earned XP for this Goal today (progress and streak still count)`;
  const xp = t.xpReceived ?? t.expectedXp?.immediateXp;
  return `Completed “${t.title}”${xp != null ? ` · +${xp} XP` : ''}`;
}

/** Task lifecycle mutations with consistent invalidation and toasts. */
export function useTaskActions() {
  const inv = useInvalidate();
  const toast = useToast();
  const onError = (e: unknown) => toast(errorMessage(e), 'error');
  const after = () => inv(TASK_CHANGE);

  const complete = useMutation({
    mutationFn: (v: { id: string; actualDuration?: number; completedAt?: string }) => { ghostLeave(v.id, true); return api.completeTask(v.id, v.actualDuration, v.completedAt); },
    onSuccess: (t) => { toast(completedMessage(t)); if (t) mascotBus.emit(eventFromCompletion(t)); return after(); },
    onError,
  });
  const start = useMutation({
    mutationFn: (id: string) => { ghostLeave(id, false); return api.startTask(id); },
    onSuccess: () => { toast('Task started'); return after(); },
    onError,
  });
  const undo = useMutation({
    mutationFn: (id: string) => api.undoTask(id),
    onSuccess: () => { toast('Task undone'); return after(); },
    onError,
  });
  return { complete, start, undo };
}

/** Backdated completion: mark done at a time yesterday (the streak is kept). Default: yesterday at the deadline time, or 21:00. */
export function BackdateCompleteDialog({ task, onClose }: { task: TaskDto; onClose: () => void }) {
  const tz = useTimezone();
  const { complete } = useTaskActions();
  const yesterday = DateTime.now().setZone(tz).minus({ days: 1 });
  const dl = task.deadline ? DateTime.fromISO(task.deadline).setZone(tz) : null;
  const def = yesterday.set({ hour: dl ? dl.hour : 21, minute: dl ? dl.minute : 0, second: 0, millisecond: 0 });
  const [value, setValue] = useState(def.toFormat("yyyy-LL-dd'T'HH:mm"));
  const iso = localInputToIso(value, tz);
  return (
    <Modal title="Done yesterday" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">Record “{task.title}” as done at this time (from the start of yesterday until now). That day's streak is kept.</p>
        <DateTimePicker label="Completed at" value={value} onChange={setValue} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Close</button>
          <button className="btn-success" disabled={!iso || complete.isPending}
            onClick={() => complete.mutate({ id: task.id, completedAt: iso }, { onSuccess: onClose })}>Confirm</button>
        </div>
        <ErrorText error={complete.error} />
      </div>
    </Modal>
  );
}

/** One-click Complete button (Dashboard / lists). */
export function CompleteButton({ task, small = true }: { task: TaskDto; small?: boolean }) {
  const { complete } = useTaskActions();
  const disabled = task.status === 'COMPLETED' || task.status === 'CANCELLED';
  return (
    <button
      className={`btn-success ${small ? 'btn-sm' : ''}`}
      disabled={disabled || complete.isPending}
      onClick={() => complete.mutate({ id: task.id })}
      aria-label={`Complete ${task.title}`}
    >
      {complete.isPending ? '…' : <><CheckIcon size={14} strokeWidth={2.4} /> Complete</>}
    </button>
  );
}

/** Undo confirmation shared by the drawer, the detail page and dragging a card out of Done. */
export function UndoConfirmDialog({ task, onClose }: { task: TaskDto; onClose: () => void }) {
  const { undo } = useTaskActions();
  const { settings } = useSettings();
  const summary = useQuery({ queryKey: [...qk.xp, 'summary'], queryFn: api.xpSummary });
  const impact = undoImpact(task, settings, Date.now(), summary.data?.spendableXp);
  return (
    <Modal title="Undo task" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">Undo “{task.title}”? It will go back to In Progress.</p>
        <p className="text-sm">
          XP that will be reversed: <strong>{impact.reversedXp} XP</strong>.
          Related Milestone rewards (if any) may also be reversed.
        </p>
        {impact.missedNow && (
          <p role="alert" className="rounded-xl bg-[#fff1f1] p-2 text-sm text-red-text">
            The deadline has passed, so this task counts as missed right after the undo.
            {impact.penaltyApplies
              ? <> The grace period is over, so about <strong>{impact.penaltyEstimate} XP</strong> will be deducted (from both your XP balance and lifetime XP) at the next check. If you only need to fix details, keep it as it is and use Edit.</>
              : <> It is still within the grace period, or penalties are turned off.</>}
          </p>
        )}
        <ErrorText error={undo.error} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Keep as is</button>
          <button
            className="btn-danger" disabled={undo.isPending}
            onClick={() => undo.mutate(task.id, { onSuccess: onClose })}
          >
            Confirm undo
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function CancelDialog({ task, onClose }: { task: TaskDto; onClose: () => void }) {
  const inv = useInvalidate();
  const toast = useToast();
  const reasons = useReasons();
  const [tagId, setTagId] = useState('');
  const m = useMutation({
    mutationFn: () => api.cancelTask(task.id, tagId || undefined),
    onSuccess: () => { toast('Task cancelled'); onClose(); return inv(TASK_CHANGE); },
  });
  const needTag = task.missed;
  return (
    <Modal title="Cancel task" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">Cancel “{task.title}”? A cancelled task cannot move to another status.</p>
        {needTag && (
          <Field label="Reason (required because the task is overdue)">
            <select value={tagId} onChange={(e) => setTagId(e.target.value)}>
              <option value="">— Choose a reason —</option>
              {(reasons.data ?? []).map((r) => (
                <option key={r.id} value={r.id}>{r.name}{r.exempt ? ' (no penalty)' : ''}</option>
              ))}
            </select>
          </Field>
        )}
        <ErrorText error={m.error} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Close</button>
          <button className="btn-danger" disabled={(needTag && !tagId) || m.isPending} onClick={() => m.mutate()}>Cancel task</button>
        </div>
      </div>
    </Modal>
  );
}

/** `initialDeadline`: pre-filled new deadline (YYYY-MM-DD or ISO) when the Owner drags or edits the date of an overdue task. */
export function MissedReviewDialog({ task, onClose, initialDeadline }: { task: TaskDto; onClose: () => void; initialDeadline?: string | null }) {
  const { settings } = useSettings();
  const inv = useInvalidate();
  const toast = useToast();
  const tz = useTimezone();
  const reasons = useReasons();
  const [tagId, setTagId] = useState(task.missedReasonTagId ?? '');
  // A cancelled task can only change its reason (F-15 rule 5) → action KEEP
  const cancelled = task.status === 'CANCELLED';
  const [action, setAction] = useState<MissedReviewAction>(cancelled ? 'KEEP' : 'RESCHEDULE');
  const [deadline, setDeadline] = useState(() => {
    if (initialDeadline) {
      return /^\d{4}-\d{2}-\d{2}$/.test(initialDeadline)
        ? `${initialDeadline}T23:59`
        : DateTime.fromISO(initialDeadline).setZone(tz).toFormat("yyyy-MM-dd'T'HH:mm");
    }
    return DateTime.now().setZone(tz).plus({ days: 1 }).set({ hour: 23, minute: 59 }).toFormat("yyyy-MM-dd'T'HH:mm");
  });
  const m = useMutation({
    mutationFn: () =>
      api.missedReview(task.id, {
        reasonTagId: tagId, action,
        newDeadline: action === 'RESCHEDULE' ? localInputToIso(deadline, tz) : undefined,
      }),
    onSuccess: () => { toast('Overdue task reviewed'); onClose(); return inv(TASK_CHANGE); },
  });
  const ACTIONS: { v: MissedReviewAction; label: string }[] = cancelled
    ? [{ v: 'KEEP', label: 'Change reason only' }]
    : [
      { v: 'RESCHEDULE', label: 'Reschedule' },
      { v: 'CANCEL', label: 'Cancel task' },
      { v: 'KEEP', label: 'Keep as is' },
    ];
  return (
    <Modal title={cancelled ? `Change missed reason: ${task.title}` : `Review overdue task: ${task.title}`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {!cancelled && (
          <p className="text-xs muted">
            Rescheduling or cancelling with a non-exempt reason deducts all of this task's XP right away (from both balance and lifetime XP); an exempt reason deducts nothing.
            “Keep as is” waits until the {settings.gracePeriodHours}-hour grace period ends.
          </p>
        )}
        <Field label="Reason">
          <select value={tagId} onChange={(e) => setTagId(e.target.value)}>
            <option value="">— Choose a reason —</option>
            {(reasons.data ?? []).map((r) => (
              <option key={r.id} value={r.id}>{r.name}{r.exempt ? ' (no penalty)' : ''}</option>
            ))}
          </select>
        </Field>
        <fieldset className="flex gap-4">
          <legend className="mb-1 text-sm font-medium">Action</legend>
          {ACTIONS.map((a) => (
            <label key={a.v} className="flex items-center gap-1.5">
              <input type="radio" name="review-action" checked={action === a.v} onChange={() => setAction(a.v)} />
              {a.label}
            </label>
          ))}
        </fieldset>
        {action === 'RESCHEDULE' && (
          <Field label="New deadline" hint={`Time zone: ${tz}`}>
            <DateTimePicker label="New deadline" value={deadline} onChange={setDeadline} />
          </Field>
        )}
        <ErrorText error={m.error} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Close</button>
          <button
            className="btn-primary"
            disabled={!tagId || (action === 'RESCHEDULE' && !deadline) || m.isPending}
            onClick={() => m.mutate()}
          >
            Confirm
          </button>
        </div>
      </div>
    </Modal>
  );
}
