import { describe, expect, it } from 'vitest';
// @ts-ignore plain JS config, no types
import config from '../tailwind.config.js';

const c = config.theme.extend.colors as Record<string, any>;
const lum = (hex: string) => {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
};
const ratio = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi! + 0.05) / (lo! + 0.05); };

// Backgrounds text can sit on: card, surface/pill, lightest and darkest page-gradient stops, tinted pills.
const BG = { white: '#ffffff', surface: c.surface, gradient1: '#e9edf5', gradient2: '#efecfa', gradient3: '#e6edf8', priSoft: c.pri.soft, grnSoft: c.grn.soft, orgSoft: c.org.soft, redSoft: '#fff1f1' };

describe('WCAG AA text contrast of the design tokens (>= 4.5:1)', () => {
  const pairs: [string, string, string[]][] = [
    ['mut (muted text, placeholder)', c.mut, ['white', 'surface', 'gradient1', 'gradient2', 'gradient3', 'priSoft']],
    ['ink', c.ink, ['white', 'surface', 'gradient1', 'priSoft']],
    ['pri (links, active)', c.pri.DEFAULT, ['white', 'surface', 'priSoft', 'gradient1']],
    ['grn.text (+XP, green pill)', c.grn.text, ['white', 'surface', 'grnSoft']],
    ['red.text (overdue, -XP, red pill)', c.red.text, ['white', 'surface', 'redSoft', 'gradient1']],
    ['org.text (amber pill)', c.org.text, ['white', 'orgSoft']],
    ['white on primary button', '#ffffff', ['pri']],
  ];
  for (const [name, fg, bgs] of pairs) {
    for (const b of bgs) {
      const bg = b === 'pri' ? c.pri.DEFAULT : (BG as Record<string, string>)[b]!;
      it(`${name} on ${b}`, () => expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5));
    }
  }
  it('white on success / danger buttons and error toast', () => {
    expect(ratio('#ffffff', c.grn.text)).toBeGreaterThanOrEqual(4.5);
    expect(ratio('#ffffff', c.red.text)).toBeGreaterThanOrEqual(4.5);
  });
  it('white and light text on the dark High card', () => {
    expect(ratio('#ffffff', c.night)).toBeGreaterThanOrEqual(4.5);
    expect(ratio('#c4c8dc', c.night)).toBeGreaterThanOrEqual(4.5);
    expect(ratio('#ff9d9d', c.night)).toBeGreaterThanOrEqual(4.5);
  });
});
