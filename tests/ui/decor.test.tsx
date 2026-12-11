// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { pickDecorAsset } from '../../src/ui/decorAssets';
import { DecorSticker } from '../../src/ui/DecorSticker';
import { QuizDB } from '../../src/storage/db';
import { updateSettings } from '../../src/storage/repo';

describe('pickDecorAsset', () => {
  it('chọn theo rng và trả null khi trống', () => {
    expect(pickDecorAsset(['/a.gif', '/b.gif'], () => 0)).toBe('/a.gif');
    expect(pickDecorAsset(['/a.gif', '/b.gif'], () => 0.99)).toBe('/b.gif');
    expect(pickDecorAsset([], () => 0.5)).toBeNull();
  });
});

describe('DecorSticker', () => {
  it('hiện ảnh trang trí: alt rỗng, aria-hidden, không nhận chạm', () => {
    const { container } = render(<DecorSticker assets={['/d/shiro.gif']} rng={() => 0} />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/d/shiro.gif');
    expect(img.getAttribute('alt')).toBe('');
    expect(container.firstElementChild!.getAttribute('aria-hidden')).toBe('true');
    expect(container.firstElementChild!.className).toContain('pointer-events-none');
  });

  it('không hiện gì khi kho ảnh trống hoặc show=false', () => {
    expect(render(<DecorSticker assets={[]} />).container.firstChild).toBeNull();
    expect(render(<DecorSticker assets={['/d/a.gif']} show={false} />).container.firstChild).toBeNull();
  });

  it('theo cài đặt showDecor trong AppData', async () => {
    const db = new QuizDB('decor-setting');
    try {
      await updateSettings(db, { showDecor: false });
      const { container } = render(
        <AppDataProvider db={db}>
          <DecorSticker assets={['/d/a.gif']} rng={() => 0} />
        </AppDataProvider>,
      );
      await waitFor(() => expect(container.querySelector('img')).toBeNull());
    } finally {
      await db.delete();
    }
  });
});
