import { FRAME, type SpriteSheet } from './useSprite';

/** Vẽ một sprite sheet (khung đầu tiên lặp theo steps()) phóng to `size` px. `once`: chơi một lượt rồi giữ khung cuối (Death). */
export function SpriteView({ sheet, size, testId = 'mascot-sprite', once = false }: { sheet: SpriteSheet; size: number; testId?: string; once?: boolean }) {
  return (
    <div
      data-testid={testId} aria-hidden data-once={once ? 'true' : undefined}
      className={once ? 'mascot-sprite mascot-sprite-once' : 'mascot-sprite'}
      style={{
        width: FRAME, height: FRAME, transform: `scale(${size / FRAME})`, transformOrigin: 'top left',
        backgroundImage: `url(${sheet.url})`, '--frames': sheet.frames, '--last': Math.max(1, sheet.frames - 1),
      } as React.CSSProperties}
    />
  );
}
