// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { LibraryScreen } from '../../src/features/library/LibraryScreen';
import { QuizDB } from '../../src/storage/db';
import { addQuestions, getProgressMap, listQuestions } from '../../src/storage/repo';
import { questionFingerprint } from '../../src/domain/normalize';
import type { ImportItem } from '../../src/domain/types';

function item(id: string, text: string): ImportItem {
  return {
    previousResult: null,
    question: {
      id, type: 'single', text,
      choices: [{ id: 'a', text: `Đúng ${id}` }, { id: 'b', text: `Sai ${id}` }],
      correctIds: ['a'], acceptedAnswers: [], explanation: 'Lời giải', fingerprint: questionFingerprint(text, [`Đúng ${id}`, `Sai ${id}`]),
    },
  };
}

let db: QuizDB;
let n = 0;
beforeEach(async () => {
  db = new QuizDB(`library-${n++}`);
  await addQuestions(db, [item('1', 'Lưu thông hàng hoá'), item('2', 'Quy luật giá trị'), item('3', 'Tiền tệ')], '2026-12-11');
});
afterEach(async () => {
  await db.delete();
});

function setup() {
  return render(
    <AppDataProvider db={db}>
      <LibraryScreen />
    </AppDataProvider>,
  );
}

describe('LibraryScreen', () => {
  it('tìm không dấu thu hẹp danh sách và đếm khớp', async () => {
    setup();
    await screen.findByText('Quy luật giá trị');
    expect(screen.getByRole('status').textContent).toBe('3/3 câu');
    fireEvent.change(screen.getByLabelText('Tìm câu hỏi'), { target: { value: 'quy luat' } });
    await waitFor(() => expect(screen.queryByText('Tiền tệ')).toBeNull());
    expect(screen.getByText('Quy luật giá trị')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('1/3 câu');
  });

  it('không có kết quả thì hiện trạng thái rỗng và Xóa bộ lọc khôi phục danh sách', async () => {
    setup();
    await screen.findByText('Quy luật giá trị');
    fireEvent.change(screen.getByLabelText('Tìm câu hỏi'), { target: { value: 'zzz' } });
    await screen.findByText('Không có câu nào khớp');
    expect(screen.getByRole('status').textContent).toBe('0/3 câu');
    await userEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
    await screen.findByText('Tiền tệ');
    expect(screen.getByRole('status').textContent).toBe('3/3 câu');
  });

  it('sửa nội dung một câu và lưu, hiện báo đã lưu', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    const box = await screen.findByLabelText('Nội dung câu hỏi');
    fireEvent.change(box, { target: { value: 'Tiền tệ là gì?' } });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await screen.findByText('Đã lưu thay đổi');
    expect((await listQuestions(db)).map((x) => x.text)).toContain('Tiền tệ là gì?');
    await screen.findByRole('heading', { name: 'Tiền tệ là gì?' });
  });

  it('báo lỗi trùng câu gần nút Lưu và không đóng trình sửa', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    // dùng cùng nội dung + lựa chọn của câu 2 để trùng dấu vân tay
    fireEvent.change(await screen.findByLabelText('Nội dung câu hỏi'), { target: { value: 'Quy luật giá trị' } });
    fireEvent.change(screen.getByLabelText('Nội dung lựa chọn 1'), { target: { value: 'Đúng 2' } });
    fireEvent.change(screen.getByLabelText('Nội dung lựa chọn 2'), { target: { value: 'Sai 2' } });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('trùng');
    expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeTruthy();
  });

  it('không cho lưu khi chưa chọn đáp án đúng', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá lựa chọn 1' }));
    await screen.findByText('Chưa chọn đáp án đúng');
    expect(screen.getByRole('button', { name: 'Lưu thay đổi' }).hasAttribute('disabled')).toBe(true);
  });

  it('xoá câu (có xác nhận) xoá cả tiến độ, bấm đúp chỉ xoá một lần', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá câu này' }));
    const confirm = await screen.findByRole('button', { name: 'Xoá vĩnh viễn' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(async () => expect(await listQuestions(db)).toHaveLength(2));
    expect((await getProgressMap(db)).size).toBe(2);
    await waitFor(() => expect(screen.queryByText('Tiền tệ')).toBeNull());
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('2/2 câu'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('thư viện trống hiện EmptyState', async () => {
    await db.questions.clear();
    setup();
    await screen.findByText('Thư viện trống');
  });
});
