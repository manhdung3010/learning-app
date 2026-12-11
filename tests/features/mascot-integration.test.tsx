// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { QuizRunner } from '../../src/features/run/QuizRunner';
import { ExamRun } from '../../src/features/exam/ExamRun';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, saveAttempt } from '../../src/storage/repo';
import { newExamInfo } from '../../src/domain/session';
import type { ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-11';

const Q1: Question = {
  id: 'q1',
  type: 'single',
  text: '1 + 1 = ?',
  choices: [
    { id: 'a', text: '2' },
    { id: 'b', text: '3' },
  ],
  correctIds: ['a'],
  acceptedAnswers: [],
  explanation: '',
  fingerprint: 'fp-1',
};

const items: ImportItem[] = [{ question: Q1, previousResult: null }];

let db: QuizDB;
let n = 0;
beforeEach(async () => {
  db = new QuizDB(`mascot-int-${n++}`);
  await addQuestions(db, items, TODAY);
});
afterEach(async () => {
  await db.delete();
});

describe('Tích hợp linh vật ngữ cảnh', () => {
  it('QuizRunner hiện linh vật nhảy mừng khi đúng và chúc mừng ở màn tổng kết', async () => {
    render(
      <AppDataProvider db={db}>
        <QuizRunner
          mode="practice"
          title="Luyện tập"
          questions={[Q1]}
          onExit={() => {}}
          onRetryWrong={() => {}}
        />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /2/ }));
    expect(await screen.findByRole('img', { name: /nhảy mừng/ })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    expect(await screen.findByRole('img', { name: /vỗ tay chúc mừng/ })).toBeTruthy();
  });

  it('QuizRunner hiện linh vật ôm đầu khi trả lời sai', async () => {
    render(
      <AppDataProvider db={db}>
        <QuizRunner
          mode="practice"
          title="Luyện tập"
          questions={[Q1]}
          onExit={() => {}}
          onRetryWrong={() => {}}
        />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /3/ }));
    expect(await screen.findByRole('img', { name: /ôm đầu/ })).toBeTruthy();
  });

  it('ExamRun không hiện linh vật hay phản hồi đúng/sai khi đang làm bài', async () => {
    await saveAttempt(db, {
      id: 'ex-1',
      mode: 'exam',
      startedAt: Date.now(),
      finishedAt: null,
      durationMs: 0,
      score: 0,
      total: 1,
      items: [],
      inProgress: true,
      exam: newExamInfo(['q1'], 10, Date.now()),
    });
    render(
      <AppDataProvider db={db}>
        <ExamRun id="ex-1" />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /2/ }));
    expect(screen.queryByRole('img', { name: /Linh vật/ })).toBeNull();
  });
});
