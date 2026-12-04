import type { GoalDto } from '@pph/shared';

/** Google Calendar event colours (colorId 1..11), matching the palette the server uses to colour events by Goal. */
export const GOOGLE_COLORS: Record<string, { name: string; hex: string }> = {
  '1': { name: 'Lavender', hex: '#a4bdfc' }, '2': { name: 'Sage', hex: '#7ae7bf' }, '3': { name: 'Grape', hex: '#dbadff' },
  '4': { name: 'Flamingo', hex: '#ff887c' }, '5': { name: 'Banana', hex: '#fbd75b' }, '6': { name: 'Tangerine', hex: '#ffb878' },
  '7': { name: 'Peacock', hex: '#46d6db' }, '8': { name: 'Graphite', hex: '#e1e1e1' }, '9': { name: 'Blueberry', hex: '#5484ed' },
  '10': { name: 'Basil', hex: '#51b749' }, '11': { name: 'Tomato', hex: '#dc2127' },
};

/** Which Google colour a Goal maps to; warns when another Goal shares it (those events would fall into "General"). */
export function GoogleColorInfo({ g }: { g: Pick<GoalDto, 'googleColorId' | 'googleColorShared' | 'googleColorSharedWith'> }) {
  const c = g.googleColorId ? GOOGLE_COLORS[g.googleColorId] : undefined;
  if (!c) return null;
  return (
    <div className="text-sm" data-testid="google-color-info">
      <span className="inline-flex items-center gap-2">
        <span aria-hidden className="inline-block h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: c.hex }} />
        Google Calendar colour: <strong>{c.name}</strong>
      </span>
      {g.googleColorShared && (
        <p role="alert" className="mt-2 rounded-ctl bg-org-soft px-3 py-2 text-xs font-semibold text-[#b86a14]" data-testid="google-color-warning">
          Same colour as {g.googleColorSharedWith.join(', ')}: events of this colour in the PPH calendar will become "General" tasks. Change the colour of one of the Goals.
        </p>
      )}
    </div>
  );
}
