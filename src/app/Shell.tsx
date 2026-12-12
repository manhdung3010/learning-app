import { useEffect, useRef, useState, type ReactNode } from 'react';
import { updateSettings } from '../storage/repo';
import { requestPersistentStorage } from '../storage/persist';
import { cx } from '../ui/cx';
import { Icon } from '../ui/Icon';
import { useAppData } from './AppData';
import { NAV_ITEMS, activeTab, isFullscreen } from './nav';
import { hrefFor, type Route } from './route';
import { usePwa } from './pwa';
import { applyTheme, cacheThemePrefs } from './theme';
import { BackgroundFX } from '../ui/BackgroundFX';
import { ClickSparkles } from '../ui/ClickSparkles';
import { PixelCat } from '../ui/PixelCat';
import { WanderingPal } from '../ui/WanderingPal';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function usePrefersDark(): boolean {
  const [dark, setDark] = useState(() => window.matchMedia?.(DARK_QUERY).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(DARK_QUERY);
    if (!mq) return;
    const on = () => setDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return dark;
}
export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const { db, settings, refresh } = useAppData();
  const prefersDark = usePrefersDark();
  const pwa = usePwa();
  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
  const [themeError, setThemeError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  useEffect(() => {
    applyTheme(document.documentElement, settings, prefersDark);
    cacheThemePrefs(settings);
  }, [settings, prefersDark]);

  async function toggleTheme() {
    setThemeError(null);
    try {
      await updateSettings(db, { theme: isDark ? 'light' : 'dark' });
      await refresh();
    } catch {
      if (mounted.current) setThemeError('Không lưu được giao diện. Hãy thử lại.');
    }
  }

  const fullscreen = isFullscreen(route.path);
  const tab = activeTab(route.path);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col md:max-w-3xl">
      <BackgroundFX />
      <ClickSparkles />
      <WanderingPal show={fullscreen ? false : undefined} />
      <PixelCat show={fullscreen ? false : undefined} interactive />
      {!fullscreen && (
        <header className="flex items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
          <a href={hrefFor('/')} className="inline-flex min-h-11 items-center text-xl font-black text-primary">
            Ôn luyện trắc nghiệm
          </a>
          <div className="flex items-center gap-2">
            <a
              href={hrefFor('/settings')}
              aria-label="Cài đặt"
              aria-current={route.path === '/settings' ? 'page' : undefined}
              className="clay clay-press grid size-11 place-items-center bg-surface text-ink"
            >
              <Icon name="settings" />
            </a>
            <button
              type="button"
              onClick={() => void toggleTheme()}
              aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="clay clay-press grid size-11 place-items-center bg-surface text-ink"
            >
              <Icon name={isDark ? 'sun' : 'moon'} />
            </button>
          </div>
        </header>
      )}
      <main
        id="main"
        tabIndex={-1}
        className={cx('flex-1 px-4 focus:outline-none', fullscreen ? 'pb-6 pt-[max(1rem,env(safe-area-inset-top))]' : 'pb-32 pt-7')}
      >
        {!fullscreen && !pwa.online && (
          <p
            role="status"
            className="mb-3 flex items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2 text-xs font-extrabold text-ink-soft"
          >
            <Icon name="wifiOff" className="size-4" />
            Đang ngoại tuyến — dữ liệu vẫn lưu trên máy.
          </p>
        )}
        {!fullscreen && pwa.needRefresh && (
          <div role="status" className="clay mb-3 flex items-center justify-between gap-2 bg-surface p-3 text-sm font-bold">
            <span>Đã có phiên bản mới của ứng dụng.</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void pwa.applyUpdate()}
                className="min-h-11 rounded-full bg-primary px-4 font-extrabold text-on-primary"
              >
                Cập nhật
              </button>
              <button type="button" onClick={pwa.dismissUpdate} className="min-h-11 px-2 font-bold text-ink-soft">
                Để sau
              </button>
            </div>
          </div>
        )}
        {!fullscreen && themeError && (
          <p role="alert" className="mb-3 rounded-2xl bg-bad-bg p-3 text-sm font-bold">
            {themeError}
          </p>
        )}
        {children}
      </main>
      {!fullscreen && (
        <nav
          aria-label="Điều hướng chính"
          className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-xl md:max-w-3xl"
        >
          <ul className="clay m-2 mb-[max(0.5rem,env(safe-area-inset-bottom))] flex gap-1 bg-surface p-1.5">
            {NAV_ITEMS.map((item) => {
              const active = item.path === tab;
              return (
                <li key={item.path} className="flex-1">
                  <a
                    href={hrefFor(item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-extrabold',
                      active ? 'bg-primary text-on-primary' : 'text-ink-soft',
                    )}
                  >
                    <Icon name={item.icon} className="size-5" />
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
