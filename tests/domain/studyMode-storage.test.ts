// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_STUDY_CONFIG, STUDY_KEY, loadStudyConfig, saveStudyConfig,
} from '../../src/domain/studyMode';

beforeEach(() => localStorage.clear());

describe('lưu cấu hình chế độ học', () => {
  it('chưa lưu → mặc định', () => {
    expect(loadStudyConfig()).toEqual(DEFAULT_STUDY_CONFIG);
  });
  it('lưu rồi đọc lại', () => {
    const c = { mode: 'repeat', autoNextMs: 2000, timerSec: 30, streakGoal: 5 } as const;
    saveStudyConfig(c);
    expect(loadStudyConfig()).toEqual(c);
  });
  it('JSON hỏng → mặc định, không ném lỗi', () => {
    localStorage.setItem(STUDY_KEY, '{không phải json');
    expect(loadStudyConfig()).toEqual(DEFAULT_STUDY_CONFIG);
  });
});
