// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { ReviewRun } from '../../src/features/review/ReviewRun';
import { ReviewScreen } from '../../src/features/review/ReviewScreen';
import { todayString } from '../../src/domain/dates';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listAttempts, listQuestions } from '../../src/storage/repo';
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
  db = new QuizDB(`review-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('Review', () => {
  it('không có câu đến hạn: báo ngày đến hạn kế tiếp và số câu đã thuộc', async () => {
    await addQuestions(db, [item('1'), item('2')], todayString());
    const [a, b] = await listQuestions(db);
    await db.progress.update(a!.id, { box: 2, dueDate: '2099-01-05' });
    await db.progress.update(b!.id, { box: 4, dueDate: '2099-03-01' });
    render(
      <AppDataProvider db={db}>
        <ReviewScreen />
      </AppDataProvider>,
    );
    await screen.findByText('Hôm nay không còn câu cần ôn');
    expect(screen.getByText(/05\/01\/2099/)).not.toBeNull();
    expect(screen.getByText(/Đã thuộc: 1 câu/)).not.toBeNull();
  });

  it('có câu đến hạn: hiện số câu; ReviewRun làm đúng câu đến hạn', async () => {
    await addQuestions(db, [item('1'), item('2')], todayString());
    const [a] = await listQuestions(db);
    await db.progress.update(a!.id, { box: 1, dueDate: '2000-01-01' });
    const { unmount } = render(
      <AppDataProvider db={db}>
        <ReviewScreen />
      </AppDataProvider>,
    );
    await screen.findByText('câu đến hạn ôn hôm nay');
    expect(screen.getByText('1', { selector: 'p' })).not.toBeNull();
    unmount();
    render(
      <AppDataProvider db={db}>
        <ReviewRun />
      </AppDataProvider>,
    );
    await screen.findByText(a!.text);
  });

  it('xong lượt ôn thì tiêu điểm vào tiêu đề kết quả', async () => {
    await addQuestions(db, [item('1')], todayString());
    const [a] = await listQuestions(db);
    await db.progress.update(a!.id, { box: 1, dueDate: '2000-01-01' });
    render(
      <AppDataProvider db={db}>
        <ReviewRun />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xem kết quả' }));
    const h = await screen.findByRole('heading', { name: /Kết quả/ });
    await waitFor(() => expect(document.activeElement).toBe(h));
  });

  it('luyện lại câu sai trong ReviewRun không đổi tiến độ hay tạo lượt làm thứ hai', async () => {
    await addQuestions(db, [item('1')], todayString());
    const [a] = await listQuestions(db);
    await db.progress.update(a!.id, { box: 2, dueDate: '2000-01-01' });
    render(
      <AppDataProvider db={db}>
        <ReviewRun />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xem kết quả' }));
    await waitFor(async () => expect(await listAttempts(db)).toHaveLength(1));
    const beforeRetry = (await getProgressMap(db)).get(a!.id);
    expect(beforeRetry).toMatchObject({ box: 1, wrong: 1, correct: 0, answered: 1 });

    await userEvent.click(await screen.findByRole('button', { name: 'Luyện lại câu sai' }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xem kết quả' }));
    await screen.findByText('1/1');
    await new Promise((r) => setTimeout(r, 30));

    expect(await listAttempts(db)).toHaveLength(1);
    expect((await getProgressMap(db)).get(a!.id)).toEqual(beforeRetry);
  });
});
