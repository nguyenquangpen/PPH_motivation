import { CloseIcon } from './icons';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { DEFAULT_SETTINGS, Weekday, type CalendarStatus, type TimeWindow, type WorkingHours } from '@pph/shared';
import { api } from '../api/endpoints';
import { qk, useInvalidate, useSettings, useTimezone } from '../api/queries';
import { errorMessage, isNotFound } from '../api/client';
import { Badge, Empty, ErrorText, useToast } from './ui';
import { fmtDateTimeEn as fmtDateTime } from '../lib/format';

const STATUS_BADGE: Record<CalendarStatus, { label: string; color: string }> = {
  NOT_CONNECTED: { label: 'Not connected', color: 'gray' },
  ACTIVE: { label: 'Active', color: 'green' },
  ERROR: { label: 'Error', color: 'red' },
};

// ================= Google Calendar =================
function OauthClientForm({ q, onSaved }: { q: UseQueryResult<{ clientId: string | null; hasSecret: boolean }>; onSaved: () => void }) {
  const toast = useToast();
  const inv = useInvalidate();
  const [clientId, setClientId] = useState('');
  const [secret, setSecret] = useState('');
  useEffect(() => { if (q.data?.clientId) setClientId(q.data.clientId); }, [q.data?.clientId]);
  const save = useMutation({
    mutationFn: () => api.putOauthClient({ clientId: clientId.trim(), clientSecret: secret.trim() }),
    onSuccess: () => { setSecret(''); toast('OAuth client saved'); onSaved(); return inv(['calendar']); },
  });
  return (
    <div className="rounded-ctl bg-surface/60 p-3">
      <h3 className="mb-1 font-semibold">OAuth client</h3>
      <ol className="mb-2 list-decimal pl-5 text-xs muted">
        <li>Open the Google Cloud Console and create a new project.</li>
        <li>APIs &amp; Services → Library → enable <strong>Google Calendar API</strong>.</li>
        <li>OAuth consent screen: choose <strong>External</strong>, fill in the details, then switch to <strong>In production</strong>.</li>
        <li>Credentials → Create credentials → <strong>OAuth client ID</strong>, type <strong>Desktop app</strong>.</li>
        <li>Paste the Client ID and Client Secret here, click Save, then click Connect.</li>
      </ol>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1"><span className="text-sm">Client ID</span>
          <input value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label="Client ID" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Client Secret {q.data?.hasSecret && <span className="text-xs muted">(saved — enter to replace)</span>}</span>
          <input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} aria-label="Client Secret" />
        </label>
      </div>
      <div className="mt-2"><ErrorText error={save.error} /></div>
      <div className="mt-2 flex justify-end">
        <button className="btn-primary btn-sm" disabled={!clientId.trim() || !secret.trim() || save.isPending} onClick={() => save.mutate()}>Save</button>
      </div>
    </div>
  );
}

export function CalendarSection() {
  const tz = useTimezone();
  const toast = useToast();
  const inv = useInvalidate();
  const [polling, setPolling] = useState(false);
  const pollFrom = useRef<CalendarStatus | null>(null);
  const q = useQuery({
    queryKey: [...qk.calendar, 'status'], queryFn: api.calendarStatus, retry: false,
    refetchInterval: polling ? 2000 : false,
  });
  const st = q.data;
  const oauth = useQuery({ queryKey: [...qk.calendar, 'oauth-client'], queryFn: api.getOauthClient, retry: false });
  const [editOauth, setEditOauth] = useState(false);
  const oauthConfigured = !!oauth.data?.clientId && !!oauth.data?.hasSecret;
  useEffect(() => {
    if (!polling || !st) return;
    if (st.connectError && !st.connecting) {
      setPolling(false);
      toast(`Connection failed: ${st.connectError}`, 'error');
      return;
    }
    if (st.status === 'ACTIVE' || (st.status === 'ERROR' && pollFrom.current !== 'ERROR')) {
      setPolling(false);
      toast(st.status === 'ACTIVE' ? 'Google Calendar connected' : `Connection failed: ${st.error ?? ''}`, st.status === 'ACTIVE' ? 'ok' : 'error');
      void inv(['calendar']);
    }
  }, [polling, st, toast, inv]);
  useEffect(() => {
    if (!polling) return;
    const t = setTimeout(() => setPolling(false), 5 * 60_000);
    return () => clearTimeout(t);
  }, [polling]);

  const onError = (e: unknown) => toast(errorMessage(e), 'error');
  const connect = useMutation({
    mutationFn: api.calendarConnect,
    onSuccess: (r) => { pollFrom.current = st?.status ?? null; window.open(r.authUrl, '_blank'); setPolling(true); },
    onError,
  });
  const disconnect = useMutation({
    mutationFn: api.calendarDisconnect,
    onSuccess: () => { toast('Disconnected'); return inv(['calendar']); }, onError,
  });
  const sync = useMutation({
    mutationFn: async () => {
      const r = await api.calendarSync();
      return { pulled: r?.pulled ?? false, status: await api.calendarStatus() };
    },
    onSuccess: async ({ pulled, status }) => {
      await inv(['calendar', 'sessions', 'warnings', 'tasks', 'task', 'dashboard']);
      if (status.status === 'ERROR') toast(`Sync failed: ${status.error ?? 'unknown cause'}`, 'error');
      else if (pulled) toast('Sync complete');
      else toast('Synced less than a minute ago — data is up to date');
    },
    onError,
  });

  return (
    <section className="card" id="calendar">
      <h2 className="card-title">Google Calendar</h2>
      {q.isError && !isNotFound(q.error) && <ErrorText error={q.error} />}
      {q.isError && isNotFound(q.error) && <Empty>Google Calendar is not available yet.</Empty>}
      {st && (
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
          <Badge color={STATUS_BADGE[st.status]?.color}>{STATUS_BADGE[st.status]?.label ?? st.status}</Badge>
          {st.accountEmail && <span>{st.accountEmail}</span>}
          <span className="muted">Last synced: {fmtDateTime(st.lastSuccessAt, tz)}</span>
          {st.pendingChanges > 0 && <span className="muted">Pending push: {st.pendingChanges}</span>}
          {polling && <span className="muted">Waiting for confirmation in the browser…</span>}
          <div className="ml-auto flex gap-2">
            {st.status !== 'ACTIVE' && <button className="btn-primary btn-sm" disabled={connect.isPending || polling} onClick={() => connect.mutate()}>Connect</button>}
            {st.status !== 'NOT_CONNECTED' && (
              <>
                <button className="btn-ghost btn-sm" disabled={sync.isPending} onClick={() => sync.mutate()}>{sync.isPending ? 'Syncing…' : 'Sync now'}</button>
                <button className="btn-ghost btn-sm text-red-text" disabled={disconnect.isPending} onClick={() => window.confirm('Disconnect Google Calendar?') && disconnect.mutate()}>Disconnect</button>
              </>
            )}
          </div>
        </div>
      )}
      {st?.status === 'ERROR' && st.error && <p className="mb-3 text-sm text-red-text">{st.error}</p>}
      {(!oauthConfigured || editOauth) && !oauth.isPending ? (
        <OauthClientForm q={oauth} onSaved={() => setEditOauth(false)} />
      ) : oauthConfigured ? (
        <p className="text-sm muted">
          OAuth client configured.{' '}
          <button type="button" className="link" onClick={() => setEditOauth(true)}>Change OAuth client</button>
        </p>
      ) : null}
    </section>
  );
}

// ================= Working hours =================
const WEEKDAY_LABEL: Record<Weekday, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};

const TIME_24H = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/;

/** 24-hour "HH:mm" text field (a native time input shows 12h in some browsers); only valid values are passed up. */
function TimeField({ value, label, onValid }: { value: string; label: string; onValid: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const bad = !TIME_24H.test(draft);
  return (
    <input
      type="text" inputMode="numeric" maxLength={5} placeholder="HH:mm" className="w-20 text-center tabular-nums"
      value={draft} aria-label={label} aria-invalid={bad || undefined} title="24-hour time, e.g. 09:00"
      onChange={(e) => { setDraft(e.target.value); if (TIME_24H.test(e.target.value)) onValid(e.target.value); }}
      onBlur={() => bad && setDraft(value)}
    />
  );
}

export function WorkingHoursEditor({ initial }: { initial: WorkingHours }) {
  const toast = useToast();
  const inv = useInvalidate();
  const [wh, setWh] = useState<WorkingHours>(initial);
  useEffect(() => setWh(initial), [initial]);
  const save = useMutation({
    mutationFn: () => api.putWorkingHours(wh),
    onSuccess: () => { toast('Working hours saved'); return inv(['settings', 'warnings']); },
  });
  const setDay = (d: Weekday, f: (ws: TimeWindow[]) => TimeWindow[]) => setWh((w) => ({ ...w, [d]: f(w[d] ?? []) }));
  return (
    <section className="card" id="working-hours">
      <h2 className="card-title">Working hours</h2>
      <div className="flex flex-col gap-2">
        {Weekday.map((d) => (
          <div key={d} className="flex flex-wrap items-center gap-2" data-testid={`wh-${d}`}>
            <span className="w-24 text-sm font-medium">{WEEKDAY_LABEL[d]}</span>
            {(wh[d] ?? []).length === 0 && <span className="text-xs muted">Off</span>}
            {(wh[d] ?? []).map((w, i) => (
              <span key={i} className="flex items-center gap-1">
                <TimeField
                  value={w.start} label={`${WEEKDAY_LABEL[d]} start ${i + 1}`}
                  onValid={(v) => setDay(d, (ws) => ws.map((x, j) => (j === i ? { ...x, start: v } : x)))}
                />
                –
                <TimeField
                  value={w.end} label={`${WEEKDAY_LABEL[d]} end ${i + 1}`}
                  onValid={(v) => setDay(d, (ws) => ws.map((x, j) => (j === i ? { ...x, end: v } : x)))}
                />
                <button className="btn-ghost btn-sm" aria-label={`Remove ${WEEKDAY_LABEL[d]} slot ${i + 1}`} onClick={() => setDay(d, (ws) => ws.filter((_, j) => j !== i))}><CloseIcon size={14} /></button>
              </span>
            ))}
            <button
              className="btn-ghost btn-sm" aria-label={`Add ${WEEKDAY_LABEL[d]} slot`}
              onClick={() => setDay(d, (ws) => [...ws, { start: '08:00', end: '12:00' }])}
            >
              + Slot
            </button>
          </div>
        ))}
      </div>
      <div className="mt-2"><ErrorText error={save.error} /></div>
      <div className="mt-2 flex justify-end">
        <button className="btn-primary btn-sm" disabled={save.isPending} onClick={() => save.mutate()}>Save working hours</button>
      </div>
    </section>
  );
}

export function WorkingHoursSection() {
  const { settings } = useSettings();
  const q = useQuery({ queryKey: [...qk.settings, 'working-hours'], queryFn: api.getWorkingHours, retry: false });
  const initial = q.data ?? settings.workingHours ?? DEFAULT_SETTINGS.workingHours;
  if (q.isPending) return <section className="card"><h2 className="card-title">Working hours</h2><p className="text-sm muted">Loading…</p></section>;
  return <WorkingHoursEditor initial={initial} />;
}
