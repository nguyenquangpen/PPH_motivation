import { FRAME, type SpriteSheet } from './useSprite';

/** Vẽ một sprite sheet (khung đầu tiên lặp theo steps()) phóng to `size` px. */
export function SpriteView({ sheet, size, testId = 'mascot-sprite' }: { sheet: SpriteSheet; size: number; testId?: string }) {
  return (
    <div
      data-testid={testId} aria-hidden
      className="mascot-sprite"
      style={{
        width: FRAME, height: FRAME, transform: `scale(${size / FRAME})`, transformOrigin: 'top left',
        backgroundImage: `url(${sheet.url})`, '--frames': sheet.frames,
      } as React.CSSProperties}
    />
  );
}
