/** @type {import('tailwindcss').Config} */
export default {
  // Phase 7: app luôn sáng — không dùng class 'dark'
  darkMode: 'class',
  // relative: true → glob tính theo thư mục chứa file này, không phụ thuộc thư mục đang chạy lệnh (E2E, Electron)
  content: { relative: true, files: ['./index.html', './src/**/*.{ts,tsx}'] },
  theme: {
    extend: {
      colors: {
        ink: '#15172e',
        // text-safe muted (>= 4.5:1 on white, surface #f1f2f8 and the gradient background)
        mut: '#5f6584',
        pri: { DEFAULT: '#5b3fd1', soft: '#ece8fb', dark: '#3a24a8' },
        // DEFAULT = fills / bars / dots only; text = text and white-on-fill (>= 4.5:1)
        grn: { DEFAULT: '#3fbf7f', soft: '#dcf5e8', text: '#16794a' },
        org: { DEFAULT: '#f5a04a', soft: '#fdeedb', text: '#9a5a0e' },
        red: { DEFAULT: '#e5484d', text: '#c4262c' },
        surface: '#f1f2f8',
        night: '#242838',
      },
      borderRadius: { card: '20px', ctl: '12px', pill: '20px' },
      boxShadow: {
        card: '0 4px 22px rgba(60,70,120,.07)',
        pri: '0 6px 16px rgba(91,63,209,.28)',
        shell: '0 20px 60px rgba(60,70,120,.15)',
      },
      fontFamily: { sans: ['"Plus Jakarta Sans Variable"', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
