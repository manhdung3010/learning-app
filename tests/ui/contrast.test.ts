import { describe, expect, it } from 'vitest';

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// [chữ, nền, mô tả]. Phải khớp các token trong src/index.css.
const LIGHT: Array<[string, string, string]> = [
  ['#1e1b3a', '#fbf7ff', 'ink/bg'],
  ['#1e1b3a', '#ffffff', 'ink/surface'],
  ['#1e1b3a', '#f3ecff', 'ink/surface-2'],
  ['#55507a', '#ffffff', 'ink-soft/surface'],
  ['#55507a', '#fbf7ff', 'ink-soft/bg'],
  ['#55507a', '#f3ecff', 'ink-soft/surface-2'],
  ['#7c3aed', '#ffffff', 'primary/surface'],
  ['#7c3aed', '#fbf7ff', 'primary/bg'],
  ['#ffffff', '#7c3aed', 'on-primary/primary'],
  ['#ffffff', '#2563eb', 'on-blue/blue'],
  ['#ffffff', '#15803d', 'on-green/green'],
  ['#ffffff', '#dc2626', 'on-red/red'],
  ['#1e1b3a', '#ff8a1f', 'night/orange'],
  ['#1e1b3a', '#ff5c93', 'night/pink'],
  ['#1e1b3a', '#ffc41f', 'night/yellow'],
  ['#1e1b3a', '#dcfce7', 'ink/ok-bg'],
  ['#1e1b3a', '#fee2e2', 'ink/bad-bg'],
  ['#dc2626', '#ffffff', 'red text/surface'],
];
const DARK: Array<[string, string, string]> = [
  ['#f4f0ff', '#17122b', 'ink/bg'],
  ['#f4f0ff', '#241d42', 'ink/surface'],
  ['#f4f0ff', '#2f2656', 'ink/surface-2'],
  ['#bdb4e6', '#241d42', 'ink-soft/surface'],
  ['#bdb4e6', '#17122b', 'ink-soft/bg'],
  ['#bdb4e6', '#2f2656', 'ink-soft/surface-2'],
  ['#a78bfa', '#17122b', 'primary/bg'],
  ['#a78bfa', '#2f2656', 'primary/surface-2'],
  ['#1e1b3a', '#a78bfa', 'on-primary/primary'],
  ['#1e1b3a', '#60a5fa', 'on-blue/blue'],
  ['#1e1b3a', '#4ade80', 'on-green/green'],
  ['#1e1b3a', '#f87171', 'on-red/red'],
  ['#f4f0ff', '#12351f', 'ink/ok-bg'],
  ['#f4f0ff', '#3f1620', 'ink/bad-bg'],
  ['#f87171', '#241d42', 'red text/surface'],
];

describe('tương phản chữ', () => {
  for (const [name, set] of [['sáng', LIGHT], ['tối', DARK]] as const) {
    it(`mọi cặp ở chế độ ${name} đạt ≥ 4.5:1`, () => {
      const bad = set.filter(([fg, bg]) => ratio(fg, bg) < 4.5).map(([, , d]) => d);
      expect(bad).toEqual([]);
    });
  }
});
