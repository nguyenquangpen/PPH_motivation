/** Hình cáo tạm tự vẽ (SVG), dùng khi chưa có sprite CraftPix trong apps/web/public/mascot/sprites/. */
export function FoxPlaceholder({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="Sócc (placeholder)" shapeRendering="crispEdges" data-testid="mascot-placeholder">
      <path d="M6 4l5 5h10l5-5v10c0 6-5 11-10 11S6 20 6 14z" fill="#ea7a2b" />
      <path d="M8 6l3 3-3 2zM24 6l-3 3 3 2z" fill="#3b2a20" />
      <path d="M9 17c2 3 4 4 7 4s5-1 7-4c-1 5-4 8-7 8s-6-3-7-8z" fill="#fff4e6" />
      <rect x="11" y="13" width="2" height="3" fill="#2b1d14" />
      <rect x="19" y="13" width="2" height="3" fill="#2b1d14" />
      <rect x="15" y="19" width="3" height="2" fill="#2b1d14" />
    </svg>
  );
}
