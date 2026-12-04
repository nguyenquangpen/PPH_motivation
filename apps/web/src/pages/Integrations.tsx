import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { IntegrationAppDto, IntegrationAppStatus, IntegrationEventDto, IntegrationEventStatus, RuleDto } from '@pph/shared';
import { api, type IntegrationEventFilters, type RuleInput } from '../api/endpoints';
import { qk, useGoals, useInvalidate, useTimezone, XP_CHANGE } from '../api/queries';
import { errorMessage } from '../api/client';
import { Badge, Empty, ErrorText, Field, Modal, Pagination, QueryView, useToast } from '../components/ui';
import { endOfDayIso, fmtDateTimeEn as fmtDateTime, startOfDayIso } from '../lib/format';

const APP_STATUS: Record<IntegrationAppStatus, { label: string; color: string }> = {
  ACTIVE: { label: 'Active', color: 'green' },
  INACTIVE: { label: 'Inactive', color: 'amber' },
  NO_DATA: { label: 'No data', color: 'gray' },
};
const EVENT_STATUS: Record<IntegrationEventStatus, { label: string; color: string }> = {
  RECEIVED: { label: 'Received', color: 'blue' },
  PROCESSED: { label: 'Processed', color: 'green' },
  IGNORED: { label: 'Ignored', color: 'gray' },
  FAILED: { label: 'Failed', color: 'red' },
};
const EVENT_TYPES = ['vocabulary.learned', 'lesson.completed', 'learning.session.completed'];
/** Fixed (hidden) session length used when an event carries no duration. */
const DEFAULT_DURATION_MINUTES = 20;

type RuleUnit = { mode: 'PER_UNIT'; field: 'count' | 'duration_minutes'; unit: string } | { mode: 'FIXED'; unit: string };
/** The event type decides how a rule counts: per word, per minute, or a fixed value per event. */
export function unitFor(eventType: string): RuleUnit {
  switch (eventType.trim()) {
    case 'vocabulary.learned': return { mode: 'PER_UNIT', field: 'count', unit: 'word' };
    case 'learning.session.completed': return { mode: 'PER_UNIT', field: 'duration_minutes', unit: 'minute' };
    case 'lesson.completed': return { mode: 'FIXED', unit: 'lesson' };
    default: return { mode: 'FIXED', unit: 'event' };
  }
}

/** "When app X sends Y, each <unit> = N contribution to goal Z" */
export function RuleSentence({ r }: { r: Pick<RuleDto, 'appName' | 'eventType' | 'goalTitle' | 'mode' | 'factor' | 'fixed'> }) {
  const u = unitFor(r.eventType);
  const x = r.mode === 'PER_UNIT' ? r.factor ?? 1 : r.fixed ?? 0;
  return (
    <>When app <strong>{r.appName}</strong> sends <strong className="font-mono text-xs">{r.eventType}</strong>, each <strong>{u.unit}</strong> = <strong>{x}</strong> contribution to goal <strong>{r.goalTitle}</strong></>
  );
}

const useApps = () => useQuery({ queryKey: [...qk.integrations, 'apps'], queryFn: api.listApps });

// ================= Key created dialog =================
export function KeyCreatedDialog({ keyValue, onClose }: { keyValue: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(keyValue); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <Modal title="New key" onClose={onClose}>
      <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
        The key is shown only once. Copy and save it now.
      </p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded bg-slate-100 px-2 py-1.5 text-sm dark:bg-slate-800" data-testid="created-key">{keyValue}</code>
        <button className="btn-primary btn-sm" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <div className="mt-3 flex justify-end"><button className="btn-ghost btn-sm" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

// ================= Apps =================
function AppCard({ app }: { app: IntegrationAppDto }) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const [keyName, setKeyName] = useState('');
  const [created, setCreated] = useState<string | null>(null);
  const onError = (e: unknown) => toast(errorMessage(e), 'error');
  const refresh = () => inv(['integrations']);
  const del = useMutation({ mutationFn: () => api.deleteApp(app.id), onSuccess: () => { toast('App deleted'); return refresh(); }, onError });
  const createKey = useMutation({
    mutationFn: () => api.createKey(app.id, keyName.trim()),
    onSuccess: (k) => { setKeyName(''); setCreated(k.key); return refresh(); }, onError,
  });
  const revoke = useMutation({ mutationFn: api.revokeKey, onSuccess: () => { toast('Key revoked'); return refresh(); }, onError });
  const st = APP_STATUS[app.status] ?? { label: app.status, color: 'gray' };
  return (
    <li className="rounded-md border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{app.name}</strong>
        <code className="text-xs muted">{app.appId}</code>
        <Badge color={st.color}>{st.label}</Badge>
        <button className="btn-ghost btn-sm ml-auto text-rose-600" onClick={() => window.confirm(`Delete app “${app.name}”?`) && del.mutate()}>Delete</button>
      </div>
      <div className="mt-1 flex flex-wrap gap-4 text-xs muted">
        <span>Last activity: {fmtDateTime(app.lastActivityAt, tz)}</span>
        <span>Heartbeat: {fmtDateTime(app.lastHeartbeatAt, tz)}</span>
        <span>Events: {app.eventCount}</span>
        <span className={app.failedCount > 0 ? 'text-rose-600 dark:text-rose-400' : ''}>Failed: {app.failedCount}</span>
      </div>
      <table className="tbl mt-2">
        <colgroup><col /><col className="w-24" /><col className="w-36" /><col className="w-36" /><col className="w-24" /></colgroup>
        <thead><tr><th>Key</th><th>Ends in</th><th>Created</th><th>Revoked</th><th></th></tr></thead>
        <tbody>
          {(app.keys ?? []).length === 0 && <tr><td colSpan={5} className="muted">No keys yet.</td></tr>}
          {(app.keys ?? []).map((k) => (
            <tr key={k.id} className={k.revokedAt ? 'opacity-60' : ''}>
              <td>{k.name}</td>
              <td className="font-mono text-xs">••••{k.last4}</td>
              <td className="text-xs">{fmtDateTime(k.createdAt, tz)}</td>
              <td className="text-xs">{k.revokedAt ? fmtDateTime(k.revokedAt, tz) : '—'}</td>
              <td className="text-right">
                {!k.revokedAt && <button className="btn-ghost btn-sm text-rose-600" onClick={() => window.confirm(`Revoke key “${k.name}”?`) && revoke.mutate(k.id)}>Revoke</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="mt-2 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (keyName.trim()) createKey.mutate(); }}>
        <input className="w-60" placeholder="Key name" maxLength={50} value={keyName} onChange={(e) => setKeyName(e.target.value)} aria-label={`Key name ${app.name}`} />
        <button className="btn-ghost btn-sm" disabled={!keyName.trim() || createKey.isPending}>Create key</button>
      </form>
      {created && <KeyCreatedDialog keyValue={created} onClose={() => setCreated(null)} />}
    </li>
  );
}

function AppsSection() {
  const q = useApps();
  const inv = useInvalidate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [appId, setAppId] = useState('');
  const add = useMutation({
    mutationFn: () => api.createApp({ name: name.trim(), appId: appId.trim() }),
    onSuccess: () => { setName(''); setAppId(''); toast('App registered'); return inv(['integrations']); },
  });
  return (
    <section className="card">
      <h2 className="card-title">Registered apps</h2>
      <QueryView q={q} unavailable="Integrations are not available yet.">
        {(apps) => apps.length === 0 ? <Empty>No apps yet.</Empty> : (
          <ul className="flex flex-col gap-3">{apps.map((a) => <AppCard key={a.id} app={a} />)}</ul>
        )}
      </QueryView>
      <form className="mt-3 flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
        <Field label="App name"><input className="w-56" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="app_id" hint="a-z, 0-9, hyphens, 3–50 characters">
          <input className="w-56" value={appId} pattern="[a-z0-9\-]{3,50}" onChange={(e) => setAppId(e.target.value)} />
        </Field>
        <button className="btn-primary mt-6" disabled={!name.trim() || !appId.trim() || add.isPending}>Register app</button>
      </form>
      <ErrorText error={add.error} />
    </section>
  );
}

// ================= Rules =================
type RuleDraft = { appRef: string; eventType: string; goalId: string; amount: string; enabled: boolean };
const emptyDraft = (): RuleDraft => ({ appRef: '', eventType: '', goalId: '', amount: '1', enabled: true });
const toDraft = (r: RuleDto): RuleDraft => ({
  appRef: r.appRef, eventType: r.eventType, goalId: r.goalId,
  amount: String(r.mode === 'PER_UNIT' ? r.factor ?? 1 : r.fixed ?? 0), enabled: r.enabled,
});

export function RuleForm({ rule, onDone }: { rule?: RuleDto; onDone: () => void }) {
  const apps = useApps();
  const goals = useGoals();
  const inv = useInvalidate();
  const toast = useToast();
  const [d, setD] = useState<RuleDraft>(rule ? toDraft(rule) : emptyDraft());
  const set = (p: Partial<RuleDraft>) => setD((x) => ({ ...x, ...p }));
  const u = unitFor(d.eventType);
  const save = useMutation({
    mutationFn: () => {
      const x = Number(d.amount);
      const b: RuleInput = {
        appRef: d.appRef, eventType: d.eventType.trim(), goalId: d.goalId, mode: u.mode,
        field: u.mode === 'PER_UNIT' ? u.field : null, factor: u.mode === 'PER_UNIT' ? x : null,
        fixed: u.mode === 'FIXED' ? x : null, defaultDurationMinutes: DEFAULT_DURATION_MINUTES, enabled: d.enabled,
      };
      return rule ? api.updateRule(rule.id, b) : api.createRule(b);
    },
    onSuccess: async () => { toast(rule ? 'Rule saved' : 'Rule added'); await inv(['integrations']); onDone(); },
  });
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-2 leading-9">
        <span>When app</span>
        <select className="w-48" value={d.appRef} onChange={(e) => set({ appRef: e.target.value })} required aria-label="App">
          <option value="">— Choose app —</option>
          {(apps.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <span>sends</span>
        <input className="w-60" list="event-types" value={d.eventType} onChange={(e) => set({ eventType: e.target.value })} required aria-label="Event type" placeholder="vocabulary.learned" />
        <span>, each <strong>{u.unit}</strong> =</span>
        <input
          className="w-24" type="number" min={u.mode === 'PER_UNIT' ? 0.01 : 0} step={u.mode === 'PER_UNIT' ? 'any' : 1}
          value={d.amount} onChange={(e) => set({ amount: e.target.value })} required aria-label="Contribution amount"
        />
        <span>contribution to goal</span>
        <select className="w-56" value={d.goalId} onChange={(e) => set({ goalId: e.target.value })} required aria-label="Goal">
          <option value="">— Choose goal —</option>
          {(goals.data ?? []).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
      </p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={d.enabled} onChange={(e) => set({ enabled: e.target.checked })} />Enabled</label>
      <datalist id="event-types">{EVENT_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
      <ErrorText error={save.error} />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost btn-sm" onClick={onDone}>Cancel</button>
        <button className="btn-primary btn-sm" disabled={save.isPending}>Save</button>
      </div>
    </form>
  );
}

function RulesSection() {
  const q = useQuery({ queryKey: [...qk.integrations, 'rules'], queryFn: api.listRules });
  const inv = useInvalidate();
  const toast = useToast();
  const [edit, setEdit] = useState<RuleDto | 'new' | null>(null);
  const del = useMutation({
    mutationFn: api.deleteRule,
    onSuccess: () => { toast('Rule deleted'); return inv(['integrations']); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <section className="card">
      <div className="mb-2 flex items-center">
        <h2 className="card-title mb-0">Conversion rules</h2>
        <button className="btn-primary btn-sm ml-auto" onClick={() => setEdit('new')}>+ Add rule</button>
      </div>
      <QueryView q={q} unavailable="Rules are not available yet.">
        {(rules) => rules.length === 0 ? <Empty>No rules yet.</Empty> : (
          <table className="tbl">
            <colgroup><col /><col className="w-20" /><col className="w-32" /></colgroup>
            <thead><tr><th>Rule</th><th>Enabled</th><th></th></tr></thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="text-sm" data-testid="rule-sentence"><RuleSentence r={r} /></td>
                  <td>{r.enabled ? <Badge color="green">On</Badge> : <Badge>Off</Badge>}</td>
                  <td className="text-right">
                    <button className="btn-ghost btn-sm mr-1" onClick={() => setEdit(r)}>Edit</button>
                    <button className="btn-ghost btn-sm text-rose-600" onClick={() => window.confirm('Delete this rule?') && del.mutate(r.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </QueryView>
      {edit && (
        <Modal title={edit === 'new' ? 'Add rule' : 'Edit rule'} onClose={() => setEdit(null)} width="max-w-3xl">
          <RuleForm rule={edit === 'new' ? undefined : edit} onDone={() => setEdit(null)} />
        </Modal>
      )}
    </section>
  );
}

// ================= Events =================
function EventDrawer({ e, onClose }: { e: IntegrationEventDto; onClose: () => void }) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const retry = useMutation({
    mutationFn: () => api.retryEvent(e.eventId),
    onSuccess: async () => { toast('Event retried'); await inv(['integrations', ...XP_CHANGE, 'goals', 'goal', 'streak']); onClose(); },
  });
  const st = EVENT_STATUS[e.status] ?? { label: e.status, color: 'gray' };
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onMouseDown={onClose}>
      <aside role="dialog" aria-label="Event details" className="h-full w-[28rem] max-w-full overflow-y-auto bg-white p-4 shadow-xl dark:bg-slate-900" onMouseDown={(x) => x.stopPropagation()}>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-lg font-semibold">Event details</h2>
          <Badge color={st.color}>{st.label}</Badge>
          <button className="btn-ghost btn-sm ml-auto" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="muted">event_id</dt><dd className="break-all font-mono text-xs">{e.eventId}</dd>
          <dt className="muted">App</dt><dd>{e.appName}</dd>
          <dt className="muted">Type</dt><dd className="font-mono text-xs">{e.eventType}</dd>
          <dt className="muted">Occurred</dt><dd>{fmtDateTime(e.occurredAt, tz)}</dd>
          <dt className="muted">Received</dt><dd>{fmtDateTime(e.receivedAt, tz)}</dd>
          {e.status === 'PROCESSED' ? (
            <>
              <dt className="muted">Contribution</dt><dd>{e.contribution ?? '—'}</dd>
              <dt className="muted">XP</dt><dd>{e.xp ?? '—'}</dd>
              <dt className="muted">Goal</dt><dd className="break-all">{e.goalId ?? '—'}</dd>
            </>
          ) : (
            <><dt className="muted">Reason</dt><dd>{e.reason ?? '—'}</dd></>
          )}
        </dl>
        <h3 className="mb-1 mt-3 text-sm font-semibold">Payload</h3>
        <pre className="max-h-96 overflow-auto rounded bg-slate-100 p-2 text-xs dark:bg-slate-800">{JSON.stringify(e.payload, null, 2)}</pre>
        {e.status === 'FAILED' && (
          <div className="mt-3 flex justify-end"><button className="btn-primary btn-sm" disabled={retry.isPending} onClick={() => retry.mutate()}>Retry</button></div>
        )}
        <div className="mt-2"><ErrorText error={retry.error} /></div>
      </aside>
    </div>
  );
}

function EventsSection() {
  const tz = useTimezone();
  const apps = useApps();
  const [f, setF] = useState<{ appRef: string; status: string; type: string; from: string; to: string; page: number }>({ appRef: '', status: '', type: '', from: '', to: '', page: 1 });
  const [open, setOpen] = useState<IntegrationEventDto | null>(null);
  const filters: IntegrationEventFilters = {
    appRef: f.appRef || undefined, status: f.status || undefined, eventType: f.type || undefined,
    from: startOfDayIso(f.from, tz), to: endOfDayIso(f.to, tz), page: f.page,
  };
  const q = useQuery({ queryKey: [...qk.integrations, 'events', filters], queryFn: () => api.listEvents(filters) });
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, page: 1, ...p }));
  return (
    <section className="card">
      <h2 className="card-title">Event history</h2>
      <div className="mb-2 flex flex-wrap items-end gap-2">
        <Field label="App">
          <select value={f.appRef} onChange={(e) => set({ appRef: e.target.value })}>
            <option value="">All</option>
            {(apps.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select value={f.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All</option>
            {Object.entries(EVENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </Field>
        <Field label="Type"><input list="event-types-f" className="w-52" value={f.type} onChange={(e) => set({ type: e.target.value })} /></Field>
        <datalist id="event-types-f">{EVENT_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        <Field label="From"><input type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} /></Field>
        <Field label="To"><input type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} /></Field>
      </div>
      <QueryView q={q} unavailable="Event history is not available yet.">
        {(p) => p.items.length === 0 ? <Empty>No events yet.</Empty> : (
          <>
            <table className="tbl">
              <colgroup><col className="w-36" /><col className="w-32" /><col /><col className="w-28" /><col /></colgroup>
              <thead><tr><th>Occurred</th><th>App</th><th>Type</th><th>Status</th><th>Result</th></tr></thead>
              <tbody>
                {p.items.map((e) => {
                  const st = EVENT_STATUS[e.status] ?? { label: e.status, color: 'gray' };
                  return (
                    <tr key={e.eventId} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800" onClick={() => setOpen(e)}>
                      <td className="text-xs">{fmtDateTime(e.occurredAt, tz)}</td>
                      <td className="truncate">{e.appName}</td>
                      <td className="truncate font-mono text-xs">{e.eventType}</td>
                      <td><Badge color={st.color}>{st.label}</Badge></td>
                      <td className="truncate text-xs">{e.status === 'PROCESSED' ? `+${e.contribution ?? 0} contribution · ${e.xp ?? 0} XP` : e.reason ?? ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination page={p.page} pageSize={p.pageSize} total={p.total} onPage={(page) => setF((x) => ({ ...x, page }))} />
          </>
        )}
      </QueryView>
      {open && <EventDrawer e={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** Integrations tab content (Settings › Integrations). */
export function IntegrationsContent() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm muted">
        Connect outside apps (for example a Japanese learning app) to record Goal progress automatically. Register the app, create a key, then give the
        integration document (<code>docs/integration/2026-11-07-japanese-app-integration.md</code> in the project folder) to the outside app — it describes how to send events to the Hub with the key.
      </p>
      <AppsSection />
      <RulesSection />
      <EventsSection />
    </div>
  );
}
