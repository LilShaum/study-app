/**
 * Arranging the library: reorder classes and lectures, rename them, move a
 * lecture to another class, put things away. Every change says what it did
 * in a toast with Undo, which puts the lectures and the arrangement back
 * exactly as they were.
 *
 * Nothing here touches a lecture's id, so progress, bookmarks, the study log
 * and links all stay with it whatever is renamed or moved.
 */
import type { Course } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { useLibraryStore, orderClasses, lectureKey } from '@/store/library';
import { normalizeCourseCode } from '@/lib/lecture/courseCode';
import { classOf, lectureName } from '@/lib/progress/classExams';
import { toast } from '@/store/toast';

/** A class, or a lecture with no class (keyed `lecture:<id>`), as the library lists them. */
export type Group = { key: string; code: string | null; ids: string[] };

/** The library's groups in the student's order: classes by their order, then lectures with no class. */
export function groupsOf(courses: Record<string, Course>, classOrder: readonly string[]): Group[] {
  const byClass = new Map<string, string[]>();
  const loose: string[] = [];
  for (const [id, c] of Object.entries(courses)) {
    const code = classOf(c);
    if (code) byClass.set(code, [...(byClass.get(code) ?? []), id]);
    else loose.push(id);
  }
  return [
    ...orderClasses(byClass.keys(), classOrder).map((code) => ({ key: code, code, ids: byClass.get(code)! })),
    ...loose.map((id) => ({ key: lectureKey(id), code: null, ids: [id] })),
  ];
}

function snapshot() {
  const { classOrder, putAway, at } = useLibraryStore.getState();
  return { courses: useCoursesStore.getState().courses, library: { classOrder, putAway, at } };
}

/** Runs a change and offers to undo it. */
function withUndo(message: string, change: () => void) {
  const before = snapshot();
  change();
  toast(message, {
    type: 'info',
    actionLabel: 'Undo',
    onAction: () => {
      useCoursesStore.setState({ courses: before.courses });
      useLibraryStore.setState({ ...before.library, at: Date.now() });
    },
  });
}

/** Lecture order with one class's lectures permuted into the same slots. */
function withClassOrder(all: string[], classIds: string[]): string[] {
  const slots = new Set(classIds);
  let i = 0;
  return all.map((id) => (slots.has(id) ? classIds[i++] : id));
}

/** Moves a lecture up (-1) or down (+1) within its class. Quiet: the list itself shows it. */
export function moveLecture(id: string, delta: -1 | 1): void {
  const courses = useCoursesStore.getState().courses;
  const code = classOf(courses[id]);
  const all = Object.keys(courses);
  const inClass = all.filter((i) => classOf(courses[i]) === code);
  const at = inClass.indexOf(id);
  const to = at + delta;
  if (at < 0 || to < 0 || to >= inClass.length) return;
  [inClass[at], inClass[to]] = [inClass[to], inClass[at]];
  useCoursesStore.getState().reorder(withClassOrder(all, inClass));
  useLibraryStore.getState().touch();
}

/** Puts a class's lectures in exactly this order (a drag). */
export function setLectureOrder(classIds: string[]): void {
  const all = Object.keys(useCoursesStore.getState().courses);
  useCoursesStore.getState().reorder(withClassOrder(all, classIds));
  useLibraryStore.getState().touch();
}

/** Moves a class up or down the library. */
export function moveClass(code: string, delta: -1 | 1): void {
  const courses = useCoursesStore.getState().courses;
  const lib = useLibraryStore.getState();
  const codes = orderClasses(Object.values(courses).map(classOf).filter((c): c is string => !!c), lib.classOrder);
  const at = codes.indexOf(code);
  const to = at + delta;
  if (at < 0 || to < 0 || to >= codes.length) return;
  [codes[at], codes[to]] = [codes[to], codes[at]];
  lib.setClassOrder(codes);
}

/** Puts the classes in exactly this order (a drag). */
export function setClassOrder(codes: string[]): void {
  useLibraryStore.getState().setClassOrder(codes);
}

export function renameLecture(id: string, title: string): void {
  const course = useCoursesStore.getState().courses[id];
  const next = title.trim();
  if (!course || !next || next === course.metadata.title) return;
  withUndo(`Renamed to "${next}".`, () =>
    useCoursesStore.getState().updateCourse(id, { ...course, metadata: { ...course.metadata, title: next } }),
  );
}

/**
 * Renames a class: every lecture in it takes the new code. A code another
 * class already has merges the two, which is how a lecture the AI labelled
 * "BIOL365" and one labelled "BIOL 365 A01" end up together.
 */
export function renameClass(from: string, to: string): string | null {
  const code = normalizeCourseCode(to.trim());
  if (!code || code === from) return null;
  const courses = useCoursesStore.getState().courses;
  const merging = Object.values(courses).some((c) => classOf(c) === code);
  withUndo(merging ? `${from} joined ${code}.` : `${from} is now ${code}.`, () => {
    const next = { ...courses };
    for (const [id, c] of Object.entries(courses))
      if (classOf(c) === from) next[id] = { ...c, metadata: { ...c.metadata, course_code: code } };
    useCoursesStore.setState({ courses: next });
    useLibraryStore.getState().renameClass(from, code);
  });
  return code;
}

/** Moves a lecture into a class (a new one if no lecture has that code yet), or out of any class with null. */
export function moveToClass(id: string, to: string | null): void {
  const courses = useCoursesStore.getState().courses;
  const course = courses[id];
  if (!course) return;
  const code = to ? normalizeCourseCode(to.trim()) || null : null;
  if (code === classOf(course)) return;
  const name = course.metadata.title;
  withUndo(code ? `"${name}" moved to ${code}.` : `"${name}" no longer in a class.`, () => {
    const { course_code: _old, ...rest } = course.metadata;
    void _old;
    const moved = { ...course, metadata: code ? { ...rest, course_code: code } : rest };
    // It joins the end of its new class.
    const others = Object.keys(courses).filter((i) => i !== id);
    const lastOfClass = code ? others.map((i) => classOf(courses[i]) === code).lastIndexOf(true) : -1;
    const order = lastOfClass < 0 ? [...others, id] : [...others.slice(0, lastOfClass + 1), id, ...others.slice(lastOfClass + 1)];
    const next: Record<string, Course> = {};
    for (const i of order) next[i] = i === id ? moved : courses[i];
    useCoursesStore.setState({ courses: next });
    useLibraryStore.getState().touch();
  });
}

/** Puts a class (its code) or a lecture away, or brings it back. */
export function putAway(key: string, away: boolean, name: string): void {
  withUndo(away ? `${name} put away. It stays under Put away, with its progress.` : `${name} is back.`, () =>
    useLibraryStore.getState().setPutAway(key, away),
  );
}

/** The first number in a lecture's name within its class: "Sets 17–18" is 17. */
const leadNumber = (title: string, code: string | null): number | null => {
  const m = (code ? lectureName(title, code) : title).match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
};

/**
 * The order the names already say, when they say one: every lecture in the
 * class carries a number and no two share it ("Sets 10–12", "Week 3",
 * "Lecture 4"). Null when the names don't give an order or it is already
 * the order. "Parts 1–5" beside "Parts 2–4" gives none: those numbers count
 * slides within each lecture, not lectures.
 */
export function numberOrder(courses: Record<string, Course>, ids: string[], code: string | null): { ids: string[]; numbers: number[] } | null {
  if (ids.length < 2) return null;
  const nums = ids.map((id) => leadNumber(courses[id].metadata.title, code));
  if (nums.some((n) => n == null) || new Set(nums).size !== nums.length) return null;
  const sorted = ids.map((id, i) => ({ id, n: nums[i]! })).sort((a, b) => a.n - b.n);
  if (sorted.every((s, i) => s.id === ids[i])) return null;
  return { ids: sorted.map((s) => s.id), numbers: sorted.map((s) => s.n) };
}

/** Puts a class in the order its names give, with Undo. */
export function applyNumberOrder(ids: string[], code: string | null): void {
  withUndo(`${code ?? 'Lectures'} put in number order.`, () => setLectureOrder(ids));
}

/**
 * Puts a lecture where it was dropped: into `code`'s class (or out of any
 * with null), with the lectures in `order`. A move to another class says so,
 * with Undo; a new place in the same class is quiet, the list shows it.
 */
export function placeLecture(id: string, code: string | null, order: string[]): void {
  const courses = useCoursesStore.getState().courses;
  const course = courses[id];
  if (!course) return;
  // Every lecture keeps a place: any the list did not show stays at the end.
  const all = [...order.filter((i) => courses[i]), ...Object.keys(courses).filter((i) => !order.includes(i))];
  if (code === classOf(course)) {
    useCoursesStore.getState().reorder(all);
    useLibraryStore.getState().touch();
    return;
  }
  const name = course.metadata.title;
  withUndo(code ? `"${name}" moved to ${code}.` : `"${name}" no longer in a class.`, () => {
    const { course_code: _old, ...rest } = course.metadata;
    void _old;
    const moved = { ...course, metadata: code ? { ...rest, course_code: code } : rest };
    const next: Record<string, Course> = {};
    for (const i of all) next[i] = i === id ? moved : courses[i];
    useCoursesStore.setState({ courses: next });
    useLibraryStore.getState().touch();
  });
}
