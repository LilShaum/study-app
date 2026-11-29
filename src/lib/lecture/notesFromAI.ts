import type { Course } from '@/schema/course';
import { toast } from '@/store/toast';

/** The AI's notes to the student (metadata.notes_for_student), blanks dropped. */
export function notesFromAI(course: Course): string[] {
  const raw = course.metadata.notes_for_student;
  return Array.isArray(raw) ? raw.map((n) => String(n).trim()).filter(Boolean) : [];
}

/**
 * Shown once after a lecture is imported; nothing when the file has none.
 * One short line with a way to the notes, which live under "About this
 * lecture" on its page. The whole list used to be the toast: on a phone it
 * covered the screen for 30 seconds and blocked the first taps (shakedown,
 * 2026-11-29).
 */
export function toastNotesFromAI(course: Course, id: string): void {
  const notes = notesFromAI(course);
  if (!notes.length) return;
  toast(`The AI left ${notes.length === 1 ? 'a note' : `${notes.length} notes`} on this lecture: what it left out and what to check.`, {
    type: 'info',
    duration: 12000,
    actionLabel: 'Read',
    onAction: () => {
      window.location.hash = `#/study/${encodeURIComponent(id)}?about=1`;
    },
  });
}
