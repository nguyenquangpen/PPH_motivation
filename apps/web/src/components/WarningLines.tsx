import { useQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { qk } from '../api/queries';

/**
 * Ticket 19: dòng cảnh báo ở đầu mọi trang — chỉ hiển thị chữ (không link, không lọc).
 * - Việc quá hạn: "Bạn có N việc quá hạn"
 * - Lỗi đồng bộ Google: "Đồng bộ Google lỗi: …"
 * Không có gì cần cảnh báo → không render gì.
 */
export function WarningLines() {
  const overdue = useQuery({ queryKey: [...qk.tasks, 'overdue-count'], queryFn: () => api.listTasks({ missed: true }), refetchInterval: 60_000 });
  const cal = useQuery({ queryKey: [...qk.calendar, 'status'], queryFn: api.calendarStatus, retry: false, refetchInterval: 60_000 });
  const n = overdue.data?.length ?? 0;
  const syncError = cal.data?.status === 'ERROR' ? (cal.data.error ?? 'không rõ nguyên nhân') : null;
  if (n === 0 && !syncError) return null;
  return (
    <div role="status" className="flex flex-col gap-1">
      {n > 0 && (
        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200">
          Bạn có {n} việc quá hạn
        </p>
      )}
      {syncError && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Đồng bộ Google lỗi: {syncError}
        </p>
      )}
    </div>
  );
}
