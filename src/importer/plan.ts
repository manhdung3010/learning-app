import { newId } from '../domain/ids';
import { questionFingerprint } from '../domain/normalize';
import type { ImportItem, Question } from '../domain/types';
import type { ParsedQuestion } from './lmsParser';

export interface ImportPlan {
  toAdd: ImportItem[];
  duplicates: ParsedQuestion[];
  invalid: ParsedQuestion[];
}

function toQuestion(p: ParsedQuestion): Question {
  return {
    id: newId(),
    type: p.type,
    text: p.text,
    choices: p.choices,
    correctIds: p.correctIds,
    acceptedAnswers: p.acceptedAnswers,
    explanation: p.explanation,
    fingerprint: questionFingerprint(
      p.text,
      p.choices.map((c) => c.text),
    ),
  };
}

export function planImport(
  parsed: ParsedQuestion[],
  existingFingerprints: Set<string>,
): ImportPlan {
  const seen = new Set(existingFingerprints);
  const plan: ImportPlan = { toAdd: [], duplicates: [], invalid: [] };
  for (const p of parsed) {
    if (p.issues.length > 0) {
      plan.invalid.push(p);
      continue;
    }
    const question = toQuestion(p);
    if (seen.has(question.fingerprint)) {
      plan.duplicates.push(p);
      continue;
    }
    seen.add(question.fingerprint);
    plan.toAdd.push({ question, previousResult: p.previousResult });
  }
  return plan;
}
