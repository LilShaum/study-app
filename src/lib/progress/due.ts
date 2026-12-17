/**
 * How many items are due in a section or a lecture, and the accuracy share:
 * the one place each is worked out.
 */
import type { Section } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import type { ExamRule } from '../scheduling/exam';
import { isDueFor } from '../scheduling/memory';
import { scoredEntries } from './scored';

/** The share answered right, whole percent, or null before anything is answered. */
export function accuracyOf(got: number, missed: number): number | null {
  const attempts = got + missed;
  return attempts > 0 ? Math.round((got / attempts) * 100) : null;
}

/** How many of a section's scored items are due, as the exam (if any) steers them. */
export function sectionDue(section: Section, progress: Record<string, ItemResult>, now: number, exam?: ExamRule | null): number {
  const examAt = exam?.forSection(section.id) ?? null;
  return scoredEntries(section.items).filter(({ id }) => isDueFor(progress[id], now, examAt)).length;
}

/** How many of these scored item ids (a whole lecture's) are due, as the exam (if any) steers each. */
export function courseDue(ids: readonly string[], progress: Record<string, ItemResult>, now: number, exam: ExamRule | null): number {
  return ids.filter((id) => isDueFor(progress[id], now, exam?.forItem(id) ?? null)).length;
}
