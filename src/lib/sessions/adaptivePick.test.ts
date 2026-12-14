import { describe, expect, it } from 'vitest';
import type { ItemResult } from '@/store/progress';
import type { SessionItem } from './buildSessionItems';
import { CHECK_EVERY, coverage, MISS_GAP, OPEN_MISS_BRAKE, pickNext, SECOND_GAP, type Asked, type Candidate } from './adaptivePick';

const NOW = new Date('2026-12-14T10:00:00').getTime();
const DAY = 86_400_000;
const mcq = (id: string, section = 's1', difficulty = 'medium') =>
  ({ id, type: 'mcq', question: `${id}?`, options: ['a', 'b', 'c', 'd'], correct_index: 0, difficulty, _sectionId: section }) as unknown as SessionItem;
const cand = (item: SessionItem, record?: ItemResult): Candidate => ({ key: item.id, item, record, examAt: null });
const fresh = (n: number, section = 's1') => Array.from({ length: n }, (_, i) => cand(mcq(`${section}q${i}`, section)));
const known = (id: string, daysAgo: number, stability = 3): Candidate =>
  cand(mcq(id, 'old'), { got: 2, missed: 0, lastSeen: NOW - daysAgo * DAY, stability, lastGot: true } as ItemResult);

/** Run the quiz for `turns` answers, answering by `answer`. */
function run(cands: Candidate[], turns: number, answer: (c: Candidate, turn: number) => boolean | 'unsure', opts: { examSoon?: boolean } = {}) {
  const asked: Asked[] = [];
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let t = 0; t < turns; t++) {
    const next = pickNext(cands, asked, { now: NOW, rand, ...opts });
    if (!next) break;
    const a = answer(next, t);
    asked.push({ key: next.key, got: a !== false, unsure: a === 'unsure' });
  }
  return asked;
}

describe('the adaptive quiz engine (the owner, 2026-12-14)', () => {
  it('quizzes a lecture never studied, straight away', () => {
    const asked = run(fresh(20), 5, () => true);
    expect(asked).toHaveLength(5);
    expect(new Set(asked.map((a) => a.key)).size).toBe(5);
  });

  it('brings a miss back after a few others, and again later, until right twice', () => {
    const cands = fresh(40);
    let target = '';
    const asked = run(cands, 30, (c, t) => {
      if (t === 0) {
        target = c.key;
        return false;
      }
      return true;
    });
    const at = asked.map((a, i) => (a.key === target ? i : -1)).filter((i) => i >= 0);
    expect(at[0]).toBe(0);
    expect(at[1] - at[0] - 1).toBe(MISS_GAP);
    expect(at[2] - at[1] - 1).toBeGreaterThanOrEqual(SECOND_GAP - 1);
    expect(at).toHaveLength(3);
  });

  it('asks again a right answer marked unsure, once', () => {
    let target = '';
    const asked = run(fresh(40), 20, (c, t) => {
      if (t === 0) {
        target = c.key;
        return 'unsure';
      }
      return true;
    });
    expect(asked.filter((a) => a.key === target)).toHaveLength(2);
  });

  it('checks what was known before about one question in four, most faded first', () => {
    const cands = [...fresh(30), known('k-faded', 30), known('k-recent', 1)];
    const asked = run(cands, CHECK_EVERY * 2, () => true);
    const checks = asked.filter((a) => a.key.startsWith('k-'));
    expect(checks.map((c) => c.key)).toEqual(['k-faded', 'k-recent']);
  });

  it('brakes new cards while several misses are open', () => {
    const cands = [...fresh(40), ...Array.from({ length: 10 }, (_, i) => known(`k${i}`, 20))];
    // Miss the first OPEN_MISS_BRAKE new cards; then every new pick must wait.
    const missed = new Set<string>();
    const asked = run(cands, OPEN_MISS_BRAKE + 2, (c) => {
      if (!c.key.startsWith('k') && missed.size < OPEN_MISS_BRAKE) {
        missed.add(c.key);
        return false;
      }
      return true;
    });
    const afterBrake = asked.slice(asked.findIndex((a) => missed.has(a.key) && [...missed].pop() === a.key) + 1);
    expect(afterBrake.every((a) => a.key.startsWith('k') || missed.has(a.key))).toBe(true);
  });

  it('holds a section’s apply-it questions until something easier on it was asked', () => {
    const hard = cand(mcq('hard', 'sx', 'hard'));
    const easy = cand(mcq('easy', 'sx', 'easy'));
    const first = pickNext([hard, easy], [], { now: NOW, rand: () => 0 });
    expect(first?.key).toBe('easy');
  });

  it('on a lecture never studied, a student missing everything still meets new cards, each miss back on time and parked after three', () => {
    const asked = run(fresh(60), 40, () => false);
    const keys = new Set(asked.map((a) => a.key));
    expect(keys.size).toBeGreaterThan(10);
    for (const k of keys) expect(asked.filter((a) => a.key === k).length).toBeLessThanOrEqual(3);
    // Never back with fewer than MISS_GAP others between.
    for (const k of keys) {
      const at = asked.map((a, i) => (a.key === k ? i : -1)).filter((i) => i >= 0);
      for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1] - 1).toBeGreaterThanOrEqual(MISS_GAP);
    }
  });

  it('with misses piling up on a cold lecture, re-checks what was got right earlier rather than adding new', () => {
    // Right on the first 15, then wrong on everything: the brake has earlier rights to fall back on.
    const asked = run(fresh(80), 40, (_c, t) => t < 15);
    const firstRight = new Set(asked.slice(0, 15).map((a) => a.key));
    expect(asked.slice(15).some((a) => firstRight.has(a.key))).toBe(true);
  });

  it('keeps going once everything is solid', () => {
    const asked = run(fresh(3), 12, () => true);
    expect(asked).toHaveLength(12);
    for (let i = 1; i < asked.length; i++) expect(asked[i].key).not.toBe(asked[i - 1].key);
  });

  it('counts the scope as not asked, shaky and solid', () => {
    const cands = [...fresh(3), known('k', 1, 60), cand(mcq('m'), { got: 0, missed: 1, lastSeen: NOW - DAY, stability: 1, lastGot: false } as ItemResult)];
    const c = coverage(cands, [{ key: 's1q0', got: true, unsure: false }, { key: 's1q1', got: false, unsure: false }], NOW);
    expect(c).toEqual({ new: 1, shaky: 2, solid: 2 });
  });
});
