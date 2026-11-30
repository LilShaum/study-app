import { beforeEach, describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { useLibraryStore, isPutAway } from '@/store/library';
import { useToastStore } from '@/store/toast';
import { groupsOf, moveClass, moveLecture, moveToClass, putAway, renameClass, renameLecture, setLectureOrder } from './arrange';
import { lecturesOf } from '@/lib/progress/classExams';
import { mergeSnapshots, EMPTY_SNAPSHOT, type Snapshot } from '@/lib/data/syncMerge';

const c = (title: string, code?: string): Course =>
  ({ schema_version: '1.0', metadata: { title, ...(code ? { course_code: code } : {}) }, sections: [] }) as unknown as Course;

const keys = () => Object.keys(useCoursesStore.getState().courses);
const undoLast = () => {
  const t = useToastStore.getState().toasts.at(-1)!;
  t.onAction!();
};

beforeEach(() => {
  // Uploaded out of order, classes interleaved, as a real student does.
  useCoursesStore.setState({
    courses: {
      s13: c('Sets 13-14', 'STAT 255'),
      b1: c('Muscles', 'BIOL 365'),
      s10: c('Sets 10-12', 'STAT 255'),
      loose: c('Loose notes'),
      s19: c('Sets 19-21', 'STAT 255'),
      b2: c('Nervous', 'BIOL 365'),
    },
  });
  useLibraryStore.setState({ classOrder: [], putAway: [], at: 0 });
  useToastStore.setState({ toasts: [] });
});

describe('ordering', () => {
  it('reorders a class without moving the other classes or touching a lecture', () => {
    const before = useCoursesStore.getState().courses;
    setLectureOrder(['s10', 's13', 's19']);
    expect(keys()).toEqual(['s10', 'b1', 's13', 'loose', 's19', 'b2']);
    expect(lecturesOf(useCoursesStore.getState().courses, 'STAT 255').map(([id]) => id)).toEqual(['s10', 's13', 's19']);
    // Same objects: nothing counts as edited, so sync and progress are untouched.
    for (const id of keys()) expect(useCoursesStore.getState().courses[id]).toBe(before[id]);
    expect(useLibraryStore.getState().at).toBeGreaterThan(0);
  });

  it('moves a lecture one place, and not past either end', () => {
    moveLecture('s10', -1);
    expect(lecturesOf(useCoursesStore.getState().courses, 'STAT 255').map(([id]) => id)).toEqual(['s10', 's13', 's19']);
    moveLecture('s10', -1);
    expect(lecturesOf(useCoursesStore.getState().courses, 'STAT 255').map(([id]) => id)).toEqual(['s10', 's13', 's19']);
    moveLecture('s19', 1);
    expect(lecturesOf(useCoursesStore.getState().courses, 'STAT 255').map(([id]) => id)).toEqual(['s10', 's13', 's19']);
  });

  it('orders classes as the student placed them, by name otherwise, lectures with no class last', () => {
    const groups = () => groupsOf(useCoursesStore.getState().courses, useLibraryStore.getState().classOrder).map((g) => g.key);
    expect(groups()).toEqual(['BIOL 365', 'STAT 255', 'lecture:loose']);
    moveClass('STAT 255', -1);
    expect(groups()).toEqual(['STAT 255', 'BIOL 365', 'lecture:loose']);
    // A class added later goes after the placed ones.
    useCoursesStore.getState().addCourse(c('Audition', 'PSYC 351C'));
    expect(groups()).toEqual(['STAT 255', 'BIOL 365', 'PSYC 351C', 'lecture:loose']);
  });
});

describe('renaming and moving', () => {
  it('renames a lecture, keeps its id, and undoes', () => {
    renameLecture('s13', 'Continuous and Normal');
    expect(useCoursesStore.getState().courses.s13.metadata.title).toBe('Continuous and Normal');
    undoLast();
    expect(useCoursesStore.getState().courses.s13.metadata.title).toBe('Sets 13-14');
  });

  it('moves a lecture to the end of another class, then out of any class', () => {
    moveToClass('loose', 'biol365');
    const courses = useCoursesStore.getState().courses;
    expect(courses.loose.metadata.course_code).toBe('BIOL 365');
    expect(lecturesOf(courses, 'BIOL 365').map(([id]) => id)).toEqual(['b1', 'b2', 'loose']);
    moveToClass('loose', null);
    expect(useCoursesStore.getState().courses.loose.metadata.course_code).toBeUndefined();
  });

  it('renaming a class to another class merges them, keeps put-away state, and undoes whole', () => {
    putAway('BIOL 365', true, 'BIOL 365');
    renameClass('BIOL 365', 'BIOL 366');
    expect(lecturesOf(useCoursesStore.getState().courses, 'BIOL 366')).toHaveLength(2);
    expect(useLibraryStore.getState().putAway).toEqual(['BIOL 366']);
    renameClass('BIOL 366', 'STAT 255');
    expect(lecturesOf(useCoursesStore.getState().courses, 'STAT 255')).toHaveLength(5);
    undoLast();
    expect(lecturesOf(useCoursesStore.getState().courses, 'BIOL 366')).toHaveLength(2);
    expect(useLibraryStore.getState().putAway).toEqual(['BIOL 366']);
  });

  it('ignores an empty or unchanged name', () => {
    expect(renameClass('BIOL 365', '  ')).toBeNull();
    expect(renameClass('BIOL 365', 'BIOL365')).toBeNull();
    renameLecture('b1', '   ');
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});

describe('putting away', () => {
  it('a class or a single lecture, and back', () => {
    putAway('STAT 255', true, 'STAT 255');
    expect(isPutAway(useLibraryStore.getState().putAway, 's10', 'STAT 255')).toBe(true);
    expect(isPutAway(useLibraryStore.getState().putAway, 'b1', 'BIOL 365')).toBe(false);
    putAway('lecture:b1', true, 'Muscles');
    expect(isPutAway(useLibraryStore.getState().putAway, 'b1', 'BIOL 365')).toBe(true);
    putAway('STAT 255', false, 'STAT 255');
    expect(useLibraryStore.getState().putAway).toEqual(['lecture:b1']);
  });
});

describe('sync carries the arrangement', () => {
  const snap = (order: string[], at: number, putAway: string[] = []): Snapshot => ({
    ...EMPTY_SNAPSHOT,
    courses: Object.fromEntries(order.map((id) => [id, c(id)])),
    layout: { order, classOrder: ['B'], putAway, at },
  });

  it('the newer arrangement wins, lectures it does not know keep their place after it', () => {
    const local = snap(['a', 'b', 'c', 'new'], 5);
    const remote = snap(['c', 'b', 'a'], 9, ['X']);
    const out = mergeSnapshots(local, remote);
    expect(Object.keys(out.courses)).toEqual(['c', 'b', 'a', 'new']);
    expect(out.layout?.putAway).toEqual(['X']);
  });

  it('a malformed arrangement from another device is ignored', () => {
    const local = snap(['a', 'b'], 1);
    const remote = { ...snap(['b', 'a'], 99), layout: { order: 'b,a', at: 99 } as unknown as Snapshot['layout'] };
    expect(Object.keys(mergeSnapshots(local, remote).courses)).toEqual(['a', 'b']);
  });

  it('copies from before it synced still merge', () => {
    const out = mergeSnapshots({ ...EMPTY_SNAPSHOT, courses: { a: c('a') } }, { ...EMPTY_SNAPSHOT, courses: { b: c('b') } });
    expect(out.layout).toBeUndefined();
    expect(Object.keys(out.courses).sort()).toEqual(['a', 'b']);
  });
});

describe('number order', () => {
  it('offers the order the names give, and only then', async () => {
    const { numberOrder } = await import('./arrange');
    const courses = {
      a: c('Stat 255 Sets 13–14: Normal', 'STAT 255'),
      b: c('Stat 255 Sets 10–12: Binomial', 'STAT 255'),
      d: c('Inferences About the Mean (Sets 17–18)', 'STAT 255'),
      e: c('Muscles Parts 1–5', 'BIOL 365'),
      f: c('Nervous Parts 2–4', 'BIOL 365'),
      g: c('Circulatory Parts 1–4', 'BIOL 365'),
      h: c('Language', 'PSYC'),
      i: c('Test 2 written answers', 'PSYC'),
    } as Record<string, Course>;
    expect(numberOrder(courses, ['a', 'b', 'd'], 'STAT 255')).toEqual({ ids: ['b', 'a', 'd'], numbers: [10, 13, 17] });
    expect(numberOrder(courses, ['b', 'a', 'd'], 'STAT 255')).toBeNull();
    // Shared numbers count something else: no order offered.
    expect(numberOrder(courses, ['e', 'f', 'g'], 'BIOL 365')).toBeNull();
    // A lecture with no number: none either.
    expect(numberOrder(courses, ['h', 'i'], 'PSYC')).toBeNull();
    // The class code's own number is not the lecture's.
    expect(numberOrder({ x: c('STAT 255: Sets 5', 'STAT 255'), y: c('STAT 255: Sets 3', 'STAT 255') }, ['x', 'y'], 'STAT 255')?.numbers).toEqual([3, 5]);
  });
});
