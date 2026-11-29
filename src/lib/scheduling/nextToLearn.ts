import type { Course, Section } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { scoredEntries } from '../progress/scored';
import { sortedSections } from '../lecture/sortedSections';
import { examTime } from './memory';
import { lectureExam } from '../progress/classExams';

/**
 * The section Learn should teach next: the first, in course order, holding
 * anything scorable that has never been answered. Null once every section
 * has been worked through — then Learn falls back to the whole course.
 *
 * Learn used to start at item 1 of the whole course every time: one 722-item
 * walk, from the top, however much of it you had already done. A student
 * asks "what do I learn next", and this answers it.
 *
 * Sections with nothing scorable (all examples or diagrams) never hold Learn
 * up: there is nothing in them to mark as learned.
 */
export function nextSectionToLearn(
  course: Course,
  progress: Record<string, ItemResult>,
  now = Date.now(),
): { section: Section; index: number } | null {
  return sectionsToLearn(course, progress, now)[0] ?? null;
}

/** Every section with something never answered, in the order Learn takes them. */
export function sectionsToLearn(
  course: Course,
  progress: Record<string, ItemResult>,
  now = Date.now(),
): { section: Section; index: number }[] {
  const sections = sortedSections(course);
  // Sections an upcoming exam covers come first: learning something that is
  // not on it can wait until after.
  const exam = lectureExam(course, now);
  const onExam = new Set(exam.sections ?? []);
  const upcoming = onExam.size > 0 && (examTime(exam.date) ?? 0) > now;
  const order = sections.map((section, index) => ({ section, index }));
  if (upcoming) order.sort((a, b) => Number(onExam.has(b.section.id)) - Number(onExam.has(a.section.id)) || a.index - b.index);
  return order.filter(({ section }) =>
    scoredEntries(section.items).some(({ id }) => {
      const r = progress[id];
      return !r || r.got + r.missed === 0;
    }),
  );
}
