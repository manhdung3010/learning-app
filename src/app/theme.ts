import type { SettingsRecord } from '../domain/types';

export const THEME_CACHE_KEY = 'quiz-study-ui-prefs';

export type ThemePrefs = Pick<SettingsRecord, 'theme' | 'fontScale'> & {
  reducedMotion?: boolean;
};

export function applyTheme(root: HTMLElement, s: ThemePrefs, prefersDark: boolean): boolean {
  const dark = s.theme === 'dark' || (s.theme === 'system' && prefersDark);
  root.classList.toggle('dark', dark);
  root.classList.toggle('reduce-motion', !!s.reducedMotion);
  const raw = Number.isFinite(s.fontScale) ? s.fontScale : 1;
  const scale = Math.min(1.4, Math.max(0.85, raw));
  root.style.setProperty('--font-scale', String(scale));
  return dark;
}

export function cacheThemePrefs(s: ThemePrefs): void {
  try {
    localStorage.setItem(
      THEME_CACHE_KEY,
      JSON.stringify({ theme: s.theme, fontScale: s.fontScale, reducedMotion: !!s.reducedMotion }),
    );
  } catch {
    // Bỏ qua khi chế độ riêng tư chặn localStorage.
  }
}
