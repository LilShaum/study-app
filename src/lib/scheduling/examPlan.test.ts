import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { scoredEntries } from '../progress/scored';
import { aboutTime, examPlan, lectureReach, reachedSections } from './examPlan';

const course = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../scripts/__fixtures__/biochem.study.json'), 'utf8')) as Course;
const NOW = new Date(2026, 9, 5, 19).getTime();
const DAY = 864e5;
const lecture = (id: string, progress: Record<string, ItemResult> = {}) => ({ id, course, covers: 'all' as const, progress });

/** The first `n` sections studied once, right, two days ago. */
function studied(n: number): Record<string, ItemResult> {
  const out: Record<string, ItemResult> = {};
  for (const s of course.sections.slice(0, n))
    for (const { id } of scoredEntries(s.items)) out[id] = { got: 1, missed: 0, lastSeen: NOW - 2 * DAY } as ItemResult;
  return out;
}

describe('examPlan', () => {
  it('is the same every time it is drawn', () => {
    const a = examPlan([lecture('a')], NOW + 10 * DAY, NOW);
    const b = examPlan([lecture('a')], NOW + 10 * DAY, NOW);
    expect(a).toEqual(b);
  });

  it('counts the reviews, not only the first meeting', () => {
    const p = examPlan([lecture('a')], NOW + 10 * DAY, NOW);
    expect(p.learnMinutes).toBeGreaterThan(0);
    expect(p.reviewMinutes).toBeGreaterThan(p.learnMinutes);
    expect(p.perDay % 5).toBe(0);
    expect(p.perDay * p.days).toBeGreaterThanOrEqual(p.learnMinutes + p.reviewMinutes);
  });

  it('asks less a day with more days, and more with more lectures', () => {
    const near = examPlan([lecture('a')], NOW + 7 * DAY, NOW);
    const far = examPlan([lecture('a')], NOW + 28 * DAY, NOW);
    const two = examPlan([lecture('a'), lecture('b')], NOW + 7 * DAY, NOW);
    expect(far.perDay).toBeLessThan(near.perDay);
    expect(two.perDay).toBeGreaterThan(near.perDay);
  });

  it('leaves out sections the exam does not cover', () => {
    const one = course.sections[0]!.id;
    const p = examPlan([{ ...lecture('a'), covers: [one] }], NOW + 10 * DAY, NOW);
    expect(p.sections.map((s) => s.sectionId)).toEqual([one]);
  });

  it('studied sections cost no first meeting', () => {
    const p = examPlan([lecture('a', studied(2))], NOW + 10 * DAY, NOW);
    expect(p.sections.slice(0, 2).every((s) => s.learnMinutes === 0 && s.reviewMinutes > 0)).toBe(true);
    expect(p.sections[2]!.learnMinutes).toBeGreaterThan(0);
  });
});

describe('what a daily time reaches', () => {
  const plan = examPlan([lecture('a', studied(1)), lecture('b')], NOW + 10 * DAY, NOW);

  it('keeps what is studied, then goes forward in order, more with more time', () => {
    const few = reachedSections(plan, 5 * plan.days);
    expect(few[0]).toBe(true);
    let last = -1;
    for (const m of [5, 15, 30, 60, 120, 600]) {
      const r = reachedSections(plan, m * plan.days);
      const n = r.filter(Boolean).length;
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
      // In order: no gap followed by a reached section.
      const firstGap = r.indexOf(false);
      if (firstGap >= 0) expect(r.slice(firstGap).every((x) => !x)).toBe(true);
    }
    expect(reachedSections(plan, plan.perDay * plan.days).every(Boolean)).toBe(true);
  });

  it('sums up by lecture', () => {
    const r = lectureReach(plan, plan.perDay * plan.days);
    expect(r.map((l) => l.id)).toEqual(['a', 'b']);
    expect(r.every((l) => l.reached === l.parts)).toBe(true);
  });
});

describe('aboutTime', () => {
  it('rounds as roughly as the estimate is', () => {
    expect(aboutTime(33)).toBe('about 35 min');
    expect(aboutTime(2)).toBe('about 5 min');
    expect(aboutTime(60)).toBe('about 60 min');
    expect(aboutTime(95)).toBe('about 1½ hours');
    expect(aboutTime(300)).toBe('about 5 hours');
  });
});

describe('outlookLine', () => {
  const base = { code: 'X', exam: { id: 'e', name: 'Final', date: '2026-10-15', covers: {} }, at: 0, days: 10, total: null, plan: { perDay: 300 } } as never;
  const o = (minutes: number, lectures: [string, number, number][]) =>
    ({ ...(base as object), minutes, fits: lectures.every(([, p, r]) => p === r), lectures: lectures.map(([title, parts, reached]) => ({ id: title, title, parts, reached })) }) as never;
  it('says what fits and what will not, in words', async () => {
    const { outlookLine } = await import('./examOutlook');
    expect(outlookLine(o(60, [['A', 3, 3], ['B', 2, 2]]))).toBe('At 60 min a day you cover all of it.');
    expect(outlookLine(o(60, [['A', 10, 7], ['B', 4, 0], ['C', 4, 0]]))).toBe("At 60 min a day you get through 7 of A's 10 parts. The other 2 lectures won't fit.");
    expect(outlookLine(o(60, [['A', 3, 3], ['B', 4, 0]]))).toBe("At 60 min a day you get through A. B won't fit.");
    expect(outlookLine(o(60, [['A', 3, 1], ['B', 4, 2], ['C', 4, 0]]))).toBe("At 60 min a day you get through part of A and part of B. C won't fit.");
    expect(outlookLine(o(15, [['A', 3, 0]]))).toBe('At 15 min a day, none of it fits. All of it takes about 5 hours a day.');
    expect(outlookLine(o(210, [['A', 3, 3]]))).toBe('At 3½ hours a day you cover all of it.');
  });
});

describe('shortTitle', () => {
  it('keeps the head of a long title', async () => {
    const { shortTitle } = await import('./examOutlook');
    expect(shortTitle('Sets 1–9: Data, Probability and Expectation')).toBe('Sets 1–9');
    expect(shortTitle('Digestion Parts 1–3 (After Midterm 2)')).toBe('Digestion Parts 1–3');
    expect(shortTitle('Midterm 1 Review')).toBe('Midterm 1 Review');
  });
});
