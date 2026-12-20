import { describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { EMPTY_SNAPSHOT, mergeSnapshots, type Snapshot } from './syncMerge';

const course = (title: string) => ({ schema_version: '1.0', metadata: { title }, sections: [] }) as unknown as Course;
const snap = (s: Partial<Snapshot>): Snapshot => ({ ...EMPTY_SNAPSHOT, ...s });

describe('mergeSnapshots', () => {
  it('keeps courses that exist on only one side', () => {
    const out = mergeSnapshots(snap({ courses: { a: course('A') } }), snap({ courses: { b: course('B') } }));
    expect(Object.keys(out.courses).sort()).toEqual(['a', 'b']);
  });

  it('takes the version of a course changed last', () => {
    const local = snap({ courses: { a: course('old') }, editedAt: { a: 100 } });
    const remote = snap({ courses: { a: course('new') }, editedAt: { a: 200 } });
    expect(mergeSnapshots(local, remote).courses.a.metadata.title).toBe('new');
    expect(mergeSnapshots(remote, local).courses.a.metadata.title).toBe('new');
  });

  it('keeps a deletion made after the last edit elsewhere', () => {
    const local = snap({ deletedAt: { a: 300 } });
    const remote = snap({ courses: { a: course('A') }, editedAt: { a: 200 }, progress: { a: { q: { got: 1, missed: 0, lastSeen: 1 } } } });
    const out = mergeSnapshots(local, remote);
    expect(out.courses.a).toBeUndefined();
    expect(out.progress.a).toBeUndefined();
    expect(out.deletedAt.a).toBe(300);
  });

  it('brings back a course edited after it was deleted elsewhere', () => {
    const local = snap({ courses: { a: course('A') }, editedAt: { a: 400 } });
    const remote = snap({ deletedAt: { a: 300 } });
    expect(mergeSnapshots(local, remote).courses.a).toBeDefined();
  });

  it('keeps the most recent answer for each item', () => {
    const local = snap({ courses: { a: course('A') }, progress: { a: { q1: { got: 1, missed: 0, lastSeen: 50 }, q2: { got: 0, missed: 1, lastSeen: 10 } } } });
    const remote = snap({ courses: { a: course('A') }, progress: { a: { q1: { got: 2, missed: 0, lastSeen: 40 }, q2: { got: 1, missed: 1, lastSeen: 90 }, q3: { got: 1, missed: 0, lastSeen: 5 } } } });
    const p = mergeSnapshots(local, remote).progress.a;
    expect(p.q1.lastSeen).toBe(50);
    expect(p.q2.lastSeen).toBe(90);
    expect(p.q3).toBeDefined();
  });

  it("fills this device's per-course settings from the other, but never overrides them", () => {
    const local = snap({ courses: { a: course('A'), b: course('B') }, perCourse: { plan: { a: { minutes: 45 } } } });
    const remote = snap({ courses: { a: course('A'), b: course('B') }, perCourse: { plan: { a: { minutes: 20 }, b: { minutes: 60 }, gone: { minutes: 5 } } } });
    const plan = mergeSnapshots(local, remote).perCourse.plan;
    expect(plan).toEqual({ a: { minutes: 45 }, b: { minutes: 60 } });
  });
});

describe('mergeSnapshots — study log and shared daily time', () => {
  const ans = (at: number, got = true) => ({ at, type: 'mcq', got, sinceHours: null, afterMiss: false, predicted: null });
  const withLog = (log: object, planTotal?: Snapshot['planTotal']) =>
    snap({ courses: { a: course('A') }, perCourse: { studyLog: { a: log } }, ...(planTotal ? { planTotal } : {}) });

  it('keeps answers from both devices once each, in time order', () => {
    const local = withLog({ times: [{ type: 'mcq', seconds: 9 }], answers: [ans(1), ans(3)], days: { '2026-10-15': 600 } });
    const remote = withLog({ times: [{ type: 'mcq', seconds: 40 }], answers: [ans(2, false), ans(3)], days: { '2026-10-15': 300, '2026-10-14': 900 } });
    const log = mergeSnapshots(local, remote).perCourse.studyLog.a as { times: unknown[]; answers: { at: number }[]; days: Record<string, number> };
    expect(log.answers.map((a) => a.at)).toEqual([1, 2, 3]);
    expect(log.days).toEqual({ '2026-10-15': 600, '2026-10-14': 900 });
    expect(log.times).toEqual([{ type: 'mcq', seconds: 9 }]);
    // Syncing the merged copy again changes nothing.
    const again = mergeSnapshots(mergeSnapshots(local, remote), remote).perCourse.studyLog.a;
    expect(again).toEqual(log);
  });

  it('keeps real answers that share a millisecond (a practice test logs its batch at once)', () => {
    const batch = [ans(7), ans(7), ans(7), ans(7, false), ans(7, false)];
    const local = withLog({ times: [], answers: batch, days: {} });
    const remote = withLog({ times: [], answers: [ans(7), ans(7), ans(7, false)], days: {} });
    const once = mergeSnapshots(local, remote).perCourse.studyLog.a as { answers: unknown[] };
    expect(once.answers).toHaveLength(5);
    expect((mergeSnapshots(mergeSnapshots(local, remote), local).perCourse.studyLog.a as { answers: unknown[] }).answers).toHaveLength(5);
    expect((mergeSnapshots(remote, local).perCourse.studyLog.a as { answers: unknown[] }).answers).toHaveLength(5);
  });

  it('keeps the shared daily time set last, and copes with a copy saved before it synced', () => {
    expect(mergeSnapshots(withLog({}, { minutes: 60, at: 5 }), withLog({}, { minutes: 90, at: 9 })).planTotal).toEqual({ minutes: 90, at: 9 });
    expect(mergeSnapshots(withLog({}, { minutes: 60, at: 5 }), withLog({})).planTotal).toEqual({ minutes: 60, at: 5 });
    expect(mergeSnapshots(withLog({}), withLog({})).planTotal).toBeUndefined();
  });
});

describe('mergeSnapshots: when a card was last on a test', () => {
  it('keeps the later test of the two devices, whichever record wins', () => {
    const local = snap({ courses: { a: course('A') }, progress: { a: { q: { got: 2, missed: 0, lastSeen: 90 } } } });
    const remote = snap({ courses: { a: course('A') }, progress: { a: { q: { got: 1, missed: 0, lastSeen: 40, testedAt: 40 } } } });
    expect(mergeSnapshots(local, remote).progress.a.q).toMatchObject({ lastSeen: 90, testedAt: 40 });
    expect(mergeSnapshots(remote, local).progress.a.q).toMatchObject({ lastSeen: 90, testedAt: 40 });
  });
});

// The owner, 2026-11-11: a removed lecture's days of study stay on the
// heatmap, "people finish classes and move on".
describe('mergeSnapshots — a removed lecture keeps its days', () => {
  const ans = (at: number) => ({ at, type: 'mcq', got: true, sinceHours: null, afterMiss: false, predicted: null });
  const full = { times: [{ type: 'mcq', seconds: 9 }], answers: [ans(1)], days: { '2026-10-15': 600 } };
  const retired = { times: [], answers: [], days: { '2026-10-15': 600, '2026-10-16': 300 }, removed: true };

  it('keeps the days of a lecture removed on this device, and only the days', () => {
    const local = snap({ deletedAt: { a: 2 }, perCourse: { studyLog: { a: retired } } });
    const remote = snap({ courses: { a: course('A') }, editedAt: { a: 1 }, perCourse: { studyLog: { a: full } } });
    const out = mergeSnapshots(local, remote);
    expect(out.courses.a).toBeUndefined();
    expect(out.perCourse.studyLog.a).toEqual({ times: [], answers: [], days: { '2026-10-15': 600, '2026-10-16': 300 }, removed: true, title: 'A' });
  });

  it('keeps the days of a lecture removed before this rule, with its title from the lecture', () => {
    const local = snap({ deletedAt: { a: 2 } });
    const remote = snap({ courses: { a: course('A') }, editedAt: { a: 1 }, perCourse: { studyLog: { a: full } } });
    expect(mergeSnapshots(local, remote).perCourse.studyLog.a).toEqual({ times: [], answers: [], days: { '2026-10-15': 600 }, removed: true, title: 'A' });
  });

  it('keeps the class code a removed lecture kept', () => {
    const local = snap({ deletedAt: { a: 2 }, perCourse: { studyLog: { a: { ...retired, code: 'BIOL 365' } } } });
    expect((mergeSnapshots(local, snap({})).perCourse.studyLog.a as { code?: string }).code).toBe('BIOL 365');
  });

  it('keeps the whole log of a lecture that lives on', () => {
    const local = snap({ courses: { a: course('A') }, editedAt: { a: 3 }, perCourse: { studyLog: { a: full } } });
    const remote = snap({ deletedAt: { a: 2 }, perCourse: { studyLog: { a: retired } } });
    const log = mergeSnapshots(local, remote).perCourse.studyLog.a as { answers: unknown[]; removed?: boolean };
    expect(log.answers).toHaveLength(1);
    expect(log.removed).toBeUndefined();
  });

  it('drops a removed lecture with no days, and other stores of it', () => {
    const local = snap({ deletedAt: { a: 2 }, perCourse: { studyLog: { a: { times: [], answers: [ans(1)], days: {} } }, plan: { a: { minutes: 20 } } } });
    const out = mergeSnapshots(local, snap({}));
    expect(out.perCourse.studyLog.a).toBeUndefined();
    expect(out.perCourse.plan.a).toBeUndefined();
  });

  it('keeps every answer of the answer log either device holds, once, in order', () => {
    const one = { c: 'a', i: 'q1', at: 1, got: true };
    const two = { c: 'a', i: 'q2', at: 2, got: false };
    const three = { c: 'b', i: 'q9', at: 3, got: true };
    const out = mergeSnapshots({ ...EMPTY_SNAPSHOT, answers: { a: [two, one] } }, { ...EMPTY_SNAPSHOT, answers: { a: [one], b: [three] } });
    expect(out.answers).toEqual({ a: [one, two], b: [three] });
    // A device that keeps no log has none to add.
    expect(mergeSnapshots(EMPTY_SNAPSHOT, EMPTY_SNAPSHOT).answers).toBeUndefined();
  });
});
