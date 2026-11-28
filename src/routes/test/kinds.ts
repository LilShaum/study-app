/**
 * The practice test's kinds of question, their pace, and small helpers on answers, shared by its screens.
 */
import { type TestAnswer, type TestQuestion } from '@/lib/sessions/practiceTest';
import { pickedList } from '@/lib/grading/multiKey';

/** What a new test asks first, when that is not simply everything. */
export function firstLine(total: number, missed: number, fresh: number): string {
  if (missed === 0 && fresh === total) return '';
  const parts = [
    missed > 0 && `the ${missed} you last got wrong or didn’t know`,
    fresh > 0 && `${missed > 0 ? 'then ' : 'the '}${fresh} not on a test yet`,
  ].filter(Boolean);
  return parts.length
    ? ` A new test asks first ${parts.join(', ')}.`
    : ' You have had every question here on a test; a new one asks first those you had longest ago.';
}

/** The kinds a test can hold, as the setup ticks them. */
export type TestKind = 'mcq' | 'problem' | 'written';
export const TEST_KINDS: { value: TestKind; label: string }[] = [
  { value: 'mcq', label: 'Multiple choice' },
  { value: 'problem', label: 'Problems' },
  { value: 'written', label: 'Written answers' },
];
/** Select all that apply is multiple choice to the student: options to pick from (docs/proposals/multi-select.md). */
export const kindOfQuestion = (q: TestQuestion): TestKind => (q.item.type === 'mcq' || q.item.type === 'multi' ? 'mcq' : q.problem ? 'problem' : 'written');
/** Exam pace, as a suggestion only: a multiple-choice question, a problem, an answer to write. */
export const PACE_SECONDS: Record<TestKind, number> = { mcq: 75, problem: 180, written: 300 };

export const PROBLEM_FORM = 'test-problem';

/** A select-all answer with one statement ticked or unticked; nothing ticked is no answer. */
export function toggled(chosen: TestAnswer, k: number): TestAnswer {
  const now = new Set(Array.isArray(chosen) ? chosen : []);
  if (now.has(k)) now.delete(k);
  else now.add(k);
  return now.size ? pickedList(now) : null;
}

/** Answered: an option, I don't know, or something written. */
export function isAnswered(a: TestAnswer | undefined): boolean {
  return typeof a === 'string' ? !!a.trim() : a != null;
}
