// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { ExamScreen } from '../../src/features/exam/ExamScreen';
import { ExamResult } from '../../src/features/exam/ExamResult';
import { ExamRun } from '../../src/features/exam/ExamRun';
import { NavGrid } from '../../src/features/exam/NavGrid';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions, deleteQuestion, getAttempt, getProgressMap, listAttempts, listQuestions, saveAttempt,
} from '../../src/storage/repo';
import type { AttemptRecord, ExamInfo, ImportItem } from '../../src/domain/types';

vi.mock('../../src/storage/repo', async (orig) => {
  const actual = await orig<typeof import('../../src/storage/repo')>();
  return {
    ...actual,
    getAttempt: vi.fn(actual.getAttempt),
    listAttempts: vi.fn(actual.listAttempts),
  };
});

const actualRepo = await vi.importActual<typeof import('../../src/storage/repo')>('../../src/storage/repo');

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
  vi.mocked(getAttempt).mockReset().mockImplementation(actualRepo.getAttempt);
  vi.mocked(listAttempts).mockReset().mockImplementation(actualRepo.listAttempts);
  db = new QuizDB(`exam-${n++}`);
  window.location.hash = '';
});
afterEach(async () => {
  await db.delete();
});

async function seed(over: Partial<ExamInfo> = {}, id = 'exam-1') {
  await addQuestions(db, [item('1'), item('2'), item('3')], '2026-12-11');
  const qs = await listQuestions(db);
  const t = Date.now();
  const attempt: AttemptRecord = {
    id, mode: 'exam', startedAt: t, finishedAt: null, durationMs: 0,
    score: 0, total: 3, items: [], inProgress: true,
    exam: { questionIds: qs.map((q) => q.id), limitMs: 600_000, deadline: t + 600_000, answers: {}, flagged: [], ...over },
  };
  await saveAttempt(db, attempt);
  return qs;
}

function renderRun(id = 'exam-1') {
  return render(
    <AppDataProvider db={db}>
      <ExamRun id={id} />
    </AppDataProvider>,
  );
}

describe('ExamRun', () => {
  it('không hiện đáp án khi làm, lưu đáp án ngay, nộp bài ghi điểm và tiến độ câu đã làm', async () => {
    const qs = await seed();
    renderRun();
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    const historyLen = window.history.length;
    expect(screen.queryByText('Chính xác!')).toBeNull();
    await waitFor(async () =>
      expect((await getAttempt(db, 'exam-1'))?.exam?.answers[qs[0]!.id]).toEqual(['a']),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    await screen.findByText(/Còn 2 câu chưa làm/);
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài ngay' }));

    // navigate là bước cuối của submit: đợi nó trước khi kiểm tra dữ liệu.
    await waitFor(() => expect(window.location.hash).toBe('#/exam/result?id=exam-1'));
    expect(window.history.length).toBe(historyLen);
    expect(await getAttempt(db, 'exam-1')).toMatchObject({ inProgress: false, score: 1, total: 3 });
    const prog = await getProgressMap(db);
    expect(prog.get(qs[0]!.id)?.answered).toBe(1);
    expect(prog.get(qs[1]!.id)?.answered).toBe(0);
  });

  it('quá hạn khi mở lại thì tự nộp', async () => {
    await seed({ deadline: Date.now() - 1000 });
    renderRun();
    await waitFor(async () => {
      expect(await getAttempt(db, 'exam-1')).toMatchObject({ inProgress: false, score: 0, total: 3 });
    });
    await waitFor(() => expect(window.location.hash).toBe('#/exam/result?id=exam-1'));
  });

  it('nộp hai lần liên tiếp chỉ ghi tiến độ một lần', async () => {
    const qs = await seed({}, 'exam-dbl');
    renderRun('exam-dbl');
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    const btn = await screen.findByRole('button', { name: 'Nộp bài ngay' });
    act(() => {
      btn.click();
      btn.click();
    });
    await waitFor(() => expect(window.location.hash).toBe('#/exam/result?id=exam-dbl'));
    const prog = await getProgressMap(db);
    expect(prog.get(qs[0]!.id)?.answered).toBe(1);
    const a = await getAttempt(db, 'exam-dbl');
    expect(a?.durationMs).toBeLessThanOrEqual(600_000);
  });

  it('rời trang khi đang nộp thì không bị kéo sang trang kết quả', async () => {
    const qs = await seed({}, 'exam-un');
    const view = renderRun('exam-un');
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    const btn = await screen.findByRole('button', { name: 'Nộp bài ngay' });
    act(() => {
      btn.click();
      view.unmount();
    });
    await waitFor(async () => expect((await getProgressMap(db)).get(qs[0]!.id)?.answered).toBe(1));
    await new Promise((r) => setTimeout(r, 150));
    expect(window.location.hash).toBe('');
    expect(await getAttempt(db, 'exam-un')).toMatchObject({ inProgress: false });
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

  it('lỗi đọc IndexedDB hiện thông báo lỗi thay vì kẹt ở trạng thái tải', async () => {
    vi.mocked(getAttempt).mockRejectedValueOnce(new Error('IDB error'));
    renderRun('exam-err');
    expect((await screen.findByRole('alert')).textContent).toMatch(/Không đọc được bài thi/);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Về Thi thử' })).toBeTruthy();
  });
});

describe('ExamResult', () => {
  it('lỗi đọc IndexedDB hiện thông báo lỗi thay vì kẹt ở trạng thái tải', async () => {
    vi.mocked(getAttempt).mockRejectedValueOnce(new Error('IDB error'));
    render(
      <AppDataProvider db={db}>
        <ExamResult id="exam-err" />
      </AppDataProvider>,
    );
    expect((await screen.findByRole('alert')).textContent).toMatch(/Không đọc được kết quả/);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Về Thi thử' })).toBeTruthy();
  });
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

describe('ExamResult bộ lọc', () => {
  it('đếm và lọc Tất cả / Sai / Chưa làm', async () => {
    const qs = await seed();
    const a = (await getAttempt(db, 'exam-1'))!;
    await saveAttempt(db, {
      ...a, inProgress: false, finishedAt: Date.now(), score: 1, total: 3,
      items: [
        { questionId: qs[0]!.id, answer: ['a'], correct: true, ms: 1 },
        { questionId: qs[1]!.id, answer: ['b'], correct: false, ms: 1 },
        { questionId: qs[2]!.id, answer: [], correct: false, ms: 1 },
      ],
    });
    render(
      <AppDataProvider db={db}>
        <ExamResult id="exam-1" />
      </AppDataProvider>,
    );
    await screen.findByRole('button', { name: 'Tất cả (3)' });
    const titles = (qs: string[]) => qs.every((t) => screen.queryByText(t));
    expect(titles([qs[0]!.text, qs[1]!.text, qs[2]!.text])).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Sai (1)' }));
    expect(screen.queryByText(qs[0]!.text)).toBeNull();
    expect(screen.queryByText(qs[1]!.text)).toBeTruthy();
    expect(screen.queryByText(qs[2]!.text)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Chưa làm (1)' }));
    expect(screen.queryByText(qs[2]!.text)).toBeTruthy();
    expect(screen.queryByText(qs[1]!.text)).toBeNull();
  });
});

describe('ExamScreen', () => {
  function renderScreen() {
    return render(
      <AppDataProvider db={db}>
        <ExamScreen />
      </AppDataProvider>,
    );
  }
  async function inProgress(id: string, startedAt: number, qids: string[]) {
    await saveAttempt(db, {
      id, mode: 'exam', startedAt, finishedAt: null, durationMs: 0, score: 0, total: qids.length,
      items: [], inProgress: true,
      exam: { questionIds: qids, limitMs: 600_000, deadline: Date.now() + 600_000, answers: {}, flagged: [] },
    });
  }

  it('bấm Bắt đầu thi hai lần chỉ tạo một bài', async () => {
    await addQuestions(db, [item('1'), item('2')], '2026-12-11');
    renderScreen();
    const btn = await screen.findByRole('button', { name: /Bắt đầu thi/ });
    await waitFor(() => expect((btn as HTMLButtonElement).disabled).toBe(false));
    act(() => {
      btn.click();
      btn.click();
    });
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/exam\/run\?id=/));
    expect((await listAttempts(db)).filter((a) => a.mode === 'exam')).toHaveLength(1);
  });

  it('Bỏ bài này cần xác nhận mới xoá', async () => {
    await addQuestions(db, [item('1')], '2026-12-11');
    const qs = await listQuestions(db);
    await inProgress('e1', 1000, [qs[0]!.id]);
    renderScreen();
    await userEvent.click(await screen.findByRole('button', { name: 'Bỏ bài này' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Giữ lại' }));
    expect(await getAttempt(db, 'e1')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ bài này' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá bài' }));
    await waitFor(async () => expect(await getAttempt(db, 'e1')).toBeUndefined());
  });

  it('nhiều bài dở dang: làm tiếp bài mới nhất, cho bỏ các bài cũ', async () => {
    await addQuestions(db, [item('1')], '2026-12-11');
    const qs = await listQuestions(db);
    await inProgress('old1', 1000, [qs[0]!.id]);
    await inProgress('old2', 2000, [qs[0]!.id]);
    await inProgress('newest', 3000, [qs[0]!.id]);
    renderScreen();
    await userEvent.click(await screen.findByRole('button', { name: 'Bỏ 2 bài dở dang cũ' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá bài' }));
    await waitFor(async () => {
      const ids = (await listAttempts(db)).map((a) => a.id);
      expect(ids).toEqual(['newest']);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Làm tiếp' }));
    expect(window.location.hash).toBe('#/exam/run?id=newest');
  });

  it('lỗi tải danh sách bài thi hiện cảnh báo và nút Thử lại khôi phục được', async () => {
    await addQuestions(db, [item('1')], '2026-12-11');
    vi.mocked(listAttempts).mockRejectedValueOnce(new Error('IDB error'));
    renderScreen();
    expect((await screen.findByRole('alert')).textContent).toMatch(/Không đọc được danh sách bài thi/);
    const startBtn = screen.getByRole('button', { name: /Bắt đầu thi/ }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    await waitFor(() => expect(startBtn.disabled).toBe(false));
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
