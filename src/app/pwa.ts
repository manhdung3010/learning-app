import { useSyncExternalStore } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaSnapshot {
  online: boolean;
  canInstall: boolean;
  needRefresh: boolean;
  offlineReady: boolean;
}

type UpdateSwFn = (reloadPage?: boolean) => Promise<void>;
type RegisterSwFn = (cbs: { onNeedRefresh: () => void; onOfflineReady: () => void }) => UpdateSwFn;

export function createPwaController(opts: {
  initialOnline?: boolean;
  registerSw?: RegisterSwFn;
} = {}) {
  let state: PwaSnapshot = {
    online: opts.initialOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true),
    canInstall: false,
    needRefresh: false,
    offlineReady: false,
  };
  let deferred: BeforeInstallPromptEvent | null = null;
  let updateSw: UpdateSwFn | null = null;
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const fn of listeners) fn();
  };
  const patch = (next: Partial<PwaSnapshot>) => {
    state = { ...state, ...next };
    emit();
  };

  const onOnline = () => patch({ online: true });
  const onOffline = () => patch({ online: false });
  const onBeforeInstall = (e: Event) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    patch({ canInstall: true });
  };
  const onInstalled = () => {
    deferred = null;
    patch({ canInstall: false });
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
  }

  if (opts.registerSw) {
    updateSw = opts.registerSw({
      onNeedRefresh: () => patch({ needRefresh: true }),
      onOfflineReady: () => patch({ offlineReady: true }),
    });
  }

  return {
    getSnapshot: (): PwaSnapshot => state,
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    setUpdateSw: (fn: UpdateSwFn) => {
      updateSw = fn;
    },
    notifyNeedRefresh: () => patch({ needRefresh: true }),
    notifyOfflineReady: () => patch({ offlineReady: true }),
    install: async (): Promise<boolean> => {
      if (!deferred) return false;
      const ev = deferred;
      deferred = null;
      patch({ canInstall: false });
      try {
        await ev.prompt();
        const choice = await ev.userChoice;
        return choice.outcome === 'accepted';
      } catch {
        return false;
      }
    },
    applyUpdate: async (): Promise<void> => {
      patch({ needRefresh: false });
      if (updateSw) await updateSw(true);
    },
    dismissUpdate: () => patch({ needRefresh: false, offlineReady: false }),
    dispose: () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        window.removeEventListener('beforeinstallprompt', onBeforeInstall);
        window.removeEventListener('appinstalled', onInstalled);
      }
      listeners.clear();
    },
  };
}

const singleton = createPwaController();
let registered = false;

export function initPwa(): void {
  if (registered || typeof window === 'undefined' || import.meta.env.VITEST) return;
  registered = true;
  void import('virtual:pwa-register')
    .then(({ registerSW }) => {
      const fn = registerSW({
        onNeedRefresh: () => singleton.notifyNeedRefresh(),
        onOfflineReady: () => singleton.notifyOfflineReady(),
      });
      singleton.setUpdateSw(fn);
    })
    .catch(() => {
      // Môi trường dev không bật SW hoặc không hỗ trợ.
    });
}

export function usePwa() {
  const snap = useSyncExternalStore(singleton.subscribe, singleton.getSnapshot, singleton.getSnapshot);
  return {
    ...snap,
    install: singleton.install,
    applyUpdate: singleton.applyUpdate,
    dismissUpdate: singleton.dismissUpdate,
  };
}
