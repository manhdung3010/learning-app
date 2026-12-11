import { newId } from '../domain/ids';
import type { Question } from '../domain/types';

export type Editable = Pick<
  Question,
  'type' | 'text' | 'choices' | 'correctIds' | 'acceptedAnswers' | 'explanation'
>;

export function validateEditable(p: Editable): string[] {
  const issues: string[] = [];
  if (p.text.trim() === '') issues.push('Thiếu nội dung câu hỏi');
  if (p.type === 'fill') {
    if (!p.acceptedAnswers.some((a) => a.trim() !== '')) issues.push('Chưa có đáp án chấp nhận được');
    return issues;
  }
  if (p.choices.length < 2) issues.push('Cần ít nhất 2 lựa chọn');
  if (p.choices.some((c) => c.text.trim() === '')) issues.push('Có lựa chọn bị trống');
  if (p.correctIds.length === 0) issues.push('Chưa chọn đáp án đúng');
  if (p.type !== 'multiple' && p.correctIds.length > 1) issues.push('Dạng này chỉ có một đáp án đúng');
  if (p.correctIds.some((id) => !p.choices.some((c) => c.id === id))) {
    issues.push('Đáp án đúng không thuộc danh sách lựa chọn');
  }
  return issues;
}

export function setType<T extends Editable>(p: T, type: Question['type']): T {
  if (type === p.type) return p;
  if (type === 'fill') {
    const fromChoices = p.choices.filter((c) => p.correctIds.includes(c.id)).map((c) => c.text);
    return {
      ...p,
      type,
      choices: [],
      correctIds: [],
      acceptedAnswers: p.acceptedAnswers.length > 0 ? p.acceptedAnswers : fromChoices,
    };
  }
  return {
    ...p,
    type,
    correctIds: type === 'multiple' ? p.correctIds : p.correctIds.slice(0, 1),
    acceptedAnswers: [],
  };
}

export function toggleCorrect<T extends Editable>(p: T, choiceId: string): T {
  if (p.type === 'fill') return p;
  if (p.type !== 'multiple') return { ...p, correctIds: [choiceId] };
  const has = p.correctIds.includes(choiceId);
  return {
    ...p,
    correctIds: has ? p.correctIds.filter((id) => id !== choiceId) : [...p.correctIds, choiceId],
  };
}

export function setChoiceText<T extends Editable>(p: T, choiceId: string, text: string): T {
  return { ...p, choices: p.choices.map((c) => (c.id === choiceId ? { ...c, text } : c)) };
}

export function addChoice<T extends Editable>(p: T): T {
  return { ...p, choices: [...p.choices, { id: `c-${newId().slice(0, 8)}`, text: '' }] };
}

export function removeChoice<T extends Editable>(p: T, choiceId: string): T {
  return {
    ...p,
    choices: p.choices.filter((c) => c.id !== choiceId),
    correctIds: p.correctIds.filter((id) => id !== choiceId),
  };
}

/**
 * Áp dụng bản sửa của người dùng: `issues` tính lại bằng validateEditable;
 * lỗi cũ của parser mà validateEditable không tạo lại được chuyển sang `warnings`
 * để người dùng vẫn thấy (không trùng lặp).
 */
export function reviseParsed<T extends Editable & { issues: string[]; warnings: string[] }>(
  prev: T,
  next: T,
): T {
  const issues = validateEditable(next);
  const warnings: string[] = [];
  for (const m of [...next.warnings, ...prev.issues]) {
    if (!issues.includes(m) && !warnings.includes(m)) warnings.push(m);
  }
  return { ...next, issues, warnings };
}
