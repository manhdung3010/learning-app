import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  BackupError,
  type BackupFile,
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
import { initialProgress } from '../../src/domain/progress';
import type { ImportItem, ProgressRecord, Question } from '../../src/domain/types';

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
});

function validBackupObject(): Record<string, unknown> {
  const q = item('q1').question;
  return {
    format: 'quiz-study-backup',
    version: 1,
    exportedAt: 1,
    questions: [q],
    progress: [initialProgress('q1', null, TODAY)],
    attempts: [],
    settings: null,
  };
}

function mutated(fn: (b: Record<string, any>) => void): string {
  const b = validBackupObject();
  fn(b);
  return JSON.stringify(b);
}

describe('parseBackup kiểm tra sâu từng dòng', () => {
  it('chấp nhận bản sao lưu hợp lệ', () => {
    expect(() => parseBackup(JSON.stringify(validBackupObject()))).not.toThrow();
  });
  const bad: [string, (b: Record<string, any>) => void][] = [
    ['câu hỏi thiếu fingerprint', (b) => delete b.questions[0].fingerprint],
    ['câu hỏi có type lạ', (b) => (b.questions[0].type = 'xyz')],
    ['choices không phải mảng', (b) => (b.questions[0].choices = 'ab')],
    ['choice thiếu text', (b) => (b.questions[0].choices[0] = { id: 'a' })],
    ['correctIds không phải mảng', (b) => (b.questions[0].correctIds = 'a')],
    ['acceptedAnswers thiếu', (b) => delete b.questions[0].acceptedAnswers],
    ['tiến độ thiếu questionId', (b) => delete b.progress[0].questionId],
    ['tiến độ box = 6', (b) => (b.progress[0].box = 6)],
    ['tiến độ box không nguyên', (b) => (b.progress[0].box = 1.5)],
    ['tiến độ dueDate sai định dạng', (b) => (b.progress[0].dueDate = '10/12/2026')],
    ['tiến độ flagged không phải boolean', (b) => (b.progress[0].flagged = 'yes')],
    ['tiến độ note không phải chuỗi', (b) => (b.progress[0].note = 5)],
    ['tiến độ correct không phải số', (b) => (b.progress[0].correct = '1')],
    ['attempt thiếu id', (b) => b.attempts.push({ items: [], score: 0, total: 0, startedAt: 1 })],
    ['attempt items không phải mảng', (b) =>
      b.attempts.push({ id: 'x', items: 1, score: 0, total: 0, startedAt: 1 })],
    ['attempt có phần tử items null', (b) =>
      b.attempts.push({ id: 'x', items: [null], score: 0, total: 1, startedAt: 1 })],
    ['attempt có item thiếu correct', (b) =>
      b.attempts.push({ id: 'x', items: [{ questionId: 'q1' }], score: 0, total: 1, startedAt: 1 })],
    ['settings.showCat không phải boolean', (b) => (b.settings = { ...(b.settings ?? {}), showCat: 'yes' })],
    ['settings.showCat là số', (b) => (b.settings = { ...(b.settings ?? {}), showCat: 1 })],
    ['settings.showFx không phải boolean', (b) => (b.settings = { ...(b.settings ?? {}), showFx: 'no' })],
    ['settings.showDecor không phải boolean', (b) => (b.settings = { ...(b.settings ?? {}), showDecor: 'no' })],
  ];
  for (const [name, fn] of bad) {
    it(`từ chối: ${name}`, () => {
      expect(() => parseBackup(mutated(fn))).toThrow(BackupError);
    });
  }
  it('chấp nhận settings thiếu showCat và settings có showCat boolean', () => {
    expect(() => parseBackup(mutated((b) => (b.settings = { ...(b.settings ?? {}) })))).not.toThrow();
    expect(() => parseBackup(mutated((b) => (b.settings = { ...(b.settings ?? {}), showCat: false })))).not.toThrow();
  });
});

describe('importBackup an toàn dữ liệu', () => {
  async function seeded() {
    await addQuestions(other, [item('old')], TODAY);
    await recordAnswer(other, 'old', true, 100, TODAY, 1);
    await updateSettings(other, { dailyGoal: 77 });
  }
  async function expectIntact() {
    expect((await listQuestions(other)).map((q) => q.id)).toEqual(['old']);
    expect((await getProgressMap(other)).get('old')).toMatchObject({ box: 1, answered: 1 });
    expect(await other.settings.get('main')).toMatchObject({ dailyGoal: 77 });
  }
  function base(): BackupFile {
    return parseBackup(JSON.stringify(validBackupObject()));
  }

  it('id câu hỏi trùng: từ chối và giữ nguyên dữ liệu cũ', async () => {
    await seeded();
    const b = base();
    b.questions = [item('q1').question, item('q1').question];
    await expect(importBackup(other, b)).rejects.toThrow();
    await expectIntact();
  });
  it('tiến độ thiếu questionId: từ chối và giữ nguyên dữ liệu cũ', async () => {
    await seeded();
    const b = base();
    b.progress = [{ ...b.progress[0], questionId: undefined } as unknown as ProgressRecord];
    await expect(importBackup(other, b)).rejects.toThrow();
    await expectIntact();
  });
  it('bỏ tiến độ mồ côi và tạo tiến độ cho câu thiếu', async () => {
    const b = base();
    b.questions = [item('q1').question, item('q2').question];
    b.progress = [initialProgress('ghost', null, TODAY)];
    await importBackup(other, b, TODAY);
    const map = await getProgressMap(other);
    expect([...map.keys()].sort()).toEqual(['q1', 'q2']);
    await expect(recordAnswer(other, 'q1', true, 10, TODAY, 1)).resolves.toMatchObject({ box: 1 });
  });

  it('N6: avgMs null (do NaN khi xuất JSON) vẫn khôi phục được, coi như 0', async () => {
    await addQuestions(db, [item('q1')], TODAY);
    const exported = JSON.parse(JSON.stringify(await exportBackup(db)));
    exported.progress[0].avgMs = null;
    const backup = parseBackup(JSON.stringify(exported));
    expect(backup.progress[0].avgMs).toBe(0);
  });
});
