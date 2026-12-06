import { AlertIcon, CalendarIcon, CheckIcon } from '../components/icons';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import type { GoalDto, TaskDto, TaskStatus } from '@pph/shared';
import { goalColor } from '../lib/formatEn';
import { api } from '../api/endpoints';
import { errorMessage } from '../api/client';
import { qk, SESSION_CHANGE, TASK_CHANGE, useGoals, useInvalidate, useTimezone } from '../api/queries';
import { TaskForm } from '../components/TaskForm';
import { TaskDrawer } from '../components/TaskDrawer';
import { MissedReviewDialog, useTaskActions } from '../components/taskActions';
import { Modal, QueryView, RedemptionBadge, useToast } from '../components/ui';
import { fmtDueEn, goalLabel } from '../lib/formatEn';
import { TaskMenu } from '../components/TaskMenu';
import { GoalPill, PriorityPill } from '../components/TaskBoard';
import { byManualOrder, loadOrder, reorderIds, saveOrder } from '../lib/taskOrder';
import { TaskBoard } from '../components/TaskBoard';
import { arrivedClass } from '../lib/motion';

type Tab = 'today' | 'upcoming' | 'done' | 'all';
type Group = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'none' | 'done';

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' }, { id: 'upcoming', label: 'Upcoming' },
  { id: 'done', label: 'Done' }, { id: 'all', label: 'All' },
];
const GROUP_ORDER: Group[] = ['overdue', 'today', 'tomorrow', 'week', 'later', 'none', 'done'];
const GROUP_LABEL: Record<Group, string> = {
  overdue: 'Overdue', today: 'Today', tomorrow: 'Tomorrow', week: 'Next 7 days', later: 'Later',
  none: 'No deadline', done: 'Done',
};
const TAB_GROUPS: Record<Tab, Group[]> = {
  today: ['overdue', 'today', 'none'], upcoming: ['tomorrow', 'week', 'later'], done: ['done'], all: GROUP_ORDER,
};

const isOpen = (t: TaskDto) => t.status === 'TODO' || t.status === 'IN_PROGRESS';

function groupOf(t: TaskDto, now: DateTime): Group {
  if (t.status === 'COMPLETED' || t.status === 'CANCELLED') return 'done';
  if (!t.deadline) return 'none';
  const sod = now.startOf('day');
  const d = DateTime.fromISO(t.deadline).setZone(now.zone);
  if (t.missed || d < sod) return 'overdue';
  const days = Math.floor(d.startOf('day').diff(sod, 'days').days);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return days < 7 ? 'week' : 'later';
}

type DnD = {
  dragId: string | null; overId: string | null;
  start: (id: string) => void; end: () => void; over: (id: string | null) => void; drop: (targetId: string) => void;
};

function TaskRow({ t, goal, tz, dnd, onOpen }: { t: TaskDto; goal?: GoalDto; tz: string; dnd: DnD; onOpen: () => void }) {
  const { complete } = useTaskActions();
  const open = isOpen(t);
  const done = t.status === 'COMPLETED';
  const cancelled = t.status === 'CANCELLED';
  const isOver = dnd.overId === t.id && dnd.dragId !== t.id;
  return (
    <li
      data-task-id={t.id} data-task-status={t.status}
      draggable={open}
      onDragStart={(e) => { e.dataTransfer?.setData('text/plain', t.id); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; dnd.start(t.id); }}
      onDragEnd={dnd.end}
      onDragOver={(e) => { if (dnd.dragId && dnd.dragId !== t.id) { e.preventDefault(); dnd.over(t.id); } }}
      onDrop={(e) => { e.preventDefault(); dnd.drop(t.id); }}
      onClick={onOpen}
      tabIndex={0}
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(); } }}
      className={`card-hover group relative flex items-center gap-3 rounded-[18px] bg-white px-[18px] py-3.5 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pri ${cancelled ? 'opacity-70' : ''} ${dnd.dragId === t.id ? 'rotate-1 scale-[1.02] opacity-40 shadow-xl' : ''} ${isOver ? 'ring-2 ring-pri' : ''} ${arrivedClass(t.id, t.status)}`}
    >
      <span className={`absolute left-1 top-1/2 -translate-y-1/2 select-none text-[#c4c8dc] ${open ? 'cursor-grab opacity-0 group-hover:opacity-100' : 'hidden'}`} aria-hidden title="Drag to reorder or change the deadline">⋮</span>
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] text-white ${done ? 'bg-grn-text' : cancelled ? 'bg-[#8f94ad]' : ''}`}
        style={open ? { backgroundColor: goalColor(goal) } : undefined}
        aria-hidden data-check
      >
        {done ? <CheckIcon size={12} strokeWidth={3} /> : cancelled ? '–' : ''}
      </span>
      <div className="min-w-0 flex-1">
        <p data-title className={`truncate text-[15px] font-bold ${done || cancelled ? 'text-mut line-through' : ''}`} title={t.title}>{t.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] font-medium text-[#3b3f5c]">
          {t.status === 'IN_PROGRESS' && <span className="pill-grn">In progress</span>}
          <GoalPill goal={goal} />
          {t.kind === 'REDEMPTION' && <RedemptionBadge />}
          {open && <PriorityPill priority={t.priority} />}
          {open && t.deadline && (
            <span className={t.missed ? 'font-bold text-red-text' : ''}>{t.missed ? <AlertIcon size={14} className="mr-1" /> : <CalendarIcon size={14} className="mr-1" />}{t.missed && <span className="sr-only">Overdue: </span>}{fmtDueEn(t.deadline, tz)}</span>
          )}
          {done && t.completedAt && <span><CalendarIcon size={14} className="mr-1" />{fmtDueEn(t.completedAt, tz)}</span>}
        </div>
      </div>
      {open && (
        <button
          className="btn-ghost btn-sm shrink-0 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
          aria-label={`Complete ${t.title}`} title="Mark as done"
          disabled={complete.isPending}
          onClick={(e) => { e.stopPropagation(); complete.mutate({ id: t.id }); }}
        >
          <CheckIcon size={14} strokeWidth={2.4} /> Done
        </button>
      )}
      <TaskMenu task={t} />
    </li>
  );
}

function TaskListView({ onOpen }: { onOpen: (id: string) => void }) {
  const tz = useTimezone();
  const toast = useToast();
  const inv = useInvalidate();
  const qc = useQueryClient();
  const [sp, setSp] = useSearchParams();
  const [search, setSearch] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [order, setOrder] = useState<string[]>(loadOrder);
  // Overdue task: every way of changing the date (drag...) goes through Missed Review with a reason; the new deadline is pre-filled.
  // (VN) Task quá hạn: mọi cách đổi ngày (kéo thả...) phải qua Missed Review có lý do; hạn mới được điền sẵn.
  const [review, setReview] = useState<{ task: TaskDto; deadline: string | null } | null>(null);
  const goals = useGoals();
  const goalById = useMemo(() => new Map((goals.data ?? []).map((g) => [g.id, g])), [goals.data]);

  // Old deep links (?missed=true, ?due=today) land on "Today", which pins overdue tasks on top.
  const tab: Tab = TABS.find((x) => x.id === sp.get('tab'))?.id ?? 'today';
  const goalId = sp.get('goalId') || '';
  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(sp);
    next.delete('missed'); next.delete('due');
    if (v) next.set(k, v); else next.delete(k);
    setSp(next, { replace: true });
  };

  const q = useQuery({ queryKey: [...qk.tasks, { goalId }], queryFn: () => api.listTasks({ goalId: goalId || undefined }) });
  const now = DateTime.now().setZone(tz);

  const move = useMutation({
    mutationFn: (v: { id: string; deadline: string | null }) => api.updateTask(v.id, { deadline: v.deadline }),
    onSuccess: async (t) => {
      await inv(TASK_CHANGE);
      // Sessions stay where they are when the deadline moves — tell the user if some now fall after it.
      if (!t.deadline) return;
      try {
        const sessions = await qc.fetchQuery({ queryKey: [...qk.sessions, t.id], queryFn: () => api.listSessions(t.id), staleTime: 0 });
        const after = (Array.isArray(sessions) ? sessions : []).filter((x) => x?.start && Date.parse(x.start) > Date.parse(t.deadline!)).length;
        if (after > 0) toast(`“${t.title}” has ${after} ${after === 1 ? 'session' : 'sessions'} after the new deadline — move them earlier`, 'error');
      } catch { /* sessions unavailable → nothing to warn about */ }
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  /** Reschedule to a calendar day (keeps the time of day when it is still in the future, else end of day). */
  const reschedule = (t: TaskDto, date: DateTime | null) => {
    let deadline: string | null = null;
    if (date) {
      deadline = date.toISODate();
      if (t.deadline) {
        const o = DateTime.fromISO(t.deadline).setZone(tz);
        const cand = date.set({ hour: o.hour, minute: o.minute, second: 0, millisecond: 0 });
        if (cand > now) deadline = cand.toISO({ suppressMilliseconds: true });
      }
    }
    if (t.missed) { setReview({ task: t, deadline }); return; }
    move.mutate({ id: t.id, deadline });
    toast(date ? `Moved “${t.title}” to ${date.toFormat('d MMM yyyy')}` : `Removed the deadline of “${t.title}”`);
  };

  const dropTargets = [
    { id: 'today', label: 'Today', date: now.startOf('day') as DateTime | null },
    { id: 'tomorrow', label: 'Tomorrow', date: now.startOf('day').plus({ days: 1 }) as DateTime | null },
    { id: 'nextweek', label: `Next week (${now.startOf('week').plus({ weeks: 1 }).toFormat('d MMM')})`, date: now.startOf('week').plus({ weeks: 1 }) as DateTime | null },
    { id: 'none', label: 'No deadline', date: null as DateTime | null },
  ];

  return (
    <div>
      <QueryView q={q} unavailable="No tasks yet.">
        {(all) => {
          const s = search.trim().toLowerCase();
          const withGroup = all.map((t) => ({ t, g: groupOf(t, now) }));
          const count = (id: Tab) => withGroup.filter((x) => TAB_GROUPS[id].includes(x.g) && (id !== 'done' || x.t.status === 'COMPLETED')).length;
          const visible = withGroup.filter((x) => TAB_GROUPS[tab].includes(x.g) && (tab !== 'done' || x.t.status === 'COMPLETED') && (!s || x.t.title.toLowerCase().includes(s)));
          const sections = TAB_GROUPS[tab]
            .map((g) => ({
              g,
              rows: visible.filter((x) => x.g === g).map((x) => x.t).sort(g === 'done' ? (a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '') : byManualOrder(order)),
                        }))
            .filter((x) => x.rows.length > 0);
          const visibleIds = sections.flatMap((x) => x.rows.map((t) => t.id));
          const byId = new Map(all.map((t) => [t.id, t]));

          const dnd: DnD = {
            dragId, overId,
            start: setDragId,
            end: () => { setDragId(null); setOverId(null); },
            over: setOverId,
            drop: (targetId) => {
              const dragged = dragId ? byId.get(dragId) : undefined;
              const target = byId.get(targetId);
              setDragId(null); setOverId(null);
              if (!dragged || !target || dragged.id === target.id) return;
              const next = reorderIds(order, visibleIds, dragged.id, target.id);
              setOrder(next); saveOrder(next);
              // Dropping across sections also moves the task to that section's day.
              const gd = groupOf(dragged, now); const gt = groupOf(target, now);
              if (gd === gt) return;
              if (gt === 'today') reschedule(dragged, now.startOf('day'));
              else if (gt === 'tomorrow') reschedule(dragged, now.startOf('day').plus({ days: 1 }));
              else if (gt === 'none') reschedule(dragged, null);
              else if ((gt === 'week' || gt === 'later') && target.deadline) reschedule(dragged, DateTime.fromISO(target.deadline).setZone(tz).startOf('day'));
            },
          };

          return (
            <>
              {review && <MissedReviewDialog task={review.task} initialDeadline={review.deadline} onClose={() => setReview(null)} />}
              <div className="seg mb-4 flex-wrap" role="tablist">
                {TABS.map((x) => (
                  <button
                    key={x.id} role="tab" aria-selected={tab === x.id}
                    onClick={() => setParam('tab', x.id === 'today' ? null : x.id)}
                    className="seg-item"
                  >
                    {x.label}
                    <span className="ml-1.5 text-xs opacity-70">{count(x.id)}</span>
                  </button>
                ))}
              </div>

              <div className="mb-4 flex flex-wrap items-center gap-2">
                <input className="w-56" aria-label="Search" placeholder="Search tasks…" value={search} onChange={(e) => setSearch(e.target.value)} />
                <select aria-label="Goal" value={goalId} onChange={(e) => setParam('goalId', e.target.value)}>
                  <option value="">All goals</option>
                  {(goals.data ?? []).map((g) => <option key={g.id} value={g.id}>{goalLabel(g)}</option>)}
                </select>
                {(goalId || search) && (
                  <button className="link text-sm" onClick={() => { setSearch(''); setParam('goalId', null); }}>Clear filters</button>
                )}
              </div>

              {dragId && (
                <div className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-ctl bg-pri-soft p-2 text-sm" aria-label="Drop here to change the deadline">
                  <span className="muted">Drop to change the deadline:</span>
                  {dropTargets.map((d) => (
                    <div
                      key={d.id}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const t = dragId ? byId.get(dragId) : undefined;
                        setDragId(null); setOverId(null);
                        if (t) reschedule(t, d.date);
                      }}
                      className="rounded-lg border border-dashed border-pri bg-white px-3 py-1.5 font-semibold text-pri hover:bg-pri-soft"
                    >
                      {d.label}
                    </div>
                  ))}
                </div>
              )}

              {sections.length === 0 ? (
                <section className="card py-12 text-center">
                  <p className="text-2xl" aria-hidden>🎉</p>
                  <p className="mt-1 font-semibold">{tab === 'today' ? 'Nothing left for today' : 'No matching tasks'}</p>
                  <p className="text-sm muted">{tab === 'today' ? 'Take a break or check “Upcoming”.' : 'Try changing the filters or create a new task.'}</p>
                </section>
              ) : (
                <div className="flex flex-col gap-6">
                  {sections.map(({ g, rows }) => (
                    <section key={g} aria-label={GROUP_LABEL[g]}>
                      <h2 className={`mb-3 flex items-center gap-2 text-[15px] font-bold ${g === 'overdue' ? 'text-red-text' : ''}`}>
                        {GROUP_LABEL[g]} <span className="text-xs font-medium muted">{rows.length}</span>
                      </h2>
                      <ul className="stagger flex flex-col gap-3">
                        {rows.map((t) => (
                          <TaskRow key={t.id} t={t} tz={tz} goal={t.goalId ? goalById.get(t.goalId) : undefined} dnd={dnd} onOpen={() => onOpen(t.id)} />
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </>
          );
        }}
      </QueryView>

    </div>
  );
}

export function TasksPage() {
  const [sp, setSp] = useSearchParams();
  const [createStatus, setCreateStatus] = useState<TaskStatus | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const inv = useInvalidate();
  const toast = useToast();
  // Old deep links (?missed=, ?due=, ?tab=) were list-only, so they open the list view.
  const legacy = ['missed', 'due', 'tab'].some((k) => sp.has(k));
  const view = sp.get('view') ?? (legacy ? 'list' : 'board');
  const setView = (v: string) => {
    const next = new URLSearchParams(sp);
    next.set('view', v);
    setSp(next, { replace: true });
  };

  /** Tasks are always created as To Do; a column's ⊕ then moves the new task to that column's status. */
  const afterCreate = async (t: TaskDto) => {
    const to = createStatus;
    setCreateStatus(null);
    try {
      if (to === 'IN_PROGRESS') await api.startTask(t.id);
      else if (to === 'COMPLETED') await api.completeTask(t.id);
      else if (to === 'CANCELLED') await api.cancelTask(t.id);
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
    await inv([...new Set([...TASK_CHANGE, ...SESSION_CHANGE])]);
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-[30px] font-extrabold tracking-tight">Tasks</h1>
        <div className="flex items-center gap-3">
          <div className="seg" role="tablist" aria-label="View">
            {([['board', 'Board'], ['list', 'List']] as const).map(([v, label]) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className="seg-item">
                {label}
              </button>
            ))}
          </div>
          <button className="btn-primary" onClick={() => setCreateStatus('TODO')}>+ New task</button>
        </div>
      </div>

      {view === 'list' ? <TaskListView onOpen={setOpenId} /> : <TaskBoard onOpen={setOpenId} onCreate={setCreateStatus} />}

      {createStatus && (
        <Modal title="New task" onClose={() => setCreateStatus(null)} width="max-w-3xl">
          <TaskForm onCancel={() => setCreateStatus(null)} onDone={(t) => { void afterCreate(t); }} />
        </Modal>
      )}
      {openId && <TaskDrawer id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
