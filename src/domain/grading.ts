import { normalizeLoose } from './normalize';
import type { Question, UserAnswer } from './types';

export function gradeQuestion(q: Question, answer: UserAnswer): boolean {
  if (q.type === 'fill') {
    if (typeof answer !== 'string') return false;
    const given = normalizeLoose(answer);
    if (given === '') return false;
    return q.acceptedAnswers.some((a) => normalizeLoose(a) === given);
  }
  if (typeof answer === 'string') return false;
  const chosen = new Set(answer);
  const correct = new Set(q.correctIds);
  if (chosen.size !== correct.size) return false;
  for (const id of correct) {
    if (!chosen.has(id)) return false;
  }
  return true;
}

export function diffChoices(
  q: Question,
  answer: string[],
): { missing: string[]; extra: string[] } {
  const chosen = new Set(answer);
  const correct = new Set(q.correctIds);
  return {
    missing: q.correctIds.filter((id) => !chosen.has(id)),
    extra: answer.filter((id) => !correct.has(id)),
  };
}
