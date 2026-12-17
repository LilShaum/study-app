import { describe, expect, it } from 'vitest';
import {
  CATCH_UP_HARD_HOURS,
  CATCH_UP_HOURS,
  catchUpDue,
  DUE_BELOW,
  examTime,
  isDueFor,
  memoryBefore,
  nextDueAt,
  whenLabel,
  inWords,
  nextStability,
  retrievability,
  stabilityOf,
} from './memory';
import { answered, type ItemResult } from '@/store/progress';

const DAY = 86_400_000;
const T0 = 1_000 * DAY;

describe('retrievability', () => {
  it('is null for an item never answered — unseen is not forgotten', () => {
    expect(retrievability(undefined, T0)).toBeNull();
  });

  it('starts at 1 and falls to about 37% after one stability', () => {
    const r: ItemResult = { got: 1, missed: 0, lastSeen: T0, stability: 2 };
    expect(retrievability(r, T0)).toBe(1);
    expect(retrievability(r, T0 + 2 * DAY)).toBeCloseTo(Math.exp(-1));
  });
});

describe('nextStability', () => {
  it('grows a Hard right answer less than Got it, and a first Hard holds a day', () => {
    const before = { stability: 4, lastSeen: T0 };
    const at = T0 + 2 * DAY;
    const good = nextStability(before, true, at);
    const hard = nextStability(before, true, at, 'hard');
    expect(hard).toBeGreaterThan(before.stability);
    expect(hard).toBeLessThan(good);
    expect(nextStability(before, true, at, 'good')).toBe(good);
    expect(nextStability(null, true, T0, 'hard')).toBe(1);
    expect(nextStability(null, true, T0)).toBe(2);
    // A miss is a miss whatever grade is passed, but a sure one goes to the floor.
    expect(nextStability(before, false, at, 'hard')).toBe(nextStability(before, false, at));
    expect(nextStability({ stability: 20, lastSeen: T0 }, false, at, 'firm')).toBe(1);
    expect(nextStability({ stability: 20, lastSeen: T0 }, false, at)).toBe(10);
  });

  it('grows more when more had been forgotten', () => {
    const before = { stability: 2, lastSeen: T0 };
    const soon = nextStability(before, true, T0 + 0.1 * DAY);
    const later = nextStability(before, true, T0 + 3 * DAY);
    expect(later).toBeGreaterThan(soon);
  });

  it('makes answering the same item again at once worth almost nothing', () => {
    // Cramming: five right answers in a minute are one answer.
    let s = nextStability(null, true, T0);
    for (let i = 1; i <= 5; i++) s = nextStability({ stability: s, lastSeen: T0 }, true, T0 + i * 1000);
    expect(s).toBeCloseTo(nextStability(null, true, T0), 1);
  });

  it('expands the gap across well-spaced right answers', () => {
    let at = T0;
    let before: { stability: number; lastSeen: number } | null = null;
    const gaps: number[] = [];
    for (let i = 0; i < 4; i++) {
      const s = nextStability(before, true, at);
      before = { stability: s, lastSeen: at };
      const gap = -Math.log(DUE_BELOW) * s; // days until due
      gaps.push(gap);
      at += gap * DAY;
    }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });

  it('shrinks on a miss, but never below the floor', () => {
    expect(nextStability({ stability: 10, lastSeen: T0 }, false, T0 + DAY)).toBeLessThan(10);
    expect(nextStability({ stability: 1, lastSeen: T0 }, false, T0 + DAY)).toBeCloseTo(1);
  });
});

describe('records from before the model', () => {
  it('derives a stability from the counts', () => {
    expect(stabilityOf({ got: 4, missed: 1, lastSeen: T0 })).toBe(8);
    expect(stabilityOf({ got: 1, missed: 3, lastSeen: T0 })).toBeCloseTo(1);
    expect(memoryBefore({ got: 0, missed: 0, lastSeen: null })).toBeNull();
  });
});

describe('with an exam date', () => {
  const r: ItemResult = { got: 1, missed: 0, lastSeen: T0, stability: 4 };

  it('is not due early just because the exam is far off', () => {
    expect(isDueFor(r, T0 + DAY / 2, T0 + 60 * DAY)).toBe(false);
  });

  it('brings an item back before the exam, as late as still leaves it strong on the day', () => {
    // S = 4 days: on the exam, two days out, recall would be ~0.61. The
    // review has to land within 4·ln(1/0.9) ≈ 0.42 days of it, less a day's
    // slack: from about T0 + 0.58 days.
    const exam = T0 + 2 * DAY;
    expect(isDueFor(r, T0 + 0.5 * DAY, exam)).toBe(false);
    expect(isDueFor(r, T0 + 0.7 * DAY, exam)).toBe(true);
  });

  it('leaves an item alone that will still be strong on the day', () => {
    const solid: ItemResult = { got: 5, missed: 0, lastSeen: T0, stability: 200 };
    expect(isDueFor(solid, T0 + DAY, T0 + 3 * DAY)).toBe(false);
  });

  it('ignores an exam that has passed', () => {
    expect(isDueFor(r, T0 + DAY / 2, T0)).toBe(false);
  });

  it('reads a date as the morning of that day, local time', () => {
    const t = new Date(examTime('2026-11-12')!);
    expect([t.getFullYear(), t.getMonth(), t.getDate(), t.getHours()]).toEqual([2026, 10, 12, 9]);
    expect(examTime('12/11/2026')).toBeNull();
    expect(examTime(undefined)).toBeNull();
  });
});

describe('nextDueAt', () => {
  it('is when isDueFor turns true', () => {
    const r: ItemResult = { got: 1, missed: 0, lastSeen: T0, stability: 3 };
    for (const examAt of [null, T0 + 2 * DAY, T0 + 40 * DAY]) {
      const at = nextDueAt(r, T0, examAt)!;
      expect(isDueFor(r, at - 60_000, examAt)).toBe(false);
      expect(isDueFor(r, at + 60_000, examAt)).toBe(true);
    }
  });

  it('is null for an item never answered', () => {
    expect(nextDueAt(undefined, T0, null)).toBeNull();
  });
});

describe('inWords', () => {
  it('names the gap the way Anki does, short and telling the grades apart', () => {
    const H = 3_600_000;
    expect(inWords(0.5 * H)).toBe('within the hour');
    expect(inWords(4 * H)).toBe('in 4 hours');
    expect(inWords(13.8 * H)).toBe('in 14 hours');
    expect(inWords(26 * H)).toBe('in a day');
    expect(inWords(4.2 * 24 * H)).toBe('in 4 days');
    expect(inWords(20 * 24 * H)).toBe('in 3 weeks');
    expect(inWords(90 * 24 * H)).toBe('in 3 months');
  });
});

describe('whenLabel', () => {
  const at = (y: number, m: number, d: number, h: number) => new Date(y, m, d, h).getTime();
  it('speaks in calendar days', () => {
    const now = at(2026, 8, 24, 22); // Thursday 10pm
    expect(whenLabel(at(2026, 8, 24, 23), now)).toBe('later today');
    expect(whenLabel(at(2026, 8, 25, 9), now)).toBe('tomorrow');
    expect(whenLabel(at(2026, 8, 28, 9), now)).toMatch(/^on \w+/);
    expect(whenLabel(at(2026, 9, 20, 9), now)).toMatch(/^on /);
  });
});

describe('an exam review happens once', () => {
  // S = 4 days, exam two days out: the exam review window opens at about
  // T0 + 0.58 days (see nextDueAt).
  const exam = T0 + 2 * DAY;
  const r: ItemResult = { got: 1, missed: 0, lastSeen: T0, stability: 4 };

  it('is not due again straight after the review it asked for', () => {
    const at = nextDueAt(r, T0, exam)!;
    expect(isDueFor(r, at + 60_000, exam)).toBe(true);
    const s = nextStability({ stability: 4, lastSeen: T0 }, true, at + 60_000);
    const reviewed: ItemResult = { got: 2, missed: 0, lastSeen: at + 60_000, stability: s };
    // It has had its exam review; only fading below the threshold brings it back.
    expect(isDueFor(reviewed, at + 120_000, exam)).toBe(false);
    expect(nextDueAt(reviewed, at + 120_000, exam)).toBeGreaterThan(at + 120_000);
  });
});

describe('a miss is worth one more look the same day', () => {
  const H = 3_600_000;
  const missed: ItemResult = { got: 0, missed: 1, lastSeen: T0, stability: 1, lastGot: false };

  it('comes due CATCH_UP_HOURS after the miss, not at the model floor', () => {
    expect(catchUpDue(missed, T0 + (CATCH_UP_HOURS - 0.1) * H)).toBe(false);
    expect(isDueFor(missed, T0 + (CATCH_UP_HOURS + 0.1) * H, null)).toBe(true);
    expect(nextDueAt(missed, T0, null)).toBe(T0 + CATCH_UP_HOURS * H);
  });

  it('only while the latest answer is the miss', () => {
    const since: ItemResult = { ...missed, got: 1, lastGot: true, stability: 2 };
    expect(catchUpDue(since, T0 + 4 * H)).toBe(false);
  });

  it('still, when a retry in the same sitting put it right', () => {
    // Missed, then right on a retry two minutes later: the retry is not the later look.
    const retried: ItemResult = { ...missed, got: 1, lastGot: true, lastSeen: T0 + 120_000, missedAt: T0, stability: 1 };
    expect(catchUpDue(retried, T0 + 120_000 + (CATCH_UP_HOURS + 0.1) * H)).toBe(true);
    expect(nextDueAt(retried, T0 + 120_000, null)).toBe(T0 + 120_000 + CATCH_UP_HOURS * H);
    // Got right at the catch-up itself, hours after the miss: done with.
    const caught: ItemResult = { ...retried, got: 2, lastSeen: T0 + 4 * H };
    expect(catchUpDue(caught, T0 + 8 * H)).toBe(false);
  });

  it('comes back sooner after a retry graded Hard than after Got it (the owner, 2026-12-16)', () => {
    const at = T0 + 120_000;
    const miss = { ...missed, missedAt: T0 };
    const got = answered(miss, true, at);
    const hard = answered(miss, true, at, 'hard');
    expect(nextDueAt(got, at, null)).toBe(at + CATCH_UP_HOURS * H);
    expect(nextDueAt(hard, at, null)).toBe(at + CATCH_UP_HARD_HOURS * H);
    expect(inWords(nextDueAt(hard, at, null)! - at)).not.toBe(inWords(nextDueAt(got, at, null)! - at));
    expect(catchUpDue(hard, at + (CATCH_UP_HARD_HOURS + 0.1) * H)).toBe(true);
    // A later Got it clears the mark.
    expect(answered(hard, true, at + 60_000).lastHard).toBeUndefined();
  });
});
