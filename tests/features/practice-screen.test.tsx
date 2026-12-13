// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { STUDY_KEY } from '../../src/domain/studyMode';
import { PracticeScreen } from '../../src/features/practice/PracticeScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions } from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

const item = (id: string): ImportItem => ({
  previousResult: null,
  question: {
    id, type: 'single', text: `Câu ${id}?`,
    choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
    correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${id}`,
  },
});

let db: QuizDB;
let n = 0;
beforeEach(async () => {
  localStorage.clear();
  window.location.hash = '';
  db = new QuizDB(`pscreen-${n++}`);
  await addQuestions(db, [item('1'), item('2'), item('3')], '2026-12-13');
});
afterEach(async () => {
  await db.delete();
});

function Gate() {
  const { loading } = useAppData();
  return loading ? null : <PracticeScreen />;
}
async function open() {
  render(
    <AppDataProvider db={db}>
      <Gate />
    </AppDataProvider>,
  );
  await screen.findByRole('group', { name: 'Chế độ học' });
}
const chip = (name: string | RegExp) => screen.getByRole('button', { name });

describe('PracticeScreen: chế độ học', () => {
  it('mặc định chọn Học nhanh, tự chuyển 1,5s', async () => {
    await open();
    expect(chip('Học nhanh').getAttribute('aria-pressed')).toBe('true');
    expect(chip('1,5s').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: 'Số câu' })).toBeTruthy();
  });
  it('Bấm giờ hiện tuỳ chỉnh giờ mỗi câu', async () => {
    await open();
    await userEvent.click(chip('Bấm giờ'));
    expect(screen.getByRole('group', { name: 'Giờ mỗi câu' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Mục tiêu chuỗi' })).toBeNull();
  });
  it('Chuỗi đúng ẩn "Số câu" và hiện mục tiêu chuỗi', async () => {
    await open();
    await userEvent.click(chip('Chuỗi đúng'));
    expect(screen.queryByRole('group', { name: 'Số câu' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Mục tiêu chuỗi' })).toBeTruthy();
  });
  it('Sửa đến khi đúng cũng ẩn "Số câu"', async () => {
    await open();
    await userEvent.click(chip('Sửa đến khi đúng'));
    expect(screen.queryByRole('group', { name: 'Số câu' })).toBeNull();
  });
  it('Bắt đầu: truyền chế độ qua URL và lưu lựa chọn cuối', async () => {
    await open();
    await userEvent.click(chip('Chuỗi đúng'));
    await userEvent.click(chip('Tắt'));
    await userEvent.click(chip('5 câu'));
    await userEvent.click(screen.getByRole('button', { name: /^Bắt đầu/ }));
    const hash = window.location.hash;
    expect(hash).toContain('#/practice/run?');
    expect(hash).toContain('mode=streak');
    expect(hash).toContain('auto=off');
    expect(hash).toContain('goal=5');
    expect(hash).toContain('n=all');
    expect(JSON.parse(localStorage.getItem(STUDY_KEY)!)).toMatchObject({ mode: 'streak', autoNextMs: null, streakGoal: 5 });
  });
  it('lần sau mở lại nhớ lựa chọn cuối', async () => {
    localStorage.setItem(STUDY_KEY, JSON.stringify({ mode: 'timed', autoNextMs: 2000, timerSec: 30, streakGoal: 10 }));
    await open();
    expect(chip('Bấm giờ').getAttribute('aria-pressed')).toBe('true');
    expect(chip('2s').getAttribute('aria-pressed')).toBe('true');
    expect(chip('30s').getAttribute('aria-pressed')).toBe('true');
  });
  it('Ôn thông minh ẩn nhóm "Thứ tự" vì không dùng đến', async () => {
    await open();
    expect(screen.getByRole('group', { name: 'Thứ tự' })).toBeTruthy();
    await userEvent.click(chip('Ôn thông minh'));
    expect(screen.queryByRole('group', { name: 'Thứ tự' })).toBeNull();
    await userEvent.click(chip('Học nhanh'));
    expect(screen.getByRole('group', { name: 'Thứ tự' })).toBeTruthy();
  });
  it('Chuỗi đúng cảnh báo khi số câu có sẵn ít hơn mục tiêu', async () => {
    await open();
    await userEvent.click(chip('Chuỗi đúng'));
    expect(screen.getByText(/Chỉ có 3 câu nên chuỗi tối đa là 3/)).toBeTruthy();
    await userEvent.click(chip('5 câu'));
    expect(screen.getByText(/Chỉ có 3 câu/)).toBeTruthy();
  });
});
