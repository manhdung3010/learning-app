import { describe, expect, it } from 'vitest';
import {
  availableDecks, countByDeck, decksFromParam, decksToParam, deckOf, filterByDecks, normalizeDecks,
} from '../../src/domain/decks';
import {
  buildExamQueue, buildFlashcardQueue, buildPracticeQueue, practiceConfigFromParams, practiceConfigToParams,
} from '../../src/domain/session';
import type { Question } from '../../src/domain/types';

const q = (id: string): Question => ({
  id, type: 'single', text: id, choices: [], correctIds: [], acceptedAnswers: [], explanation: '', fingerprint: id,
});
const all = [q('seed-ktct-001'), q('seed-ktct-002'), q('ext-ktct-001'), q('doc-ktct-001'), q('doc-ktct-002'), q('doc-ktct-003')];
const none = new Map();

describe('bộ đề', () => {
  it('nhận bộ từ tiền tố id và đếm đúng', () => {
    expect(deckOf('doc-ktct-009')).toBe('doc');
    expect(deckOf('abc')).toBe('other');
    expect(countByDeck(all)).toEqual({ seed: 2, slide: 1, doc: 3, other: 0 });
    expect(availableDecks(all)).toEqual(['seed', 'slide', 'doc']);
  });

  it('lọc một bộ, nhiều bộ, hoặc trộn tất cả', () => {
    expect(filterByDecks(all, ['doc']).map((x) => x.id)).toEqual(['doc-ktct-001', 'doc-ktct-002', 'doc-ktct-003']);
    expect(filterByDecks(all, ['seed', 'slide'])).toHaveLength(3);
    expect(filterByDecks(all, null)).toHaveLength(6);
    expect(filterByDecks(all, [])).toHaveLength(6);
  });

  it('chọn đủ mọi bộ hoặc bỏ hết thì quay về trộn tất cả', () => {
    const av = availableDecks(all);
    expect(normalizeDecks(['seed', 'slide', 'doc'], av)).toBeNull();
    expect(normalizeDecks([], av)).toBeNull();
    expect(normalizeDecks(['doc'], av)).toEqual(['doc']);
  });

  it('khứ hồi qua URL, giá trị lạ bị bỏ', () => {
    expect(decksFromParam(decksToParam(['seed', 'doc']))).toEqual(['seed', 'doc']);
    expect(decksFromParam('xyz')).toBeNull();
    expect(decksFromParam(null)).toBeNull();
    const p = practiceConfigToParams({ source: 'all', order: 'shuffle', count: 10, decks: ['doc'] });
    expect(practiceConfigFromParams(p).decks).toEqual(['doc']);
    expect(practiceConfigFromParams(new URLSearchParams()).decks).toBeUndefined();
  });

  it('luyện tập, thi và flashcard đều áp dụng bộ lọc', () => {
    const cfg = { source: 'all' as const, order: 'sequential' as const, count: null };
    expect(buildPracticeQueue(all, none, { ...cfg, decks: ['doc'] })).toHaveLength(3);
    expect(buildPracticeQueue(all, none, cfg)).toHaveLength(6);
    expect(buildExamQueue(all, 10, Math.random, ['seed'])).toHaveLength(2);
    expect(buildExamQueue(all, 10)).toHaveLength(6);
    expect(buildFlashcardQueue(all, none, '2026-12-13', 'all', null, Math.random, ['slide'])).toHaveLength(1);
  });
});
