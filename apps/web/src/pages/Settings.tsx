import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type CategoryDto, type ReasonTagDto, type Settings } from '@pph/shared';
import { api } from '../api/endpoints';
import { qk, useCategories, useInvalidate, useReasons, useSettings, useTimezone } from '../api/queries';
import { errorMessage } from '../api/client';
import { Badge, Empty, ErrorText, QueryView, useToast } from '../components/ui';
import { todayIn } from '../lib/format';
import { CharacterPicker } from '../mascot/CharacterPicker';
import { CalendarSection, WorkingHoursSection } from '../components/SettingsRelease2';
import { IntegrationsContent } from './Integrations';

/** IANA time zones offered by the runtime, with the current value kept even if missing from the list. */
function timeZones(current: string): string[] {
  let list: string[] = [];
  try {
    list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  } catch { list = []; }
  return list.includes(current) ? list : [current, ...list];
}

function TimezoneRow({ settings }: { settings: Settings }) {
  const inv = useInvalidate();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [tz, setTz] = useState(settings.timezone);
  useEffect(() => setTz(settings.timezone), [settings.timezone]);
  const zones = timeZones(settings.timezone);
  const save = useMutation({
    mutationFn: () => api.updateSettings({ timezone: tz.trim() }),
    onSuccess: () => { setEditing(false); toast('Time zone saved'); return inv(['settings', 'dashboard', 'tasks', 'task', 'goals', 'goal', 'xp', 'activity', 'warnings']); },
  });
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-48 text-sm font-medium">Time zone</span>
        {!editing ? (
          <>
            <span data-testid="timezone-value">{settings.timezone}</span>
            <button type="button" className="link text-sm" onClick={() => setEditing(true)}>Change</button>
          </>
        ) : (
          <>
            {zones.length > 1 ? (
              <select value={tz} onChange={(e) => setTz(e.target.value)} aria-label="Time zone">
                {zones.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
            ) : (
              <input value={tz} onChange={(e) => setTz(e.target.value)} aria-label="Time zone" placeholder="Asia/Ho_Chi_Minh" />
            )}
            <button className="btn-primary btn-sm" disabled={!tz.trim() || save.isPending} onClick={() => save.mutate()}>Save</button>
            <button className="btn-ghost btn-sm" onClick={() => { setTz(settings.timezone); setEditing(false); }}>Cancel</button>
          </>
        )}
      </div>
      <p className="text-xs muted">Detected from this computer the first time the app opens.</p>
      <ErrorText error={save.error} />
    </div>
  );
}

function PenaltyRow({ settings }: { settings: Settings }) {
  const inv = useInvalidate();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (on: boolean) => api.updateSettings({ penaltyEnabled: on }),
    onSuccess: (_d, on) => { toast(on ? 'XP penalty for missed tasks turned on' : 'XP penalty for missed tasks turned off'); return inv(['settings', 'dashboard', 'tasks', 'task', 'xp', 'activity']); },
  });
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-2">
        <span className="w-48 text-sm font-medium">XP penalty for missed tasks</span>
        <input
          type="checkbox" role="switch" aria-checked={settings.penaltyEnabled} checked={settings.penaltyEnabled}
          disabled={save.isPending} onChange={(e) => save.mutate(e.target.checked)} aria-label="XP penalty for missed tasks"
        />
        <span className="text-sm muted">{settings.penaltyEnabled ? 'On' : 'Off'}</span>
      </label>
      <p className="text-xs muted">A task missed {settings.gracePeriodHours} hours past its deadline loses all of its XP (both spendable and lifetime XP, stopping when spendable XP reaches 0), unless you pick an exempt reason.</p>
      <ErrorText error={save.error} />
    </div>
  );
}

function RedemptionRow({ settings }: { settings: Settings }) {
  const inv = useInvalidate();
  const toast = useToast();
  const [value, setValue] = useState(settings.redemptionChoices.join('\n'));
  useEffect(() => setValue(settings.redemptionChoices.join('\n')), [settings.redemptionChoices]);
  const lines = value.split('\n').map((l) => l.trim()).filter(Boolean);
  const valid = lines.length >= 1 && lines.length <= 20 && lines.every((l) => l.length <= 100);
  const save = useMutation({
    mutationFn: () => api.updateSettings({ redemptionChoices: lines }),
    onSuccess: () => { toast('Redemption tasks saved'); return inv(['settings']); },
  });
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="redemption-tasks" className="text-sm font-medium">Redemption tasks</label>
      <textarea id="redemption-tasks" rows={5} className="w-full max-w-md" value={value} onChange={(e) => setValue(e.target.value)} />
      <div>
        <button className="btn-primary btn-sm" disabled={!valid || lines.join('\n') === settings.redemptionChoices.join('\n') || save.isPending} onClick={() => save.mutate()}>Save list</button>
      </div>
      <p className="text-xs muted">One per line, 1 to 20. When a penalty lands, one of these is picked at random as a task due in 24 hours. The shop stays locked until it is done.</p>
      <ErrorText error={save.error} />
    </div>
  );
}

function BudgetRow({ settings }: { settings: Settings }) {
  const inv = useInvalidate();
  const toast = useToast();
  const [value, setValue] = useState(String(settings.monthlyBudgetVnd));
  useEffect(() => setValue(String(settings.monthlyBudgetVnd)), [settings.monthlyBudgetVnd]);
  const n = Number(value);
  const valid = /^\d+$/.test(value.trim()) && n <= 1_000_000_000;
  const save = useMutation({
    mutationFn: () => api.updateSettings({ monthlyBudgetVnd: n }),
    onSuccess: () => { toast('Monthly reward budget saved'); return inv(['settings', 'shop']); },
  });
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="monthly-budget" className="w-48 text-sm font-medium">Monthly reward budget (₫)</label>
        <input id="monthly-budget" type="text" inputMode="numeric" className="w-36" value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="btn-primary btn-sm" disabled={!valid || n === settings.monthlyBudgetVnd || save.isPending} onClick={() => save.mutate()}>Save</button>
      </div>
      <p className="text-xs muted">Real money you allow yourself to spend on rewards each month. What you do not spend rolls over. A new amount applies from next month.</p>
      <ErrorText error={save.error} />
    </div>
  );
}

export function GeneralSection() {
  const q = useQuery({ queryKey: qk.settings, queryFn: api.getSettings });
  return (
    <section className="card" id="general">
      <h2 className="card-title">General</h2>
      <QueryView q={q} unavailable="Settings are not available yet.">
        {(s) => (
          <div className="flex flex-col gap-4">
            <TimezoneRow settings={s} />
            <PenaltyRow settings={s} />
            <BudgetRow settings={s} />
            <RedemptionRow settings={s} />
          </div>
        )}
      </QueryView>
    </section>
  );
}

function MascotRow({ settings }: { settings: Settings }) {
  const inv = useInvalidate();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (on: boolean) => api.updateSettings({ mascotEnabled: on }),
    onSuccess: (_d, on) => { toast(on ? 'Sócc is back' : 'Sócc hidden'); return inv(['settings']); },
  });
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-2">
        <span className="w-48 text-sm font-medium">Show Sócc</span>
        <input
          type="checkbox" role="switch" aria-checked={settings.mascotEnabled} checked={settings.mascotEnabled}
          disabled={save.isPending} onChange={(e) => save.mutate(e.target.checked)} aria-label="Show Sócc"
        />
        <span className="text-sm muted">{settings.mascotEnabled ? 'On' : 'Off'}</span>
      </label>
      <p className="text-xs muted">The fox coach in the corner of the screen. When off, notifications appear as Windows notifications.</p>
      {settings.mascotEnabled && <CharacterPicker settings={settings} />}
      <ErrorText error={save.error} />
    </div>
  );
}

function ReasonRow({ r }: { r: ReasonTagDto }) {
  const inv = useInvalidate();
  const toast = useToast();
  const [name, setName] = useState(r.name);
  const onError = (e: unknown) => toast(errorMessage(e), 'error');
  const upd = useMutation({
    mutationFn: (b: { name?: string; exempt?: boolean }) => api.updateReason(r.id, b),
    onSuccess: () => { toast('Reason saved'); return inv(['reasons']); }, onError,
  });
  const del = useMutation({
    mutationFn: () => api.deleteReason(r.id),
    onSuccess: () => { toast('Reason deleted'); return inv(['reasons']); }, onError,
  });
  return (
    <li className="flex items-center gap-2 py-1.5">
      <input className="min-w-0 flex-1" value={name} maxLength={50} disabled={r.isSystem} onChange={(e) => setName(e.target.value)} aria-label={`Reason name: ${r.name}`} />
      <label className="flex shrink-0 items-center gap-1 text-xs">
        <input type="checkbox" checked={r.exempt} disabled={r.isSystem || upd.isPending} onChange={(e) => upd.mutate({ exempt: e.target.checked })} />
        Penalty-exempt
      </label>
      {r.isSystem && <Badge color="blue">System</Badge>}
      {!r.isSystem && (
        <>
          <button className="btn-ghost btn-sm" disabled={name.trim() === r.name || !name.trim()} onClick={() => upd.mutate({ name: name.trim() })}>Save</button>
          <button className="btn-ghost btn-sm text-red-text" onClick={() => window.confirm(`Delete reason “${r.name}”?`) && del.mutate()}>Delete</button>
        </>
      )}
    </li>
  );
}

function ReasonsSection() {
  const q = useReasons();
  const inv = useInvalidate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [exempt, setExempt] = useState(false);
  const add = useMutation({
    mutationFn: () => api.createReason({ name: name.trim(), exempt }),
    onSuccess: () => { setName(''); setExempt(false); toast('Reason added'); return inv(['reasons']); },
  });
  return (
    <section className="card">
      <h2 className="card-title">Missed reasons</h2>
      <QueryView q={q} unavailable="Reasons are not available yet.">
        {(rs) => rs.length === 0 ? <Empty>No reasons yet.</Empty> : (
          <ul className="divide-y divide-[#f0f1f7]">{rs.map((r) => <ReasonRow key={`${r.id}:${r.name}`} r={r} />)}</ul>
        )}
      </QueryView>
      <form className="mt-3 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add.mutate(); }}>
        <input className="min-w-0 flex-1" placeholder="New reason" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} aria-label="New reason name" />
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={exempt} onChange={(e) => setExempt(e.target.checked)} />Penalty-exempt</label>
        <button className="btn-primary btn-sm" disabled={!name.trim() || add.isPending}>Add</button>
      </form>
      <div className="mt-2"><ErrorText error={add.error} /></div>
    </section>
  );
}

function CategoryRow({ c }: { c: CategoryDto }) {
  const inv = useInvalidate();
  const toast = useToast();
  const [name, setName] = useState(c.name);
  const [color, setColor] = useState(c.color ?? '');
  const onError = (e: unknown) => toast(errorMessage(e), 'error');
  const upd = useMutation({
    mutationFn: () => api.updateCategory(c.id, { name: name.trim(), color: color.trim() || null }),
    onSuccess: () => { toast('Category saved'); return inv(['categories', 'goals', 'goal']); }, onError,
  });
  const del = useMutation({
    mutationFn: () => api.deleteCategory(c.id),
    onSuccess: () => { toast('Category deleted'); return inv(['categories']); }, onError,
  });
  const dirty = name.trim() !== c.name || (color.trim() || null) !== c.color;
  return (
    <li className="flex items-center gap-2 py-1.5">
      <input className="min-w-0 flex-1" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} aria-label="Category name" />
      <input className="w-24" value={color} maxLength={30} placeholder="Color" onChange={(e) => setColor(e.target.value)} aria-label="Category color" />
      <span className="w-16 shrink-0 text-xs muted">{c.goalCount} {c.goalCount === 1 ? 'goal' : 'goals'}</span>
      <button className="btn-ghost btn-sm" disabled={!dirty || !name.trim() || upd.isPending} onClick={() => upd.mutate()}>Save</button>
      <button
        className="btn-ghost btn-sm text-red-text" disabled={c.goalCount > 0}
        title={c.goalCount > 0 ? `Used by ${c.goalCount} ${c.goalCount === 1 ? 'goal' : 'goals'}` : ''}
        onClick={() => window.confirm(`Delete category “${c.name}”?`) && del.mutate()}
      >
        Delete
      </button>
    </li>
  );
}

function CategoriesSection() {
  const q = useCategories();
  const inv = useInvalidate();
  const toast = useToast();
  const [name, setName] = useState('');
  const add = useMutation({
    mutationFn: () => api.createCategory({ name: name.trim() }),
    onSuccess: () => { setName(''); toast('Category added'); return inv(['categories']); },
  });
  return (
    <section className="card" id="categories">
      <h2 className="card-title">Goal categories</h2>
      <QueryView q={q} unavailable="Categories are not available yet.">
        {(cs) => cs.length === 0 ? <Empty>No categories yet.</Empty> : (
          <ul className="divide-y divide-[#f0f1f7]">{cs.map((c) => <CategoryRow key={`${c.id}:${c.name}:${c.color}`} c={c} />)}</ul>
        )}
      </QueryView>
      <form className="mt-3 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add.mutate(); }}>
        <input className="min-w-0 flex-1" placeholder="New category" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} aria-label="New category name" />
        <button className="btn-primary btn-sm" disabled={!name.trim() || add.isPending}>Add</button>
      </form>
      <div className="mt-2"><ErrorText error={add.error} /></div>
    </section>
  );
}

const MOODS = ['😞', '🙁', '😐', '🙂', '😄'];

function CheckinSection() {
  const tz = useTimezone();
  const today = todayIn(tz);
  const inv = useInvalidate();
  const toast = useToast();
  const q = useQuery({ queryKey: [...qk.checkins, today], queryFn: () => api.listCheckins(today, today) });
  const [mood, setMood] = useState<number | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    const c = q.data?.find((x) => x.date === today) ?? q.data?.[0];
    if (c) { setMood(c.mood); setNote(c.note ?? ''); }
  }, [q.data, today]);
  const save = useMutation({
    mutationFn: () => api.saveCheckinToday({ mood, note: note.trim() ? note : null }),
    onSuccess: () => { toast('Check-in saved'); return inv(['checkins', 'activity']); },
  });
  return (
    <section className="card">
      <h2 className="card-title">Today's check-in</h2>
      <div className="mb-2 flex items-center gap-2" role="radiogroup" aria-label="Mood">
        {MOODS.map((m, i) => (
          <button
            key={i} type="button" role="radio" aria-checked={mood === i + 1} aria-label={`Mood ${i + 1}`}
            className={`rounded-ctl border px-2 py-1 text-xl ${mood === i + 1 ? 'border-pri bg-pri-soft' : 'border-transparent'}`}
            onClick={() => setMood(mood === i + 1 ? null : i + 1)}
          >
            {m}
          </button>
        ))}
      </div>
      <textarea className="w-full" rows={3} maxLength={2000} placeholder="Notes…" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Check-in notes" />
      <ErrorText error={save.error} />
      <div className="mt-2 flex justify-end">
        <button className="btn-primary btn-sm" disabled={save.isPending} onClick={() => save.mutate()}>Save check-in</button>
      </div>
    </section>
  );
}

export function CharacterSection() {
  const q = useQuery({ queryKey: qk.settings, queryFn: api.getSettings });
  return (
    <section className="card" id="character">
      <h2 className="card-title">Character</h2>
      <QueryView q={q} unavailable="Settings are not available yet.">
        {(s) => <MascotRow settings={s} />}
      </QueryView>
    </section>
  );
}

export function AdvancedSection() {
  return (
    <div className="flex flex-col gap-4">
      <ReasonsSection />
      <CategoriesSection />
      <CheckinSection />
    </div>
  );
}

export const SETTINGS_TABS = [
  { id: 'general', label: 'General' },
  { id: 'character', label: 'Character' },
  { id: 'hours', label: 'Working hours' },
  { id: 'google', label: 'Google' },
  { id: 'integrations', label: 'Integrations' },
  { id: 'advanced', label: 'Advanced' },
] as const;
type TabId = (typeof SETTINGS_TABS)[number]['id'];

/** Tab from the URL hash (#general by default); unknown hashes fall back to General. */
export function tabFromHash(hash: string): TabId {
  const id = hash.replace(/^#/, '');
  return SETTINGS_TABS.find((x) => x.id === id)?.id ?? 'general';
}

export function SettingsPage() {
  useSettings();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const tab = tabFromHash(hash);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Settings</h1>
      <div className="seg self-start" role="tablist" aria-label="Settings sections">
        {SETTINGS_TABS.map((x) => (
          <button
            key={x.id} type="button" role="tab" id={`tab-${x.id}`} aria-selected={tab === x.id} aria-controls="settings-panel"
            className="seg-item" onClick={() => navigate({ hash: x.id }, { replace: true })}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div key={tab} role="tabpanel" id="settings-panel" aria-labelledby={`tab-${tab}`} className="anim-fade flex flex-col gap-4">
        {tab === 'general' && <GeneralSection />}
        {tab === 'character' && <CharacterSection />}
        {tab === 'hours' && <WorkingHoursSection />}
        {tab === 'google' && <CalendarSection />}
        {tab === 'integrations' && <IntegrationsContent />}
        {tab === 'advanced' && <AdvancedSection />}
      </div>
    </div>
  );
}
