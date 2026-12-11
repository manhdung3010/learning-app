/// <reference types="node" />
import { readFileSync } from 'node:fs';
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

const CSS = readFileSync('src/index.css', 'utf8');

function block(selector: string): Record<string, string> {
  const m = CSS.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`));
  const out: Record<string, string> = {};
  for (const [, k, v] of (m?.[1] ?? '').matchAll(/--([\w-]+):\s*([^;]+);/g)) out[k!] = v!.trim();
  return out;
}

const LIGHT = block(':root');
const DARK = { ...LIGHT, ...block('\\.dark') };
const NIGHT = '#1e1b3a';

// Giá trị pastel đã chốt trong spec; ghim để không bị đổi âm thầm.
const PASTEL_LIGHT = {
  bg: '#fff4f8', surface: '#ffffff', 'surface-2': '#ffe8f1', ink: '#3d2433',
  'ink-soft': '#7a4a63', line: '#f8cfe0', primary: '#be185d', 'on-primary': '#ffffff',
};
const PASTEL_DARK = {
  bg: '#1f1226', surface: '#2b1a35', 'surface-2': '#3a2347', ink: '#fdf0f6',
  'ink-soft': '#dbb6cb', line: '#50325f', primary: '#f9a8d4', 'on-primary': '#2b1226',
};

describe('bảng màu pastel', () => {
  it('chế độ sáng đúng giá trị đã chốt', () => {
    for (const [k, v] of Object.entries(PASTEL_LIGHT)) expect(LIGHT[k], k).toBe(v);
  });
  it('chế độ tối đúng giá trị đã chốt', () => {
    for (const [k, v] of Object.entries(PASTEL_DARK)) expect(DARK[k], k).toBe(v);
  });
});

describe('tương phản chữ (đọc từ src/index.css)', () => {
  for (const [name, tokens] of [['sáng', LIGHT], ['tối', DARK]] as const) {
    it(`mọi cặp token ở chế độ ${name} đạt ≥ 4.5:1`, () => {
      const pairs: Array<[string, string]> = [
        ['ink', 'bg'], ['ink', 'surface'], ['ink', 'surface-2'],
        ['ink-soft', 'surface'], ['ink-soft', 'bg'], ['ink-soft', 'surface-2'],
        ['primary', 'surface'], ['primary', 'bg'], ['primary', 'surface-2'],
        ['on-primary', 'primary'], ['on-blue', 'blue'], ['on-green', 'green'], ['on-red', 'red'],
        ['ink', 'ok-bg'], ['ink', 'bad-bg'], ['red', 'surface'],
      ];
      const bad = pairs
        .filter(([fg, bg]) => ratio(tokens[fg]!, tokens[bg]!) < 4.5)
        .map(([fg, bg]) => `${fg}/${bg}`);
      expect(bad).toEqual([]);
    });
  }

  it('chữ tối trên các nhãn cam/hồng/vàng đạt ≥ 4.5:1', () => {
    const bad = ['orange', 'pink', 'yellow']
      .filter((k) => ratio(NIGHT, LIGHT[k]!) < 4.5)
      .map((k) => `night/${k}`);
    expect(bad).toEqual([]);
  });
});
