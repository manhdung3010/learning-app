// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { QuestionView } from '../../src/features/shared/QuestionView';
import { FlashcardScreen } from '../../src/features/flashcard/FlashcardScreen';
import { ImportScreen } from '../../src/features/import/ImportScreen';
import { LibraryScreen } from '../../src/features/library/LibraryScreen';
import { PracticeScreen } from '../../src/features/practice/PracticeScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions } from '../../src/storage/repo';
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
});
