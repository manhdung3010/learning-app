import type { SettingsRecord } from '../domain/types';

export function applyTheme(
  root: HTMLElement,
  s: Pick<SettingsRecord, 'theme' | 'fontScale'>,
  prefersDark: boolean,
): boolean {
  const dark = s.theme === 'dark' || (s.theme === 'system' && prefersDark);
  root.classList.toggle('dark', dark);
  const raw = Number.isFinite(s.fontScale) ? s.fontScale : 1;
  const scale = Math.min(1.4, Math.max(0.85, raw));
  root.style.setProperty('--font-scale', String(scale));
  return dark;
}
