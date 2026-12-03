import { DateTimePicker } from './DateTimePicker';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Priority, type CreateTaskInput, type TaskDto, type UpdateTaskInput } from '@pph/shared';
import { api } from '../api/endpoints';
import { isApiError } from '../api/client';
import { qk, TASK_CHANGE, useGoals, useInvalidate, useTimezone } from '../api/queries';
import { expectedXp, expectedXpLabel, XP_HELP } from '../lib/xp';
import { isoToLocalInput, localInputToIso, PRIORITY_LABEL } from '../lib/format';
import { ErrorText, Field, useToast } from './ui';
import { MissedReviewDialog } from './taskActions';

type DeadlineMode = 'none' | 'date' | 'datetime';

const toInt = (s: string): number | null => (s.trim() !== '' && /^-?\d+$/.test(s.trim()) ? Number(s) : null);

export function TaskForm({ task, defaultGoalId, onDone, onCancel }: {
  task?: TaskDto; defaultGoalId?: string; onDone?: (t: TaskDto) => void; onCancel?: () => void;
}) {
  const tz = useTimezone();
  const inv = useInvalidate();
  const toast = useToast();
  const goals = useGoals();
  const locked = task?.status === 'COMPLETED';
  const generalGoalId = goals.data?.find((g) => g.isSystem)?.id;

  const [title, setTitle] = useState(task?.title ?? '');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'MEDIUM');
  const [estimated, setEstimated] = useState(task ? String(task.estimatedDuration) : '60');
  const [actual, setActual] = useState(task?.actualDuration != null ? String(task.actualDuration) : '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [goalId, setGoalId] = useState(task?.goalId ?? defaultGoalId ?? '');
  const [milestoneIds, setMilestoneIds] = useState<string[]>(task?.milestoneIds ?? []);
  const [mode, setMode] = useState<DeadlineMode>(task?.deadline ? 'datetime' : 'none');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineDt, setDeadlineDt] = useState(isoToLocalInput(task?.deadline, tz));
  const [showMore, setShowMore] = useState(!!task || !!defaultGoalId);
  // Task quá hạn: đổi deadline không PATCH trực tiếp mà mở Missed Review với hạn mới điền sẵn.
  const [review, setReview] = useState<{ deadline: string | null } | null>(null);

  const milestones = useQuery({
    queryKey: [...qk.milestones, goalId],
    queryFn: () => api.listMilestones(goalId),
    enabled: !!goalId,
  });

  const est = toInt(estimated);
  const act = toInt(actual);
  // XP dự kiến = ưu tiên × mức XP của Goal đang chọn (không chọn → "Việc chung", mức Thấp). Thời lượng không ảnh hưởng.
  const goalLevel = (goalId ? goals.data?.find((g) => g.id === goalId) : goals.data?.find((g) => g.isSystem))?.xpLevel ?? 'LOW';
  const preview = useMemo(() => expectedXp(priority, goalLevel), [priority, goalLevel]);

  const hasDeadline = mode === 'date' ? !!deadlineDate : mode === 'datetime' ? !!deadlineDt : false;

  const deadlineValue = (): string | null | undefined => {
    if (mode === 'none') return task?.deadline ? null : undefined;
    if (mode === 'date') return deadlineDate || undefined;
    return localInputToIso(deadlineDt, tz);
  };

  const pendingReview = useRef<{ deadline: string | null } | null>(null);
  const m = useMutation({
    mutationFn: async () => {
      pendingReview.current = null;
      const base = {
        title: title.trim(),
        priority,
        description: description.trim() ? description : task ? null : undefined,
        deadline: deadlineValue(),
      };
      if (task) {
        // Chỉ gửi các trường đã sửa (deadline giữ nguyên → không gửi, tránh luật "deadline tương lai").
        const patch: UpdateTaskInput = {};
        if (base.title !== task.title) patch.title = base.title;
        if (base.priority !== task.priority) patch.priority = base.priority;
        if ((base.description ?? null) !== (task.description ?? null)) patch.description = base.description;
        const sameInstant = (a: string | null | undefined, b: string | null) =>
          a != null && b != null && new Date(a).getTime() === new Date(b).getTime();
        if (base.deadline !== undefined && base.deadline !== task.deadline && !sameInstant(base.deadline, task.deadline)) {
          if (task.missed) pendingReview.current = { deadline: base.deadline };
          else patch.deadline = base.deadline;
        }
        if (!locked) {
          if (est != null && est !== task.estimatedDuration) patch.estimatedDuration = est;
          if (act !== task.actualDuration) patch.actualDuration = act;
          if ((goalId || null) !== task.goalId) patch.goalId = goalId || null;
          const nextMs = goalId ? milestoneIds : [];
          if (nextMs.slice().sort().join() !== task.milestoneIds.slice().sort().join()) patch.milestoneIds = nextMs;
        }
        if (Object.keys(patch).length === 0 && pendingReview.current) return task;
        return api.updateTask(task.id, patch);
      }
      const body: CreateTaskInput = {
        ...base,
        description: base.description ?? undefined,
        estimatedDuration: est ?? NaN,
        goalId: goalId || undefined,
        milestoneIds: goalId && milestoneIds.length ? milestoneIds : undefined,
      };
      return api.createTask(body);
    },
    onSuccess: (t) => {
      if (pendingReview.current) {
        setReview(pendingReview.current);
        return inv(TASK_CHANGE);
      }
      toast(task ? 'Đã lưu Task' : 'Đã tạo Task');
      if (!task) {
        setTitle(''); setDescription(''); setMilestoneIds([]); setMode('none');
      }
      onDone?.(t);
      return inv(TASK_CHANGE);
    },
  });

  const formError =
    !title.trim() ? 'Nhập tiêu đề' :
    priority === 'HIGH' && !hasDeadline ? 'Task Cao cần có deadline' :
    est == null || est < 1 || est > 1440 ? 'Thời lượng ước tính phải là số nguyên 1–1.440 phút' :
    actual && (act == null || act < 1 || act > 1440) ? 'Thời lượng thực tế phải là số nguyên 1–1.440 phút' : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!formError) m.mutate();
  };


  return (
    <>
    {review && task && (
      <MissedReviewDialog task={task} initialDeadline={review.deadline} onClose={() => { setReview(null); onDone?.(task); }} />
    )}
    <form onSubmit={submit} className="flex flex-col gap-3" aria-label={task ? 'Sửa Task' : 'Tạo Task'}>
      {locked && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          Task đã hoàn thành: Goal, Milestone và thời lượng bị khóa. Hãy Hoàn tác trước nếu cần sửa.
        </p>
      )}
      <div className="grid grid-cols-12 gap-3">
        <Field label="Tiêu đề" className="col-span-12 lg:col-span-6">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required autoFocus={!task} />
        </Field>
        <div className="col-span-6 lg:col-span-3 flex flex-col gap-1" role="radiogroup" aria-label="Độ ưu tiên">
          <span className="text-sm font-medium">Độ ưu tiên</span>
          <div className="flex gap-1">
            {[...Priority].reverse().map((p) => (
              <button
                key={p} type="button" role="radio" aria-checked={priority === p}
                className={priority === p ? 'btn-primary flex-1' : 'btn-ghost flex-1'}
                disabled={p === 'HIGH' && priority !== 'HIGH' && !hasDeadline}
                title={p === 'HIGH' && !hasDeadline ? 'Task Cao cần có deadline — chọn ngày ở "Trường tùy chọn"' : undefined}
                onClick={() => setPriority(p)}
              >
                {PRIORITY_LABEL[p]}
              </button>
            ))}
          </div>
          {!hasDeadline && <span className="text-xs muted">Muốn chọn “Cao”: đặt deadline trước (tối đa 3 Task Cao mỗi ngày).</span>}
        </div>
        <Field label="Thời lượng ước tính (phút)" className="col-span-6 lg:col-span-3">
          <input type="number" min={1} max={1440} value={estimated} disabled={locked} onChange={(e) => setEstimated(e.target.value)} />
        </Field>
        <div className="col-span-12 flex flex-wrap items-center gap-2">
          <div className="rounded-md bg-indigo-50 px-3 py-1.5 text-sm dark:bg-indigo-950/50" data-testid="expected-xp">
            XP dự kiến: <strong>{expectedXpLabel(preview)}</strong>
          </div>
          <span className="text-xs muted">{XP_HELP}</span>
        </div>
      </div>

      <button type="button" className="self-start text-sm link" onClick={() => setShowMore((s) => !s)}>
        {showMore ? '▾ Ẩn trường tùy chọn' : '▸ Trường tùy chọn (Goal, Milestone, deadline, mô tả)'}
      </button>

      {showMore && (
        <div className="grid grid-cols-12 gap-3 rounded-md border border-dashed border-slate-300 p-3 dark:border-slate-700">
          <Field label="Goal" className="col-span-6">
            <select value={goalId === generalGoalId ? '' : goalId} disabled={locked} onChange={(e) => { setGoalId(e.target.value); setMilestoneIds([]); }}>
              <option value="">— Việc chung (mặc định) —</option>
              {(goals.data ?? []).filter((g) => !g.isSystem).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          </Field>
          <div className="col-span-6 flex flex-col gap-1">
            <span className="text-sm font-medium">Deadline</span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={mode} aria-label="Loại deadline"
                onChange={(e) => { const v = e.target.value as DeadlineMode; setMode(v); if (v === 'none' && priority === 'HIGH') setPriority('MEDIUM'); }}
              >
                <option value="none">Không có</option>
                <option value="date">Chỉ ngày (23:59)</option>
                <option value="datetime">Ngày giờ</option>
              </select>
              {mode === 'date' && <input type="date" value={deadlineDate} onChange={(e) => setDeadlineDate(e.target.value)} aria-label="Ngày deadline" />}
              {mode === 'datetime' && <DateTimePicker label="Ngày giờ deadline" value={deadlineDt} onChange={setDeadlineDt} />}
            </div>
            <span className="text-xs muted">Múi giờ {tz}</span>
          </div>
          {goalId && (
            <div className="col-span-12">
              <span className="text-sm font-medium">Milestone</span>
              {(milestones.data ?? []).length === 0 ? (
                <p className="text-xs muted">Goal này chưa có Milestone.</p>
              ) : (
                <div className="mt-1 flex flex-wrap gap-3">
                  {(milestones.data ?? []).map((ms) => (
                    <label key={ms.id} className="flex items-center gap-1.5">
                      <input
                        type="checkbox" disabled={locked} checked={milestoneIds.includes(ms.id)}
                        onChange={(e) => setMilestoneIds((ids) => (e.target.checked ? [...ids, ms.id] : ids.filter((x) => x !== ms.id)))}
                      />
                      {ms.title}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
          {task && (
            <Field label="Thời lượng thực tế (phút)" className="col-span-4">
              <input type="number" min={1} max={1440} value={actual} disabled={locked} onChange={(e) => setActual(e.target.value)} />
            </Field>
          )}
          <Field label="Mô tả" className="col-span-12">
            <textarea rows={2} value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </div>
      )}

      {isApiError(m.error) && m.error.code === 'HIGH_PRIORITY_LIMIT' ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          <span>{m.error.message}</span>
          <button type="button" className="btn-ghost btn-sm" onClick={() => { setPriority('MEDIUM'); m.reset(); }}>Hạ xuống Trung bình</button>
        </div>
      ) : (
        <ErrorText error={m.error} />
      )}
      <div className="flex items-center justify-end gap-2">
        {formError && title && <span className="text-xs text-rose-600">{formError}</span>}
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Hủy</button>}
        <button type="submit" className="btn-primary" disabled={!!formError || m.isPending}>
          {task ? 'Lưu' : 'Tạo Task'}
        </button>
      </div>
    </form>
    </>
  );
}
