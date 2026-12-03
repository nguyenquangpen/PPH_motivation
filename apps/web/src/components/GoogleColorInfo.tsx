import type { GoalDto } from '@pph/shared';

/** Màu Event Google Calendar (colorId 1..11) — khớp bảng màu server dùng khi tô Event theo Goal. */
export const GOOGLE_COLORS: Record<string, { name: string; hex: string }> = {
  '1': { name: 'Oải hương', hex: '#a4bdfc' }, '2': { name: 'Xanh xô thơm', hex: '#7ae7bf' }, '3': { name: 'Nho', hex: '#dbadff' },
  '4': { name: 'Hồng hạc', hex: '#ff887c' }, '5': { name: 'Chuối', hex: '#fbd75b' }, '6': { name: 'Quýt', hex: '#ffb878' },
  '7': { name: 'Lam khổng tước', hex: '#46d6db' }, '8': { name: 'Than chì', hex: '#e1e1e1' }, '9': { name: 'Việt quất', hex: '#5484ed' },
  '10': { name: 'Húng quế', hex: '#51b749' }, '11': { name: 'Cà chua', hex: '#dc2127' },
};

/** Ticket 24: Goal ứng với màu Google nào; cảnh báo khi Goal khác cùng màu (Event màu đó sẽ rơi vào "Việc chung"). */
export function GoogleColorInfo({ g }: { g: Pick<GoalDto, 'googleColorId' | 'googleColorShared' | 'googleColorSharedWith'> }) {
  const c = g.googleColorId ? GOOGLE_COLORS[g.googleColorId] : undefined;
  if (!c) return null;
  return (
    <div className="text-sm" data-testid="google-color-info">
      <span className="inline-flex items-center gap-2">
        <span aria-hidden className="inline-block h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: c.hex }} />
        Màu Google Calendar: <strong>{c.name}</strong>
      </span>
      {g.googleColorShared && (
        <p role="alert" className="mt-1 text-xs text-amber-700" data-testid="google-color-warning">
          Trùng màu với Goal {g.googleColorSharedWith.join(', ')}: Event màu này trong lịch PPH sẽ thành Task "Việc chung". Hãy đổi màu một trong các Goal.
        </p>
      )}
    </div>
  );
}
