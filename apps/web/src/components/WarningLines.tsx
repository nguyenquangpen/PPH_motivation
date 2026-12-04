import { useQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { qk, useOverdueCount } from '../api/queries';

/**
 * Ticket 19: dòng cảnh báo ở đầu mọi trang — chỉ hiển thị chữ (không link, không lọc).
 * - Việc quá hạn: "Bạn có N việc quá hạn"
 * - Lỗi đồng bộ Google: "Đồng bộ Google lỗi: …"
 * Không có gì cần cảnh báo → không render gì.
 */
export function WarningLines() {
  const n = useOverdueCount();
  const cal = useQuery({ queryKey: [...qk.calendar, 'status'], queryFn: api.calendarStatus, retry: false, refetchInterval: 60_000 });
  const syncError = cal.data?.status === 'ERROR' ? (cal.data.error ?? 'không rõ nguyên nhân') : null;
  if (n === 0 && !syncError) return null;
  return (
    <div role="status" className="flex flex-col gap-1">
      {n > 0 && (
        <p className="rounded-ctl bg-[#fff1f1] px-4 py-2.5 text-[13px] font-semibold text-[#b4232a]">
          You have {n} overdue {n === 1 ? 'task' : 'tasks'}
        </p>
      )}
      {syncError && (
        <p className="rounded-ctl bg-org-soft px-4 py-2.5 text-[13px] font-semibold text-[#b86a14]">
          Đồng bộ Google lỗi: {syncError}
        </p>
      )}
    </div>
  );
}
