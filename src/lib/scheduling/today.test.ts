import { describe, expect, it } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import { recallId } from '../progress/scored';
import { CAP_WITHIN_DAYS, CATCH_UP_MINUTES, minutesLeft, partMinutes, REVIEW_CAP, REVIEW_SECONDS, splitSitting } from './today';

const DAY = 86_400_000;
const exam = new Date(2026, 9, 27, 9).getTime();
const def = (id: string): StudyItem => ({ id, type: 'definition', term: id, definition: 'x' }) as StudyItem;
const course = (withDate: boolean): Course =>
  ({
    schema_version: '1.0',
    metadata: { title: 'T', ...(withDate ? { exam_date: '2026-10-27' } : {}) },
    sections: [{ id: 'a', title: 'A', items: Array.from({ length: 200 }, (_, i) => def(`d${i}`)) }],
  }) as Course;
// 150 studied long ago (all due), 50 never studied.
const progress = Object.fromEntries(
  Array.from({ length: 150 }, (_, i) => [recallId(`d${i}`), { got: 1, missed: 0, lastSeen: exam - 60 * DAY, stability: 2 }]),
);

describe('splitSitting', () => {
  it('reviews first, whatever is due, when the exam is weeks away', () => {
    const plan = splitSitting(course(true), progress, exam - 20 * DAY, 30);
    expect(plan.due).toBe(150);
    expect(plan.reviewMinutes).toBe(30);
  });

  it(`holds Review to ${REVIEW_CAP * 100}% in the last ${CAP_WITHIN_DAYS} days while something is unstudied`, () => {
    const plan = splitSitting(course(true), progress, exam - 2 * DAY, 30);
    expect(plan.unseen).toBe(50);
    expect(plan.reviewMinutes).toBeCloseTo(30 * REVIEW_CAP);
    expect(plan.learnMinutes).toBeCloseTo(30 * (1 - REVIEW_CAP));
  });

  it('never caps without an exam date', () => {
    expect(splitSitting(course(false), progress, exam - 2 * DAY, 30).reviewMinutes).toBe(30);
  });

  it('gives Review only the time its due cards need', () => {
    const few = Object.fromEntries(Object.entries(progress).slice(0, 12));
    const plan = splitSitting(course(false), few, exam - 20 * DAY, 30);
    expect(plan.reviewMinutes).toBeCloseTo((12 * REVIEW_SECONDS) / 60);
    expect(plan.learnMinutes).toBeCloseTo(30 - (12 * REVIEW_SECONDS) / 60);
  });
});

describe('minutesLeft', () => {
  it('is the rest of the day’s plan while five minutes or more remain', () => {
    expect(minutesLeft(30, 0, 0)).toEqual({ minutes: 30, catchUp: false });
    expect(minutesLeft(30, 20 * 60, 4)).toEqual({ minutes: 10, catchUp: false });
  });

  it('is a short catch-up once the plan is spent and something is due', () => {
    expect(minutesLeft(30, 29 * 60, 3)).toEqual({ minutes: CATCH_UP_MINUTES, catchUp: true });
  });

  it('is a short plan in full when nothing has been studied today', () => {
    expect(minutesLeft(4, 0, 0)).toEqual({ minutes: 4, catchUp: false });
  });

  it('is nothing once the plan is spent and nothing is due', () => {
    expect(minutesLeft(30, 40 * 60, 0)).toEqual({ minutes: 0, catchUp: false });
  });
});

describe('the day in parts near an exam', () => {
  it('splits only in the last three days, and only a day long enough to split', () => {
    expect(partMinutes(90, 2)).toBe(30);
    expect(partMinutes(90, 3)).toBe(30);
    expect(partMinutes(90, 4)).toBeNull();
    expect(partMinutes(90, 0)).toBeNull();
    expect(partMinutes(90, null)).toBeNull();
    expect(partMinutes(20, 1)).toBeNull();
  });

  it('gives one part at a time, then the catch-up once the day is spent', () => {
    expect(minutesLeft(90, 0, 0, 30)).toEqual({ minutes: 30, catchUp: false });
    expect(minutesLeft(90, 30 * 60, 0, 30)).toEqual({ minutes: 30, catchUp: false });
    expect(minutesLeft(90, 70 * 60, 0, 30)).toEqual({ minutes: 20, catchUp: false });
    expect(minutesLeft(90, 90 * 60, 3, 30)).toEqual({ minutes: CATCH_UP_MINUTES, catchUp: true });
  });
});
