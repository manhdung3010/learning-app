// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { HomeScreen } from '../../src/features/home/HomeScreen';
import { GREETING_LINES } from '../../src/ui/mascotAssets';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, recordAnswer, saveAttempt, updateSettings } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

function makeItem(id: string, prev: 'correct' | 'wrong' | null = null): ImportItem {
  const question: Question = {
    id,
    type: 'single',
    text: `Câu hỏi ${id}?`,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
  return { question, previousResult: prev };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  window.location.hash = '#/';
  db = new QuizDB(`home-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('WelcomeScreen (khi chưa có dữ liệu)', () => {
  it('hiển thị bộ đề có sẵn; bấm Bắt đầu học nạp toàn bộ câu và vào làm bài ngay', async () => {
    render(
      <AppDataProvider db={db}>
        <HomeScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: /Ôn luyện trắc nghiệm/ })).toBeTruthy();
    expect(screen.getByText(/90 câu trắc nghiệm/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Bắt đầu học ngay/ }));
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/practice\/run/));
    expect(await db.questions.count()).toBe(90 + 294); // đề cũ + bộ từ PDF
    expect(await db.progress.count()).toBe(90 + 294);
  });

  it('vẫn có đường vào màn Nhập đề', async () => {
    render(
      <AppDataProvider db={db}>
        <HomeScreen />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: /Xem tài nguyên học tập/ }));
    expect(window.location.hash).toBe('#/import');
  });
});

describe('HomeScreen Dashboard (khi đã có dữ liệu thật)', () => {
  it('hiển thị thẻ Hôm nay, tiến độ 3 trạng thái, điểm thi cao nhất và nút Học tiếp / Ôn câu đến hạn', async () => {
    const today = todayString();
    await addQuestions(db, [makeItem('1', 'wrong'), makeItem('2'), makeItem('3')], today);
    await recordAnswer(db, '2', true, 1200, today, Date.now());
    await updateSettings(db, { dailyGoal: 10, newPerDay: 5, lastBackupAt: Date.now() });
    const exam: AttemptRecord = {
      id: 'ex1',
      mode: 'exam',
      startedAt: Date.now() - 30_000,
      finishedAt: Date.now(),
      durationMs: 30_000,
      score: 8,
      total: 10,
      items: [{ questionId: '2', answer: ['a'], correct: true, ms: 3000 }],
      inProgress: false,
    };
    await saveAttempt(db, exam);

    render(
      <AppDataProvider db={db}>
        <HomeScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Hôm nay' })).toBeTruthy();
    expect(screen.getByText(/1\/10 câu/)).toBeTruthy();
    expect(screen.getByText('8,0')).toBeTruthy();
    expect(screen.getByText(/Chưa học/)).toBeTruthy();
    expect(screen.getByText(/Đang học/)).toBeTruthy();
    expect(screen.getByText(/Đã thuộc/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: /Ôn câu đến hạn/ }));
    expect(window.location.hash).toBe('#/review');
  });

  it('hiện lời nhắc sao lưu khi quá 7 ngày chưa xuất file', async () => {
    const today = todayString();
    await addQuestions(db, [makeItem('1')], today);
    await updateSettings(db, { lastBackupAt: Date.now() - 8 * 86_400_000 });

    render(
      <AppDataProvider db={db}>
        <HomeScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByText(/đã hơn 7 ngày chưa sao lưu/i)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Sao lưu ngay/ }));
    expect(window.location.hash).toBe('#/settings');
  });

  it('giữ nguyên câu chào khi HomeScreen render lại', async () => {
    const today = todayString();
    await addQuestions(db, [makeItem('1')], today);
    await updateSettings(db, { lastBackupAt: Date.now() - 8 * 86_400_000 });
    const all = Object.values(GREETING_LINES).flat();
    let calls = 0;
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => (calls++ % 2 === 0 ? 0 : 0.99));
    try {
      render(
        <AppDataProvider db={db}>
          <HomeScreen />
        </AppDataProvider>,
      );
      const hide = await screen.findByRole('button', { name: /Ẩn lời nhắc sao lưu/ });
      const find = () => all.find((l) => screen.queryByText(l) !== null);
      const before = find();
      expect(before).toBeTruthy();
      await userEvent.click(hide);
      expect(screen.queryByRole('button', { name: /Ẩn lời nhắc sao lưu/ })).toBeNull();
      expect(find()).toBe(before);
    } finally {
      spy.mockRestore();
    }
  });
});

