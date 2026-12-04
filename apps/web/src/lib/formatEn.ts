import { DateTime } from 'luxon';
import type { GoalDto, Priority } from '@pph/shared';

/** English display helpers for the Phase 7 UI (24h time, "17 Aug 2026" dates). */
const dt = (iso: string, tz: string) => DateTime.fromISO(iso, { setZone: true }).setZone(tz).setLocale('en');

function dayLabel(d: DateTime, tz: string): string {
  const now = DateTime.now().setZone(tz).setLocale('en');
  const days = Math.round(d.startOf('day').diff(now.startOf('day'), 'days').days);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 1 && days < 7) return d.toFormat('ccc d MMM');
  return d.toFormat('d MMM yyyy');
}

/** "Today 17:00", "Tomorrow 09:00", "Thu 28 Nov 09:00", "17 Aug 2026 09:00". */
export function fmtDueEn(iso: string | null | undefined, tz: string): string {
  if (!iso) return '';
  const d = dt(iso, tz);
  return d.isValid ? `${dayLabel(d, tz)} ${d.toFormat('HH:mm')}` : iso;
}

/** Work session: "Today 19:00 – 20:00". */
export function fmtSessionEn(startIso: string, endIso: string, tz: string): string {
  const a = dt(startIso, tz);
  const b = dt(endIso, tz);
  if (!a.isValid || !b.isValid) return '';
  return `${dayLabel(a, tz)} ${a.toFormat('HH:mm')} – ${b.toFormat('HH:mm')}`;
}

export const PRIORITY_EN: Record<Priority, string> = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };

const GOOGLE_HEX: Record<string, string> = {
  '1': '#a4bdfc', '2': '#7ae7bf', '3': '#dbadff', '4': '#ff887c', '5': '#fbd75b', '6': '#ffb878',
  '7': '#46d6db', '8': '#e1e1e1', '9': '#5484ed', '10': '#51b749', '11': '#dc2127',
};

/** Goal name for display: the system Goal "Việc chung" is shown as "General" (stored name unchanged). */
export const goalLabel = (g: Pick<GoalDto, 'title' | 'isSystem'>) => (g.isSystem ? 'General' : g.title);

/** Goal colour (hex) for dots and pills; falls back to the Google colour, then a neutral purple. */
export function goalColor(g: Pick<GoalDto, 'color' | 'googleColorId'> | undefined): string {
  if (g?.color && /^#[0-9a-f]{6}$/i.test(g.color)) return g.color;
  if (g?.googleColorId && GOOGLE_HEX[g.googleColorId]) return GOOGLE_HEX[g.googleColorId]!;
  return '#8b90a7';
}
