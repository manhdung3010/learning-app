// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPwaController, type BeforeInstallPromptEvent } from '../../src/app/pwa';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createPwaController', () => {
  it('theo dõi trạng thái online / offline qua sự kiện trình duyệt', () => {
    const ctrl = createPwaController({ initialOnline: true });
    expect(ctrl.getSnapshot().online).toBe(true);

    window.dispatchEvent(new Event('offline'));
    expect(ctrl.getSnapshot().online).toBe(false);

    window.dispatchEvent(new Event('online'));
    expect(ctrl.getSnapshot().online).toBe(true);
    ctrl.dispose();
  });

  it('bắt beforeinstallprompt và gọi prompt() khi người dùng bấm cài đặt', async () => {
    const ctrl = createPwaController({ initialOnline: true });
    const prompt = vi.fn().mockResolvedValue(undefined);
    const ev = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
    }) as BeforeInstallPromptEvent;

    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(ctrl.getSnapshot().canInstall).toBe(true);

    const accepted = await ctrl.install();
    expect(accepted).toBe(true);
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(ctrl.getSnapshot().canInstall).toBe(false);
    ctrl.dispose();
  });

  it('bật needRefresh khi SW báo bản mới và gọi updateSW khi người dùng xác nhận', async () => {
    const updateSw = vi.fn().mockResolvedValue(undefined);
    let triggerNeedRefresh: (() => void) | undefined;
    const ctrl = createPwaController({
      initialOnline: true,
      registerSw: (cbs) => {
        triggerNeedRefresh = cbs.onNeedRefresh;
        return updateSw;
      },
    });
    expect(ctrl.getSnapshot().needRefresh).toBe(false);
    triggerNeedRefresh?.();
    expect(ctrl.getSnapshot().needRefresh).toBe(true);

    await ctrl.applyUpdate();
    expect(updateSw).toHaveBeenCalledWith(true);
    ctrl.dispose();
  });
});
