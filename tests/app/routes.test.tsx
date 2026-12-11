// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { parseHash } from '../../src/app/route';
import { renderRoute } from '../../src/app/routes';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, recordAnswer, saveAttempt } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

const PATHS = [
  '/', '/stats', '/settings', '/import', '/library', '/practice', '/practice/run',
  '/exam', '/exam/run', '/exam/result', '/review', '/review/run', '/flashcard', '/flashcard/run',
];

const POPULATED_PATHS = ['/', '/stats', '/settings', '/practice', '/review', '/flashcard', '/library'];

const SAMPLE_Q: Question = {
  id: 'seed-1',
  type: 'single',
  text: 'Câu mẫu kiểm tra tuyến?',
  choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
  correctIds: ['a'],
  acceptedAnswers: [],
  explanation: '',
  fingerprint: 'fp-seed-1',
};

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`routes-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

function Screen({ hash }: { hash: string }) {
  const { loading } = useAppData();
  return loading ? <p>đang tải</p> : <>{renderRoute(parseHash(hash))}</>;
}

describe('mọi tuyến đều có màn hình thật', () => {
  for (const p of PATHS) {
    it(`${p} hiển thị mà không lỗi và không còn là bản giữ chỗ`, async () => {
      render(
        <AppDataProvider db={db}>
          <Screen hash={`#${p}`} />
        </AppDataProvider>,
      );
      await screen.findAllByRole('heading');
      expect(screen.queryByText(/sẽ được làm trong các task kế tiếp/)).toBeNull();
      expect(screen.queryByText(/sẽ có ở bản sau/)).toBeNull();
    });
  }
});

describe('tuyến chính khi có dữ liệu thật', () => {
  for (const p of POPULATED_PATHS) {
    it(`${p} hiển thị màn hình có dữ liệu thật và không còn chuỗi giữ chỗ`, async () => {
      const today = todayString();
      const items: ImportItem[] = [{ question: SAMPLE_Q, previousResult: 'wrong' }];
      await addQuestions(db, items, today);
      await recordAnswer(db, 'seed-1', true, 1500, today, Date.now());
      const att: AttemptRecord = {
        id: 'att-seed',
        mode: 'practice',
        startedAt: Date.now() - 10_000,
        finishedAt: Date.now(),
        durationMs: 10_000,
        score: 1,
        total: 1,
        items: [{ questionId: 'seed-1', answer: ['a'], correct: true, ms: 1500 }],
        inProgress: false,
      };
      await saveAttempt(db, att);

      render(
        <AppDataProvider db={db}>
          <Screen hash={`#${p}`} />
        </AppDataProvider>,
      );
      await screen.findAllByRole('heading');
      expect(screen.queryByText(/sẽ có ở bản sau/)).toBeNull();
      expect(screen.queryByText(/sẽ được làm trong các task kế tiếp/)).toBeNull();
      expect(screen.queryByText(/heatmap/i)).toBeNull();
    });
  }
});
