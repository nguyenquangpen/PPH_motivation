import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { GoalStatus, type GoalDto } from '@pph/shared';
import { api } from '../api/endpoints';
import { GOAL_CHANGE, qk, useCategories, useInvalidate } from '../api/queries';
import { errorMessage } from '../api/client';
import { GoalForm } from '../components/GoalForm';
import { GoalCard } from '../components/GoalCard';
import { CardGridSkeleton, Modal, QueryView, useToast } from '../components/ui';

export function GoalsPage() {
  const [status, setStatus] = useState<GoalStatus | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<GoalDto | 'new' | null>(null);
  const cats = useCategories();
  const inv = useInvalidate();
  const toast = useToast();
  const q = useQuery({ queryKey: [...qk.goals, { status }], queryFn: () => api.listGoals(status || undefined) });

  const del = useMutation({
    mutationFn: (id: string) => api.deleteGoal(id),
    onSuccess: () => { toast('Goal deleted'); return inv(GOAL_CHANGE); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data ?? []).filter((g) => (!categoryId || g.categoryId === categoryId) && (!s || g.title.toLowerCase().includes(s)));
  }, [q.data, categoryId, search]);

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-[30px] font-extrabold tracking-tight">Goals</h1>
        <button className="btn-primary" onClick={() => setEditing('new')}>+ New Goal</button>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="seg" role="tablist" aria-label="Status">
          {([['', 'All'], ['ACTIVE', 'Active'], ['COMPLETED', 'Completed'], ['PAUSED', 'Paused']] as [GoalStatus | '', string][]).map(([v, label]) => (
            <button key={v} role="tab" aria-selected={status === v} className="seg-item" onClick={() => setStatus(v)}>{label}</button>
          ))}
        </div>
        <select aria-label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">All categories</option>
          {(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input className="ml-auto w-56" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Goals…" />
      </div>

      <QueryView q={q} unavailable="No Goals yet." skeleton={<CardGridSkeleton count={3} height="h-40" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" />}>
        {() =>
          filtered.length === 0 ? (
            <p className="empty-slot">{(q.data ?? []).length === 0 ? 'No Goals yet. Create your first Goal to give your tasks a direction.' : 'No Goals match these filters.'}</p>
          ) : (
            <ul className="stagger grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((g) => (
                <li key={g.id} className="min-w-0">
                  <GoalCard
                    g={g}
                    menu={g.isSystem ? undefined : [
                      { label: 'Edit', onClick: () => setEditing(g) },
                      {
                        label: 'Delete', danger: true,
                        onClick: () => window.confirm(`Delete Goal "${g.title}"? Linked tasks and contribution history are kept.`) && del.mutate(g.id),
                      },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>

      {editing && (
        <Modal title={editing === 'new' ? 'New Goal' : 'Edit Goal'} onClose={() => setEditing(null)} width="max-w-2xl">
          <GoalForm goal={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}
