import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gradeQuestion } from '../../src/domain/grading';
import type { Question } from '../../src/domain/types';
import { parseLmsText } from '../../src/importer/lmsParser';
import { planImport } from '../../src/importer/plan';
import { exportBackup, importBackup, parseBackup } from '../../src/storage/backup';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  getFingerprints,
  getProgressMap,
  listDueIds,
  listQuestions,
  recordAnswer,
} from '../../src/storage/repo';
import { COLLAPSED_SAMPLE } from '../fixtures/lms';

const TODAY = '2026-12-10';
const TOMORROW = '2026-12-11';

const Q1_START = 'Đối tượng nghiên cứu của chủ nghĩa trọng thương'; // đúng: c
const Q3_START = 'Khẳng định nào dưới đây là đúng khi nói về chức năng thực tiễn'; // sai trước đó, đúng: d
const Q8_START = 'Mục đích nghiên cứu ở cấp độ cao nhất'; // sai trước đó, đúng: c

const dbs: QuizDB[] = [];
function newDb(): QuizDB {
  const d = new QuizDB(`it-${Math.random()}`);
  dbs.push(d);
  return d;
}
afterEach(() => {
  while (dbs.length) dbs.pop()!.close();
});

let db: QuizDB;
let byStart: (start: string) => Question;
beforeEach(async () => {
  db = newDb();
  const plan = planImport(parseLmsText(COLLAPSED_SAMPLE), await getFingerprints(db));
  expect(plan.toAdd).toHaveLength(10);
  await addQuestions(db, plan.toAdd, TODAY);
  const questions = await listQuestions(db);
  byStart = (start) => {
    const q = questions.find((x) => x.text.startsWith(start));
    if (!q) throw new Error(`không thấy câu bắt đầu bằng "${start}"`);
    return q;
  };
});

describe('nhập đề → làm bài → lịch ôn → sao lưu/khôi phục', () => {
  it('tiến độ ban đầu lấy từ kết quả lần làm trước', async () => {
    const progress = await getProgressMap(db);
    const wrongIds = [byStart(Q3_START).id, byStart(Q8_START).id];
    expect([...(await listDueIds(db, TODAY))].sort()).toEqual([...wrongIds].sort());
    for (const [id, p] of progress) {
      if (wrongIds.includes(id)) {
        expect(p).toMatchObject({ box: 1, dueDate: TODAY, wrong: 1 });
      } else {
        expect(p).toMatchObject({ box: 1, dueDate: TOMORROW, correct: 1 });
      }
    }
    expect(progress.size).toBe(10);
  });

  it('chấm đúng theo đáp án đã biết của đề mẫu', () => {
    const q3 = byStart(Q3_START);
    expect(q3.correctIds).toEqual(['d']);
    expect(gradeQuestion(q3, ['d'])).toBe(true);
    expect(gradeQuestion(q3, ['a'])).toBe(false);
    expect(gradeQuestion(byStart(Q1_START), ['c'])).toBe(true);
  });

  it('trả lời đúng/sai trong app cập nhật hộp và hạn ôn', async () => {
    const q3 = byStart(Q3_START);
    const q8 = byStart(Q8_START);
    await recordAnswer(db, q3.id, true, 1500, TODAY, 1);
    await recordAnswer(db, q8.id, false, 1500, TODAY, 2);
    const progress = await getProgressMap(db);
    expect(progress.get(q3.id)).toMatchObject({ box: 2, dueDate: '2026-12-13' });
    expect(progress.get(q8.id)).toMatchObject({ box: 1, dueDate: TOMORROW });
    expect((await listDueIds(db, TODAY)).sort()).toEqual([]);
  });

  it('nhập lại cùng đề: toàn bộ bị coi là trùng', async () => {
    const again = planImport(parseLmsText(COLLAPSED_SAMPLE), await getFingerprints(db));
    expect(again.toAdd).toHaveLength(0);
    expect(again.duplicates).toHaveLength(10);
  });

  it('sao lưu rồi khôi phục sang CSDL mới giữ nguyên tiến độ', async () => {
    const q3 = byStart(Q3_START);
    await recordAnswer(db, q3.id, true, 1500, TODAY, 1);
    const copy = newDb();
    await importBackup(copy, parseBackup(JSON.stringify(await exportBackup(db))));
    expect((await getProgressMap(copy)).get(q3.id)).toMatchObject({ box: 2 });
    expect(await listQuestions(copy)).toHaveLength(10);
  });

  it('khôi phục đè lên CSDL đang có dữ liệu thì thay thế hoàn toàn', async () => {
    const backup = parseBackup(JSON.stringify(await exportBackup(db)));
    const target = newDb();
    const other = parseLmsText(
      'Câu hỏi 1ĐúngĐoạn văn câu hỏiCâu khác hẳn?a.Xb.Yc.Zd.WPhản hồiĐáp án đúng là: X',
    );
    await addQuestions(target, planImport(other, new Set()).toAdd, TODAY);
    expect(await listQuestions(target)).toHaveLength(1);
    await importBackup(target, backup);
    expect(await listQuestions(target)).toHaveLength(10);
    expect((await getProgressMap(target)).size).toBe(10);
  });

  it('khôi phục lỗi giữ nguyên dữ liệu đang có', async () => {
    const backup = parseBackup(JSON.stringify(await exportBackup(db)));
    backup.questions = [backup.questions[0], backup.questions[0]];
    const target = newDb();
    await addQuestions(target, planImport(parseLmsText(COLLAPSED_SAMPLE), new Set()).toAdd, TODAY);
    const before = (await listQuestions(target)).map((q) => q.id).sort();
    await expect(importBackup(target, backup)).rejects.toThrow();
    expect((await listQuestions(target)).map((q) => q.id).sort()).toEqual(before);
    expect((await getProgressMap(target)).size).toBe(10);
  });
});
