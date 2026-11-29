/**
 * Where a sitting's ways out (Back, Escape, the end's button) lead: back to
 * the page it was started from. A session link says where that was with
 * `?from=class|library`; without it, a sitting opened from a class's Practice
 * goes back to that Practice, and anything else to its lecture, as before.
 * The owner, 2026-11-29: Back from a lecture opened in a class went to the
 * Library instead of the class.
 */
export type SessionFrom = 'class' | 'library';

export function parseFrom(raw: string | null): SessionFrom | undefined {
  return raw === 'class' || raw === 'library' ? raw : undefined;
}

export function sessionHome(opts: {
  courseId: string;
  /** The class the session runs through (`?class=`), if any. */
  classCode?: string;
  /** The class Practice it was opened from, if any. */
  practiceClass?: string;
  from?: SessionFrom;
}): { home: string; homeLabel: string } {
  const { courseId, classCode, practiceClass, from } = opts;
  if (from === 'library') return { home: '/', homeLabel: 'Back to Library' };
  if (from === 'class' && classCode) return { home: `/class/${encodeURIComponent(classCode)}`, homeLabel: `Back to ${classCode}` };
  if (practiceClass) return { home: `/class/${encodeURIComponent(practiceClass)}/practice`, homeLabel: 'Back to Practice' };
  return { home: `/study/${courseId}`, homeLabel: 'Back to lecture' };
}

/** The `from` a link onward (the next lecture's Today) carries, so its Back still goes home. */
export function fromQuery(from: SessionFrom | undefined): string {
  return from ? `from=${from}` : '';
}
