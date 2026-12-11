// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { SettingsScreen } from '../../src/features/settings/SettingsScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getSettings, listQuestions } from '../../src/storage/repo';
import { exportBackup } from '../../src/storage/backup';
import type { ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-11';

function makeItem(id: string): ImportItem {
  const question: Question = {
    id,
    type: 'single',
    text: `Câu ${id}?`,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
  return { question, previousResult: null };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`settings-${n++}`);
});
afterEach(async () => {
  vi.restoreAllMocks();
  delete (URL as unknown as Record<string, unknown>).createObjectURL;
  delete (URL as unknown as Record<string, unknown>).revokeObjectURL;
  await db.delete();
});

describe('SettingsScreen', () => {
  it('chỉnh giao diện, cỡ chữ, giảm hiệu ứng, mục tiêu ngày và giới hạn câu mới', async () => {
    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Cài đặt' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Tối' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tăng cỡ chữ' }));
    await userEvent.click(screen.getByRole('button', { name: /Giảm hiệu ứng/ }));
    await userEvent.click(screen.getByRole('button', { name: '30 câu/ngày' }));

    await waitFor(async () => {
      const s = await getSettings(db);
      expect(s.theme).toBe('dark');
      expect(s.fontScale).toBeCloseTo(1.05, 2);
      expect(s.reducedMotion).toBe(true);
      expect(s.dailyGoal).toBe(30);
    });
  });

  it('công tắc "Hiện mèo" mặc định bật và lưu showCat khi bấm', async () => {
    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    await screen.findByRole('heading', { name: 'Cài đặt' });
    const btn = screen.getByRole('button', { name: /Mèo đang hiện/ });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(btn);
    await waitFor(async () => {
      expect((await getSettings(db)).showCat).toBe(false);
    });
    expect((await screen.findByRole('button', { name: /Mèo đang ẩn/ })).getAttribute('aria-pressed')).toBe('false');
  });

  it('công tắc "Hình trang trí" mặc định bật và lưu showDecor khi bấm', async () => {
    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    await screen.findByRole('heading', { name: 'Cài đặt' });
    const btn = screen.getByRole('button', { name: /Trang trí đang hiện/ });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(btn);
    await waitFor(async () => {
      expect((await getSettings(db)).showDecor).toBe(false);
    });
    expect(await screen.findByRole('button', { name: /Trang trí đang ẩn/ })).toBeTruthy();
  });

  it('công tắc "Hiệu ứng động" mặc định bật và lưu showFx khi bấm', async () => {
    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    await screen.findByRole('heading', { name: 'Cài đặt' });
    const btn = screen.getByRole('button', { name: /Hiệu ứng đang bật/ });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(btn);
    await waitFor(async () => {
      expect((await getSettings(db)).showFx).toBe(false);
    });
    expect(await screen.findByRole('button', { name: /Hiệu ứng đang tắt/ })).toBeTruthy();
  });

  it('xuất sao lưu cập nhật lastBackupAt; file lỗi báo lỗi không ghi đè; file hợp lệ mở hộp xác nhận kèm xem trước rồi khôi phục', async () => {
    await addQuestions(db, [makeItem('old1')], TODAY);
    const otherDb = new QuizDB(`settings-src-${n++}`);
    await addQuestions(otherDb, [makeItem('new1'), makeItem('new2')], TODAY);
    const validJson = JSON.stringify(await exportBackup(otherDb, Date.now()));
    await otherDb.delete();

    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(
      <AppDataProvider db={db}>
        <SettingsScreen />
      </AppDataProvider>,
    );
    await screen.findByRole('heading', { name: 'Cài đặt' });

    await userEvent.click(screen.getByRole('button', { name: /Xuất file sao lưu/ }));
    await waitFor(async () => {
      expect((await getSettings(db)).lastBackupAt).not.toBeNull();
    });
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const fileInput = screen.getByLabelText(/Chọn file sao lưu/i) as HTMLInputElement;
    const badFile = new File(['{hỏng'], 'bad.json', { type: 'application/json' });
    Object.defineProperty(badFile, 'text', { value: async () => '{hỏng' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/JSON hợp lệ/i);
    expect((await listQuestions(db)).map((q) => q.id)).toEqual(['old1']);

    const goodFile = new File([validJson], 'backup.json', { type: 'application/json' });
    Object.defineProperty(goodFile, 'text', { value: async () => validJson });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });
    expect(await screen.findByText(/2 câu hỏi/)).toBeTruthy();

    await userEvent.click(await screen.findByRole('button', { name: /Xác nhận khôi phục/ }));
    await waitFor(async () => {
      expect((await listQuestions(db)).map((q) => q.id)).toEqual(['new1', 'new2']);
    });
  });
});
