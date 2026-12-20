import { describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { heldNow, milestones } from './record';

const lecture = (title: string, n: number) =>
  ({
    schema_version: '1.0',
    metadata: { title, course_code: 'BIOL 365' },
    sections: [{ id: 's1', title: 'One', items: Array.from({ length: n }, (_, i) => ({ id: `${title}-${i}`, type: 'flashcard', front: 'q', back: 'a' })) }],
  }) as unknown as Course;

const NOW = new Date('2026-12-20T12:00:00').getTime();
const studied = (c: Course, k: number, at = NOW - 3600_000): Record<string, ItemResult> =>
  Object.fromEntries(c.sections[0]!.items.slice(0, k).map((it) => [it.id, { got: 2, missed: 0, lastSeen: at } as ItemResult]));

describe("the student's record", () => {
  it('holds nothing before any study, and more as more is studied, never over all of it', () => {
    const a = lecture('A', 10);
    const none = heldNow([['a', a]], {}, NOW);
    const half = heldNow([['a', a]], { a: studied(a, 5) }, NOW);
    const all = heldNow([['a', a]], { a: studied(a, 10) }, NOW);
    expect(none).toBe(0);
    expect(half).toBeGreaterThan(0);
    expect(all).toBeGreaterThan(half);
    expect(all).toBeLessThanOrEqual(1);
  });

  it('counts cards never studied as not held, across lectures', () => {
    const a = lecture('A', 10);
    const b = lecture('B', 10);
    expect(heldNow([['a', a], ['b', b]], { a: studied(a, 10) }, NOW)).toBeCloseTo(heldNow([['a', a]], { a: studied(a, 10) }, NOW) / 2, 5);
  });

  it('dates the first day and each hours mark by the day it was crossed, newest first', () => {
    const days = { '2026-10-01': { seconds: 3000, lectures: 1 }, '2026-10-02': { seconds: 1200, lectures: 1 }, '2026-10-05': { seconds: 9 * 3600, lectures: 1 } };
    expect(milestones(days, [], {})).toEqual([
      { date: '2026-10-05', text: '10 hours of study' },
      { date: '2026-10-02', text: '1 hour of study' },
      { date: '2026-10-01', text: 'Your first day of study' },
    ]);
  });

  it('leaves out the first hour when it was crossed on the first day', () => {
    const days = { '2026-10-01': { seconds: 4000, lectures: 1 }, '2026-10-02': { seconds: 600, lectures: 1 } };
    expect(milestones(days, [], {})).toEqual([{ date: '2026-10-01', text: 'Your first day of study' }]);
  });

  it('names a lecture once every card of it has been met, and not before', () => {
    const a = lecture('Respiration', 4);
    expect(milestones({}, [['a', a]], { a: studied(a, 3) })).toEqual([]);
    expect(milestones({}, [['a', a]], { a: studied(a, 4) })).toEqual([{ date: null, text: 'Every card of Respiration met', lecture: { id: 'a', title: 'Respiration', code: 'BIOL 365' } }]);
  });
});
