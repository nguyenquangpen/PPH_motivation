import { useEffect, useState } from 'react';

/** Khung sprite CraftPix: 32x32, 4 hàng = 4 hướng (down, up, left, right), số khung = chiều rộng / 32. */
export const FRAME = 32;
export type SpriteSheet = { url: string; frames: number };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** apps/web/public/mascot/sprites/<animal>/<Animal>_<Anim>.png (thư mục git-ignored; xem public/mascot/README.md). */
export const spriteUrl = (animal: string, anim: string) => `/mascot/sprites/${animal}/${cap(animal)}_${anim}.png`;

const cache = new Map<string, SpriteSheet | null>();

/** Nạp một sprite; null nếu file không có hoặc không hợp lệ. */
function loadSprite(url: string): Promise<SpriteSheet | null> {
  if (cache.has(url)) return Promise.resolve(cache.get(url) ?? null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ok = img.naturalWidth >= FRAME && img.naturalWidth % FRAME === 0;
      const s = ok ? { url, frames: img.naturalWidth / FRAME } : null;
      cache.set(url, s);
      resolve(s);
    };
    // Server SPA trả index.html cho file không có → không phải ảnh → onerror → dùng hình tạm
    img.onerror = () => { cache.set(url, null); resolve(null); };
    img.src = url;
  });
}

function cachedFirst(urls: string[]): SpriteSheet | null {
  for (const u of urls) {
    if (!cache.has(u)) return null; // chưa biết → chờ nạp
    const s = cache.get(u);
    if (s) return s;
  }
  return null;
}

/** Sprite đầu tiên có thật trong danh sách động tác (thứ tự ưu tiên); null nếu không có cái nào. */
export function useSpriteChain(animal: string, anims: string[]): SpriteSheet | null {
  const key = anims.map((a) => spriteUrl(animal, a)).join('|');
  const [res, setRes] = useState<{ key: string; sheet: SpriteSheet | null } | null>(null);
  useEffect(() => {
    const urls = key.split('|');
    const hit = cachedFirst(urls);
    if (hit) { setRes({ key, sheet: hit }); return; }
    let live = true;
    void (async () => {
      let found: SpriteSheet | null = null;
      for (const u of urls) { found = await loadSprite(u); if (found) break; }
      if (live) setRes({ key, sheet: found });
    })();
    return () => { live = false; };
  }, [key]);
  return res?.key === key ? res.sheet : null;
}

/** Trả về sprite nếu file tồn tại và hợp lệ; ngược lại null (dùng hình tạm). */
export function useSprite(animal = 'fox', anim = 'Idle'): SpriteSheet | null {
  return useSpriteChain(animal, [anim]);
}

/** Chỉ dùng cho test. */
export const clearSpriteCache = () => cache.clear();
