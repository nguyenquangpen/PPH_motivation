import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { suggestXpFromVnd, UnlockType, type CreateRewardItemInput, type MilestoneDto, type RewardItemDto } from '@pph/shared';
import { api, type XpTxFilters } from '../api/endpoints';
import { qk, useGoals, useInvalidate, useTimezone, XP_CHANGE } from '../api/queries';
import { errorMessage } from '../api/client';
import { CardGridSkeleton, Empty, ErrorText, Field, Modal, QueryView, useToast } from '../components/ui';
import { KebabMenu } from '../components/KebabMenu';
import { fmtDateTime, fmtVnd } from '../lib/format';
import { fmtSigned, xpSentence } from '../lib/xpSentence';
import { CountUp, XpFlash } from '../lib/motion';

const UNLOCK_LABEL: Record<UnlockType, string> = {
  LEVEL: 'Reach Level N', MILESTONE_COMPLETED: 'Complete a Milestone', GOAL_COMPLETED: 'Complete a Goal',
};

const num = (n: number) => n.toLocaleString('en-US');

function Summary() {
  const q = useQuery({ queryKey: [...qk.xp, 'summary'], queryFn: api.xpSummary });
  return (
    <QueryView q={q} unavailable="No XP data yet." skeleton={<CardGridSkeleton count={2} height="h-[118px]" className="grid grid-cols-2 gap-[18px]" />}>
      {(s) => {
        const pct = s.xpPerLevel > 0 ? ((Math.max(s.lifetimeXp, 0) % s.xpPerLevel) / s.xpPerLevel) * 100 : 0;
        return (
          <div className="stagger grid grid-cols-2 gap-[18px]">
            <div className="stat-card" aria-label="Level">
              <div className="stat-label">Level {s.level}</div>
              <div className="stat-value"><CountUp value={Math.round(pct)} />%<small className="text-[15px] font-semibold text-mut"> to Level {s.level + 1}</small></div>
              <div className="my-1 h-[7px] overflow-hidden rounded-full bg-[#eceef6]" role="progressbar" aria-label={`Progress to Level ${s.level + 1}`} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                <i className="bar-fill block h-full rounded-full bg-gradient-to-r from-[#7b61f5] to-pri-dark" style={{ width: `${Math.round(pct)}%` }} />
              </div>
            </div>
            <div className="stat-card" aria-label="XP balance">
              <div className="stat-label">XP balance</div>
              <div className={`stat-value ${s.spendableXp < 0 ? 'text-red-text' : ''}`}><CountUp value={s.spendableXp} /><XpFlash value={s.spendableXp} /></div>
              <div className="stat-note">Spend it in the shop below</div>
            </div>
          </div>
        );
      }}
    </QueryView>
  );
}

function BudgetCard() {
  const q = useQuery({ queryKey: [...qk.shop, 'budget'], queryFn: api.budget });
  return (
    <QueryView q={q} unavailable="The budget is not available yet." skeleton={<CardGridSkeleton count={1} height="h-[64px]" className="grid grid-cols-1" />}>
      {(b) => (
        <section className="card" aria-label="Reward budget">
          <p className="text-[15px] font-bold">
            Budget: {fmtVnd(b.leftVnd)} left of {fmtVnd(b.monthlyVnd)}
            {b.rolledOverVnd > 0 && <span className="font-semibold text-mut"> (+{fmtVnd(b.rolledOverVnd)} rolled over)</span>}
          </p>
        </section>
      )}
    </QueryView>
  );
}

function ItemForm({ item, onDone }: { item?: RewardItemDto; onDone: () => void }) {
  const inv = useInvalidate();
  const toast = useToast();
  const goals = useGoals();
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item ? String(item.priceXp) : '');
  const [cost, setCost] = useState(item ? String(item.priceVnd ?? 0) : '');
  const [priceTouched, setPriceTouched] = useState(!!item);
  const [icon, setIcon] = useState(item?.icon ?? '');
  const [unlockType, setUnlockType] = useState<UnlockType | ''>(item?.unlockType ?? '');
  const [unlockValue, setUnlockValue] = useState(item?.unlockValue ?? '');
  const milestones = useQuery({
    queryKey: [...qk.milestones, 'all'], queryFn: () => api.listAllMilestones(), enabled: unlockType === 'MILESTONE_COMPLETED',
  });
  // Milestones grouped by goal (server already orders by goal, then created_at).
  const goalTitle = new Map((goals.data ?? []).map((g) => [g.id, g.title]));
  const msGroups: { goalId: string; title: string; items: MilestoneDto[] }[] = [];
  for (const ms of milestones.data ?? []) {
    let grp = msGroups.find((x) => x.goalId === ms.goalId);
    if (!grp) msGroups.push((grp = { goalId: ms.goalId, title: goalTitle.get(ms.goalId) ?? 'Goal', items: [] }));
    grp.items.push(ms);
  }
  const msKnown = (milestones.data ?? []).some((ms) => ms.id === unlockValue);

  const m = useMutation({
    mutationFn: () => {
      const body: CreateRewardItemInput = {
        name: name.trim(), description: description.trim() ? description : null, priceXp: Number(price), priceVnd: cost.trim() ? Number(cost) : 0,
        icon: icon.trim() || null, unlockType: unlockType || null, unlockValue: unlockType ? unlockValue || null : null,
      };
      return item ? api.updateItem(item.id, body) : api.createItem(body);
    },
    onSuccess: () => { toast(item ? 'Item saved' : 'Item added'); onDone(); return inv(['shop', 'activity']); },
  });
  const p = Number(price);
  const c = cost.trim() ? Number(cost) : 0;
  const invalid = !name.trim() || !Number.isInteger(p) || p < 1 || p > 1_000_000 || !Number.isInteger(c) || c < 0 || c > 1_000_000_000 || (!!unlockType && !unlockValue);
  const submit = (e: FormEvent) => { e.preventDefault(); if (!invalid) m.mutate(); };

  return (
    <form onSubmit={submit} className="grid grid-cols-12 gap-3">
      <Field label="Name" className="col-span-8"><input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Icon" className="col-span-4"><input value={icon} maxLength={50} onChange={(e) => setIcon(e.target.value)} placeholder="🎁" /></Field>
      <Field label="Cost (₫)" className="col-span-4">
        <input
          type="number" min={0} step={1000} value={cost}
          onChange={(e) => {
            setCost(e.target.value);
            const v = Number(e.target.value);
            if (!priceTouched && Number.isFinite(v) && v > 0) setPrice(String(Math.max(1, suggestXpFromVnd(v))));
          }}
        />
      </Field>
      <Field label="Price (XP)" className="col-span-4">
        <input type="number" min={1} value={price} onChange={(e) => { setPrice(e.target.value); setPriceTouched(true); }} />
      </Field>
      <p className="col-span-4 self-end pb-2 text-xs muted">Suggested: 20 XP per 1,000 ₫</p>
      <Field label="Unlock condition" className="col-span-8">
        <select value={unlockType} onChange={(e) => { setUnlockType(e.target.value as UnlockType | ''); setUnlockValue(''); }}>
          <option value="">None</option>
          {UnlockType.map((u) => <option key={u} value={u}>{UNLOCK_LABEL[u]}</option>)}
        </select>
      </Field>
      {unlockType === 'LEVEL' && (
        <Field label="Minimum level" className="col-span-4"><input type="number" min={1} value={unlockValue} onChange={(e) => setUnlockValue(e.target.value)} /></Field>
      )}
      {unlockType === 'GOAL_COMPLETED' && (
        <Field label="Goal" className="col-span-8">
          <select value={unlockValue} onChange={(e) => setUnlockValue(e.target.value)}>
            <option value="">— Select a Goal —</option>
            {(goals.data ?? []).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </Field>
      )}
      {unlockType === 'MILESTONE_COMPLETED' && (
        <Field label="Milestone" className="col-span-12">
          <select value={unlockValue} onChange={(e) => setUnlockValue(e.target.value)} disabled={milestones.isLoading}>
            <option value="">{milestones.isLoading ? 'Loading…' : '— Select a Milestone —'}</option>
            {unlockValue && !msKnown && !milestones.isLoading && <option value={unlockValue}>Current Milestone</option>}
            {msGroups.map((grp) => (
              <optgroup key={grp.goalId} label={grp.title}>
                {grp.items.map((ms) => (
                  <option key={ms.id} value={ms.id}>{ms.title}{ms.status === 'COMPLETED' ? ' ✓' : ''}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
      )}
      <Field label="Description" className="col-span-12"><textarea rows={2} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} /></Field>
      <div className="col-span-12"><ErrorText error={m.error} /></div>
      <div className="col-span-12 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onDone}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={invalid || m.isPending}>{item ? 'Save' : 'Add'}</button>
      </div>
    </form>
  );
}

function Shop() {
  const inv = useInvalidate();
  const toast = useToast();
  const [editing, setEditing] = useState<RewardItemDto | 'new' | null>(null);
  const q = useQuery({ queryKey: [...qk.shop, 'items'], queryFn: api.listItems });
  const redeem = useMutation({
    mutationFn: (id: string) => api.redeem(id),
    onSuccess: (r) => { toast(`Redeemed “${r?.itemName ?? 'item'}”`); return inv(XP_CHANGE); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const del = useMutation({
    mutationFn: (id: string) => api.deleteItem(id),
    onSuccess: () => { toast('Item deleted'); return inv(['shop', 'activity']); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="card-title mb-0">Shop</h2>
        <button className="btn-ghost btn-sm" onClick={() => setEditing('new')}>+ Add item</button>
      </div>
      <QueryView q={q} unavailable="The shop is not available yet." skeleton={<CardGridSkeleton count={3} height="h-28" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" />}>
        {(items) =>
          items.length === 0 ? <p className="empty-slot">Your shop is empty. Add something you would like to treat yourself to, then earn it with XP.</p> : (
            <ul className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((it) => (
                <li key={it.id} className="card-lift flex flex-col gap-2 rounded-ctl bg-surface p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-bold">{it.icon ? `${it.icon} ` : ''}{it.name}</div>
                      <div className="text-sm font-bold text-pri">{num(it.priceXp)} XP{it.priceVnd > 0 && <span className="text-mut"> · {fmtVnd(it.priceVnd)}</span>}</div>
                    </div>
                    <KebabMenu
                      label={`Actions for ${it.name}`}
                      items={[
                        { label: 'Edit', onClick: () => setEditing(it) },
                        { label: 'Delete', danger: true, onClick: () => window.confirm(`Delete “${it.name}”?`) && del.mutate(it.id) },
                      ]}
                    />
                  </div>
                  {it.description && <p className="text-xs muted">{it.description}</p>}
                  {it.state === 'LOCKED' && <p className="text-xs text-red-text">{it.lockReason ?? 'Locked'}</p>}
                  {it.state === 'OUT_OF_BUDGET' && <p className="text-xs text-red-text">Out of budget this month</p>}
                  {it.state === 'INSUFFICIENT_XP' && <p className="text-xs muted">Need {num(it.missingXp ?? 0)} more XP</p>}
                  <button
                    className="btn-primary btn-sm mt-auto" disabled={it.state !== 'AVAILABLE' || redeem.isPending}
                    onClick={() => window.confirm(`Redeem “${it.name}” for ${it.priceXp} XP${it.priceVnd > 0 ? ` and ${fmtVnd(it.priceVnd)}` : ''}?`) && redeem.mutate(it.id)}
                  >
                    Redeem
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      {editing && (
        <Modal title={editing === 'new' ? 'Add item' : 'Edit item'} onClose={() => setEditing(null)}>
          <ItemForm item={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
        </Modal>
      )}
    </section>
  );
}

function Redemptions() {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const q = useQuery({ queryKey: [...qk.shop, 'redemptions'], queryFn: api.listRedemptions });
  const undo = useMutation({
    mutationFn: (id: string) => api.undoRedemption(id),
    onSuccess: () => { toast('Redemption undone'); return inv(XP_CHANGE); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <section className="card">
      <h2 className="card-title">Redemption history</h2>
      <QueryView q={q} unavailable="No redemption history yet.">
        {(rs) =>
          rs.length === 0 ? <p className="empty-slot">Nothing redeemed yet. Your rewards will show up here.</p> : (
            <ul>
              {rs.map((r) => (
                <li key={r.id} className="flex items-center gap-3 border-b border-[#f3f4f9] py-2.5 text-[13.5px] last:border-0">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold">{r.itemName}</div>
                    <div className="text-xs text-mut">
                      {fmtDateTime(r.createdAt, tz)}
                      {r.reversed && ` · Undone ${fmtDateTime(r.reversedAt, tz)}`}
                    </div>
                  </div>
                  <span className="text-[13px] font-bold tabular-nums">{num(r.priceXp)} XP</span>
                  {!r.reversed && (
                    <button className="btn-ghost btn-sm" disabled={undo.isPending} onClick={() => window.confirm('Undo this redemption?') && undo.mutate(r.id)}>Undo</button>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </section>
  );
}

const XP_FILTERS = [
  { key: 'all', label: 'All', types: '' },
  { key: 'earned', label: 'Earned', types: 'TASK_REWARD,POOL_REWARD,MILESTONE_REWARD,GOAL_REWARD,PENALTY_REVERSAL' },
  { key: 'lost', label: 'Lost', types: 'PENALTY,REWARD_REVERSAL' },
  { key: 'redeemed', label: 'Redeemed', types: 'REDEEM,REDEEM_REVERSAL' },
] as const;

function Transactions() {
  const tz = useTimezone();
  const { hash } = useLocation();
  // Collapsed by default; a #transactions deep link (e.g. from the Dashboard) opens it.
  const [open, setOpen] = useState(hash === '#transactions');
  const [filter, setFilter] = useState<(typeof XP_FILTERS)[number]['key']>('all');
  const [page, setPage] = useState(1);
  const types = XP_FILTERS.find((f) => f.key === filter)!.types;
  const filters: XpTxFilters = { type: types || undefined, page };
  const q = useQuery({
    queryKey: [...qk.xp, 'transactions', filters], queryFn: () => api.xpTransactions(filters), placeholderData: keepPreviousData, enabled: open,
  });

  return (
    <section className="card" id="transactions">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="card-title mb-0">XP history</h2>
        <div className="flex items-center gap-2">
          {open && (
            <div className="seg" role="group" aria-label="Filter XP history">
              {XP_FILTERS.map((f) => (
                <button key={f.key} type="button" className="seg-item" aria-pressed={filter === f.key} onClick={() => { setFilter(f.key); setPage(1); }}>{f.label}</button>
              ))}
            </div>
          )}
          <button type="button" className="btn-ghost btn-sm" aria-expanded={open} aria-controls="xp-history-body" onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide XP history' : 'Show XP history'}
          </button>
        </div>
      </div>
      {open && <div id="xp-history-body"><QueryView q={q} unavailable="No XP history yet.">
        {(p) =>
          p.items.length === 0 ? <p className="empty-slot">No XP activity yet. Complete a task to earn your first XP.</p> : (
            <>
              <ul>
                {p.items.map((tx) => {
                  const s = xpSentence(tx);
                  return (
                    <li key={tx.id} className="flex items-center gap-3 border-b border-[#f3f4f9] py-2.5 text-[13.5px] last:border-0">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold">{s.text}</div>
                        <div className="text-xs text-mut">{fmtDateTime(tx.createdAt, tz)}</div>
                      </div>
                      <span className={`text-[13px] font-bold tabular-nums ${s.delta < 0 ? 'text-red-text' : 'text-grn-text'}`}>{fmtSigned(s.delta)}</span>
                    </li>
                  );
                })}
              </ul>
              <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
            </>
          )
        }
      </QueryView></div>}
    </section>
  );
}

function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / Math.max(pageSize, 1)));
  if (pages <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-end gap-2 text-sm">
      <span className="muted">Page {page} of {pages}</span>
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

/** Shown while a redemption task is open: the shop is locked until it is done. Renders nothing otherwise (or on error). */
function RedemptionBanner() {
  const q = useQuery({
    queryKey: [...qk.tasks, 'redemption-open'],
    queryFn: async () => (await Promise.all([api.listTasks({ status: 'TODO' }), api.listTasks({ status: 'IN_PROGRESS' })])).flat().filter((t) => t.kind === 'REDEMPTION'),
  });
  const t = q.data?.[0];
  if (!t) return null;
  return (
    <section className="card flex flex-wrap items-center gap-2 border border-red-text/30" role="status" aria-label="Shop locked">
      <p className="text-[15px] font-bold">Finish your redemption task to unlock the shop</p>
      <Link to={`/tasks/${t.id}`} className="btn-primary btn-sm ml-auto">{t.title}</Link>
    </section>
  );
}

export function RewardsPage() {
  return (
    <div className="flex flex-col gap-[18px]">
      <h1 className="text-[30px] font-extrabold tracking-tight">Rewards</h1>
      <RedemptionBanner />
      <BudgetCard />
      <Summary />
      <Shop />
      <Redemptions />
      <Transactions />
    </div>
  );
}
