import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  getProgressMap,
  getSettings,
  listQuestions,
  loadAll,
  mergeDuplicateQuestions,
  recordAnswer,
  saveAttempt,
} from '../../src/storage/repo';
import { getPersistentStorageState, requestPersistentStorage } from '../../src/storage/persist';
import type { AttemptRecord, ImportItem, Question } from '../../src/domain/types';
import { questionFingerprint } from '../../src/domain/normalize';

const TODAY = '2026-12-11';

function makeQ(id: string, text: string, explanation = ''): Question {
  const choices = [
    { id: 'a', text: 'Đáp án A' },
    { id: 'b', text: 'Đáp án B' },
  ];
  return {
    id,
    type: 'single',
    text,
    choices,
    correctIds: ['a'],
    acceptedAnswers: [],
    explanation,
    fingerprint: questionFingerprint(text, choices.map((c) => c.text)),
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`merge-persist-${n++}`);
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

describe('mergeDuplicateQuestions và loadAll mở rộng', () => {
  it('gộp câu trùng theo fingerprint: cập nhật giải thích nhưng giữ nguyên id, seq và tiến độ', async () => {
    const first = makeQ('id-1', 'Câu trùng?', 'Giải thích cũ');
    const items: ImportItem[] = [{ question: first, previousResult: null }];
    await addQuestions(db, items, TODAY);
    await recordAnswer(db, 'id-1', true, 1500, TODAY, 1000);

    const updated = makeQ('id-new', 'Câu trùng?', 'Giải thích mới chi tiết hơn');
    const merged = await mergeDuplicateQuestions(db, [updated, makeQ('id-other', 'Câu khác?')]);
    expect(merged).toBe(1);

    const qs = await listQuestions(db);
    expect(qs).toHaveLength(1);
    expect(qs[0]?.id).toBe('id-1');
    expect(qs[0]?.seq).toBe(1);
    expect(qs[0]?.explanation).toBe('Giải thích mới chi tiết hơn');

    const progress = await getProgressMap(db);
    expect(progress.get('id-1')?.correct).toBe(1);
    expect(progress.get('id-1')?.box).toBe(1);
  });

  it('loadAll trả về kèm attempts và getSettings bổ sung mặc định cho bản ghi cũ', async () => {
    await db.settings.put({
      key: 'main',
      theme: 'dark',
      fontScale: 1.1,
      dailyGoal: 25,
      newPerDay: 15,
      streak: 2,
      lastStudyDate: TODAY,
      lastBackupAt: null,
    });
    const att: AttemptRecord = {
      id: 'att-1',
      mode: 'practice',
      startedAt: 10,
      finishedAt: 20,
      durationMs: 10,
      score: 1,
      total: 1,
      items: [],
      inProgress: false,
    };
    await saveAttempt(db, att);

    const settings = await getSettings(db);
    expect(settings.reducedMotion).toBe(false);
    expect(settings.theme).toBe('dark');

    const all = await loadAll(db);
    expect(all.attempts).toHaveLength(1);
    expect(all.attempts[0]?.id).toBe('att-1');
  });
});

describe('persist storage helpers', () => {
  it('trả về unsupported khi trình duyệt không có navigator.storage', async () => {
    vi.stubGlobal('navigator', {});
    expect(await getPersistentStorageState()).toBe('unsupported');
    expect(await requestPersistentStorage()).toBe('unsupported');
  });

  it('phản ánh đúng trạng thái persisted và persist()', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persisted: vi.fn().mockResolvedValue(false),
        persist: vi.fn().mockResolvedValue(true),
      },
    });
    expect(await getPersistentStorageState()).toBe('prompt');
    expect(await requestPersistentStorage()).toBe('granted');
  });
});
