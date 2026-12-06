import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { qk, useOverdue } from '../api/queries';
import { chooseBaseMood, type BaseMood } from './baseMood';
import { eventFromNotification, type MascotEvent } from './events';

export const FEED_MS = 15_000;

/**
 * Nguồn sự kiện: bảng notifications (kể cả loại silent). Lần tải đầu chỉ ghi nhớ — thông báo có sẵn lúc mở app không phát lại;
 * thông báo mới (theo id) được báo đúng một lần, cũ trước mới sau.
 */
export function useMascotFeed(onEvent: (e: MascotEvent) => void): void {
  const q = useQuery({ queryKey: qk.notifications, queryFn: api.listNotifications, refetchInterval: FEED_MS });
  const seen = useRef<Set<string> | null>(null);
  const cb = useRef(onEvent);
  cb.current = onEvent;
  useEffect(() => {
    const items = q.data?.items;
    if (!items) return;
    if (!seen.current) { seen.current = new Set(items.map((n) => n.id)); return; }
    const fresh = items.filter((n) => !seen.current!.has(n.id)).reverse();
    for (const n of fresh) {
      seen.current.add(n.id);
      const e = eventFromNotification(n);
      if (e) cb.current(e);
    }
  }, [q.data]);
}

/** Base mood from real data, recomputed on every feed poll: overdue count and today's done/total (cancelled and overdue tasks are not counted as today's). */
export function useBaseMood(): BaseMood {
  const { count: overdue } = useOverdue(FEED_MS);
  const today = useQuery({ queryKey: [...qk.tasks, 'today-mascot'], queryFn: () => api.listTasks({ due: 'today' }), refetchInterval: FEED_MS });
  const list = (today.data ?? []).filter((t) => t.status !== 'CANCELLED' && !t.missed);
  return chooseBaseMood(overdue, list.filter((t) => t.status === 'COMPLETED').length, list.length);
}
