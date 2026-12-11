// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { FlashcardScreen } from '../../src/features/flashcard/FlashcardScreen';
import { todayString } from '../../src/domain/dates';
import { QuizDB } from '../../src/storage/db';
import { addQuestions } from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu số ${id}?`,
      choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
      correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`flashscreen-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('FlashcardScreen', () => {
  it('không có thẻ đến hạn: mặc định chọn nguồn đầu tiên còn thẻ và nút Bắt đầu bật', async () => {
    await addQuestions(db, [item('1'), item('2')], todayString());
    render(
      <AppDataProvider db={db}>
        <FlashcardScreen />
      </AppDataProvider>,
    );
    const chip = await screen.findByRole('button', { name: /Chưa học \(2\)/ });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Đến hạn ôn \(0\)/ }).getAttribute('aria-pressed')).toBe('false');
    const start = screen.getByRole('button', { name: /Bắt đầu \(2 thẻ\)/ });
    expect(start.hasAttribute('disabled')).toBe(false);
  });
});
