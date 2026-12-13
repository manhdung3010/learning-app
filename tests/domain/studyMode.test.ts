import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STUDY_CONFIG, MANUAL_STUDY_CONFIG, autoNextDelay, goalReached, hidesQuestionCount,
  requeueOnWrong, sanitizeStudyConfig, studyConfigFromParams, studyConfigToParams,
  type StudyModeConfig,
} from '../../src/domain/studyMode';

const cfg = (over: Partial<StudyModeConfig> = {}): StudyModeConfig => ({ ...DEFAULT_STUDY_CONFIG, ...over });

describe('chính sách chế độ học', () => {
  it('mặc định là Học nhanh, tự chuyển 1500ms', () => {
    expect(DEFAULT_STUDY_CONFIG).toEqual({ mode: 'quick', autoNextMs: 1500, timerSec: 15, streakGoal: 10 });
    expect(MANUAL_STUDY_CONFIG.autoNextMs).toBeNull();
  });
  it('autoNextDelay: đúng thì chờ, sai thì dừng (null)', () => {
    expect(autoNextDelay(cfg({ autoNextMs: 2000 }), true)).toBe(2000);
    expect(autoNextDelay(cfg({ autoNextMs: 2000 }), false)).toBeNull();
    expect(autoNextDelay(cfg({ autoNextMs: null }), true)).toBeNull();
  });
  it('requeueOnWrong chỉ ở Sửa đến khi đúng và Chuỗi đúng', () => {
    expect(requeueOnWrong(cfg({ mode: 'repeat' }))).toBe(true);
    expect(requeueOnWrong(cfg({ mode: 'streak' }))).toBe(true);
    for (const mode of ['quick', 'timed', 'smart'] as const) expect(requeueOnWrong(cfg({ mode }))).toBe(false);
  });
  it('goalReached chỉ đúng ở chế độ Chuỗi khi đủ mục tiêu', () => {
    expect(goalReached(cfg({ mode: 'streak', streakGoal: 5 }), 4)).toBe(false);
    expect(goalReached(cfg({ mode: 'streak', streakGoal: 5 }), 5)).toBe(true);
    expect(goalReached(cfg({ mode: 'quick', streakGoal: 5 }), 99)).toBe(false);
  });
  it('hidesQuestionCount ẩn "Số câu" ở Chuỗi đúng và Sửa đến khi đúng', () => {
    expect(hidesQuestionCount(cfg({ mode: 'streak' }))).toBe(true);
    expect(hidesQuestionCount(cfg({ mode: 'repeat' }))).toBe(true);
    expect(hidesQuestionCount(cfg({ mode: 'timed' }))).toBe(false);
  });
});

describe('sanitizeStudyConfig', () => {
  it('rác hoặc thiếu → mặc định', () => {
    expect(sanitizeStudyConfig(null)).toEqual(DEFAULT_STUDY_CONFIG);
    expect(sanitizeStudyConfig('x')).toEqual(DEFAULT_STUDY_CONFIG);
    expect(sanitizeStudyConfig({ mode: 'zzz', autoNextMs: 7, timerSec: 1, streakGoal: -3 })).toEqual(DEFAULT_STUDY_CONFIG);
  });
  it('giữ giá trị hợp lệ, kể cả autoNextMs = null (Tắt)', () => {
    const c = { mode: 'timed', autoNextMs: null, timerSec: 30, streakGoal: 20 };
    expect(sanitizeStudyConfig(c)).toEqual(c);
  });
});

describe('params', () => {
  it('khứ hồi qua URL params', () => {
    const c = cfg({ mode: 'streak', autoNextMs: null, timerSec: 10, streakGoal: 5 });
    const p = studyConfigToParams(c, new URLSearchParams({ src: 'all' }));
    expect(p.get('src')).toBe('all');
    expect(p.get('mode')).toBe('streak');
    expect(p.get('auto')).toBe('off');
    expect(studyConfigFromParams(p)).toEqual(c);
  });
  it('link cũ không có mode → chạy bấm tay', () => {
    expect(studyConfigFromParams(new URLSearchParams('src=all&order=sequential&n=all'))).toEqual(MANUAL_STUDY_CONFIG);
  });
  it('có mode nhưng giá trị sai → mặc định', () => {
    expect(studyConfigFromParams(new URLSearchParams('mode=lol&auto=abc&timer=9&goal=x'))).toEqual(DEFAULT_STUDY_CONFIG);
  });
  it('có mode, thiếu auto → tự chuyển mặc định 1500ms', () => {
    expect(studyConfigFromParams(new URLSearchParams('mode=timed')).autoNextMs).toBe(1500);
  });
});
