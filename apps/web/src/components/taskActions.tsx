import { DateTimePicker } from './DateTimePicker';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import type { MissedReviewAction, TaskDto } from '@pph/shared';
import { api } from '../api/endpoints';
import { useQuery } from '@tanstack/react-query';
import { qk, TASK_CHANGE, useInvalidate, useReasons, useSettings, useTimezone } from '../api/queries';
import { errorMessage } from '../api/client';
import { localInputToIso } from '../lib/format';
import { undoImpact } from '../lib/undo';
import { ErrorText, Field, Modal, useToast } from './ui';
import { eventFromCompletion, mascotBus } from '../mascot/events';

function completedMessage(t: TaskDto | undefined): string {
  if (!t) return 'Đã hoàn thành Task';
  if (t.xpReceived === 0) return `Đã hoàn thành “${t.title}” · 0 XP — đã đủ 3 việc có XP cho Goal này hôm nay (vẫn tính tiến độ và Streak)`;
  const xp = t.xpReceived ?? t.expectedXp?.immediateXp;
  return `Đã hoàn thành “${t.title}”${xp != null ? ` · +${xp} XP` : ''}`;
}

/** Task lifecycle mutations with consistent invalidation and toasts. */
export function useTaskActions() {
  const inv = useInvalidate();
  const toast = useToast();
  const onError = (e: unknown) => toast(errorMessage(e), 'error');
  const after = () => inv(TASK_CHANGE);

  const complete = useMutation({
    mutationFn: (v: { id: string; actualDuration?: number; completedAt?: string }) => api.completeTask(v.id, v.actualDuration, v.completedAt),
    onSuccess: (t) => { toast(completedMessage(t)); if (t) mascotBus.emit(eventFromCompletion(t)); return after(); },
    onError,
  });
  const start = useMutation({
    mutationFn: (id: string) => api.startTask(id),
    onSuccess: () => { toast('Đã bắt đầu Task'); return after(); },
    onError,
  });
  const undo = useMutation({
    mutationFn: (id: string) => api.undoTask(id),
    onSuccess: () => { toast('Đã hoàn tác Task'); return after(); },
    onError,
  });
  return { complete, start, undo };
}

/** Hoàn thành lùi: đánh dấu xong vào một giờ của hôm qua (Streak giữ nguyên chuỗi). Mặc định: hôm qua đúng giờ của deadline, hoặc 21:00. */
export function BackdateCompleteDialog({ task, onClose }: { task: TaskDto; onClose: () => void }) {
  const tz = useTimezone();
  const { complete } = useTaskActions();
  const yesterday = DateTime.now().setZone(tz).minus({ days: 1 });
  const dl = task.deadline ? DateTime.fromISO(task.deadline).setZone(tz) : null;
  const def = yesterday.set({ hour: dl ? dl.hour : 21, minute: dl ? dl.minute : 0, second: 0, millisecond: 0 });
  const [value, setValue] = useState(def.toFormat("yyyy-LL-dd'T'HH:mm"));
  const iso = localInputToIso(value, tz);
  return (
    <Modal title="Đã xong hôm qua" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">Ghi “{task.title}” là đã xong vào giờ này (chỉ từ đầu ngày hôm qua đến bây giờ). Streak của ngày đó được giữ.</p>
        <DateTimePicker label="Hoàn thành lúc" value={value} onChange={setValue} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Đóng</button>
          <button className="btn-success" disabled={!iso || complete.isPending}
            onClick={() => complete.mutate({ id: task.id, completedAt: iso }, { onSuccess: onClose })}>Xác nhận</button>
        </div>
        <ErrorText error={complete.error} />
      </div>
    </Modal>
  );
}

/** One-click Complete button (Dashboard / lists). */
export function CompleteButton({ task, small = true }: { task: TaskDto; small?: boolean }) {
  const { complete } = useTaskActions();
  const disabled = task.status === 'COMPLETED' || task.status === 'CANCELLED';
  return (
    <button
      className={`btn-success ${small ? 'btn-sm' : ''}`}
      disabled={disabled || complete.isPending}
      onClick={() => complete.mutate({ id: task.id })}
      aria-label={`Hoàn thành ${task.title}`}
    >
      {complete.isPending ? '…' : '✓ Hoàn thành'}
    </button>
  );
}

/** Hộp xác nhận hoàn tác DÙNG CHUNG cho ngăn kéo, trang chi tiết và kéo thẻ khỏi "Hoàn thành". */
export function UndoConfirmDialog({ task, onClose }: { task: TaskDto; onClose: () => void }) {
  const { undo } = useTaskActions();
  const { settings } = useSettings();
  const summary = useQuery({ queryKey: [...qk.xp, 'summary'], queryFn: api.xpSummary });
  const impact = undoImpact(task, settings, Date.now(), summary.data?.spendableXp);
  return (
    <Modal title="Hoàn tác Task" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">Hoàn tác “{task.title}”? Task sẽ quay lại trạng thái Đang làm.</p>
        <p className="text-sm">
          XP sẽ bị đảo: <strong>{impact.reversedXp} XP</strong>
          .
          Thưởng Milestone liên quan (nếu có) cũng có thể bị đảo.
        </p>
        {impact.missedNow && (
          <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
            Task đã quá deadline nên sẽ bị tính là bỏ lỡ ngay sau khi hoàn tác.
            {impact.penaltyApplies
              ? <> Đã hết thời gian ân hạn (Grace) nên sẽ bị phạt khoảng <strong>{impact.penaltyEstimate} XP</strong> (trừ cả XP khả dụng lẫn XP tích lũy) ở lần đánh giá kế tiếp. Nếu chỉ cần sửa thông tin, hãy giữ nguyên và dùng nút Sửa.</>
              : <> Hiện vẫn trong thời gian ân hạn (Grace) hoặc phạt đang tắt.</>}
          </p>
        )}
        <ErrorText error={undo.error} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Giữ nguyên</button>
          <button
            className="btn-danger" disabled={undo.isPending}
            onClick={() => undo.mutate(task.id, { onSuccess: onClose })}
          >
            Xác nhận hoàn tác
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function CancelDialog({ task, onClose }: { task: TaskDto; onClose: () => void }) {
  const inv = useInvalidate();
  const toast = useToast();
  const reasons = useReasons();
  const [tagId, setTagId] = useState('');
  const m = useMutation({
    mutationFn: () => api.cancelTask(task.id, tagId || undefined),
    onSuccess: () => { toast('Đã hủy Task'); onClose(); return inv(TASK_CHANGE); },
  });
  const needTag = task.missed;
  return (
    <Modal title="Hủy Task" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">Hủy “{task.title}”? Task đã hủy không thể chuyển sang trạng thái khác.</p>
        {needTag && (
          <Field label="Lý do (bắt buộc vì Task đang quá hạn)">
            <select value={tagId} onChange={(e) => setTagId(e.target.value)}>
              <option value="">— Chọn lý do —</option>
              {(reasons.data ?? []).map((r) => (
                <option key={r.id} value={r.id}>{r.name}{r.exempt ? ' (miễn phạt)' : ''}</option>
              ))}
            </select>
          </Field>
        )}
        <ErrorText error={m.error} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Đóng</button>
          <button className="btn-danger" disabled={(needTag && !tagId) || m.isPending} onClick={() => m.mutate()}>Hủy Task</button>
        </div>
      </div>
    </Modal>
  );
}

/** `initialDeadline`: hạn mới điền sẵn (YYYY-MM-DD hoặc ISO) khi Owner kéo thả/sửa ngày của Task quá hạn. */
export function MissedReviewDialog({ task, onClose, initialDeadline }: { task: TaskDto; onClose: () => void; initialDeadline?: string | null }) {
  const { settings } = useSettings();
  const inv = useInvalidate();
  const toast = useToast();
  const tz = useTimezone();
  const reasons = useReasons();
  const [tagId, setTagId] = useState(task.missedReasonTagId ?? '');
  // Task đã hủy chỉ được đổi lý do (F-15 rule 5) → action KEEP
  const cancelled = task.status === 'CANCELLED';
  const [action, setAction] = useState<MissedReviewAction>(cancelled ? 'KEEP' : 'RESCHEDULE');
  const [deadline, setDeadline] = useState(() => {
    if (initialDeadline) {
      return /^\d{4}-\d{2}-\d{2}$/.test(initialDeadline)
        ? `${initialDeadline}T23:59`
        : DateTime.fromISO(initialDeadline).setZone(tz).toFormat("yyyy-MM-dd'T'HH:mm");
    }
    return DateTime.now().setZone(tz).plus({ days: 1 }).set({ hour: 23, minute: 59 }).toFormat("yyyy-MM-dd'T'HH:mm");
  });
  const m = useMutation({
    mutationFn: () =>
      api.missedReview(task.id, {
        reasonTagId: tagId, action,
        newDeadline: action === 'RESCHEDULE' ? localInputToIso(deadline, tz) : undefined,
      }),
    onSuccess: () => { toast('Đã review Task quá hạn'); onClose(); return inv(TASK_CHANGE); },
  });
  const ACTIONS: { v: MissedReviewAction; label: string }[] = cancelled
    ? [{ v: 'KEEP', label: 'Chỉ đổi lý do' }]
    : [
      { v: 'RESCHEDULE', label: 'Dời deadline' },
      { v: 'CANCEL', label: 'Hủy Task' },
      { v: 'KEEP', label: 'Giữ nguyên' },
    ];
  return (
    <Modal title={cancelled ? `Đổi lý do bỏ lỡ: ${task.title}` : `Review Task quá hạn: ${task.title}`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {!cancelled && (
          <p className="text-xs muted">
            Dời hạn hoặc hủy với lý do không được miễn sẽ bị trừ ngay toàn bộ XP của việc này (cả XP khả dụng lẫn tích lũy); lý do được miễn thì không bị trừ.
            “Giữ nguyên” sẽ chờ hết {settings.gracePeriodHours} giờ ân hạn.
          </p>
        )}
        <Field label="Lý do">
          <select value={tagId} onChange={(e) => setTagId(e.target.value)}>
            <option value="">— Chọn lý do —</option>
            {(reasons.data ?? []).map((r) => (
              <option key={r.id} value={r.id}>{r.name}{r.exempt ? ' (miễn phạt)' : ''}</option>
            ))}
          </select>
        </Field>
        <fieldset className="flex gap-4">
          <legend className="mb-1 text-sm font-medium">Hành động</legend>
          {ACTIONS.map((a) => (
            <label key={a.v} className="flex items-center gap-1.5">
              <input type="radio" name="review-action" checked={action === a.v} onChange={() => setAction(a.v)} />
              {a.label}
            </label>
          ))}
        </fieldset>
        {action === 'RESCHEDULE' && (
          <Field label="Deadline mới" hint={`Múi giờ ${tz}`}>
            <DateTimePicker label="Deadline mới" value={deadline} onChange={setDeadline} />
          </Field>
        )}
        <ErrorText error={m.error} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Đóng</button>
          <button
            className="btn-primary"
            disabled={!tagId || (action === 'RESCHEDULE' && !deadline) || m.isPending}
            onClick={() => m.mutate()}
          >
            Xác nhận
          </button>
        </div>
      </div>
    </Modal>
  );
}
