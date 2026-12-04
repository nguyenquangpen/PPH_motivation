import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ErrorCode, MilestoneCondition, TaskStatus, type CreateMilestoneInput, type GoalDetailDto, type MilestoneDto,
} from '@pph/shared';
import { api } from '../api/endpoints';
import { GOAL_CHANGE, qk, useInvalidate, useTimezone } from '../api/queries';
import { errorMessage, isApiError } from '../api/client';
import { GoalForm } from '../components/GoalForm';
import { GoogleColorInfo } from '../components/GoogleColorInfo';
import { TaskForm } from '../components/TaskForm';
import { Empty, ErrorText, Field, Modal, QueryView, useToast } from '../components/ui';
import { KebabMenu } from '../components/KebabMenu';
import {
  daysLeftLabel, fmtDateEn, fmtDateTimeEn, fmtN, GOAL_STATUS_EN, MILESTONE_COND_EN as COND_LABEL, TASK_STATUS_EN, WARNING_EN,
} from '../lib/goalText';

function MilestoneForm({ goalId, ms, onDone }: { goalId: string; ms?: MilestoneDto; onDone: () => void }) {
  const inv = useInvalidate();
  const toast = useToast();
  const [title, setTitle] = useState(ms?.title ?? '');
  const [description, setDescription] = useState(ms?.description ?? '');
  const [targetDate, setTargetDate] = useState(ms?.targetDate ?? '');
  const [cond, setCond] = useState<MilestoneCondition>(ms?.conditionType ?? 'CONTRIBUTION_THRESHOLD');
  const [threshold, setThreshold] = useState(ms?.threshold != null ? String(ms.threshold) : '');
  const m = useMutation({
    mutationFn: () => {
      const body: CreateMilestoneInput = {
        title: title.trim(),
        description: description.trim() ? description : null,
        targetDate: targetDate || null,
        conditionType: cond,
        threshold: cond === 'CONTRIBUTION_THRESHOLD' ? Number(threshold) : null,
      };
      return ms ? api.updateMilestone(ms.id, body) : api.createMilestone(goalId, body);
    },
    onSuccess: () => { toast(ms ? 'Milestone saved' : 'Milestone created'); onDone(); return inv(GOAL_CHANGE); },
  });
  const th = Number(threshold);
  const invalid = !title.trim() || (cond === 'CONTRIBUTION_THRESHOLD' && (!Number.isInteger(th) || th < 1));
  const submit = (e: FormEvent) => { e.preventDefault(); if (!invalid) m.mutate(); };
  return (
    <form onSubmit={submit} className="grid grid-cols-12 gap-3">
      <Field label="Title" className="col-span-12"><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} /></Field>
      <Field label="Condition" className="col-span-6">
        <select value={cond} onChange={(e) => setCond(e.target.value as MilestoneCondition)}>
          {MilestoneCondition.map((c) => <option key={c} value={c}>{COND_LABEL[c]}</option>)}
        </select>
      </Field>
      {cond === 'CONTRIBUTION_THRESHOLD' ? (
        <Field label="Contribution threshold" className="col-span-6"><input type="number" min={1} value={threshold} onChange={(e) => setThreshold(e.target.value)} /></Field>
      ) : (
        <p className="col-span-6 self-end text-xs muted">Link tasks to this Milestone in the task form. It completes when every linked task (except cancelled) is done.</p>
      )}
      <Field label="Target date" className="col-span-6"><input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></Field>
      <Field label="Description" className="col-span-12"><textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      <div className="col-span-12"><ErrorText error={m.error} /></div>
      <div className="col-span-12 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onDone}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={invalid || m.isPending}>{ms ? 'Save' : 'Create Milestone'}</button>
      </div>
    </form>
  );
}

function Milestones({ g }: { g: GoalDetailDto }) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const [editing, setEditing] = useState<MilestoneDto | 'new' | null>(null);
  const del = useMutation({
    mutationFn: (id: string) => api.deleteMilestone(id),
    onSuccess: () => { toast('Milestone deleted'); return inv(GOAL_CHANGE); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <section className="card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="card-title mb-0">Milestones</h2>
        <button className="btn-ghost btn-sm" onClick={() => setEditing('new')}>+ Add Milestone</button>
      </div>
      {g.milestones.length === 0 ? <Empty>No Milestones yet.</Empty> : (
        <ul className="divide-y divide-[#f0f1f7]">
          {g.milestones.map((ms) => {
            const pct = ms.conditionType === 'CONTRIBUTION_THRESHOLD' && ms.threshold
              ? (g.progress.completedContribution / ms.threshold) * 100 : null;
            const done = ms.status === 'COMPLETED';
            return (
              <li key={ms.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{done ? '🏆 ' : ''}{ms.title}</span>
                  <span className={done ? 'pill-grn' : 'pill'}>{done ? 'Completed' : 'Pending'}</span>
                  <span className="text-xs text-mut">
                    {COND_LABEL[ms.conditionType]}
                    {ms.conditionType === 'CONTRIBUTION_THRESHOLD' ? ` ≥ ${fmtN(ms.threshold)}` : ` (${ms.linkedTaskIds.length} ${ms.linkedTaskIds.length === 1 ? 'task' : 'tasks'})`}
                    {' · '}Reward {fmtN(ms.effectiveRewardXp)} XP
                    {ms.targetDate && ` · Target ${fmtDateEn(ms.targetDate)}`}
                    {ms.completedAt && ` · Done ${fmtDateTimeEn(ms.completedAt, tz)}`}
                  </span>
                  <div className="ml-auto">
                    <KebabMenu label="Milestone actions" items={[
                      { label: 'Edit', onClick: () => setEditing(ms) },
                      { label: 'Delete', danger: true, onClick: () => window.confirm(`Delete Milestone "${ms.title}"?`) && del.mutate(ms.id) },
                    ]} />
                  </div>
                </div>
                {pct != null && !done && <div className="mt-1.5"><Bar percent={pct} /></div>}
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <Modal title={editing === 'new' ? 'Add Milestone' : 'Edit Milestone'} onClose={() => setEditing(null)}>
          <MilestoneForm goalId={g.id} ms={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
        </Modal>
      )}
    </section>
  );
}

function Bar({ percent, warn = false, tall = false }: { percent: number; warn?: boolean; tall?: boolean }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-surface ${tall ? 'h-2.5' : 'h-[7px]'}`}
      role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}
    >
      <div className={`h-full rounded-full transition-all ${p >= 100 ? 'bg-grn' : warn ? 'bg-org' : 'bg-pri'}`} style={{ width: `${p}%` }} />
    </div>
  );
}

function CompleteGoalButton({ g }: { g: GoalDetailDto }) {
  const inv = useInvalidate();
  const toast = useToast();
  const m = useMutation({
    mutationFn: async () => {
      try {
        return await api.completeGoal(g.id);
      } catch (e) {
        if (isApiError(e) && e.code === ErrorCode.CONFIRM_REQUIRED) {
          if (!window.confirm(`${e.message}\n\nThis Goal is below 100%. Mark it as completed anyway?`)) return null;
          return api.completeGoal(g.id, true);
        }
        throw e;
      }
    },
    onSuccess: (r) => {
      if (!r) return;
      toast('Goal marked as completed');
      return inv(GOAL_CHANGE);
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  if (g.status === 'COMPLETED') return null;
  return (
    <button className="btn-success" disabled={m.isPending} onClick={() => m.mutate()}>Mark as completed</button>
  );
}

function GoalBody({ g }: { g: GoalDetailDto }) {
  const navigate = useNavigate();
  const inv = useInvalidate();
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const [addTask, setAddTask] = useState(false);
  const p = g.progress;
  const warn = p.warnings.length > 0;
  const statuses = [...TaskStatus, ...Object.keys(g.tasksByStatus).filter((s) => !(TaskStatus as readonly string[]).includes(s))];
  const del = useMutation({
    mutationFn: () => api.deleteGoal(g.id),
    onSuccess: () => { toast('Goal deleted'); navigate('/goals'); return inv(GOAL_CHANGE); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <div className="flex flex-col gap-5">
      <Link to="/goals" className="link text-sm">← Goals</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-[30px] font-extrabold tracking-tight">{g.isSystem ? 'General' : `${g.icon ? `${g.icon} ` : ''}${g.title}`}</h1>
        {!g.isSystem && <span className="pill">{GOAL_STATUS_EN[g.status]}</span>}
        {!g.isSystem && <span className="pill-pri">{g.categoryName}</span>}
        {p.warnings.map((w) => <span key={w} className="pill-org">{WARNING_EN[w] ?? w}</span>)}
        {!g.isSystem && (
          <div className="ml-auto flex items-center gap-2">
            <CompleteGoalButton g={g} />
            <KebabMenu label="Goal actions" items={[
              { label: 'Edit', onClick: () => setEdit(true) },
              {
                label: 'Delete', danger: true,
                onClick: () => window.confirm(`Delete Goal "${g.title}"? Linked tasks and contribution history are kept.`) && del.mutate(),
              },
            ]} />
          </div>
        )}
      </div>

      {g.isSystem ? (
        <section className="card text-sm" data-testid="system-goal-info">
          System Goal for tasks without a Goal. It has no target, deadline or Milestones and cannot be deleted or archived.
          <div className="mt-2 text-xs text-mut">Contributed: <strong className="text-ink">{fmtN(p.completedContribution)}</strong></div>
        </section>
      ) : (
        <section className="card">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="stat-label">Progress</div>
              <div className="mt-1 text-[28px] font-extrabold tracking-tight">{Math.round(p.displayPercent)}%</div>
            </div>
            <div className="grid grid-cols-2 gap-8 text-sm">
              <div>
                <div className="text-xs font-semibold text-mut">Contributed</div>
                <div className="font-extrabold">{fmtN(p.completedContribution)} / {fmtN(g.targetContribution)}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-mut">Deadline</div>
                <div className="font-extrabold">{fmtDateEn(g.targetDate)}</div>
                <div className="text-xs text-mut">{daysLeftLabel(p.daysRemaining)}</div>
              </div>
            </div>
          </div>
          <div className="mt-3"><Bar percent={p.displayPercent} warn={warn} tall /></div>
          {g.description && <p className="mt-4 whitespace-pre-wrap text-sm">{g.description}</p>}
          <div className="mt-4"><GoogleColorInfo g={g} /></div>
        </section>
      )}

      {!g.isSystem && <Milestones g={g} />}

      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="card-title mb-0">Tasks</h2>
          <button className="btn-ghost btn-sm" onClick={() => setAddTask(true)}>+ Add Task</button>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {statuses.map((s) => {
            const list = g.tasksByStatus[s] ?? [];
            return (
              <div key={s} className="min-w-0">
                <h3 className="mb-1 text-sm font-bold">{TASK_STATUS_EN[s as TaskStatus] ?? s} <span className="text-mut">({list.length})</span></h3>
                {list.length === 0 ? <p className="text-xs text-mut">—</p> : (
                  <ul className="flex flex-col gap-1 text-sm">
                    {list.map((t) => (
                      <li key={t.id} className="flex justify-between gap-2">
                        <Link to={`/tasks/${t.id}`} className="min-w-0 truncate hover:underline">{t.title}</Link>
                        <span className="shrink-0 text-xs text-mut">{t.contribution}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {edit && (
        <Modal title="Edit Goal" onClose={() => setEdit(false)} width="max-w-2xl">
          <GoalForm goal={g} onDone={() => setEdit(false)} onCancel={() => setEdit(false)} />
        </Modal>
      )}
      {addTask && (
        <Modal title="Add Task to Goal" onClose={() => setAddTask(false)} width="max-w-3xl">
          <TaskForm defaultGoalId={g.id} onDone={() => setAddTask(false)} onCancel={() => setAddTask(false)} />
        </Modal>
      )}
    </div>
  );
}

export function GoalDetailPage() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: [...qk.goal, id], queryFn: () => api.getGoal(id) });
  return <QueryView q={q} unavailable="Goal not found.">{(g) => <GoalBody g={g} />}</QueryView>;
}
