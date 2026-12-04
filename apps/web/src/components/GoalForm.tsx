import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { XpLevel, type CreateGoalInput, type GoalDto, type GoalStatus, type UpdateGoalInput } from '@pph/shared';
import { api } from '../api/endpoints';
import { GOAL_CHANGE, useCategories, useInvalidate } from '../api/queries';
import { GOAL_STATUS_EN as GOAL_STATUS_LABEL, XP_LEVEL_EN as XP_LEVEL_LABEL } from '../lib/goalText';
import { ErrorText, Field, useToast } from './ui';

const MANUAL_STATUSES: GoalStatus[] = ['NOT_STARTED', 'ACTIVE', 'PAUSED', 'ARCHIVED'];

export function GoalForm({ goal, onDone, onCancel }: { goal?: GoalDto; onDone?: (g: GoalDto) => void; onCancel?: () => void }) {
  const cats = useCategories();
  const inv = useInvalidate();
  const toast = useToast();
  const [title, setTitle] = useState(goal?.title ?? '');
  const [description, setDescription] = useState(goal?.description ?? '');
  const [categoryId, setCategoryId] = useState(goal?.categoryId ?? '');
  const [startDate, setStartDate] = useState(goal?.startDate ?? '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [target, setTarget] = useState(goal ? String(goal.targetContribution) : '');
  const [icon, setIcon] = useState(goal?.icon ?? '');
  const [color, setColor] = useState(goal?.color ?? '');
  const [status, setStatus] = useState<GoalStatus>(goal?.status ?? 'NOT_STARTED');
  const [xpLevel, setXpLevel] = useState<XpLevel>(goal?.xpLevel ?? 'NORMAL');

  const m = useMutation({
    mutationFn: () => {
      const body: CreateGoalInput = {
        title: title.trim(),
        description: description.trim() ? description : null,
        categoryId,
        startDate: startDate || null,
        targetDate: targetDate || null,
        targetContribution: Number(target),
        xpLevel,
        icon: icon.trim() || null,
        color: color.trim() || null,
      };
      if (goal) {
        const patch: UpdateGoalInput = { ...body };
        if (status !== goal.status && status !== 'COMPLETED') patch.status = status;
        return api.updateGoal(goal.id, patch);
      }
      return api.createGoal(body);
    },
    onSuccess: (g) => {
      toast(goal ? 'Goal saved' : 'Goal created');
      onDone?.(g);
      return inv(GOAL_CHANGE);
    },
  });

  const t = Number(target);
  const invalid = !title.trim() || !categoryId || !Number.isInteger(t) || t < 1 || t > 1_000_000 ||
    (!!startDate && !!targetDate && targetDate < startDate);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!invalid) m.mutate();
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-12 gap-3">
      <Field label="Title" className="col-span-12">
        <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} required />
      </Field>
      <Field
        label="Category" className="col-span-6"
        hint={<Link to="/settings#categories" className="link">Manage categories</Link>}
      >
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
          <option value="">— Select a category —</option>
          {(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Target contribution" className="col-span-6">
        <input type="number" min={1} max={1000000} value={target} onChange={(e) => setTarget(e.target.value)} required />
      </Field>
      <Field label="Start date" className="col-span-6">
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </Field>
      <Field label="Target date" className="col-span-6">
        <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
      </Field>
      {goal && (
        <Field label="Status" className="col-span-6" hint="Completed is set only with the “Mark as completed” button">
          <select value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)}>
            {goal.status === 'COMPLETED' && <option value="COMPLETED">{GOAL_STATUS_LABEL.COMPLETED}</option>}
            {MANUAL_STATUSES.map((s) => <option key={s} value={s}>{GOAL_STATUS_LABEL[s]}</option>)}
          </select>
        </Field>
      )}
      <Field label="XP level" className="col-span-6" hint="High ×1.5 · Normal ×1 · Low ×0.5. Applies to later completions only.">
        <select value={xpLevel} onChange={(e) => setXpLevel(e.target.value as XpLevel)}>
          {XpLevel.map((l) => <option key={l} value={l}>{XP_LEVEL_LABEL[l]}</option>)}
        </select>
      </Field>
      <Field label="Icon" className="col-span-3">
        <input value={icon} maxLength={50} onChange={(e) => setIcon(e.target.value)} placeholder="🎯" />
      </Field>
      <Field label="Colour" className="col-span-3">
        <input value={color} maxLength={30} onChange={(e) => setColor(e.target.value)} placeholder="#6366f1" />
      </Field>
      <Field label="Description" className="col-span-12">
        <textarea rows={3} value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      {!!startDate && !!targetDate && targetDate < startDate && (
        <p className="col-span-12 text-sm text-[#b4232a]">Target date must be on or after the start date.</p>
      )}
      <div className="col-span-12"><ErrorText error={m.error} /></div>
      <div className="col-span-12 flex justify-end gap-2">
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn-primary" disabled={invalid || m.isPending}>{goal ? 'Save' : 'Create Goal'}</button>
      </div>
    </form>
  );
}
