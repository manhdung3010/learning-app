import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  getFingerprints,
  getProgressMap,
  getSettings,
  listAttempts,
  listDueIds,
  listQuestions,
  recordAnswer,
  recordFlashcard,
  saveAttempt,
  setFlag,
  setNote,
  updateSettings,
} from '../../src/storage/repo';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-10';

function item(id: string, previousResult: ImportItem['previousResult']): ImportItem {
  const question: Question = {
    id,
    type: 'single',
    text: `Câu ${id}?`,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation: '',
    fingerprint: `fp-${id}`,
  };
  return { question, previousResult };
}

let db: QuizDB;
beforeEach(() => {
  db = new QuizDB(`test-${Math.random()}`);
});
afterEach(async () => {
  db.close();
});

describe('addQuestions / listQuestions', () => {
  it('lưu câu hỏi cùng tiến độ ban đầu theo kết quả lần trước', async () => {
    const n = await addQuestions(
      db,
      [item('q1', 'wrong'), item('q2', 'correct'), item('q3', null)],
      TODAY,
    );
    expect(n).toBe(3);
    expect(await listQuestions(db)).toHaveLength(3);
    const progress = await getProgressMap(db);
    expect(progress.get('q1')).toMatchObject({ box: 1, dueDate: TODAY });
    expect(progress.get('q2')).toMatchObject({ box: 1, dueDate: '2026-12-11' });
    expect(progress.get('q3')).toMatchObject({ box: 0, dueDate: null });
    expect(await getFingerprints(db)).toEqual(new Set(['fp-q1', 'fp-q2', 'fp-q3']));
  });
});

describe('listDueIds', () => {
  it('chỉ trả câu đến hạn, bỏ câu mới chưa có lịch', async () => {
    await addQuestions(db, [item('q1', 'wrong'), item('q2', 'correct'), item('q3', null)], TODAY);
    expect(await listDueIds(db, TODAY)).toEqual(['q1']);
    expect((await listDueIds(db, '2026-12-11')).sort()).toEqual(['q1', 'q2']);
  });
});

describe('recordAnswer', () => {
  it('cập nhật tiến độ và chuỗi ngày học', async () => {
    await addQuestions(db, [item('q1', null)], TODAY);
    const p = await recordAnswer(db, 'q1', true, 3000, TODAY, 1000);
    expect(p).toMatchObject({ correct: 1, box: 1, dueDate: '2026-12-11', answered: 1 });
    expect((await getProgressMap(db)).get('q1')).toMatchObject({ correct: 1 });
    const s1 = await getSettings(db);
    expect(s1).toMatchObject({ streak: 1, lastStudyDate: TODAY });

    await recordAnswer(db, 'q1', false, 1000, TODAY, 2000);
    expect((await getSettings(db)).streak).toBe(1);

    await recordAnswer(db, 'q1', true, 1000, '2026-12-11', 3000);
    expect((await getSettings(db)).streak).toBe(2);
  });
  it('báo lỗi khi câu hỏi không tồn tại', async () => {
    await expect(recordAnswer(db, 'nope', true, 1, TODAY, 1)).rejects.toThrow();
  });
});

describe('recordFlashcard', () => {
  it('áp dụng đánh giá flashcard lên tiến độ', async () => {
    await addQuestions(db, [item('q1', 'correct')], TODAY);
    const p = await recordFlashcard(db, 'q1', 'remember', TODAY, 5);
    expect(p).toMatchObject({ box: 2, correct: 2 });
  });
});

describe('cờ, ghi chú, cài đặt', () => {
  it('đặt cờ và ghi chú', async () => {
    await addQuestions(db, [item('q1', null)], TODAY);
    await setFlag(db, 'q1', true);
    await setNote(db, 'q1', 'nhớ năm 1615');
    expect((await getProgressMap(db)).get('q1')).toMatchObject({
      flagged: true,
      note: 'nhớ năm 1615',
    });
  });
  it('cài đặt có giá trị mặc định và cập nhật được từng phần', async () => {
    expect(await getSettings(db)).toMatchObject({ theme: 'system', dailyGoal: 20, newPerDay: 20 });
    const s = await updateSettings(db, { dailyGoal: 30, theme: 'dark' });
    expect(s).toMatchObject({ dailyGoal: 30, theme: 'dark', newPerDay: 20 });
    expect(await getSettings(db)).toMatchObject({ dailyGoal: 30, theme: 'dark' });
  });
});

describe('attempts', () => {
  it('lưu và liệt kê lần làm bài, mới nhất trước', async () => {
    const make = (id: string, startedAt: number): AttemptRecord => ({
      id,
      mode: 'exam',
      startedAt,
      finishedAt: startedAt + 10,
      durationMs: 10,
      score: 1,
      total: 2,
      items: [],
      inProgress: false,
    });
    await saveAttempt(db, make('old', 100));
    await saveAttempt(db, make('new', 200));
    expect((await listAttempts(db)).map((a) => a.id)).toEqual(['new', 'old']);
  });
});

describe('addQuestions không làm mất tiến độ', () => {
  it('thêm lại cùng id câu hỏi giữ nguyên tiến độ đã có', async () => {
    await addQuestions(db, [item('q1', null)], TODAY);
    await recordAnswer(db, 'q1', true, 1000, TODAY, 1);
    await recordAnswer(db, 'q1', true, 1000, TODAY, 2);
    const before = (await getProgressMap(db)).get('q1');
    expect(before).toMatchObject({ box: 2, answered: 2 });
    await addQuestions(db, [item('q1', 'wrong'), item('q2', null)], TODAY);
    const after = await getProgressMap(db);
    expect(after.get('q1')).toEqual(before);
    expect(after.has('q2')).toBe(true);
  });
});
