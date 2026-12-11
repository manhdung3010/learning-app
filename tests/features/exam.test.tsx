// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { ExamResult } from '../../src/features/exam/ExamResult';
import { ExamRun } from '../../src/features/exam/ExamRun';
import { NavGrid } from '../../src/features/exam/NavGrid';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions, deleteQuestion, getAttempt, getProgressMap, listQuestions, saveAttempt,
} from '../../src/storage/repo';
import type { AttemptRecord, ExamInfo, ImportItem } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu số ${id}?`,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: `GiảiThích${id}`, fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`exam-${n++}`);
  window.location.hash = '';
});
afterEach(async () => {
  await db.delete();
});

async function seed(over: Partial<ExamInfo> = {}) {
  await addQuestions(db, [item('1'), item('2'), item('3')], '2026-12-11');
  const qs = await listQuestions(db);
  const t = Date.now();
  const attempt: AttemptRecord = {
    id: 'exam-1', mode: 'exam', startedAt: t, finishedAt: null, durationMs: 0,
    score: 0, total: 3, items: [], inProgress: true,
    exam: { questionIds: qs.map((q) => q.id), limitMs: 600_000, deadline: t + 600_000, answers: {}, flagged: [], ...over },
  };
  await saveAttempt(db, attempt);
  return qs;
}

function renderRun() {
  return render(
    <AppDataProvider db={db}>
      <ExamRun id="exam-1" />
    </AppDataProvider>,
  );
}

describe('ExamRun', () => {
  it('không hiện đáp án khi làm, lưu đáp án ngay, nộp bài ghi điểm và tiến độ câu đã làm', async () => {
    const qs = await seed();
    renderRun();
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    expect(screen.queryByText('Chính xác!')).toBeNull();
    await waitFor(async () =>
      expect((await getAttempt(db, 'exam-1'))?.exam?.answers[qs[0]!.id]).toEqual(['a']),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    await screen.findByText(/Còn 2 câu chưa làm/);
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài ngay' }));

    await waitFor(async () => {
      const a = await getAttempt(db, 'exam-1');
      expect(a).toMatchObject({ inProgress: false, score: 1, total: 3 });
    });
    const prog = await getProgressMap(db);
    expect(prog.get(qs[0]!.id)?.answered).toBe(1);
    expect(prog.get(qs[1]!.id)?.answered).toBe(0);
    await waitFor(() => expect(window.location.hash).toBe('#/exam/result?id=exam-1'), { timeout: 5000 });
  });

  it('quá hạn khi mở lại thì tự nộp', async () => {
    await seed({ deadline: Date.now() - 1000 });
    renderRun();
    await waitFor(async () => {
      expect(await getAttempt(db, 'exam-1')).toMatchObject({ inProgress: false, score: 0, total: 3 });
    });
  });

  it('nộp hai lần liên tiếp chỉ ghi tiến độ một lần', async () => {
    const qs = await seed();
    renderRun();
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    const btn = await screen.findByRole('button', { name: 'Nộp bài ngay' });
    act(() => {
      btn.click();
      btn.click();
    });
    await waitFor(() => expect(window.location.hash).toBe('#/exam/result?id=exam-1'), { timeout: 5000 });
    const prog = await getProgressMap(db);
    expect(prog.get(qs[0]!.id)?.answered).toBe(1);
    const a = await getAttempt(db, 'exam-1');
    expect(a?.durationMs).toBeLessThanOrEqual(600_000);
  });

  it('không lộ đúng/sai, giải thích hay đáp án đúng trong DOM khi đang thi', async () => {
    await seed();
    const { container } = renderRun();
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/Chính xác|Chưa đúng|Đáp án đúng|đáp án đúng|bạn chọn|GiảiThích/);
    expect(container.querySelector('[aria-label*="đúng" i]:not([role="radio"])')).toBeNull();
    for (const r of screen.getAllByRole('radio')) {
      expect(r.getAttribute('aria-label') ?? '').toBe('');
    }
  });

  it('bài thi mà mọi câu đã bị xoá thì hiện EmptyState, không lỗi', async () => {
    const qs = await seed();
    for (const q of qs) await deleteQuestion(db, q.id);
    renderRun();
    expect(await screen.findByText('Bài thi không còn câu hỏi')).toBeTruthy();
    expect(await getAttempt(db, 'exam-1')).toMatchObject({ inProgress: true });
  });
});

describe('ExamResult', () => {
  it('bài đã nộp mà mọi câu bị xoá hiện EmptyState', async () => {
    const qs = await seed();
    const a = (await getAttempt(db, 'exam-1'))!;
    await saveAttempt(db, {
      ...a, inProgress: false, finishedAt: Date.now(), score: 0, total: 3,
      items: qs.map((q) => ({ questionId: q.id, answer: [], correct: false, ms: 1 })),
    });
    for (const q of qs) await deleteQuestion(db, q.id);
    render(
      <AppDataProvider db={db}>
        <ExamResult id="exam-1" />
      </AppDataProvider>,
    );
    expect(await screen.findByText('Bài thi không còn câu hỏi')).toBeTruthy();
  });
});

describe('NavGrid', () => {
  it('mô tả trạng thái từng câu bằng chữ (không chỉ bằng màu)', () => {
    render(
      <NavGrid
        ids={['a', 'b', 'c']}
        index={1}
        answers={{ a: ['x'] }}
        flagged={['c']}
        onGo={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Câu 1, đã làm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Câu 2, chưa làm' }).getAttribute('aria-current')).toBe('step');
    expect(screen.getByRole('button', { name: 'Câu 3, chưa làm, đã gắn cờ' })).toBeTruthy();
  });
});
