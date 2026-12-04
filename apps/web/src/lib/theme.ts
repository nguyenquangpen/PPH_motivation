/** Phase 7: app luôn ở giao diện sáng, không còn chế độ tối. */
export type Theme = 'light';

export function loadTheme(): Theme {
  return 'light';
}

export function applyTheme(_t: Theme = 'light'): void {
  document.documentElement.classList.remove('dark');
}
