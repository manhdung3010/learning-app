// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDataProvider } from '../../src/app/AppData';
import { LibraryScreen } from '../../src/features/library/LibraryScreen';
import { QuizDB } from '../../src/storage/db';
import {
  addQuestions,
  deleteQuestion,
  getProgressMap,
  listQuestions,
  setNote,
} from '../../src/storage/repo';
import { questionFingerprint } from '../../src/domain/normalize';
import type { ImportItem } from '../../src/domain/types';

vi.mock('../../src/storage/repo', async (orig) => {
  const actual = await orig<typeof import('../../src/storage/repo')>();
  return {
    ...actual,
    setNote: vi.fn(actual.setNote),
    deleteQuestion: vi.fn(actual.deleteQuestion),
  };
});

const actualRepo = await vi.importActual<typeof import('../../src/storage/repo')>('../../src/storage/repo');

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
  vi.mocked(setNote).mockReset().mockImplementation(actualRepo.setNote);
  vi.mocked(deleteQuestion).mockReset().mockImplementation(actualRepo.deleteQuestion);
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

  it('tiêu đề hộp thoại dùng "Câu –" khi câu chưa có seq, "Câu #n" khi có', async () => {
    const [a] = (await listQuestions(db)).filter((q) => q.text === 'Tiền tệ');
    await db.questions.update(a!.id, { seq: undefined });
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    expect((await screen.findByRole('dialog')).textContent).toContain('Câu –');
    expect(screen.queryByText('Câu #')).toBeNull();
  });

  it('xoá câu (có xác nhận) xoá cả tiến độ, bấm đúp chỉ xoá một lần', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá câu này' }));
    const confirm = await screen.findByRole('button', { name: 'Xoá vĩnh viễn' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(async () => expect(await listQuestions(db)).toHaveLength(2));
    expect(deleteQuestion).toHaveBeenCalledTimes(1);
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

  it('sửa ghi chú rồi bấm Gắn cờ ngay khi setNote đang chờ không làm mất cờ hoặc ghi chú', async () => {
    let releaseNote!: () => void;
    const gate = new Promise<void>((r) => { releaseNote = r; });
    vi.mocked(setNote).mockImplementationOnce(async (d, id, text) => {
      await gate;
      return actualRepo.setNote(d, id, text);
    });

    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    const noteBox = await screen.findByLabelText('Ghi chú của bạn');
    await userEvent.type(noteBox, 'Ôn kỹ');
    await userEvent.click(screen.getByRole('button', { name: 'Gắn cờ' }));

    const unflagBtn = await screen.findByRole('button', { name: 'Bỏ cờ' });
    expect(unflagBtn.getAttribute('aria-pressed')).toBe('true');
    expect(unflagBtn.hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Sửa' }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Xoá câu này' }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Đóng' }).hasAttribute('disabled')).toBe(false);
    expect(setNote).toHaveBeenCalledTimes(1);

    releaseNote();
    await waitFor(async () => {
      const p = (await getProgressMap(db)).get('3');
      expect(p?.note).toBe('Ôn kỹ');
      expect(p?.flagged).toBe(true);
    });
  });

  it('huỷ từ chế độ sửa sau khi lỗi trùng xoá thông báo lỗi khi quay lại xem', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    fireEvent.change(await screen.findByLabelText('Nội dung câu hỏi'), { target: { value: 'Quy luật giá trị' } });
    fireEvent.change(screen.getByLabelText('Nội dung lựa chọn 1'), { target: { value: 'Đúng 2' } });
    fireEvent.change(screen.getByLabelText('Nội dung lựa chọn 2'), { target: { value: 'Sai 2' } });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect((await screen.findByRole('alert')).textContent).toContain('trùng');

    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }));
    await screen.findByRole('button', { name: 'Gắn cờ' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('huỷ từ xác nhận xoá sau khi deleteQuestion lỗi xoá thông báo lỗi khi quay lại xem', async () => {
    vi.mocked(deleteQuestion).mockRejectedValueOnce(new Error('Không thể xoá'));
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá câu này' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá vĩnh viễn' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Không thể xoá');

    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }));
    await screen.findByRole('button', { name: 'Gắn cờ' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lưu ghi chú liên tiếp giữ bản mới nhất và vẫn báo lỗi khi setNote thất bại', async () => {
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((r) => { releaseFirst = r; });
    vi.mocked(setNote).mockImplementationOnce(async (d, id, text) => {
      await firstGate;
      return actualRepo.setNote(d, id, text);
    });

    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    const noteBox = await screen.findByLabelText('Ghi chú của bạn');
    fireEvent.change(noteBox, { target: { value: 'Bản 1' } });
    fireEvent.blur(noteBox);
    fireEvent.change(noteBox, { target: { value: 'Bản 2' } });
    fireEvent.blur(noteBox);

    releaseFirst();
    await waitFor(async () => expect((await getProgressMap(db)).get('3')?.note).toBe('Bản 2'));

    vi.mocked(setNote).mockRejectedValueOnce(new Error('Lỗi lưu ghi chú'));
    fireEvent.change(noteBox, { target: { value: 'Bản 3' } });
    fireEvent.blur(noteBox);
    expect((await screen.findByRole('alert')).textContent).toContain('Lỗi lưu ghi chú');

    fireEvent.change(noteBox, { target: { value: 'Bản 4' } });
    fireEvent.blur(noteBox);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect((await getProgressMap(db)).get('3')?.note).toBe('Bản 4');
  });

  it('lỗi setNote đến muộn khi đang/đã xoá câu không hiện lỗi hay văng ngoại lệ', async () => {
    let rejectNote!: (err: Error) => void;
    vi.mocked(setNote).mockImplementationOnce(
      () => new Promise<void>((_, rej) => { rejectNote = rej; }),
    );
    let releaseDelete!: () => void;
    const deleteGate = new Promise<void>((r) => { releaseDelete = r; });
    vi.mocked(deleteQuestion).mockImplementationOnce(async (d, id) => {
      await deleteGate;
      return actualRepo.deleteQuestion(d, id);
    });

    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Tiền tệ/ }));
    const noteBox = await screen.findByLabelText('Ghi chú của bạn');
    await userEvent.type(noteBox, 'Nháp');
    await userEvent.click(screen.getByRole('button', { name: 'Xoá câu này' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá vĩnh viễn' }));

    rejectNote(new Error('Không tìm thấy tiến độ của câu 3'));
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole('alert')).toBeNull();

    releaseDelete();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(async () => expect(await listQuestions(db)).toHaveLength(2));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
