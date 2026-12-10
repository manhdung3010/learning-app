import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  BackupError,
  exportBackup,
  importBackup,
  parseBackup,
  summarizeBackup,
} from '../../src/storage/backup';
import {
  addQuestions,
  getProgressMap,
  listQuestions,
  recordAnswer,
  updateSettings,
} from '../../src/storage/repo';
import type { ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-10';

function item(id: string): ImportItem {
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
  return { question, previousResult: null };
}

let db: QuizDB;
let other: QuizDB;
beforeEach(() => {
  db = new QuizDB(`src-${Math.random()}`);
  other = new QuizDB(`dst-${Math.random()}`);
});
afterEach(() => {
  db.close();
  other.close();
});

describe('sao lưu và khôi phục', () => {
  it('xuất rồi nhập sang CSDL khác cho dữ liệu y hệt', async () => {
    await addQuestions(db, [item('q1'), item('q2')], TODAY);
    await recordAnswer(db, 'q1', true, 2000, TODAY, 10);
    await updateSettings(db, { dailyGoal: 40 });

    const json = JSON.stringify(await exportBackup(db, 999));
    const backup = parseBackup(json);
    expect(backup).toMatchObject({ format: 'quiz-study-backup', version: 1, exportedAt: 999 });
    expect(summarizeBackup(backup)).toEqual({ questions: 2, progress: 2, attempts: 0 });

    await importBackup(other, backup);
    expect((await listQuestions(other)).map((q) => q.id).sort()).toEqual(['q1', 'q2']);
    expect((await getProgressMap(other)).get('q1')).toMatchObject({ correct: 1, answered: 1 });
    expect(await other.settings.get('main')).toMatchObject({ dailyGoal: 40 });
  });

  it('khôi phục thay thế dữ liệu hiện có', async () => {
    await addQuestions(db, [item('q1')], TODAY);
    const backup = parseBackup(JSON.stringify(await exportBackup(db)));

    await addQuestions(other, [item('old')], TODAY);
    await importBackup(other, backup);
    expect((await listQuestions(other)).map((q) => q.id)).toEqual(['q1']);
    expect((await getProgressMap(other)).has('old')).toBe(false);
  });
});

describe('parseBackup từ chối file không hợp lệ', () => {
  it('không phải JSON', () => {
    expect(() => parseBackup('xin chào')).toThrow(BackupError);
  });
  it('sai định danh định dạng', () => {
    expect(() => parseBackup(JSON.stringify({ format: 'khac', version: 1 }))).toThrow(BackupError);
  });
  it('phiên bản mới hơn bản app hiểu', () => {
    const json = JSON.stringify({
      format: 'quiz-study-backup',
      version: 99,
      exportedAt: 1,
      questions: [],
      progress: [],
      attempts: [],
      settings: null,
    });
    expect(() => parseBackup(json)).toThrow(/mới hơn/);
  });
  it('thiếu mảng dữ liệu', () => {
    const json = JSON.stringify({ format: 'quiz-study-backup', version: 1, exportedAt: 1 });
    expect(() => parseBackup(json)).toThrow(BackupError);
  });
  it('file lỗi không làm mất dữ liệu đang có', async () => {
    await addQuestions(db, [item('q1')], TODAY);
    expect(() => parseBackup('{"format":"quiz-study-backup","version":1}')).toThrow();
    expect(await listQuestions(db)).toHaveLength(1);
  });
});
