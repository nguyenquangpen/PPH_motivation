import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { DashboardDto, TaskDto } from '@pph/shared';
import { api } from '../api/endpoints';
import { TaskForm } from '../components/TaskForm';
import { qk, useTimezone } from '../api/queries';
import { CalendarErrorBanner } from '../components/ScheduleWarningsCard';
import { ErrorCard, LoadingBlock, Modal, Skeleton } from '../components/ui';
import { CheckIcon, FlameIcon } from '../components/icons';
import { XpChartCard } from '../components/XpChart';
import { useTaskActions } from '../components/taskActions';
import { dateTimeLabel, dayLabel, greeting, timeLabel } from '../lib/dayLabel';
import { fmtSigned, xpSentence } from '../lib/xpSentence';
import { arrivedClass, CountUp, XpFlash } from '../lib/motion';

const num = (n: number) => n.toLocaleString('en-US');
const DEFAULT_DOT = '#5b3fd1';

function Bar({ percent, label }: { percent: number; label: string }) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="my-1 h-[7px] overflow-hidden rounded-full bg-[#eceef6]" role="progressbar" aria-label={label} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
      <i className="bar-fill block h-full rounded-full bg-gradient-to-r from-[#7b61f5] to-pri-dark" style={{ width: `${p}%` }} />
    </div>
  );
}

function CardTitle({ children, to, linkLabel = 'View all' }: { children: ReactNode; to?: string; linkLabel?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between text-[15.5px] font-bold">
      <h2>{children}</h2>
      {to && <Link to={to} className="text-[12.5px] font-semibold text-pri hover:underline">{linkLabel}</Link>}
    </div>
  );
}

function Stats({ d }: { d: DashboardDto }) {
  const { today, reward, streak } = d;
  const donePct = today.total > 0 ? (today.completedToday / today.total) * 100 : 0;
  const levelPct = reward.xpPerLevel > 0 ? ((Math.max(reward.lifetimeXp, 0) % reward.xpPerLevel) / reward.xpPerLevel) * 100 : 0;
  return (
    <div className="stagger mb-[18px] grid grid-cols-2 gap-[18px] xl:grid-cols-4">
      <div className="stat-card" aria-label="Today">
        <div className="stat-label">Today</div>
        <div className="stat-value"><CountUp value={today.completedToday} /><small className="text-[15px] font-semibold text-mut"> / {today.total} done</small></div>
        <Bar percent={donePct} label="Tasks done today" />
      </div>
      <div className="stat-card" aria-label="XP balance">
        <div className="stat-label">XP balance</div>
        <div className="stat-value"><CountUp value={reward.spendableXp} /><XpFlash value={reward.spendableXp} /></div>
        <div className="stat-note"><span className="font-bold text-grn-text">+{num(reward.xpToday)}</span> earned today</div>
      </div>
      <div className="stat-card" aria-label="Level">
        <div className="stat-label">Level {reward.level}</div>
        <div className="stat-value"><CountUp value={Math.round(levelPct)} />%<small className="text-[15px] font-semibold text-mut"> to Level {reward.level + 1}</small></div>
        <Bar percent={levelPct} label={`Progress to Level ${reward.level + 1}`} />
      </div>
      <div className="stat-card" aria-label="Streak">
        <div className="stat-label">Streak</div>
        <div className="stat-value"><FlameIcon size={24} className="mr-1 text-org" /><CountUp value={streak.current} /><small className="text-[15px] font-semibold text-mut"> {streak.current === 1 ? 'day' : 'days'}</small></div>
        <div className="stat-note">Longest: {streak.longest} {streak.longest === 1 ? 'day' : 'days'} · {streak.freezesLeft} rest {streak.freezesLeft === 1 ? 'day' : 'days'} left</div>
      </div>
    </div>
  );
}

function GoalsCard({ goals }: { goals: DashboardDto['goals'] }) {
  const shown = goals.filter((g) => !g.isSystem);
  return (
    <section className="card flex flex-col self-start" aria-labelledby="goals-h">
      <div className="mb-4 flex items-center justify-between text-[15.5px] font-bold">
        <h2 id="goals-h">Goals</h2>
        <Link to="/goals" className="text-[12.5px] font-semibold text-pri hover:underline">View all</Link>
      </div>
      {shown.length === 0 ? (
        <div className="empty-slot flex flex-1 flex-col items-center justify-center gap-1">
          <span>No active Goals yet.</span>
          <Link to="/goals" className="link">Create a Goal</Link>
        </div>
      ) : (
        <ul>
          {shown.slice(0, 5).map((g) => (
            <li key={g.id} className="mb-3.5 last:mb-0">
              <div className="mb-1 flex justify-between gap-2 text-[13px] font-semibold">
                <Link to={`/goals/${g.id}`} className="min-w-0 truncate hover:underline">{g.title}</Link>
                <span className="shrink-0 text-mut">{Math.round(g.progress.displayPercent)}%</span>
              </div>
              <Bar percent={g.progress.displayPercent} label={`${g.title} progress`} />
            </li>
          ))}
        </ul>
      )}
      {shown.length > 0 && shown.length < 4 && <Link to="/goals" className="mt-auto pt-3 text-[12.5px] font-semibold text-pri hover:underline">+ New Goal</Link>}
    </section>
  );
}

/** Round tick that completes the Task in one click. */
function Tick({ task }: { task: TaskDto }) {
  const { complete } = useTaskActions();
  return (
    <button
      type="button" aria-label={`Complete ${task.title}`} disabled={complete.isPending}
      onClick={() => complete.mutate({ id: task.id })}
      data-check
      className="relative h-5 w-5 shrink-0 rounded-full border-2 border-[#8f94ad] transition-colors duration-150 before:absolute before:-inset-[7px] before:content-[''] hover:border-grn-text hover:bg-grn-soft disabled:opacity-50"
    />
  );
}

function TaskRow({ t, tz, goalTitle, overdue }: { t: TaskDto; tz: string; goalTitle: string | null; overdue: boolean }) {
  const done = t.status === 'COMPLETED';
  const sub = [goalTitle, t.deadline ? (overdue ? `due ${dateTimeLabel(t.deadline, tz)}` : `due ${timeLabel(t.deadline, tz)}`) : null].filter(Boolean).join(' · ');
  return (
    <li data-task-id={t.id} data-task-status={t.status} className={`flex items-center gap-3 border-b border-[#f3f4f9] py-2.5 text-[13.5px] last:border-0 ${arrivedClass(t.id, t.status)}`}>
      {done
        ? <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-grn-text bg-grn-text text-white" role="img" aria-label="Done"><CheckIcon size={12} strokeWidth={3} /></span>
        : <Tick task={t} />}
      <div className="min-w-0 flex-1">
        <Link data-title to={`/tasks/${t.id}`} className={`block truncate font-bold hover:underline ${done ? 'text-mut line-through' : ''}`}>{t.title}</Link>
        {sub && <div className="truncate text-xs text-mut">{sub}</div>}
      </div>
      {overdue && <span className="pill-red">Overdue</span>}
      {done && t.xpReceived != null && <span className="text-[13px] font-bold text-grn-text">{fmtSigned(t.xpReceived)}</span>}
      {!done && t.priority === 'HIGH' && <span role="img" aria-label="High priority" title="High priority" className="text-org-text"><FlameIcon size={18} /></span>}
    </li>
  );
}

function TodayCard({ d, tz }: { d: DashboardDto; tz: string }) {
  const goalTitle = (t: TaskDto): string | null => {
    if (!t.goalId) return 'General';
    const g = d.goals.find((x) => x.id === t.goalId);
    return g ? (g.isSystem ? 'General' : g.title) : null;
  };
  const open = d.today.tasks.filter((t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED');
  const doneAll = [...d.today.completed].sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const doneShown = doneAll.slice(0, 3);
  const rows: { t: TaskDto; overdue: boolean }[] = [
    ...d.today.overdue.map((t) => ({ t, overdue: true })),
    ...open.map((t) => ({ t, overdue: false })),
    ...doneShown.map((t) => ({ t, overdue: false })),
  ];
  return (
    <section className="card" aria-labelledby="today-h">
      <CardTitle to="/tasks">{<span id="today-h">Today's tasks</span>}</CardTitle>
      {rows.length === 0 ? <p className="text-sm muted">Nothing due today.</p> : (
        <ul className="stagger">{rows.map(({ t, overdue }) => <TaskRow key={t.id} t={t} tz={tz} goalTitle={goalTitle(t)} overdue={overdue} />)}</ul>
      )}
      {doneAll.length > doneShown.length && (
        <Link to="/tasks?view=list&tab=done" className="mt-2 block text-[12.5px] font-semibold text-pri hover:underline">
          +{doneAll.length - doneShown.length} more done today · View all
        </Link>
      )}
    </section>
  );
}

function UpNextCard({ items, tz }: { items: DashboardDto['upNext']; tz: string }) {
  return (
    <section className="card" aria-labelledby="upnext-h">
      <CardTitle>{<span id="upnext-h">Up next</span>}</CardTitle>
      {items.length === 0 ? <p className="text-sm muted">No upcoming sessions or deadlines.</p> : (
        <ul>
          {items.map((i) => (
            <li key={`${i.kind}-${i.taskId}-${i.start}`} className="flex items-center gap-3 border-b border-[#f3f4f9] py-2.5 text-[13.5px] last:border-0">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: i.goalColor ?? DEFAULT_DOT }} aria-hidden="true" />
              <div className="min-w-0">
                <Link to={`/tasks/${i.taskId}`} className="block truncate font-bold hover:underline">{i.title}</Link>
                <div className="text-xs text-mut">
                  {dayLabel(i.start, tz)} · {i.kind === 'SESSION' && i.end ? `${timeLabel(i.start, tz)}–${timeLabel(i.end, tz)}` : `due ${timeLabel(i.start, tz)}`}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentXpCard({ items, tz }: { items: DashboardDto['reward']['recent']; tz: string }) {
  return (
    <section className="card" aria-labelledby="recent-h">
      <CardTitle to="/rewards#transactions">{<span id="recent-h">Recent XP</span>}</CardTitle>
      {items.length === 0 ? <p className="text-sm muted">No XP yet.</p> : (
        <ul>
          {items.slice(0, 5).map((tx) => {
            const s = xpSentence(tx);
            return (
              <li key={tx.id} className="flex items-center gap-3 border-b border-[#f3f4f9] py-2.5 text-[13.5px] last:border-0">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{s.text}</div>
                  <div className="text-xs text-mut">{dayLabel(tx.createdAt, tz)}</div>
                </div>
                <span className={`text-[13px] font-bold ${s.delta < 0 ? 'text-red-text' : 'text-grn-text'}`}>{fmtSigned(s.delta)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Pulsing placeholder with the same grid as the dashboard (no layout jump when data arrives). */
function DashboardSkeleton() {
  return (
    <LoadingBlock label="Loading dashboard…">
      <div className="mb-[18px] grid grid-cols-2 gap-[18px] xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[118px] rounded-card" />)}
      </div>
      <div className="mb-[18px] grid grid-cols-1 gap-[18px] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-cols-4">
        <Skeleton className="h-[290px] rounded-card xl:col-span-3" />
        <Skeleton className="h-[290px] rounded-card" />
      </div>
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-3 xl:grid-cols-4">
        <Skeleton className="h-56 rounded-card xl:col-span-2" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
      </div>
    </LoadingBlock>
  );
}

export function DashboardBody({ d, tz }: { d: DashboardDto; tz: string }) {
  return (
    <>
      <Stats d={d} />
      <div className="stagger mb-[18px] grid grid-cols-1 gap-[18px] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:grid-cols-4">
        <div className="min-w-0 xl:col-span-3 [&>*]:h-full"><XpChartCard today={d.today.date} /></div>
        <GoalsCard goals={d.goals} />
      </div>
      <div className="stagger grid grid-cols-1 gap-[18px] lg:grid-cols-[1.2fr_1fr_1fr] xl:grid-cols-4">
        <div className="min-w-0 xl:col-span-2 [&>*]:h-full"><TodayCard d={d} tz={tz} /></div>
        <UpNextCard items={d.upNext} tz={tz} />
        <RecentXpCard items={d.reward.recent} tz={tz} />
      </div>
    </>
  );
}

export function DashboardPage() {
  const tz = useTimezone();
  const [creating, setCreating] = useState(false);
  const q = useQuery({ queryKey: qk.dashboard, queryFn: api.dashboard });
  return (
    <div>
      <div className="mb-[22px] flex items-start justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight">{greeting()} <span aria-hidden="true">👋</span></h1>
          <p className="mt-1 text-[13.5px] text-mut">Here's your day at a glance</p>
        </div>
        <button className="btn-primary" onClick={() => setCreating(true)}>+ New task</button>
      </div>
      <CalendarErrorBanner />
      {q.isPending ? <DashboardSkeleton />
        : q.isError ? <ErrorCard card error={q.error} onRetry={() => void q.refetch()} title="Could not load the dashboard" />
          : <DashboardBody d={q.data} tz={tz} />}
      {creating && (
        <Modal title="New task" onClose={() => setCreating(false)} width="max-w-3xl">
          <TaskForm onCancel={() => setCreating(false)} onDone={() => setCreating(false)} />
        </Modal>
      )}
    </div>
  );
}
