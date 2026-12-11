// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { parseHash } from '../../src/app/route';
import { renderRoute } from '../../src/app/routes';
import { getDb } from '../../src/storage/db';
import { addQuestions } from '../../src/storage/repo';

describe('renderRoute key', () => {
  it('khác nhau khi đổi query (?id=A -> ?id=B) và giống nhau khi cùng tuyến', () => {
    const k = (h: string) => (renderRoute(parseHash(h)) as ReactElement).key;
    expect(k('#/exam/run?id=A')).not.toBe(k('#/exam/run?id=B'));
    expect(k('#/exam/run?id=A')).toBe(k('#/exam/run?id=A'));
    expect(k('#/exam')).not.toBe(k('#/review'));
  });
});

describe('đổi tuyến', () => {
  let scroll: ReturnType<typeof vi.fn>;
  let origScrollTo: typeof window.scrollTo = window.scrollTo;
  beforeEach(() => {
    window.location.hash = '#/practice';
    scroll = vi.fn();
    window.scrollTo = scroll as unknown as typeof window.scrollTo;
  });
  afterEach(async () => {
    window.location.hash = '';
    window.scrollTo = origScrollTo;
    const db = getDb();
    await db.questions.clear();
    await db.progress.clear();
  });

  it('cuộn lên đầu và chuyển tiêu điểm vào main', async () => {
    render(<App />);
    await screen.findAllByRole('heading');
    scroll.mockClear();
    act(() => {
      window.location.hash = '#/exam';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await waitFor(() => expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 })));
    expect(document.activeElement).toBe(document.getElementById('main'));
    expect(document.getElementById('main')?.getAttribute('tabindex')).toBe('-1');
  });

  it('giữ nguyên tiêu điểm khi màn hình con tự focus phần tử bên trong main', async () => {
    await addQuestions(
      getDb(),
      [{
        previousResult: null,
        question: {
          id: 'fill-focus',
          type: 'fill',
          text: 'Điền từ còn thiếu',
          choices: [],
          correctIds: [],
          acceptedAnswers: ['đáp án'],
          explanation: '',
          fingerprint: 'fp-fill-focus',
        },
      }],
      '2026-12-11',
    );
    render(<App />);
    await screen.findAllByRole('heading');
    act(() => {
      window.location.hash = '#/practice/run?src=all&order=sequential&n=all';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    const input = await screen.findByLabelText('Câu trả lời của bạn');
    await waitFor(() => expect(document.activeElement).toBe(input));
  });
});
