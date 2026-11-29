import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { examTime } from './memory';
import { scoredEntries } from '../progress/scored';
import { lectureExam } from '../progress/classExams';

/**
 * When the exam date starts to steer Review, and for which items.
 *
 * The date used to apply to everything studied, from the moment it was set.
 * Simulated over a month of lectures (sim/FINDINGS.md, 2026-09-26), that
 * cost 4–7 points on the exam and never helped: Review kept the early
 * sections polished for the day while later sections, also on the exam,
 * were never opened. So the date now applies only to items the exam covers,
 * and holds back while any of those have never been studied — learning them
 * is worth more than polishing the rest — until the last week, when what
 * you have is what you protect.
 */
export const PROTECT_FROM_DAYS = 7;

const DAY_MS = 86_400_000;

export interface ExamRule {
  /** When the exam is, or null with no date or once it has passed. */
  at: number | null;
  /** The sections it covers, or null for all of them. */
  scope: ReadonlySet<string> | null;
  /** Scored items the exam covers that have never been answered. */
  unseen: number;
  /** Whether the exam is steering Review right now. */
  protecting: boolean;
  /** The exam time to judge this item by — null when the exam does not apply to it now. */
  forItem: (itemId: string) => number | null;
  /** The same for a whole section. */
  forSection: (sectionId: string) => number | null;
  /**
   * The exam time if the exam covers this item, whether or not it is steering
   * Review yet: for saying when something comes back, since holding back
   * ends in the last week anyway.
   */
  covering: (itemId: string) => number | null;
}

const sectionOfItem = new WeakMap<Course, Map<string, string>>();

function itemSections(course: Course): Map<string, string> {
  let map = sectionOfItem.get(course);
  if (!map) {
    map = new Map();
    for (const section of course.sections) {
      for (const { id } of scoredEntries(section.items)) map.set(id, section.id);
    }
    sectionOfItem.set(course, map);
  }
  return map;
}

export function examRule(course: Course, progress: Record<string, ItemResult>, now: number): ExamRule {
  const exam = lectureExam(course, now);
  const date = examTime(exam.date);
  const at = date != null && date > now ? date : null;
  const listed = exam.sections?.filter((id) => course.sections.some((s) => s.id === id));
  const scope = listed?.length ? new Set(listed) : null;
  const inScope = (sectionId: string | undefined) => !scope || (sectionId != null && scope.has(sectionId));

  let unseen = 0;
  if (at != null) {
    for (const section of course.sections) {
      if (!inScope(section.id)) continue;
      for (const { id } of scoredEntries(section.items)) {
        const r = progress[id];
        if (!r || r.got + r.missed === 0) unseen++;
      }
    }
  }
  const protecting = at != null && (unseen === 0 || now >= at - PROTECT_FROM_DAYS * DAY_MS);
  const sections = itemSections(course);

  return {
    at,
    scope,
    unseen,
    protecting,
    forItem: (itemId) => (protecting && inScope(sections.get(itemId)) ? at : null),
    forSection: (sectionId) => (protecting && inScope(sectionId) ? at : null),
    covering: (itemId) => (at != null && inScope(sections.get(itemId)) ? at : null),
  };
}

/**
 * Whether new sections join an upcoming exam, when material is added.
 *
 * They used to join silently — a course with every section ticked stored no
 * list, so anything added later counted as covered. The simulator put that
 * at about 7 points lost when the late lectures were not on the exam
 * (sim/FINDINGS.md). So the list is always explicit, and new sections are
 * counted in by default until the last week before the exam, out by default
 * after it (what is taught in the last week is usually not on it); either
 * way the student is told and can flip it with one tap.
 *
 * Returns null when there is no upcoming exam or nothing new.
 */
export function examAfterAdding(
  course: Course,
  newSectionIds: string[],
  now: number,
): { examSections: string[]; included: boolean } | null {
  const exam = lectureExam(course, now);
  const at = examTime(exam.date);
  if (at == null || at <= now || !newSectionIds.length) return null;
  const fresh = new Set(newSectionIds);
  const before = exam.sections ?? course.sections.map((s) => s.id).filter((id) => !fresh.has(id));
  const included = at - now > PROTECT_FROM_DAYS * DAY_MS;
  return { examSections: included ? [...before, ...newSectionIds] : before, included };
}
