// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { FlashcardRun } from '../../src/features/flashcard/FlashcardRun';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listAttempts } from '../../src/storage/repo';
import { todayString } from '../../src/domain/dates';
import type { ImportItem } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu số ${id}?`,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`flash-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

/** Chờ hết thời gian chặn lật thẻ sau khi chấm (chống bấm đúp). */
const afterRatingGuard = () => new Promise<void>((r) => setTimeout(r, 380));

async function setup(ids: string[]) {
  await addQuestions(db, ids.map(item), todayString());
  render(
    <AppDataProvider db={db}>
      <FlashcardRun params={new URLSearchParams('scope=all&n=all')} />
    </AppDataProvider>,
  );
}

describe('FlashcardRun', () => {
  it('lật thẻ → tự chấm → ghi vào lịch ôn → tổng kết và lưu lượt học', async () => {
    await setup(['1', '2']);
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await screen.findByText('Đáp án');
    await userEvent.click(screen.getByRole('button', { name: 'Nhớ' }));
    await afterRatingGuard();
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Quên' }));
    await screen.findByText(/Đã xem 2 thẻ/);

    await waitFor(async () => {
      const a = await listAttempts(db);
      expect(a[0]).toMatchObject({ mode: 'flashcard', total: 2, score: 1 });
    });
    const values = [...(await getProgressMap(db)).values()];
    expect(values.reduce((s, p) => s + p.correct, 0)).toBe(1);
    expect(values.reduce((s, p) => s + p.wrong, 0)).toBe(1);
  });

  it('mặt trước không lộ đáp án đúng', async () => {
    await setup(['1']);
    await screen.findByText(/Câu số/);
    expect(screen.getByText(/Đúng \d/)).not.toBeNull();
    expect(screen.getByText(/Sai \d/)).not.toBeNull();
    expect(screen.queryByText('Đáp án')).toBeNull();
    expect(document.querySelector('.bg-ok-bg')).toBeNull();
    expect(document.querySelector('.sr-only')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nhớ' })).toBeNull();
  });

  it('bấm đúp nút chấm chỉ ghi một lần và không nhảy qua thẻ kế', async () => {
    await setup(['1', '2']);
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Nhớ' }));
    await screen.findByText('2/2');
    expect(screen.getByRole('button', { name: /Lật thẻ/ })).not.toBeNull();
    await afterRatingGuard();
    await userEvent.click(screen.getByRole('button', { name: /Lật thẻ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Mơ hồ' }));
    await screen.findByText(/Đã xem 2 thẻ/);
    await waitFor(async () => expect(await listAttempts(db)).toHaveLength(1));
    const values = [...(await getProgressMap(db)).values()];
    expect(values.reduce((s, p) => s + p.correct, 0)).toBe(1);
    expect((await listAttempts(db))[0]).toMatchObject({ total: 2, score: 1 });
  });

  it('hai phím chấm đến cùng lúc (trước khi render lại) chỉ ghi một lần', async () => {
    await setup(['1', '2']);
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await screen.findByText('Đáp án');
    act(() => {
      for (let i = 0; i < 2; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
    });
    await screen.findByText('2/2');
    await afterRatingGuard();
    await userEvent.click(screen.getByRole('button', { name: /Lật thẻ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Quên' }));
    await screen.findByText(/Đã xem 2 thẻ/);
    await waitFor(async () => {
      expect((await listAttempts(db))[0]).toMatchObject({ total: 2, score: 1 });
    });
    const values = [...(await getProgressMap(db)).values()];
    expect(values.reduce((s, p) => s + p.correct, 0)).toBe(1);
    expect(values.reduce((s, p) => s + p.wrong, 0)).toBe(1);
  });

  it('phím 1/2/3 chỉ chấm khi đã lật; Space lật thẻ', async () => {
    await setup(['1', '2']);
    await screen.findByRole('button', { name: /Lật thẻ/ });
    await userEvent.keyboard('3');
    expect(screen.getByText('1/2')).not.toBeNull();
    expect(screen.queryByText('Đáp án')).toBeNull();
    await userEvent.keyboard(' ');
    await screen.findByText('Đáp án');
    await userEvent.keyboard('3');
    await screen.findByText('2/2');
    await afterRatingGuard();
    await userEvent.keyboard(' ');
    await screen.findByText('Đáp án');
    await userEvent.keyboard('1');
    await screen.findByText(/Đã xem 2 thẻ/);
    await waitFor(async () => {
      expect((await listAttempts(db))[0]).toMatchObject({ total: 2, score: 1 });
    });
  });

  it('ôn lại thẻ quên (kể cả lặp lại) chỉ luyện lại, không đổi tiến độ hay tạo lượt học mới', async () => {
    await setup(['1']);
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Quên' }));
    await screen.findByText(/Đã xem 1 thẻ/);
    await waitFor(async () => expect(await listAttempts(db)).toHaveLength(1));
    const afterFirst = (await getProgressMap(db)).get('1');
    expect(afterFirst).toMatchObject({ wrong: 1, correct: 0, box: 1 });

    // Lượt ôn lại thứ nhất: vẫn chọn Quên
    await userEvent.click(screen.getByRole('button', { name: 'Ôn lại thẻ quên' }));
    await afterRatingGuard();
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Quên' }));
    await screen.findByText(/Đã xem 1 thẻ/);

    // Lượt ôn lại lồng nhau thứ hai: chọn Nhớ
    await userEvent.click(screen.getByRole('button', { name: 'Ôn lại thẻ quên' }));
    await afterRatingGuard();
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Nhớ' }));
    await screen.findByText(/Nhớ 1 · Mơ hồ 0 · Quên 0/);
    await new Promise((r) => setTimeout(r, 50));

    expect((await getProgressMap(db)).get('1')).toEqual(afterFirst);
    expect(await listAttempts(db)).toHaveLength(1);
  });
});

describe('FlashcardRun: chống bấm đúp lật thẻ, cuộn và tiêu điểm', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('lần bấm thứ hai ngay sau khi chấm không lật thẻ kế; sau ~350ms thì lật được', async () => {
    await setup(['1', '2']);
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    await screen.findByText('Đáp án');
    vi.useFakeTimers({ toFake: ['Date'] });
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ' }));
    const flipBtn = await screen.findByRole('button', { name: /Lật thẻ/ });
    fireEvent.click(flipBtn);
    expect(screen.queryByText('Đáp án')).toBeNull();
    vi.advanceTimersByTime(400);
    fireEvent.click(screen.getByRole('button', { name: /Lật thẻ/ }));
    expect(screen.queryByText('Đáp án')).not.toBeNull();
  });

  it('cuộn lên đầu khi đổi thẻ và đưa tiêu điểm vào tiêu đề tổng kết khi xong', async () => {
    const scroll = vi.fn();
    window.scrollTo = scroll as unknown as typeof window.scrollTo;
    await setup(['1']);
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    scroll.mockClear();
    await userEvent.click(await screen.findByRole('button', { name: 'Nhớ' }));
    const h = await screen.findByRole('heading', { name: /Hoàn thành/ });
    await waitFor(() => expect(document.activeElement).toBe(h));
  });

  it('đổi sang thẻ kế thì gọi window.scrollTo', async () => {
    const scroll = vi.fn();
    window.scrollTo = scroll as unknown as typeof window.scrollTo;
    await setup(['1', '2']);
    await userEvent.click(await screen.findByRole('button', { name: /Lật thẻ/ }));
    scroll.mockClear();
    await userEvent.click(await screen.findByRole('button', { name: 'Nhớ' }));
    await screen.findByText('2/2');
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  });
});
