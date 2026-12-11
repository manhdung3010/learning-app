// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { Mascot } from '../../src/ui/Mascot';
import { QuestionView } from '../../src/features/shared/QuestionView';
import { FlashcardScreen } from '../../src/features/flashcard/FlashcardScreen';
import { ImportScreen } from '../../src/features/import/ImportScreen';
import { LibraryScreen } from '../../src/features/library/LibraryScreen';
import { PracticeScreen } from '../../src/features/practice/PracticeScreen';
import { HomeScreen } from '../../src/features/home/HomeScreen';
import { SettingsScreen } from '../../src/features/settings/SettingsScreen';
import { StatsScreen } from '../../src/features/stats/StatsScreen';
import { WelcomeScreen } from '../../src/features/welcome/WelcomeScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, recordAnswer, saveAttempt } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { ImportItem, Question } from '../../src/domain/types';

const q: Question = {
  id: 'q1', type: 'multiple', text: 'Chọn các đáp án đúng',
  choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }],
  correctIds: ['a', 'b'], acceptedAnswers: [], explanation: '', fingerprint: 'fp',
};
const items: ImportItem[] = [{ question: q, previousResult: null }];

let db: QuizDB;
let n = 0;
beforeEach(async () => {
  db = new QuizDB(`a11y-${n++}`);
  await addQuestions(db, items, '2026-12-11');
});
afterEach(async () => {
  await db.delete();
});

async function violations(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    // jsdom không tính được màu/bố cục; tương phản đã có test riêng, vùng chạm kiểm tra tay.
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(' ')).join(', ')}`);
}

describe('axe: không có vi phạm trợ năng', () => {
  it('QuestionView ở các trạng thái', async () => {
    for (const revealed of [false, true]) {
      const { container, unmount } = render(
        <QuestionView question={q} answer={['a']} revealed={revealed} instant onChange={() => {}} onCommit={() => {}} />,
      );
      expect(await violations(container)).toEqual([]);
      unmount();
    }
  });

  const screens: Array<[string, () => ReactElement, string]> = [
    ['Nhập đề', () => <ImportScreen />, 'Nhập đề'],
    ['Thư viện', () => <LibraryScreen />, 'Thư viện'],
    ['Luyện tập', () => <PracticeScreen />, 'Luyện tập'],
    ['Flashcard', () => <FlashcardScreen />, 'Flashcard'],
  ];
  for (const [name, make, heading] of screens) {
    it(`màn ${name}`, async () => {
      const { container } = render(<AppDataProvider db={db}>{make()}</AppDataProvider>);
      await screen.findByRole('heading', { name: heading });
      expect(await violations(container)).toEqual([]);
    });
  }

  it('màn Chào mừng (WelcomeScreen)', async () => {
    const emptyDb = new QuizDB(`a11y-welcome-${n++}`);
    try {
      const { container } = render(
        <AppDataProvider db={emptyDb}>
          <WelcomeScreen />
        </AppDataProvider>,
      );
      await screen.findByRole('heading', { name: /Ôn luyện trắc nghiệm/ });
      expect(await violations(container)).toEqual([]);
    } finally {
      await emptyDb.delete();
    }
  });

  it('màn Trang chủ, Thống kê và Cài đặt khi có dữ liệu thật', async () => {
    const today = todayString();
    await recordAnswer(db, 'q1', false, 4000, today, Date.now());
    await saveAttempt(db, {
      id: 'att-a11y',
      mode: 'practice',
      startedAt: Date.now() - 60_000,
      finishedAt: Date.now(),
      durationMs: 60_000,
      score: 0,
      total: 1,
      items: [{ questionId: 'q1', answer: ['c'], correct: false, ms: 4000 }],
      inProgress: false,
    });

    const cases: Array<[() => ReactElement, string]> = [
      [() => <HomeScreen />, 'Hôm nay'],
      [() => <StatsScreen />, 'Thống kê'],
      [() => <SettingsScreen />, 'Cài đặt'],
    ];
    for (const [make, heading] of cases) {
      const { container, unmount } = render(<AppDataProvider db={db}>{make()}</AppDataProvider>);
      await screen.findByRole('heading', { name: heading });
      expect(await violations(container)).toEqual([]);
      unmount();
    }
  });

  it('linh vật cặp Shin + mèo (mèo là ảnh trang trí)', async () => {
    const empty = { greet: [], correct: [], wrong: [], goal: [], sleepy: [] };
    const { container } = render(
      <Mascot
        state="goal"
        assets={{ ...empty, goal: ['/shin/clap.gif'] }}
        catAssets={{ ...empty, goal: ['/cat/yay.gif'] }}
        rng={() => 0}
      />,
    );
    expect(await violations(container)).toEqual([]);
  });
});
