import { DateTimePicker } from './DateTimePicker';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Priority, type CreateTaskInput, type TaskDto, type UpdateTaskInput } from '@pph/shared';
import { api } from '../api/endpoints';
import { isApiError } from '../api/client';
import { qk, TASK_CHANGE, useGoals, useInvalidate, useTimezone } from '../api/queries';
import { expectedXp, HIGH_RULE_HINT, xpChipLabel } from '../lib/xp';
import { isoToLocalInput, localInputToIso, PRIORITY_LABEL } from '../lib/format';
import { goalLabel } from '../lib/goalLabel';
import { errorMessage } from '../api/client';
import { ErrorText, Field, useToast } from './ui';
import { MissedReviewDialog } from './taskActions';

type DeadlineMode = 'none' | 'date' | 'datetime';

const toInt = (s: string): number | null => (s.trim() !== '' && /^-?\d+$/.test(s.trim()) ? Number(s) : null);

export function TaskForm({ task, defaultGoalId, onDone, onCancel }: {
  task?: TaskDto; defaultGoalId?: string; onDone?: (t: TaskDto) => void; onCancel?: () => void;
}) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const goals = useGoals();
  const completed = task?.status === 'COMPLETED';
  const generalGoalId = goals.data?.find((g) => g.isSystem)?.id;

  const [title, setTitle] = useState(task?.title ?? '');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'MEDIUM');
  const [estimated, setEstimated] = useState(task ? String(task.estimatedDuration) : '60');
  const [actual, setActual] = useState(task?.actualDuration != null ? String(task.actualDuration) : '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [goalId, setGoalId] = useState(task?.goalId ?? defaultGoalId ?? '');
  const [milestoneIds, setMilestoneIds] = useState<string[]>(task?.milestoneIds ?? []);
  const [mode, setMode] = useState<DeadlineMode>(task?.deadline ? 'datetime' : 'none');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineDt, setDeadlineDt] = useState(isoToLocalInput(task?.deadline, tz));
  const [showMore, setShowMore] = useState(false);
  // Overdue task: changing the deadline opens Missed Review with the new deadline pre-filled instead of PATCHing.
  const [review, setReview] = useState<{ deadline: string | null } | null>(null);

  const milestones = useQuery({
    queryKey: [...qk.milestones, goalId],
    queryFn: () => api.listMilestones(goalId),
    enabled: !!goalId,
  });

  const est = toInt(estimated);
  const act = toInt(actual);
  // Expected XP = priority × XP level of the chosen Goal (none chosen → General, Low level). Duration does not matter.
  const goalLevel = (goalId ? goals.data?.find((g) => g.id === goalId) : goals.data?.find((g) => g.isSystem))?.xpLevel ?? 'LOW';
  const preview = useMemo(() => expectedXp(priority, goalLevel), [priority, goalLevel]);

  const hasDeadline = mode === 'date' ? !!deadlineDate : mode === 'datetime' ? !!deadlineDt : false;

  const deadlineValue = (): string | null | undefined => {
    if (mode === 'none') return task?.deadline ? null : undefined;
    if (mode === 'date') return deadlineDate || undefined;
    return localInputToIso(deadlineDt, tz);
  };

  const pendingReview = useRef<{ deadline: string | null } | null>(null);
  const m = useMutation({
    mutationFn: async () => {
      pendingReview.current = null;
      const base = {
        title: title.trim(),
        priority,
        description: description.trim() ? description : task ? null : undefined,
        deadline: deadlineValue(),
      };
      if (task) {
        // Send only the edited fields (unchanged deadline is not sent, to avoid the "future deadline" rule).
        const patch: UpdateTaskInput = {};
        if (base.title !== task.title) patch.title = base.title;
        if (base.priority !== task.priority) patch.priority = base.priority;
        if ((base.description ?? null) !== (task.description ?? null)) patch.description = base.description;
        const sameInstant = (a: string | null | undefined, b: string | null) =>
          a != null && b != null && new Date(a).getTime() === new Date(b).getTime();
        if (base.deadline !== undefined && base.deadline !== task.deadline && !sameInstant(base.deadline, task.deadline)) {
          if (task.missed) pendingReview.current = { deadline: base.deadline };
          else patch.deadline = base.deadline;
        }
        {
          if (est != null && est !== task.estimatedDuration) patch.estimatedDuration = est;
          if (act !== task.actualDuration) patch.actualDuration = act;
          if ((goalId || null) !== task.goalId) patch.goalId = goalId || null;
          const nextMs = goalId ? milestoneIds : [];
          if (nextMs.slice().sort().join() !== task.milestoneIds.slice().sort().join()) patch.milestoneIds = nextMs;
        }
        if (Object.keys(patch).length === 0 && pendingReview.current) return task;
        return api.updateTask(task.id, patch);
      }
      const body: CreateTaskInput = {
        ...base,
        description: base.description ?? undefined,
        estimatedDuration: est ?? NaN,
        goalId: goalId || undefined,
        milestoneIds: goalId && milestoneIds.length ? milestoneIds : undefined,
      };
      return api.createTask(body);
    },
    onSuccess: (t) => {
      if (pendingReview.current) {
        setReview(pendingReview.current);
        return inv(TASK_CHANGE);
      }
      toast(task ? 'Task saved' : 'Task created');
      if (!task) {
        setTitle(''); setDescription(''); setMilestoneIds([]); setMode('none');
      }
      onDone?.(t);
      return inv(TASK_CHANGE);
    },
  });

  const formError =
    !title.trim() ? 'Enter a title' :
    priority === 'HIGH' && !hasDeadline ? 'High priority tasks need a deadline' :
    est == null || est < 1 || est > 1440 ? 'Estimate must be a whole number from 1 to 1,440 minutes' :
    actual && (act == null || act < 1 || act > 1440) ? 'Actual duration must be a whole number from 1 to 1,440 minutes' : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!formError) m.mutate();
  };

  return (
    <>
    {review && task && (
      <MissedReviewDialog task={task} initialDeadline={review.deadline} onClose={() => { setReview(null); onDone?.(task); }} />
    )}
    <form onSubmit={submit} className="flex flex-col gap-4" aria-label={task ? 'Edit task' : 'Create task'}>
      {completed && (
        <p className="rounded-xl bg-org-soft px-3 py-2 text-sm text-org-text">
          This task is done: changing its Goal, priority or Milestones reverses the old XP and recalculates it with the new values. The completion time and streak stay the same.
        </p>
      )}
      <Field label="Title">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required autoFocus={!task} />
      </Field>

      <div className="flex flex-col gap-1" role="radiogroup" aria-label="Priority">
        <span className="text-sm font-medium">Priority</span>
        <div className="flex flex-wrap items-center gap-2">
          <div className="seg">
            {[...Priority].reverse().map((p) => (
              <button
                key={p} type="button" role="radio" aria-checked={priority === p} aria-pressed={priority === p}
                className="seg-item disabled:opacity-40"
                disabled={p === 'HIGH' && priority !== 'HIGH' && !hasDeadline}
                title={p === 'HIGH' && !hasDeadline ? 'High priority tasks need a deadline. Set one first.' : undefined}
                onClick={() => setPriority(p)}
              >
                {PRIORITY_LABEL[p]}
              </button>
            ))}
          </div>
          <span className="pill-pri" data-testid="expected-xp">{xpChipLabel(preview)}</span>
        </div>
        <span className="text-xs muted">{HIGH_RULE_HINT}</span>
      </div>

      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-12 flex flex-col gap-1 sm:col-span-7">
          <span className="text-sm font-medium">Deadline</span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mode} aria-label="Deadline type"
              onChange={(e) => { const v = e.target.value as DeadlineMode; setMode(v); if (v === 'none' && priority === 'HIGH') setPriority('MEDIUM'); }}
            >
              <option value="none">No deadline</option>
              <option value="date">Date only (23:59)</option>
              <option value="datetime">Date and time</option>
            </select>
            {mode === 'date' && <input type="date" value={deadlineDate} onChange={(e) => setDeadlineDate(e.target.value)} aria-label="Deadline date" />}
            {mode === 'datetime' && <DateTimePicker label="Deadline date and time" value={deadlineDt} onChange={setDeadlineDt} />}
          </div>
          {mode !== 'none' && <span className="text-xs muted">Time zone: {tz}</span>}
        </div>
        <Field label="Goal" className="col-span-12 sm:col-span-5">
          <select value={goalId === generalGoalId ? '' : goalId} onChange={(e) => { setGoalId(e.target.value); setMilestoneIds([]); }}>
            <option value="">General (default)</option>
            {(goals.data ?? []).filter((g) => !g.isSystem).map((g) => <option key={g.id} value={g.id}>{goalLabel(g)}</option>)}
          </select>
        </Field>
      </div>

      <button type="button" className="self-start text-sm link" aria-expanded={showMore} onClick={() => setShowMore((s) => !s)}>
        {showMore ? '▾ Hide more options' : '▸ More options'}
      </button>

      {showMore && (
        <div className="grid grid-cols-12 gap-3 rounded-xl bg-surface p-3">
          <Field label="Estimate (minutes)" className="col-span-6">
            <input type="number" min={1} max={1440} value={estimated} onChange={(e) => setEstimated(e.target.value)} />
          </Field>
          {task && (
            <Field label="Actual duration (minutes)" className="col-span-6">
              <input type="number" min={1} max={1440} value={actual} onChange={(e) => setActual(e.target.value)} />
            </Field>
          )}
          <Field label="Description" className="col-span-12">
            <textarea rows={2} value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          {goalId && (
            <div className="col-span-12">
              <span className="text-sm font-medium">Milestones</span>
              {(milestones.data ?? []).length === 0 ? (
                <p className="text-xs muted">This Goal has no Milestones yet.</p>
              ) : (
                <div className="mt-1 flex flex-wrap gap-3">
                  {(milestones.data ?? []).map((ms) => (
                    <label key={ms.id} className="flex items-center gap-1.5">
                      <input
                        type="checkbox" checked={milestoneIds.includes(ms.id)}
                        onChange={(e) => setMilestoneIds((ids) => (e.target.checked ? [...ids, ms.id] : ids.filter((x) => x !== ms.id)))}
                      />
                      {ms.title}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {isApiError(m.error) && m.error.code === 'HIGH_PRIORITY_LIMIT' ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl bg-[#fff1f1] px-3 py-2 text-sm text-red-text">
          <span>{errorMessage(m.error)}</span>
          <button type="button" className="btn-ghost btn-sm" onClick={() => { setPriority('MEDIUM'); m.reset(); }}>Lower to Medium</button>
        </div>
      ) : (
        <ErrorText error={m.error} />
      )}
      <div className="flex items-center justify-end gap-2">
        {formError && title && <span className="text-xs text-red-text">{formError}</span>}
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn-primary" disabled={!!formError || m.isPending}>
          {task ? 'Save' : 'Create task'}
        </button>
      </div>
    </form>
    </>
  );
}
