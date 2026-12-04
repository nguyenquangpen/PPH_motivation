import { DateTime } from 'luxon';

const at = (iso: string, tz: string) => DateTime.fromISO(iso, { setZone: true }).setZone(tz).setLocale('en-GB');

/** "Today", "Tomorrow", "Yesterday", otherwise "17 Aug" (with the year when it is not the current one). */
export function dayLabel(iso: string, tz: string, nowIso?: string): string {
  const d = at(iso, tz);
  if (!d.isValid) return iso;
  const now = (nowIso ? at(nowIso, tz) : DateTime.now().setZone(tz)).setLocale('en-GB');
  const diff = Math.round(d.startOf('day').diff(now.startOf('day'), 'days').days);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return d.toFormat(d.year === now.year ? 'd LLL' : 'd LLL yyyy');
}

/** 24h clock "19:00". */
export const timeLabel = (iso: string, tz: string): string => at(iso, tz).toFormat('HH:mm');

/** "17 Aug 2026 10:00" style date + time. */
export const dateTimeLabel = (iso: string, tz: string): string => at(iso, tz).toFormat('d LLL yyyy HH:mm');

/** Greeting by the machine's local hour: morning < 12, afternoon < 18, evening otherwise. */
export function greeting(hour: number = new Date().getHours()): string {
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}
