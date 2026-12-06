import { Fragment, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { DateTime } from 'luxon';
import type { GoalDto, Priority, TaskDto, TaskStatus } from '@pph/shared';
import { api } from '../api/endpoints';
import { qk, useGoals, useTimezone } from '../api/queries';
import { CancelDialog, UndoConfirmDialog, useTaskActions } from './taskActions';
import { TaskMenu } from './TaskMenu';
import { CardGridSkeleton, QueryView, RedemptionBadge, useToast } from './ui';
import { AlertIcon, CalendarIcon, ClockIcon, FlameIcon, PlusIcon } from './icons';
import { byManualOrder, loadOrder, reorderIds, saveOrder } from '../lib/taskOrder';
import { arrivedClass } from '../lib/motion';
import { fmtDueEn, fmtSessionEn, goalColor, goalLabel, PRIORITY_EN } from '../lib/formatEn';

/** Next upcoming work session of a task (shares the react-query cache with the task's sessions list). */
function NextSession({ taskId, tz }: { taskId: string; tz: string }) {
  const q = useQuery({ queryKey: [...qk.sessions, taskId], queryFn: () => api.listSessions(taskId), retry: false });
  const nowMs = Date.now();
  const upcoming = (Array.isArray(q.data) ? q.data : [])
    .filter((x) => typeof x?.start === 'string' && typeof x?.end === 'string' && Date.parse(x.end) > nowMs)
    .sort((a, b) => a.start.localeCompare(b.start));
  const first = upcoming[0];
  if (!first) return null;
  return (
    <span title="Next scheduled work session">
      <ClockIcon size={14} className="mr-1" />{fmtSessionEn(first.start, first.end, tz)}{upcoming.length > 1 ? ` (+${upcoming.length - 1})` : ''}
    </span>
  );
}

const COLUMNS: { status: TaskStatus; label: string; viewAll?: string }[] = [
  { status: 'TODO', label: 'To Do' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'COMPLETED', label: 'Done', viewAll: 'done' },
  { status: 'CANCELLED', label: 'Cancelled', viewAll: 'all' },
];
const PRIORITY_PILL: Record<Priority, string> = {
  HIGH: 'bg-[#3a3f55] text-white',
  MEDIUM: 'bg-[#e3edff] text-[#2f5fc4]',
  LOW: 'bg-[#eef0f6] text-[#5a5f7a]',
};

/** Pastel pill in the Goal's colour. */
export function GoalPill({ goal, dark = false }: { goal: GoalDto | undefined; dark?: boolean }) {
  if (!goal) return null;
  const c = goalColor(goal);
  return (
    <span
      className={`pill max-w-[10rem] truncate ${dark ? 'border border-[#8a8fa8] !bg-transparent !text-white' : ''}`}
      style={dark ? undefined : { backgroundColor: `${c}33`, color: `color-mix(in srgb, ${c} 40%, #15172e)` }}
      title={goalLabel(goal)}
    >
      {goalLabel(goal)}
    </span>
  );
}

export function PriorityPill({ priority, dark = false }: { priority: Priority; dark?: boolean }) {
  return <span className={`pill ${dark ? 'border border-[#8a8fa8] !bg-transparent !text-white' : PRIORITY_PILL[priority]}`}>{PRIORITY_EN[priority]}</span>;
}

/** Kanban board: columns = status, drag a card to another column to change its status. */
export function TaskBoard({ onOpen, onCreate }: { onOpen: (id: string) => void; onCreate: (status: TaskStatus) => void }) {
  const tz = useTimezone();
  const toast = useToast();
  const goals = useGoals();
  const [sp, setSp] = useSearchParams();
  const { start, complete } = useTaskActions();
  const goalById = useMemo(() => new Map((goals.data ?? []).map((g) => [g.id, g])), [goals.data]);
  const [goalId, setGoalId] = useState('');
  const [search, setSearch] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);
  const [overCard, setOverCard] = useState<string | null>(null);
  const [order, setOrder] = useState<string[]>(loadOrder);
  const [cancelTask, setCancelTask] = useState<TaskDto | null>(null);
  const [undoTask, setUndoTask] = useState<TaskDto | null>(null);
  const q = useQuery({ queryKey: [...qk.tasks, { goalId }], queryFn: () => api.listTasks({ goalId: goalId || undefined }) });
  const now = DateTime.now().setZone(tz);
  const today = now.toISODate() ?? '';
  const dayOf = (iso: string | null) => (iso ? DateTime.fromISO(iso).setZone(tz).toISODate() : null);

  const clear = () => { setDragId(null); setOverCol(null); setOverCard(null); };
  const showList = (tab: string) => {
    const next = new URLSearchParams(sp);
    next.set('view', 'list');
    next.set('tab', tab);
    setSp(next, { replace: true });
  };

  /** Status change by dropping on a column. Only transitions the server allows. */
  const changeStatus = (t: TaskDto, to: TaskStatus) => {
    if (t.status === to) return;
    if (to === 'IN_PROGRESS' && t.status === 'TODO') start.mutate(t.id);
    else if (to === 'IN_PROGRESS' && t.status === 'COMPLETED') setUndoTask(t);
    else if (to === 'COMPLETED' && (t.status === 'TODO' || t.status === 'IN_PROGRESS')) complete.mutate({ id: t.id });
    else if (to === 'CANCELLED' && t.kind === 'REDEMPTION') toast('A redemption task cannot be cancelled — finish it to unlock the shop', 'error');
    else if (to === 'CANCELLED' && (t.status === 'TODO' || t.status === 'IN_PROGRESS')) setCancelTask(t);
    else if (to === 'TODO') toast('Cannot move back to “To Do” — the flow is To Do → In Progress → Done', 'error');
    else if (t.status === 'CANCELLED') toast('A cancelled task cannot change status', 'error');
    else toast('This task cannot be moved to that column', 'error');
  };

  return (
    <QueryView q={q} unavailable="No tasks yet." skeleton={<CardGridSkeleton count={4} height="h-56" className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4" />}>
      {(all) => {
        const s = search.trim().toLowerCase();
        const byId = new Map(all.map((t) => [t.id, t]));
        // To Do: today's, overdue and no-deadline tasks. Done / Cancelled: today's only. In Progress: all.
        const inView = (t: TaskDto) => {
          if (t.status === 'TODO') return !t.deadline || t.missed || DateTime.fromISO(t.deadline) < now || dayOf(t.deadline) === today;
          if (t.status === 'COMPLETED') return dayOf(t.completedAt) === today;
          if (t.status === 'CANCELLED') return dayOf(t.updatedAt) === today;
          return true;
        };
        const isOverdue = (t: TaskDto) => t.status === 'TODO' && (t.missed || (!!t.deadline && DateTime.fromISO(t.deadline) < now));
        const hiddenTodo = all.filter((t) => t.status === 'TODO' && !inView(t)).length;
        const cols = COLUMNS.map((c) => {
          const rows = all.filter((t) => t.status === c.status && inView(t) && (!s || t.title.toLowerCase().includes(s)));
          const sorted = c.status === 'COMPLETED' || c.status === 'CANCELLED'
            ? rows.sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt))
            : rows.sort(byManualOrder(order));
          // To Do: overdue first (stable), so a long backlog stays readable
          if (c.status === 'TODO') sorted.sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)));
          return { ...c, total: all.filter((t) => t.status === c.status).length, rows: sorted };
        });

        const dropOnCard = (target: TaskDto) => {
          const dragged = dragId ? byId.get(dragId) : undefined;
          clear();
          if (!dragged || dragged.id === target.id) return;
          if (dragged.status !== target.status) return changeStatus(dragged, target.status);
          if (target.status !== 'TODO' && target.status !== 'IN_PROGRESS') return;
          const col = cols.find((c) => c.status === target.status)!;
          const next = reorderIds(order, col.rows.map((t) => t.id), dragged.id, target.id);
          setOrder(next); saveOrder(next);
        };

        return (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <input className="w-56" aria-label="Search" placeholder="Search tasks…" value={search} onChange={(e) => setSearch(e.target.value)} />
              <select aria-label="Goal" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                <option value="">All goals</option>
                {(goals.data ?? []).map((g) => <option key={g.id} value={g.id}>{goalLabel(g)}</option>)}
              </select>
              <span className="ml-auto hidden text-xs muted lg:inline">Drag a card to another column to change its status</span>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              {cols.map((c) => (
                <section
                  key={c.status} aria-label={c.label} aria-describedby={`col-count-${c.status}`}
                  onDragOver={(e) => { if (dragId) { e.preventDefault(); setOverCol(c.status); } }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverCol((o) => (o === c.status ? null : o)); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const t = dragId ? byId.get(dragId) : undefined;
                    clear();
                    if (t) changeStatus(t, c.status);
                  }}
                  className={`flex min-w-0 flex-col rounded-card transition-[background-color,box-shadow] duration-150 ${overCol === c.status ? 'bg-pri-soft/60 ring-2 ring-pri/30' : ''}`}
                >
                  <header className="mb-4 mt-1 flex items-center gap-2">
                    <h2 className="text-[17px] font-semibold">{c.label}</h2>
                    <span id={`col-count-${c.status}`} className="text-sm font-medium tabular-nums muted">{c.total}<span className="sr-only"> {c.total === 1 ? 'task' : 'tasks'} in this column</span></span>
                    <button
                      className="ml-auto grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-dashed border-[#6a6f8c] text-[#3b3f5c] transition-colors duration-150 hover:bg-white focus-visible:ring-offset-0"
                      onClick={() => onCreate(c.status)} aria-label={`New task in ${c.label}`} title={`New task in ${c.label}`}
                    >
                      <PlusIcon size={16} />
                    </button>
                  </header>
                  <ul className="stagger flex min-h-24 flex-col gap-4 p-1 pb-2">
                    {c.rows.map((t, idx) => {
                      const overdue = t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && (t.missed || (!!t.deadline && DateTime.fromISO(t.deadline) < now));
                      const done = t.status === 'COMPLETED';
                      const cancelled = t.status === 'CANCELLED';
                      const dark = t.priority === 'HIGH' && !done && !cancelled;
                      const goal = t.goalId ? goalById.get(t.goalId) : undefined;
                      const sub = dark ? 'text-[#c4c8dc]' : 'text-[#3b3f5c]';
                      const groupHead = c.status === 'TODO' && (idx === 0 || isOverdue(c.rows[idx - 1]!) !== isOverdue(t))
                        ? (isOverdue(t) ? `Overdue · ${c.rows.filter(isOverdue).length}` : (c.rows.some(isOverdue) ? 'Today & no deadline' : null))
                        : null;
                      return (
                        <Fragment key={t.id}>
                        {groupHead && <li aria-hidden="true" data-group-head className={`px-1 text-[12px] font-bold uppercase tracking-wide ${isOverdue(t) ? 'text-red-text' : 'muted'}`}>{groupHead}</li>}
                        <li
                          data-task-id={t.id} data-task-status={t.status}
                          data-variant={dark ? 'high' : 'normal'}
                          draggable={t.status !== 'CANCELLED'}
                          onDragStart={(e) => { e.dataTransfer?.setData('text/plain', t.id); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; setDragId(t.id); }}
                          onDragEnd={clear}
                          onDragOver={(e) => { if (dragId && dragId !== t.id) { e.preventDefault(); e.stopPropagation(); setOverCol(c.status); setOverCard(t.id); } }}
                          onDrop={(e) => { e.preventDefault(); e.stopPropagation(); dropOnCard(t); }}
                          onClick={() => onOpen(t.id)}
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(t.id); } }}
                          className={`card-hover rounded-[18px] p-[18px] shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pri ${dark ? 'bg-night text-white' : 'bg-white'} ${cancelled ? 'opacity-70' : ''} ${dragId === t.id ? 'rotate-1 scale-[1.02] opacity-40 shadow-xl' : ''} ${overCard === t.id && dragId !== t.id ? 'ring-2 ring-pri' : ''} ${arrivedClass(t.id, t.status)}`}
                        >
                          <div className="flex items-center gap-3">
                            <span aria-hidden data-check className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ backgroundColor: goalColor(goal) }} />
                            <p data-title className={`min-w-0 flex-1 break-words text-[15px] font-bold leading-snug ${done || cancelled ? 'text-mut line-through' : ''}`}>{t.title}</p>
                            {dark && <span aria-label="High priority" role="img" title="High priority" className="text-[#ffb36b]"><FlameIcon size={20} /></span>}
                            <TaskMenu task={t} dark={dark} />
                          </div>
                          <div className="mb-2.5 mt-3 flex flex-wrap items-center gap-2">
                            <GoalPill goal={goal} dark={dark} />
                            <PriorityPill priority={t.priority} dark={dark} />
                            {t.kind === 'REDEMPTION' && <RedemptionBadge />}
                          </div>
                          {t.description && (
                            <p
                              className={`mb-3.5 text-[13px] leading-relaxed ${dark ? 'text-[#c4c8dc]' : 'text-mut'}`}
                              style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                            >
                              {t.description}
                            </p>
                          )}
                          <div className={`flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-medium ${sub}`}>
                            {(t.status === 'TODO' || t.status === 'IN_PROGRESS') && <NextSession taskId={t.id} tz={tz} />}
                            {t.deadline && !done && !cancelled && (
                              <span className={overdue ? (dark ? 'font-bold text-[#ff9d9d]' : 'font-bold text-red-text') : ''}>{overdue ? <AlertIcon size={14} className="mr-1" /> : <CalendarIcon size={14} className="mr-1" />}{overdue && <span className="sr-only">Overdue: </span>}{fmtDueEn(t.deadline, tz)}</span>
                            )}
                            {!t.deadline && t.status === 'TODO' && <span>No deadline</span>}
                            {done && t.completedAt && <span><CalendarIcon size={14} className="mr-1" />{fmtDueEn(t.completedAt, tz)}</span>}
                            {cancelled && <span><CalendarIcon size={14} className="mr-1" />{fmtDueEn(t.updatedAt, tz)}</span>}
                          </div>
                        </li>
                        </Fragment>
                      );
                    })}
                    {c.rows.length === 0 && (
                      <li className={`empty-slot ${dragId ? 'border-pri bg-pri-soft/40 text-pri' : ''}`}>{dragId ? 'Drop here' : 'Nothing here yet'}</li>
                    )}
                    {c.status === 'TODO' && hiddenTodo > 0 && (
                      <li className="py-1 text-center text-[13px]">
                        <button className="link" onClick={() => showList('upcoming')}>{hiddenTodo} later {hiddenTodo === 1 ? 'task' : 'tasks'} — view</button>
                      </li>
                    )}
                    {c.viewAll && c.total > 0 && (
                      <li className="py-1 text-center text-[13px]">
                        <button className="link" onClick={() => showList(c.viewAll!)}>View all</button>
                      </li>
                    )}
                  </ul>
                </section>
              ))}
            </div>
            {cancelTask && <CancelDialog task={cancelTask} onClose={() => setCancelTask(null)} />}
            {undoTask && <UndoConfirmDialog task={undoTask} onClose={() => setUndoTask(null)} />}
          </div>
        );
      }}
    </QueryView>
  );
}
