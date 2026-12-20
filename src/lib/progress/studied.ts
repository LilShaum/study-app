/**
 * How far into a lecture the student is, in words: "not started", "41%
 * studied", "all studied". One wording on the library, the class page and
 * the lecture page, and never the accuracy: an unlabelled grey "64%" beside a
 * lecture read as how much was done (the owner, 2026-12-15: "what percentage
 * you've completed, not ... your accuracy on it. Especially when it's gray
 * too, it's ... just so unclear").
 */
import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { scoredEntries } from './scored';

/** The share of a lecture's scored items answered at least once, 0 to 1. */
export function studiedShare(course: Course, progress: Record<string, ItemResult>): number {
  const ids = course.sections.flatMap((s) => scoredEntries(s.items).map((e) => e.id));
  if (!ids.length) return 0;
  return ids.filter((id) => (progress[id]?.got ?? 0) + (progress[id]?.missed ?? 0) > 0).length / ids.length;
}

export function studiedLabel(course: Course, progress: Record<string, ItemResult>): string {
  const ids = course.sections.flatMap((s) => scoredEntries(s.items).map((e) => e.id));
  if (!ids.length) return '';
  const done = ids.filter((id) => (progress[id]?.got ?? 0) + (progress[id]?.missed ?? 0) > 0).length;
  if (done === 0) return 'not started';
  if (done === ids.length) return 'all studied';
  return `${Math.max(1, Math.floor((done / ids.length) * 100))}% studied`;
}
