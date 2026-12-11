// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider, useAppData } from '../../src/app/AppData';
import { Shell } from '../../src/app/Shell';
import { parseHash } from '../../src/app/route';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, updateSettings } from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

vi.mock('../../src/storage/repo', async (orig) => {
  const actual = await orig<typeof import('../../src/storage/repo')>();
  return {
    ...actual,
    updateSettings: vi.fn(actual.updateSettings),
  };
});

const actualRepo = await vi.importActual<typeof import('../../src/storage/repo')>('../../src/storage/repo');

function item(id: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text: `Câu ${id}?`,
      choices: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }],
      correctIds: ['a'], acceptedAnswers: [], explanation: '', fingerprint: `fp-${id}`,
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(() => {
  vi.mocked(updateSettings).mockReset().mockImplementation(actualRepo.updateSettings);
  db = new QuizDB(`shell-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

function Count() {
  const { questions, loading } = useAppData();
  return <p>{loading ? 'đang tải' : `có ${questions.length} câu`}</p>;
}

describe('AppDataProvider', () => {
  it('nạp dữ liệu và cập nhật sau refresh', async () => {
    await addQuestions(db, [item('1'), item('2')], '2026-12-11');
    render(
      <AppDataProvider db={db}>
        <Count />
      </AppDataProvider>,
    );
    await waitFor(() => expect(screen.getByText('có 2 câu')).toBeTruthy());
  });
});

describe('Shell', () => {
  it('có đúng 5 mục điều hướng theo thứ tự và đánh dấu mục hiện tại', async () => {
    render(
      <AppDataProvider db={db}>
        <Shell route={parseHash('#/import')}>nội dung</Shell>
      </AppDataProvider>,
    );
    const nav = await screen.findByRole('navigation', { name: 'Điều hướng chính' });
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links.map((a) => a.textContent)).toEqual(['Trang chủ', 'Luyện tập', 'Thi thử', 'Ôn tập', 'Thống kê']);
    expect(links.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent)).toEqual(['Luyện tập']);
  });
  it('màn hình làm bài không hiện thanh điều hướng', async () => {
    render(
      <AppDataProvider db={db}>
        <Shell route={parseHash('#/practice/run')}>nội dung</Shell>
      </AppDataProvider>,
    );
    await screen.findByText('nội dung');
    expect(screen.queryByRole('navigation', { name: 'Điều hướng chính' })).toBeNull();
  });
  it('đổi giao diện thất bại hiện cảnh báo tiếng Việt và xoá khi thử lại thành công', async () => {
    vi.mocked(updateSettings).mockRejectedValueOnce(new Error('quota'));
    render(
      <AppDataProvider db={db}>
        <Shell route={parseHash('#/')}>nội dung</Shell>
      </AppDataProvider>,
    );
    const toggle = await screen.findByRole('button', { name: /Chuyển sang giao diện/ });
    await userEvent.click(toggle);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Không lưu được giao diện/);
    await userEvent.click(toggle);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
