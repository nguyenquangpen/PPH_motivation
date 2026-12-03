import { useEffect, useState } from 'react';

/** Khung sprite CraftPix: 32x32, 4 hàng = 4 hướng (down, up, left, right), số khung = chiều rộng / 32. */
export const FRAME = 32;
export type SpriteSheet = { url: string; frames: number };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** apps/web/public/mascot/sprites/<animal>/<Animal>_<Anim>.png (thư mục git-ignored; xem public/mascot/README.md). */
export const spriteUrl = (animal: string, anim: string) => `/mascot/sprites/${animal}/${cap(animal)}_${anim}.png`;

const cache = new Map<string, SpriteSheet | null>();

/** Trả về sprite nếu file tồn tại và hợp lệ; ngược lại null (dùng hình tạm). */
export function useSprite(animal = 'fox', anim = 'Idle'): SpriteSheet | null {
  const url = spriteUrl(animal, anim);
  const [sheet, setSheet] = useState<SpriteSheet | null>(cache.get(url) ?? null);
  useEffect(() => {
    if (cache.has(url)) { setSheet(cache.get(url) ?? null); return; }
    let live = true;
    const img = new Image();
    img.onload = () => {
      const ok = img.naturalWidth >= FRAME && img.naturalWidth % FRAME === 0;
      const s = ok ? { url, frames: img.naturalWidth / FRAME } : null;
      cache.set(url, s);
      if (live) setSheet(s);
    };
    // Server SPA trả index.html cho file không có → không phải ảnh → onerror → dùng hình tạm
    img.onerror = () => { cache.set(url, null); if (live) setSheet(null); };
    img.src = url;
    return () => { live = false; };
  }, [url]);
  return sheet;
}

/** Chỉ dùng cho test. */
export const clearSpriteCache = () => cache.clear();
