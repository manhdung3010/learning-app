// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { QuizRunner } from '../../src/features/run/QuizRunner';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listAttempts, listQuestions } from '../../src/storage/repo';
import type { ImportItem, Question } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu số ${id}?`,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: `Giải thích ${id}`, fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`runner-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

async function setup(): Promise<{ qs: Question[]; onExit: ReturnType<typeof vi.fn> }> {
  await addQuestions(db, [item('1'), item('2')], '2026-12-11');
  const qs = await listQuestions(db);
  const onExit = vi.fn();
  render(
    <AppDataProvider db={db}>
      <QuizRunner questions={qs} mode="practice" title="Luyện tập" onExit={onExit} onRetryWrong={() => {}} />
    </AppDataProvider>,
  );
  return { qs, onExit };
}

describe('QuizRunner', () => {
  it('trả lời đúng một câu, sai một câu → ghi tiến độ, hiện tổng kết và lưu lượt làm', async () => {
    await setup();
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    await screen.findByText('Giải thích 1');
    await userEvent.click(screen.getByRole('button', { name: 'Câu tiếp' }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 2/ }));
    await screen.findByText('Chưa đúng');
    await userEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    await screen.findByText('1/2');

    const prog = await getProgressMap(db);
    expect(prog.get((await listQuestions(db))[0]!.id)).toMatchObject({ correct: 1, box: 1 });
    expect(prog.get((await listQuestions(db))[1]!.id)).toMatchObject({ wrong: 1, box: 1 });
    await waitFor(async () => {
      const attempts = await listAttempts(db);
      expect(attempts).toHaveLength(1);
      expect(attempts[0]).toMatchObject({ mode: 'practice', score: 1, total: 2, inProgress: false });
    });
  });

  it('gắn cờ lưu vào tiến độ', async () => {
    const { qs } = await setup();
    await userEvent.click(await screen.findByRole('button', { name: /Gắn cờ/ }));
    await waitFor(async () => expect((await getProgressMap(db)).get(qs[0]!.id)?.flagged).toBe(true));
  });
});
