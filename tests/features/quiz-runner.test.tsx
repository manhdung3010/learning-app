// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { PracticeRun } from '../../src/features/practice/PracticeRun';
import { QuizRunner } from '../../src/features/run/QuizRunner';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listAttempts, listQuestions, recordAnswer, saveAttempt } from '../../src/storage/repo';
import type { ReactNode } from 'react';
import type { ImportItem, Question } from '../../src/domain/types';

vi.mock('../../src/storage/repo', async (orig) => {
  const actual = await orig<typeof import('../../src/storage/repo')>();
  return {
    ...actual,
    recordAnswer: vi.fn(actual.recordAnswer),
    saveAttempt: vi.fn(actual.saveAttempt),
  };
});

const actualRepo = await vi.importActual<typeof import('../../src/storage/repo')>('../../src/storage/repo');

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
  vi.mocked(recordAnswer).mockReset().mockImplementation(actualRepo.recordAnswer);
  vi.mocked(saveAttempt).mockReset().mockImplementation(actualRepo.saveAttempt);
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

function qItem(over: Partial<Question> & { id: string }): ImportItem {
  return {
    previousResult: null,
    question: {
      type: 'single', text: `Câu ${over.id}?`,
      choices: [{ id: 'a', text: `Đúng ${over.id}` }, { id: 'b', text: `Sai ${over.id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${over.id}`, ...over,
    },
  };
}

async function runWith(items: ImportItem[], ui?: (qs: Question[]) => ReactNode) {
  await addQuestions(db, items, '2026-12-11');
  const qs = await listQuestions(db);
  render(
    <AppDataProvider db={db}>
      {ui ? ui(qs) : <QuizRunner questions={qs} mode="practice" title="Luyện tập" onExit={() => {}} onRetryWrong={() => {}} />}
    </AppDataProvider>,
  );
  return qs;
}

describe('QuizRunner: các dạng câu hỏi', () => {
  it('nhiều đáp án: bật/tắt, Kiểm tra, hiện thiếu/thừa', async () => {
    await runWith([qItem({
      id: 'm', type: 'multiple', text: 'Chọn số chẵn',
      choices: [{ id: 'a', text: 'Hai' }, { id: 'b', text: 'Bốn' }, { id: 'c', text: 'Ba' }],
      correctIds: ['a', 'b'],
    })]);
    await userEvent.click(await screen.findByRole('checkbox', { name: /Hai/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Ba/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Ba/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Ba/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    await screen.findByText('Chưa đúng');
    expect(screen.getByText('Bạn chọn thiếu: B')).toBeTruthy();
    expect(screen.getByText('Bạn chọn thừa: C')).toBeTruthy();
  });

  it('đúng/sai: chọn là chấm', async () => {
    await runWith([qItem({
      id: 't', type: 'truefalse', text: 'Trái đất tròn',
      choices: [{ id: 'a', text: 'Đúng' }, { id: 'b', text: 'Sai' }],
    })]);
    await userEvent.click(await screen.findByRole('radio', { name: /^Sai$/ }));
    await screen.findByText('Chưa đúng');
  });

  it('điền khuyết: gõ, Enter chấm, hiện đáp án chấp nhận', async () => {
    await runWith([qItem({
      id: 'f', type: 'fill', text: 'Điền vào chỗ trống', choices: [], correctIds: [], acceptedAnswers: ['Lưu thông'],
    })]);
    const input = await screen.findByLabelText('Câu trả lời của bạn');
    await waitFor(() => expect(document.activeElement).toBe(input));
    await userEvent.type(input, 'lưu thông{Enter}');
    await screen.findByText('Chính xác!');
    expect(screen.getByText('Đáp án chấp nhận được')).toBeTruthy();
    expect(screen.getByText(/Lưu thông/, { selector: 'p' })).toBeTruthy();
  });
});

describe('QuizRunner: chấm một lần, ghi chú, thời gian', () => {
  it('bấm đúp một đáp án chỉ ghi tiến độ một lần', async () => {
    const qs = await runWith([qItem({ id: '1' }), qItem({ id: '2' })]);
    await userEvent.dblClick(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    await waitFor(async () => expect((await getProgressMap(db)).get(qs[0]!.id)?.answered).toBe(1));
    await new Promise((r) => setTimeout(r, 50));
    expect((await getProgressMap(db)).get(qs[0]!.id)?.answered).toBe(1);
  });

  it('ghi chú: lưu khi rời ô, và sửa về giá trị ban đầu vẫn lưu', async () => {
    const qs = await runWith([qItem({ id: '1' })]);
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    const box = await screen.findByLabelText('Ghi chú của bạn');
    await userEvent.type(box, 'abc');
    await userEvent.tab();
    await waitFor(async () => expect((await getProgressMap(db)).get(qs[0]!.id)?.note).toBe('abc'));
    await userEvent.clear(box);
    await userEvent.click(box);
    await userEvent.tab();
    await waitFor(async () => expect((await getProgressMap(db)).get(qs[0]!.id)?.note).toBe(''));
  });

  it('Enter khi tiêu điểm ở lựa chọn của câu nhiều đáp án sẽ chấm, không bật/tắt lại', async () => {
    await runWith([qItem({
      id: 'm', type: 'multiple', text: 'Chọn số chẵn',
      choices: [{ id: 'a', text: 'Hai' }, { id: 'b', text: 'Bốn' }],
      correctIds: ['a', 'b'],
    })]);
    const a = await screen.findByRole('checkbox', { name: /Hai/ });
    await userEvent.click(a);
    a.focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByText('Chưa đúng');
  });

  it('thời gian trên màn kết quả đứng yên sau khi kết thúc', async () => {
    let clock = 1_700_000_000_000;
    const spy = vi.spyOn(Date, 'now').mockImplementation(() => clock);
    try {
      await runWith([qItem({ id: '1' })]);
      await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
      clock += 65_000;
      await userEvent.click(await screen.findByRole('button', { name: 'Xem kết quả' }));
      await screen.findByText(/100% đúng · 01:05/);
      clock += 30_000;
      await new Promise((r) => setTimeout(r, 1300));
      expect(screen.getByText(/100% đúng · 01:05/)).toBeTruthy();
      await waitFor(async () => expect((await listAttempts(db))[0]?.durationMs).toBe(65_000));
    } finally {
      spy.mockRestore();
    }
  });
  it('đợi thao tác ghi câu trả lời đang chạy xong trước khi gọi saveAttempt', async () => {
    const order: string[] = [];
    let releaseAnswer!: () => void;
    const gate = new Promise<void>((r) => { releaseAnswer = r; });
    vi.mocked(recordAnswer).mockImplementationOnce(async (...args) => {
      await gate;
      const res = await actualRepo.recordAnswer(...args);
      order.push('recordAnswer');
      return res;
    });
    vi.mocked(saveAttempt).mockImplementationOnce(async (...args) => {
      order.push('saveAttempt');
      return actualRepo.saveAttempt(...args);
    });

    await runWith([qItem({ id: '1' })]);
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xem kết quả' }));
    await screen.findByText('1/1');
    await new Promise((r) => setTimeout(r, 30));
    expect(saveAttempt).not.toHaveBeenCalled();

    releaseAnswer();
    await waitFor(() => expect(saveAttempt).toHaveBeenCalledTimes(1));
    expect(order).toEqual(['recordAnswer', 'saveAttempt']);
  });
});

describe('PracticeRun: luyện lại câu sai', () => {
  function Gate() {
    const { loading } = useAppData();
    if (loading) return null;
    return <PracticeRun params={new URLSearchParams('src=all&order=sequential&n=all')} />;
  }

  it('chỉ chạy lại các câu sai và không ghi lại tiến độ hay tạo lượt làm thứ hai', async () => {
    const qs = await runWith([qItem({ id: '1' }), qItem({ id: '2' }), qItem({ id: '3' })], () => <Gate />);
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu tiếp' }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 2/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu tiếp' }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 3/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    await waitFor(async () => expect(await listAttempts(db)).toHaveLength(1));
    const beforeRetry = await getProgressMap(db);

    await userEvent.click(await screen.findByRole('button', { name: 'Luyện lại câu sai' }));
    await screen.findByText('Câu 2?', { selector: 'h2' });
    expect(screen.getByText('1/2')).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /Đúng 2/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Câu tiếp' }));
    await screen.findByText('Câu 3?', { selector: 'h2' });
    await userEvent.click(screen.getByRole('radio', { name: /Đúng 3/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Xem kết quả' }));
    await screen.findByText('2/2');
    await new Promise((r) => setTimeout(r, 30));

    expect(await listAttempts(db)).toHaveLength(1);
    const afterRetry = await getProgressMap(db);
    expect(afterRetry.get(qs[1]!.id)).toEqual(beforeRetry.get(qs[1]!.id));
    expect(afterRetry.get(qs[2]!.id)).toEqual(beforeRetry.get(qs[2]!.id));
  });
});
