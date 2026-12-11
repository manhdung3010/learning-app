// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { StatsScreen } from '../../src/features/stats/StatsScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, recordAnswer, saveAttempt } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

function makeQ(id: string, text: string): Question {
  return {
    id,
    type: 'single',
    text,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  window.location.hash = '#/stats';
  db = new QuizDB(`stats-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('StatsScreen', () => {
  it('hiện trạng thái rỗng rõ ràng bằng tiếng Việt khi chưa có dữ liệu', async () => {
    render(
      <AppDataProvider db={db}>
        <StatsScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Thống kê' })).toBeTruthy();
    expect(screen.queryByText(/heatmap/i)).toBeNull();
    expect(screen.getByText(/Chưa có lịch sử học/i)).toBeTruthy();
  });

  it('hiển thị đầy đủ các khối thống kê và danh sách câu hay sai / chậm nhất', async () => {
    const today = todayString();
    const q1 = makeQ('q1', 'Câu khó nhất trong đề?');
    const q2 = makeQ('q2', 'Câu tốn nhiều thời gian suy nghĩ nhất?');
    const items: ImportItem[] = [
      { question: q1, previousResult: null },
      { question: q2, previousResult: null },
    ];
    await addQuestions(db, items, today);
    await recordAnswer(db, 'q1', false, 3_000, today, Date.now());
    await recordAnswer(db, 'q1', false, 4_000, today, Date.now());
    await recordAnswer(db, 'q2', true, 24_000, today, Date.now());

    const att: AttemptRecord = {
      id: 'att-s1',
      mode: 'practice',
      startedAt: Date.now() - 180_000,
      finishedAt: Date.now(),
      durationMs: 180_000,
      score: 1,
      total: 3,
      items: [
        { questionId: 'q1', answer: ['b'], correct: false, ms: 3_000 },
        { questionId: 'q1', answer: ['b'], correct: false, ms: 4_000 },
        { questionId: 'q2', answer: ['a'], correct: true, ms: 24_000 },
      ],
      inProgress: false,
    };
    await saveAttempt(db, att);

    render(
      <AppDataProvider db={db}>
        <StatsScreen />
      </AppDataProvider>,
    );
    expect(await screen.findByRole('heading', { name: /Tỉ lệ đúng theo thời gian/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Thống kê' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Lịch học 12 tuần qua/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Thời gian học theo ngày/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Câu hay sai nhất/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Câu trả lời chậm nhất/ })).toBeTruthy();
    expect(screen.getAllByText(/Câu khó nhất trong đề/).length).toBeGreaterThan(0);
    expect(screen.getByText(/24,0 giây/)).toBeTruthy();
    expect(screen.queryByText(/heatmap/i)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: /Luyện câu hay sai/ }));
    expect(window.location.hash).toMatch(/^#\/practice\/run\?src=wrong/);
  });
});
