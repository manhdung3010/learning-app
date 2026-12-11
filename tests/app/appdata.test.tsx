// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { AppDataProvider, useAppData, type AppData } from '../../src/app/AppData';
import { QuizDB } from '../../src/storage/db';
import * as repo from '../../src/storage/repo';
import type { ImportItem } from '../../src/domain/types';

vi.mock('../../src/storage/repo', async (orig) => {
  const actual = await orig<typeof import('../../src/storage/repo')>();
  return { ...actual, loadAll: vi.fn(actual.loadAll) };
});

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
let latest: AppData;
const realLoadAll = (await vi.importActual<typeof import('../../src/storage/repo')>('../../src/storage/repo')).loadAll;

beforeEach(() => {
  db = new QuizDB(`appdata-${n++}`);
  vi.mocked(repo.loadAll).mockImplementation(realLoadAll);
});
afterEach(async () => {
  await db.delete();
});

function Probe() {
  latest = useAppData();
  return <p>{latest.loading ? 'đang tải' : `có ${latest.questions.length} câu`}</p>;
}

function mount() {
  return render(
    <AppDataProvider db={db}>
      <Probe />
    </AppDataProvider>,
  );
}

describe('AppDataProvider.refresh', () => {
  it('kết quả refresh cũ đến muộn không ghi đè trạng thái mới', async () => {
    await repo.addQuestions(db, [item('1')], '2026-12-11');
    mount();
    await screen.findByText('có 1 câu');

    let releaseOld!: () => void;
    const gate = new Promise<void>((r) => { releaseOld = r; });
    vi.mocked(repo.loadAll).mockImplementationOnce(async (d) => {
      const stale = await realLoadAll(d); // 1 câu
      await gate;
      return stale;
    });
    let oldRefresh!: Promise<void>;
    act(() => { oldRefresh = latest.refresh(); });

    await repo.addQuestions(db, [item('2')], '2026-12-11');
    await act(async () => { await latest.refresh(); });
    await screen.findByText('có 2 câu');

    await act(async () => { releaseOld(); await oldRefresh; });
    expect(screen.getByText('có 2 câu')).toBeTruthy();
  });

  it('lỗi sau lần nạp đầu giữ nguyên dữ liệu cũ và báo error', async () => {
    await repo.addQuestions(db, [item('1')], '2026-12-11');
    mount();
    await screen.findByText('có 1 câu');
    vi.mocked(repo.loadAll).mockRejectedValueOnce(new Error('hỏng'));
    await act(async () => { await latest.refresh(); });
    expect(latest.error).toBe('hỏng');
    expect(latest.questions).toHaveLength(1);
    expect(screen.getByText('có 1 câu')).toBeTruthy();
    await waitFor(() => expect(latest.loading).toBe(false));
  });
});
