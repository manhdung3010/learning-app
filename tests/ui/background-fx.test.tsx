// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { BackgroundFX, FX_SHAPES } from '../../src/ui/BackgroundFX';
import { QuizDB } from '../../src/storage/db';
import { updateSettings } from '../../src/storage/repo';

describe('BackgroundFX', () => {
  it('là lớp trang trí: ẩn với trợ năng, không bắt chạm, không có phần tử tương tác', () => {
    const { container } = render(<BackgroundFX />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.className).toContain('pointer-events-none');
    expect(root.className).toContain('fixed');
    expect(root.querySelectorAll('a,button,input,[tabindex]').length).toBe(0);
    expect(root.querySelectorAll('.fx-shape').length).toBe(FX_SHAPES.length);
    expect(root.querySelectorAll('.fx-blob').length).toBeGreaterThanOrEqual(3);
  });

  it('các hình có thông số khác nhau (vị trí, kích cỡ, thời lượng)', () => {
    expect(new Set(FX_SHAPES.map((s) => s.x)).size).toBe(FX_SHAPES.length);
    expect(new Set(FX_SHAPES.map((s) => s.dur)).size).toBeGreaterThan(4);
    expect(new Set(FX_SHAPES.map((s) => s.kind)).size).toBeGreaterThanOrEqual(4);
  });

  it('show=false thì không hiện', () => {
    const { container } = render(<BackgroundFX show={false} />);
    expect(container.firstElementChild).toBeNull();
  });

  it('ẩn khi tắt "Hiệu ứng động" trong cài đặt', async () => {
    const db = new QuizDB('bgfx-fx-off');
    try {
      await updateSettings(db, { showFx: false });
      const { container } = render(
        <AppDataProvider db={db}>
          <BackgroundFX />
        </AppDataProvider>,
      );
      await waitFor(() => expect(container.querySelector('.fx-shape')).toBeNull());
    } finally {
      await db.delete();
    }
  });

  it('ẩn khi tắt "Hình trang trí" trong cài đặt', async () => {
    const db = new QuizDB('bgfx-off');
    try {
      await updateSettings(db, { showDecor: false });
      const { container } = render(
        <AppDataProvider db={db}>
          <BackgroundFX />
        </AppDataProvider>,
      );
      await waitFor(() => expect(container.querySelector('.fx-shape')).toBeNull());
    } finally {
      await db.delete();
    }
  });
});
