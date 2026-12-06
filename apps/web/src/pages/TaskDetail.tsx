import { CheckIcon, PlayIcon, UndoIcon } from '../components/icons';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ErrorCode } from '@pph/shared';
import { api, type TaskDetail } from '../api/endpoints';
import { qk, TASK_CHANGE, useGoals, useInvalidate, useReasons, useTimezone } from '../api/queries';
import { errorMessage, isApiError } from '../api/client';
import { TaskForm } from '../components/TaskForm';
import { BackdateCompleteDialog, CancelDialog, MissedReviewDialog, UndoConfirmDialog, useTaskActions } from '../components/taskActions';
import { TaskSessions } from '../components/TaskSessions';
import { Badge, ErrorText, Modal, QueryView, RedemptionBadge, useToast } from '../components/ui';
import { fmtDateTime, PRIORITY_LABEL, TASK_STATUS_LABEL } from '../lib/format';
import { goalLabel } from '../lib/goalLabel';
import { expectedXpLabel } from '../lib/xp';

function Attr({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs muted">{label}</dt>
      <dd className="break-words font-medium">{children}</dd>
    </div>
  );
}

function TaskBody({ t }: { t: TaskDetail }) {
  const tz = useTimezone();
  const nav = useNavigate();
  const inv = useInvalidate();
  const toast = useToast();
  const goals = useGoals();
  const reasons = useReasons();
  const { start, complete, undo } = useTaskActions();
  const [actual, setActual] = useState(t.actualDuration != null ? String(t.actualDuration) : '');
  const [edit, setEdit] = useState(false);
  const [backdate, setBackdate] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [review, setReview] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);

  const goal = (goals.data ?? []).find((g) => g.id === t.goalId);
  const listedTag = (reasons.data ?? []).find((r) => r.id === t.missedReasonTagId);
  // Soft-deleted tags are not in the list; fetch them by id to show the old name.
  const tagById = useQuery({
    queryKey: [...qk.reasons, 'byId', t.missedReasonTagId],
    queryFn: () => api.getReason(t.missedReasonTagId ?? ''),
    enabled: !!t.missedReasonTagId && reasons.isSuccess && !listedTag, // exempt flag of soft-deleted tags
  });
  const tag = listedTag ?? tagById.data;
  const active = t.status === 'TODO' || t.status === 'IN_PROGRESS';
  const actualNum = Number(actual);
  const actualValid = actual === '' || (Number.isInteger(actualNum) && actualNum >= 1 && actualNum <= 1440);

  const del = useMutation({
    mutationFn: async () => {
      try {
        return await api.deleteTask(t.id);
      } catch (e) {
        if (isApiError(e) && e.code === ErrorCode.CONFIRM_REQUIRED) {
          if (!window.confirm('Deleting a completed task also reverses its XP. Delete anyway?')) return null;
          return api.deleteTask(t.id, true);
        }
        throw e;
      }
    },
    onSuccess: async (r) => {
      if (r === null) return;
      toast('Task deleted');
      await inv(TASK_CHANGE);
      nav('/tasks');
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const actionError = start.error ?? complete.error ?? undo.error;

  return (
    <div className="flex flex-col gap-4">
      <Link to="/tasks" className="link text-sm">← Tasks</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 break-words text-2xl font-bold">{t.title}</h1>
        <Badge color={t.status === 'COMPLETED' ? 'green' : t.status === 'IN_PROGRESS' ? 'blue' : 'gray'}>{TASK_STATUS_LABEL[t.status]}</Badge>
        {t.kind === 'REDEMPTION' && <RedemptionBadge />}
        {t.missed && <Badge color="red">Overdue</Badge>}
        {(t.missedReasonTagName ?? tag?.name) && (
          <Badge color={tag?.exempt ? 'amber' : 'gray'}>Reason: {t.missedReasonTagName ?? tag?.name}{tag?.exempt ? ' (no penalty)' : ''}</Badge>
        )}
      </div>

      <section className="card">
        <h2 className="card-title">Actions</h2>
        <div className="flex flex-wrap items-end gap-2">
          {t.status === 'TODO' && (
            <button className="btn-ghost" disabled={start.isPending} onClick={() => start.mutate(t.id)}><PlayIcon size={14} /> Start</button>
          )}
          {active && (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-xs muted">Actual duration (minutes, optional)</span>
                <input type="number" min={1} max={1440} className="w-40" value={actual} onChange={(e) => setActual(e.target.value)} />
              </label>
              <button
                className="btn-success" disabled={!actualValid || complete.isPending}
                onClick={() => complete.mutate({ id: t.id, actualDuration: actual ? actualNum : undefined })}
              >
                <CheckIcon size={14} strokeWidth={2.4} /> Complete
              </button>
              <button className="btn-ghost" onClick={() => setBackdate(true)}>Done yesterday</button>
              {t.kind !== 'REDEMPTION' && <button className="btn-ghost" onClick={() => setCancel(true)}>Cancel task</button>}
            </>
          )}
          {t.missed && <button className="btn-ghost" onClick={() => setReview(true)}>Review overdue</button>}
          {t.status === 'CANCELLED' && t.missedReasonTagId && (
            <button className="btn-ghost" onClick={() => setReview(true)}>Change reason</button>
          )}
          {t.status === 'COMPLETED' && (
            <button className="btn-ghost" disabled={undo.isPending} onClick={() => setConfirmUndo(true)}><UndoIcon size={14} /> Undo</button>
          )}
          <button className="btn-ghost" onClick={() => setEdit(true)}>Edit</button>
          {t.kind !== 'REDEMPTION' && <button className="btn-ghost ml-auto text-red-text" disabled={del.isPending} onClick={() => window.confirm('Delete this task?') && del.mutate()}>Delete</button>}
        </div>
        <div className="mt-2"><ErrorText error={actionError} /></div>
      </section>

      <section className="card">
        <h2 className="card-title">Details</h2>
        <dl className="grid grid-cols-4 gap-4 text-sm">
          <Attr label="Priority">{PRIORITY_LABEL[t.priority]}</Attr>
          <Attr label="Goal">{t.goalId ? <Link className="link" to={`/goals/${t.goalId}`}>{goal ? goalLabel(goal) : 'View Goal'}</Link> : '—'}</Attr>
          <Attr label="Milestone">{t.milestoneIds.length || '—'}</Attr>
          <Attr label="Estimate">{t.estimatedDuration} min</Attr>
          <Attr label="Actual duration">{t.actualDuration != null ? `${t.actualDuration} min` : '—'}</Attr>
          <Attr label="Deadline">{fmtDateTime(t.deadline, tz)}</Attr>
          <Attr label="Completed at">{fmtDateTime(t.completedAt, tz)}</Attr>
          <Attr label="Expected XP">{expectedXpLabel(t.expectedXp)}</Attr>
          <Attr label="XP earned">
            {t.xpReceived != null ? <Link className="link" to="/rewards#transactions">{t.xpReceived} XP</Link> : '—'}
          </Attr>
          <Attr label="Created">{fmtDateTime(t.createdAt, tz)}</Attr>
          <Attr label="Updated">{fmtDateTime(t.updatedAt, tz)}</Attr>
        </dl>
        {t.description && <p className="mt-3 whitespace-pre-wrap text-sm">{t.description}</p>}
      </section>

      <TaskSessions taskId={t.id} estimated={t.estimatedDuration} locked={t.status === 'COMPLETED' || t.status === 'CANCELLED'} />

      {edit && (
        <Modal title="Edit task" onClose={() => setEdit(false)} width="max-w-3xl">
          <TaskForm task={t} onDone={() => setEdit(false)} onCancel={() => setEdit(false)} />
        </Modal>
      )}
      {backdate && <BackdateCompleteDialog task={t} onClose={() => setBackdate(false)} />}
      {cancel && <CancelDialog task={t} onClose={() => setCancel(false)} />}
      {review && <MissedReviewDialog task={t} onClose={() => setReview(false)} />}
      {confirmUndo && <UndoConfirmDialog task={t} onClose={() => setConfirmUndo(false)} />}
    </div>
  );
}

export function TaskDetailPage() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: [...qk.task, id], queryFn: () => api.getTask(id) });
  return <QueryView q={q} unavailable="Task not found.">{(t) => <TaskBody t={t} />}</QueryView>;
}

