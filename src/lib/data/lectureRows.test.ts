import { describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { changedRows, joinRows, splitSnapshot } from './lectureRows';
import type { Snapshot } from './syncMerge';

const course = (title: string) => ({ schema_version: '1.0', metadata: { title }, sections: [] }) as unknown as Course;

const snapshot = (): Snapshot => ({
  courses: { a: course('A'), b: course('B') },
  editedAt: { a: 1, b: 2 },
  deletedAt: { gone: 3 },
  progress: { a: { q1: { got: 1, missed: 0, lastSeen: 9 } } },
  perCourse: {
    plan: { a: { minutes: 10 } },
    resume: { b: { itemId: 'x' } },
    // A removed lecture keeps its days of study, for the heatmap.
    studyLog: { a: { times: [], answers: [], days: { '2026-12-01': 60 } }, old: { times: [], answers: [], days: { '2026-11-01': 30 }, removed: true } },
    fallen: {},
  },
  planTotal: { minutes: 30, at: 4 },
  layout: { order: ['b', 'a'], classOrder: [], putAway: [], at: 5 },
});

describe('lecture rows', () => {
  it('cuts a snapshot into a row per lecture and one for the rest, and puts it back as it was', () => {
    const s = snapshot();
    const rows = splitSnapshot(s);
    expect([...rows.keys()].sort()).toEqual(['', 'a', 'b', 'gone', 'old']);
    const back = joinRows(rows);
    expect(back.courses).toEqual(s.courses);
    expect(back.editedAt).toEqual(s.editedAt);
    expect(back.deletedAt).toEqual(s.deletedAt);
    expect(back.progress).toEqual(s.progress);
    expect(back.planTotal).toEqual(s.planTotal);
    expect(back.layout).toEqual(s.layout);
    for (const key of ['plan', 'resume', 'studyLog']) expect(back.perCourse[key]).toEqual(s.perCourse[key]);
  });

  it('sends only the rows that differ from what the cloud holds', () => {
    const s = snapshot();
    const sent = Object.fromEntries(changedRows(s, {}).map(({ id, hash }) => [id, hash]));
    expect(changedRows(s, sent)).toEqual([]);
    s.progress.a = { ...s.progress.a, q2: { got: 0, missed: 1, lastSeen: 10 } };
    expect(changedRows(s, sent).map((c) => c.id)).toEqual(['a']);
  });

  it("puts each lecture's answer log in a row of its own, and back", () => {
    const answers = [{ c: 'a', i: 'q1', at: 9, got: true }];
    const rows = splitSnapshot({ ...snapshot(), answers: { a: answers, b: [] } });
    expect(rows.get('answers/a')).toEqual({ answers });
    expect(rows.has('answers/b')).toBe(false);
    expect(joinRows(rows).answers).toEqual({ a: answers });
  });
});
