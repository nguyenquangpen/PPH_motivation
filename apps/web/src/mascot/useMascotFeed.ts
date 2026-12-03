import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { qk } from '../api/queries';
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
