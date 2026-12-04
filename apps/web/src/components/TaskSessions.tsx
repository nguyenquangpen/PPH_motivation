import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { CalendarSyncState, ExternalEventDto, SessionDto, SuggestionOptionDto, TaskWarningDto } from '@pph/shared';
import { api } from '../api/endpoints';
import { qk, SESSION_CHANGE, useInvalidate, useTimezone } from '../api/queries';
import { errorMessage, isApiError, isNotFound } from '../api/client';
import { Badge, Empty, ErrorText, Modal, QueryView, useToast } from './ui';
import { fmtDateTime, isoToLocalInput, localInputToIso } from '../lib/format';
import { DateTimePicker } from './DateTimePicker';
import { DateTime } from 'luxon';

const LOCAL_FMT = "yyyy-MM-dd'T'HH:mm";

export const SYNC_BADGE: Record<CalendarSyncState, { label: string; color: string }> = {
  NONE: { label: 'Not synced', color: 'gray' },
  PENDING: { label: 'Pending', color: 'amber' },
  SYNCED: { label: 'Synced', color: 'green' },
  ERROR: { label: 'Error', color: 'red' },
  DETACHED: { label: 'Detached', color: 'gray' },
  INACTIVE: { label: 'Inactive', color: 'gray' },
};

export const WARNING_KIND_LABEL: Record<TaskWarningDto['kind'], string> = {
  INSUFFICIENT: 'Not enough time',
  BIG_TASK_UNDER_SCHEDULED: 'Big task not fully scheduled',
};

function SessionForm({ taskId, s, onDone }: { taskId: string; s?: SessionDto; onDone: () => void }) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const [start, setStart] = useState(isoToLocalInput(s?.start, tz));
  const [end, setEnd] = useState(isoToLocalInput(s?.end, tz));
  // Changing the start keeps the session length (default 60 min), so the end never needs manual fixing.
  const changeStart = (v: string) => {
    const a = DateTime.fromFormat(start, LOCAL_FMT);
    const b = DateTime.fromFormat(end, LOCAL_FMT);
    const keep = a.isValid && b.isValid && b > a ? b.diff(a, 'minutes').minutes : 60;
    const ns = DateTime.fromFormat(v, LOCAL_FMT);
    setStart(v);
    if (ns.isValid) setEnd(ns.plus({ minutes: keep }).toFormat(LOCAL_FMT));
  };
  const m = useMutation({
    mutationFn: () => {
      const b = { start: localInputToIso(start, tz) ?? '', end: localInputToIso(end, tz) ?? '' };
      return s ? api.updateSession(s.id, b) : api.createSession(taskId, b);
    },
    onSuccess: async () => { toast(s ? 'Session updated' : 'Session added'); await inv(SESSION_CHANGE); onDone(); },
  });
  return (
    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1"><span className="text-xs muted">Start ({tz})</span>
          <DateTimePicker label="Start" value={start} onChange={changeStart} />
        </div>
        <div className="flex flex-col gap-1"><span className="text-xs muted">End</span>
          <DateTimePicker label="End" value={end} onChange={setEnd} />
        </div>
        <button className="btn-primary btn-sm" disabled={!start || !end || m.isPending}>{s ? 'Save' : 'Add session'}</button>
        <button type="button" className="btn-ghost btn-sm" onClick={onDone}>Cancel</button>
      </div>
      <ErrorText error={m.error} />
    </form>
  );
}

export function SuggestionsDialog({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const q = useQuery({ queryKey: [...qk.sessions, 'suggestions', taskId], queryFn: () => api.suggestions(taskId), staleTime: 0 });
  const apply = useMutation({
    mutationFn: (o: SuggestionOptionDto) => api.applySuggestion(taskId, o.sessions),
    onSuccess: async () => { toast('Scheduled from the suggestion'); await inv(SESSION_CHANGE); onClose(); },
  });
  const conflict = isApiError(apply.error) && apply.error.status === 409;
  return (
    <Modal title="Schedule suggestions" onClose={onClose} width="max-w-2xl">
      <QueryView q={q} unavailable="Schedule suggestions are not available yet.">
        {(d) => (
          <div className="flex flex-col gap-3">
            <p className="text-sm">Still to schedule: <strong>{d.remainingMinutes} min</strong> · before {fmtDateTime(d.windowEnd, tz)}</p>
            {d.message && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">{d.message}</p>}
            {!d.calendarDataAvailable && !d.message && <p className="text-xs muted">No Google Calendar data yet. Suggestions use working hours only.</p>}
            {d.options.length === 0 ? <Empty>No options available.</Empty> : (
              <ul className="flex flex-col gap-2">
                {d.options.slice(0, 3).map((o) => (
                  <li key={o.index} className="rounded-md border border-slate-200 p-3 dark:border-slate-700" data-testid="suggestion-option">
                    <div className="mb-1 flex items-center gap-2">
                      <strong>Option {o.index}</strong>
                      <Badge color="blue">{o.kind === 'CONTIGUOUS' ? 'One block' : 'Split up'}</Badge>
                      <span className="text-sm">{o.totalMinutes} min</span>
                      {!o.complete && <Badge color="amber">Not enough</Badge>}
                      <button className="btn-primary btn-sm ml-auto" disabled={apply.isPending} onClick={() => apply.mutate(o)}>Choose</button>
                    </div>
                    <ul className="text-sm muted">
                      {o.sessions.map((s, i) => <li key={i}>{fmtDateTime(s.start, tz)} – {fmtDateTime(s.end, tz).slice(-5)}</li>)}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
            {conflict ? (
              <div role="alert" className="flex items-center gap-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                The calendar changed. Reload the suggestions.
                <button className="btn-ghost btn-sm ml-auto" onClick={() => { apply.reset(); void q.refetch(); }}>Reload</button>
              </div>
            ) : <ErrorText error={apply.error} />}
          </div>
        )}
      </QueryView>
    </Modal>
  );
}

const DAY_MS = 86_400_000;

/** F-34: pick an existing Event (primary calendar, next 30 days) as a session of the Task. */
export function LinkEventDialog({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const [range] = useState(() => {
    const now = Date.now();
    return { from: new Date(now).toISOString(), to: new Date(now + 30 * DAY_MS).toISOString() };
  });
  const q = useQuery({ queryKey: [...qk.calendar, 'events', range.from], queryFn: () => api.calendarEvents(range.from, range.to), staleTime: 0 });
  const link = useMutation({
    mutationFn: (e: ExternalEventDto) => api.linkEvent(taskId, e.eventId),
    onSuccess: async () => { toast('Event linked'); await inv(SESSION_CHANGE); onClose(); },
  });
  return (
    <Modal title="Link an existing event" onClose={onClose} width="max-w-xl">
      <p className="mb-2 text-xs muted">Events on your primary calendar in the next 30 days. The title and description stay as they are in Google; the session time follows Google.</p>
      <QueryView q={q} unavailable="Linking events is not available yet.">
        {(list) => list.length === 0 ? <Empty>No events in the next 30 days.</Empty> : (
          <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto">
            {list.map((e) => (
              <li key={e.eventId} data-testid="link-event-option"
                className="flex items-center gap-2 rounded-md border border-slate-200 p-2 dark:border-slate-700">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{e.title || '(No title)'}</div>
                  <div className="text-xs muted">{fmtDateTime(e.start, tz)} – {fmtDateTime(e.end, tz).slice(-5)}</div>
                </div>
                <button className="btn-primary btn-sm" disabled={link.isPending} onClick={() => link.mutate(e)}>Choose</button>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      <ErrorText error={link.error} />
    </Modal>
  );
}

export function AcceptButton({ kind, refId }: { kind: 'TASK' | 'DAY'; refId: string }) {
  const inv = useInvalidate();
  const toast = useToast();
  const m = useMutation({
    mutationFn: () => api.acceptWarning(kind, refId),
    onSuccess: () => { toast('Schedule accepted'); return inv(['warnings', 'dashboard']); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return <button className="btn-ghost btn-sm" disabled={m.isPending} onClick={() => m.mutate()}>Accept this schedule</button>;
}

export function useScheduleWarnings() {
  return useQuery({ queryKey: qk.warnings, queryFn: api.warnings, retry: false });
}

export function TaskSessions({ taskId, estimated, locked }: { taskId: string; estimated: number; locked: boolean }) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [suggest, setSuggest] = useState(false);
  const [linking, setLinking] = useState(false);
  const cal = useQuery({ queryKey: [...qk.calendar, 'status'], queryFn: api.calendarStatus, retry: false });
  const calActive = cal.data?.status === 'ACTIVE';
  const q = useQuery({ queryKey: [...qk.sessions, taskId], queryFn: () => api.listSessions(taskId) });
  const w = useScheduleWarnings();
  const del = useMutation({
    mutationFn: api.deleteSession,
    onSuccess: () => { toast('Session deleted'); return inv(SESSION_CHANGE); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const sessions = q.data ?? [];
  const scheduled = sessions.reduce((a, s) => a + (s.minutes ?? 0), 0);
  const warnings = (w.data?.tasks ?? []).filter((x) => x.taskId === taskId && !x.accepted);

  return (
    <section className="card" id="sessions">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="card-title mb-0">Sessions</h2>
        <span className="text-sm muted">Estimate {estimated} · Scheduled {scheduled} min</span>
        {!locked && (
          <div className="ml-auto flex gap-2">
            {calActive && <button className="btn-ghost btn-sm" onClick={() => setLinking(true)}>Link existing event</button>}
            <button className="btn-ghost btn-sm" onClick={() => setSuggest(true)}>Suggest times</button>
            <button className="btn-primary btn-sm" onClick={() => { setAdding(true); setEditId(null); }}>+ Add session</button>
          </div>
        )}
      </div>
      {warnings.map((x) => (
        <div key={x.kind} className="mb-2 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/40">
          <Badge color="amber">{WARNING_KIND_LABEL[x.kind] ?? x.kind}</Badge>
          <span>Missing {x.missingMinutes} min (scheduled {x.scheduledMinutes}/{x.estimatedMinutes})</span>
          <span className="ml-auto"><AcceptButton kind="TASK" refId={x.taskId} /></span>
        </div>
      ))}
      {locked && <p className="mb-2 text-xs muted">This task is finished, so its sessions can no longer be changed.</p>}
      {adding && !locked && <div className="mb-2"><SessionForm taskId={taskId} onDone={() => setAdding(false)} /></div>}
      <QueryView q={q} unavailable="Sessions are not available yet.">
        {(list) => list.length === 0 ? <Empty>No sessions yet.</Empty> : (
          <table className="tbl">
            <colgroup><col /><col className="w-20" /><col className="w-32" /><col className="w-36" /></colgroup>
            <thead><tr><th>Time</th><th>Min</th><th>Google Calendar</th><th></th></tr></thead>
            <tbody>
              {list.map((s) => editId === s.id ? (
                <tr key={s.id}><td colSpan={4}><SessionForm taskId={taskId} s={s} onDone={() => setEditId(null)} /></td></tr>
              ) : (
                <tr key={s.id}>
                  <td>{fmtDateTime(s.start, tz)} – {fmtDateTime(s.end, tz)}{s.source === 'LINKED' && <span className="ml-2"><Badge color="blue" title="An existing Google Calendar event; the Hub does not edit its title or description">Your event</Badge></span>}</td>
                  <td className="tabular-nums">{s.minutes}</td>
                  <td><Badge color={SYNC_BADGE[s.calendar]?.color}>{SYNC_BADGE[s.calendar]?.label ?? s.calendar}</Badge></td>
                  <td className="text-right">
                    {!locked && (
                      <>
                        {s.source !== 'LINKED' && <button className="btn-ghost btn-sm mr-1" onClick={() => { setEditId(s.id); setAdding(false); }}>Edit</button>}
                        <button className="btn-ghost btn-sm text-rose-600" disabled={del.isPending} onClick={() => window.confirm(s.source === 'LINKED' ? 'This only removes the link; the event in Google is kept.' : 'Delete this session?') && del.mutate(s.id)}>Delete</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </QueryView>
      {w.isError && !isNotFound(w.error) && <ErrorText error={w.error} />}
      {linking && <LinkEventDialog taskId={taskId} onClose={() => setLinking(false)} />}
      {suggest && <SuggestionsDialog taskId={taskId} onClose={() => setSuggest(false)} />}
    </section>
  );
}
