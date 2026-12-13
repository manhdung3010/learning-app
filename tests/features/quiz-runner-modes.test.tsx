// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { DEFAULT_STUDY_CONFIG, type StudyModeConfig } from '../../src/domain/studyMode';
import { PracticeRun } from '../../src/features/practice/PracticeRun';
import { QuizRunner } from '../../src/features/run/QuizRunner';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listQuestions } from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu ${id}?`,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: `Giải thích ${id}`, fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`modes-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

const cfg = (over: Partial<StudyModeConfig> = {}): StudyModeConfig => ({ ...DEFAULT_STUDY_CONFIG, ...over });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function run(ids: string[], studyConfig: StudyModeConfig) {
  await addQuestions(db, ids.map(item), '2026-12-13');
  const qs = await listQuestions(db);
  render(
    <AppDataProvider db={db}>
      <QuizRunner questions={qs} mode="practice" title="Luyện tập" studyConfig={studyConfig} onExit={() => {}} onRetryWrong={() => {}} />
    </AppDataProvider>,
  );
  return qs;
}
const heading = (t: string) => screen.findByText(t, { selector: 'h2' });

describe('tự chuyển câu', () => {
  it('đúng thì tự sang câu sau', async () => {
    await run(['1', '2'], cfg({ autoNextMs: 200 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    await heading('Câu 2?');
  });
  it('sai thì dừng, không tự chuyển', async () => {
    await run(['1', '2'], cfg({ autoNextMs: 200 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    await screen.findByText('Chưa đúng');
    await sleep(500);
    expect(screen.getByText('Câu 1?', { selector: 'h2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Câu tiếp' })).toBeTruthy();
  });
  it('bấm "Câu tiếp" trước thì huỷ timer, không nhảy cóc', async () => {
    await run(['1', '2', '3'], cfg({ autoNextMs: 1000 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    await heading('Câu 2?');
    await sleep(1300);
    expect(screen.getByText('Câu 2?', { selector: 'h2' })).toBeTruthy();
    expect(screen.queryByText('Câu 3?', { selector: 'h2' })).toBeNull();
    expect(screen.queryByText('Kết quả', { exact: false, selector: 'h1,h2' })).toBeNull();
  });
  it('Tạm dừng giữ nguyên câu, Tiếp tục thì chạy lại', async () => {
    await run(['1', '2'], cfg({ autoNextMs: 1000 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Tạm dừng' }));
    await sleep(1300);
    expect(screen.getByText('Câu 1?', { selector: 'h2' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await screen.findByText('Câu 2?', { selector: 'h2' }, { timeout: 3000 });
  });
  it('đang gõ ghi chú thì tạm dừng, rời ô thì chạy tiếp', async () => {
    await run(['1', '2'], cfg({ autoNextMs: 1000 }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByLabelText('Ghi chú của bạn'));
    await sleep(1300);
    expect(screen.getByText('Câu 1?', { selector: 'h2' })).toBeTruthy();
    await userEvent.tab();
    await screen.findByText('Câu 2?', { selector: 'h2' }, { timeout: 3000 });
  });
  it('tắt tự chuyển (autoNextMs null) thì không có thanh đếm', async () => {
    await run(['1', '2'], cfg({ autoNextMs: null }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    expect(screen.queryByRole('button', { name: 'Tạm dừng' })).toBeNull();
  });
  it('mặc định (không truyền studyConfig) là bấm tay như cũ', async () => {
    await addQuestions(db, [item('1'), item('2')], '2026-12-13');
    const qs = await listQuestions(db);
    render(
      <AppDataProvider db={db}>
        <QuizRunner questions={qs} mode="practice" title="Luyện tập" onExit={() => {}} onRetryWrong={() => {}} />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chính xác!');
    await sleep(400);
    expect(screen.getByText('Câu 1?', { selector: 'h2' })).toBeTruthy();
  });
});

describe('Bấm giờ', () => {
  it('hết giờ tính sai, hiện "Hết giờ!" và ghi tiến độ sai', async () => {
    const qs = await run(['1', '2'], cfg({ mode: 'timed', timerSec: 1, autoNextMs: null }));
    await screen.findByRole('timer');
    await waitFor(() => expect(screen.getByText('Hết giờ!')).toBeTruthy(), { timeout: 3000 });
    expect(screen.getByText('Chưa đúng')).toBeTruthy();
    await waitFor(async () => expect((await getProgressMap(db)).get(qs[0]!.id)).toMatchObject({ wrong: 1 }));
  });
});

describe('Sửa đến khi đúng và Chuỗi đúng', () => {
  it('Sửa đến khi đúng: câu sai quay lại cuối, làm đúng mới kết thúc', async () => {
    await run(['1'], cfg({ mode: 'repeat', autoNextMs: null }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    await heading('Câu 1?');
    expect(screen.getByText('2/2')).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xem kết quả' }));
    await screen.findByText('0/1');
  });
  it('Chuỗi đúng: hiển thị bộ đếm chuỗi', async () => {
    await run(['1', '2', '3'], cfg({ mode: 'streak', streakGoal: 5, autoNextMs: null }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    expect(await screen.findByText('Chuỗi 1/5')).toBeTruthy();
  });
  it('Chuỗi đúng: đạt mục tiêu thì nút chuyển thành "Xem kết quả" dù còn câu', async () => {
    await run(['1', '2', '3'], cfg({ mode: 'streak', streakGoal: 2, autoNextMs: null }));
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 1/ }));
    await screen.findByText('Chuỗi 1/2');
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    await heading('Câu 2?');
    await userEvent.click(await screen.findByRole('radio', { name: /Đúng 2/ }));
    const done = await screen.findByRole('button', { name: 'Xem kết quả' });
    expect(screen.queryByRole('button', { name: 'Câu tiếp' })).toBeNull();
    await userEvent.click(done);
    await screen.findByText('Chuỗi đúng dài nhất: 2');
  });
  it('Sửa đến khi đúng: tóm tắt đếm số lần làm lại và liệt kê câu sai một lần', async () => {
    await run(['1'], cfg({ mode: 'repeat', autoNextMs: null }));
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    await heading('Câu 1?');
    await userEvent.click(screen.getByRole('radio', { name: /Sai 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    await heading('Câu 1?');
    await userEvent.click(screen.getByRole('radio', { name: /Đúng 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xem kết quả' }));
    await screen.findByText('Số lần phải làm lại: 2');
    expect(screen.getByText('0/1')).toBeTruthy();
    await screen.findByText('Câu cần xem lại (1)');
  });
});

describe('PracticeRun đọc chế độ từ URL', () => {
  function Gate({ q }: { q: string }) {
    const { loading } = useAppData();
    if (loading) return null;
    return <PracticeRun params={new URLSearchParams(q)} />;
  }
  it('mode=repeat&auto=off: câu sai được lặp lại', async () => {
    await addQuestions(db, [item('1')], '2026-12-13');
    render(
      <AppDataProvider db={db}>
        <Gate q="src=all&order=sequential&n=all&mode=repeat&auto=off" />
      </AppDataProvider>,
    );
    await userEvent.click(await screen.findByRole('radio', { name: /Sai 1/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Câu tiếp' }));
    expect(await screen.findByText('2/2')).toBeTruthy();
  });
});
