import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { gradeQuestion } from '../../src/domain/grading';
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

describe('nhập đề → làm bài → lịch ôn → sao lưu/khôi phục', () => {
  it('chạy trọn luồng với 10 câu mẫu', async () => {
    const db = new QuizDB(`it-${Math.random()}`);
    const plan = planImport(parseLmsText(COLLAPSED_SAMPLE), await getFingerprints(db));
    expect(plan.toAdd).toHaveLength(10);
    await addQuestions(db, plan.toAdd, TODAY);

    // Câu 3 và 8 sai ở lần trước nên đến hạn ôn ngay hôm nay.
    const questions = await listQuestions(db);
    const byText = new Map(questions.map((q) => [q.id, q]));
    const dueToday = await listDueIds(db, TODAY);
    expect(dueToday).toHaveLength(2);

    // Trả lời đúng một câu đến hạn: chấm đúng, lên hộp 2, hẹn 3 ngày sau.
    const q = byText.get(dueToday[0])!;
    expect(gradeQuestion(q, q.correctIds)).toBe(true);
    await recordAnswer(db, q.id, true, 1500, TODAY, 1);
    expect((await getProgressMap(db)).get(q.id)).toMatchObject({
      box: 2,
      dueDate: '2026-12-13',
    });

    // Nhập lại cùng đề: toàn bộ bị coi là trùng.
    const again = planImport(parseLmsText(COLLAPSED_SAMPLE), await getFingerprints(db));
    expect(again.toAdd).toHaveLength(0);
    expect(again.duplicates).toHaveLength(10);

    // Sao lưu rồi khôi phục sang CSDL mới giữ nguyên tiến độ.
    const copy = new QuizDB(`it-copy-${Math.random()}`);
    await importBackup(copy, parseBackup(JSON.stringify(await exportBackup(db))));
    expect((await getProgressMap(copy)).get(q.id)).toMatchObject({ box: 2 });
    expect(await listQuestions(copy)).toHaveLength(10);

    db.close();
    copy.close();
  });
});
