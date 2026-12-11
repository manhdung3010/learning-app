import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  deleteAttempt,
  deleteQuestion,
  getAttempt,
  getProgressMap,
  listQuestions,
  loadAll,
  saveAttempt,
  updateQuestion,
} from '../../src/storage/repo';
import { exportBackup, importBackup, parseBackup } from '../../src/storage/backup';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';

const TODAY = '2026-12-11';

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
let n = 0;
beforeEach(() => {
  db = new QuizDB(`repo-ui-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('seq và thứ tự', () => {
  it('đánh số liên tiếp qua nhiều lần nhập và liệt kê đúng thứ tự nhập', async () => {
    await addQuestions(db, [item('z'), item('y')], TODAY);
    await addQuestions(db, [item('a')], TODAY);
    const list = await listQuestions(db);
    expect(list.map((q) => q.id)).toEqual(['z', 'y', 'a']);
    expect(list.map((q) => q.seq)).toEqual([1, 2, 3]);
  });
  it('ghi đè câu cùng id thì giữ seq cũ', async () => {
    await addQuestions(db, [item('x'), item('w')], TODAY);
    await addQuestions(db, [item('x')], TODAY);
    const list = await listQuestions(db);
    expect(list.find((q) => q.id === 'x')?.seq).toBe(1);
    expect(list).toHaveLength(2);
  });
  it('seq và exam đi qua sao lưu → khôi phục', async () => {
    await addQuestions(db, [item('p'), item('q')], TODAY);
    const attempt: AttemptRecord = {
      id: 'att1',
      mode: 'exam',
      startedAt: 1,
      finishedAt: null,
      durationMs: 0,
      score: 0,
      total: 2,
      items: [],
      inProgress: true,
      exam: { questionIds: ['p', 'q'], limitMs: 60000, deadline: 61000, answers: { p: ['a'] }, flagged: ['q'] },
    };
    await saveAttempt(db, attempt);
    const json = JSON.stringify(await exportBackup(db));
    const db2 = new QuizDB(`repo-ui-restore-${n++}`);
    try {
      await importBackup(db2, parseBackup(json), TODAY);
      expect((await listQuestions(db2)).map((q) => q.seq)).toEqual([1, 2]);
      expect((await getAttempt(db2, 'att1'))?.exam?.answers).toEqual({ p: ['a'] });
    } finally {
      await db2.delete();
    }
  });
});

describe('updateQuestion', () => {
  it('tính lại fingerprint và giữ seq', async () => {
    await addQuestions(db, [item('a'), item('b')], TODAY);
    const [qa] = await listQuestions(db);
    const saved = await updateQuestion(db, { ...qa!, text: 'Nội dung mới?' });
    expect(saved.fingerprint).not.toBe('fp-a');
    const list = await listQuestions(db);
    expect(list[0]?.text).toBe('Nội dung mới?');
    expect(list[0]?.seq).toBe(1);
  });
  it('từ chối khi trùng câu khác', async () => {
    await addQuestions(db, [item('a'), item('b')], TODAY);
    const [qa, qb] = await listQuestions(db);
    const first = await updateQuestion(db, { ...qa!, text: 'Trùng nhau?' });
    await expect(updateQuestion(db, { ...qb!, text: first.text })).rejects.toThrow(
      'Câu hỏi trùng với một câu khác trong thư viện',
    );
  });
  it('báo lỗi khi câu không tồn tại', async () => {
    await expect(updateQuestion(db, item('nope').question)).rejects.toThrow('Không tìm thấy câu hỏi');
  });
});

describe('deleteQuestion / attempts', () => {
  it('xoá câu thì xoá luôn tiến độ', async () => {
    await addQuestions(db, [item('a'), item('b')], TODAY);
    await deleteQuestion(db, 'a');
    expect((await listQuestions(db)).map((q) => q.id)).toEqual(['b']);
    expect([...(await getProgressMap(db)).keys()]).toEqual(['b']);
  });
  it('getAttempt / deleteAttempt', async () => {
    const a: AttemptRecord = {
      id: 'k', mode: 'practice', startedAt: 5, finishedAt: 6, durationMs: 1,
      score: 1, total: 1, items: [], inProgress: false,
    };
    await saveAttempt(db, a);
    expect((await getAttempt(db, 'k'))?.score).toBe(1);
    await deleteAttempt(db, 'k');
    expect(await getAttempt(db, 'k')).toBeUndefined();
  });
});

describe('loadAll', () => {
  it('đọc câu hỏi, tiến độ và cài đặt trong một lần', async () => {
    const db = new QuizDB('loadall-test');
    try {
      await addQuestions(db, [item('1'), item('2')], TODAY);
      const r = await loadAll(db);
      expect(r.questions.map((q) => q.id)).toEqual(['1', '2']);
      expect(r.progress.size).toBe(2);
      expect(r.settings.key).toBe('main');
    } finally {
      await db.delete();
    }
  });
});
