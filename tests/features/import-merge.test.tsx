// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { ImportScreen } from '../../src/features/import/ImportScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listQuestions, recordAnswer } from '../../src/storage/repo';
import { parseLmsText } from '../../src/importer/lmsParser';
import { planImport } from '../../src/importer/plan';
import { COLLAPSED_SAMPLE } from '../fixtures/lms';

const TODAY = '2026-12-11';

let db: QuizDB;
let n = 0;
beforeEach(() => {
  db = new QuizDB(`import-merge-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

describe('ImportScreen: xử lý câu trùng (Bỏ qua vs Gộp)', () => {
  it('cho chọn Gộp câu trùng: giữ tiến độ đã học và báo số câu đã gộp', async () => {
    const initial = planImport(parseLmsText(COLLAPSED_SAMPLE), new Set()).toAdd.slice(0, 1);
    await addQuestions(db, initial, TODAY);
    const id = initial[0]!.question.id;
    await recordAnswer(db, id, true, 1200, TODAY, 1000);
    const before = (await getProgressMap(db)).get(id);
    expect(before).toBeTruthy();

    render(
      <AppDataProvider db={db}>
        <ImportScreen />
      </AppDataProvider>,
    );
    const box = await screen.findByLabelText(/Văn bản đề/);
    fireEvent.change(box, { target: { value: COLLAPSED_SAMPLE } });
    await userEvent.click(screen.getByRole('button', { name: 'Phân tích đề' }));

    expect(await screen.findByText(/1 câu trùng/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Gộp câu trùng/ }));
    const save = (await screen.findByRole('button', { name: /Lưu 9 câu và gộp 1 câu/ })) as HTMLButtonElement;
    await waitFor(() => expect(save.disabled).toBe(false));
    await userEvent.click(save);

    expect(await screen.findByRole('heading', { name: /Đã nhập 9 câu/ })).toBeTruthy();
    expect(screen.getByText(/Đã gộp cập nhật 1 câu trùng/)).toBeTruthy();
    await waitFor(async () => {
      expect(await listQuestions(db)).toHaveLength(10);
      expect((await getProgressMap(db)).get(id)).toEqual(before);
    });
  });
});
