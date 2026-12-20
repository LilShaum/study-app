import { describe, expect, it } from 'vitest';
import type { ItemResult } from '@/store/progress';
import type { SessionItem } from './buildSessionItems';
import { coverage, MISS_GAP, OPEN_MISS_BRAKE, pickNext, SECOND_GAP, SLIDE_SPACING, type Asked, type Candidate } from './adaptivePick';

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

  it("spreads a slide's cards apart rather than asking them back to back (the owner, 2026-12-17)", () => {
    const onSlide = (id: string, page: string) => cand({ ...mcq(id), source_page: page } as unknown as SessionItem);
    // A dense slide, as in Digestion: six cards on slide 4 among others.
    const cands = [
      ...['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((id) => onSlide(id, 'slide 4')),
      ...Array.from({ length: 30 }, (_, i) => onSlide(`o${i}`, `slide ${10 + i}`)),
    ];
    // Whatever is drawn, and a miss or not, no two slide-4 cards come within SLIDE_SPACING.
    for (const missFirst of [true, false]) {
      const asked = run(cands, 30, (_c, t) => (missFirst && t === 0 ? false : true));
      const at = asked.map((a, i) => (a.key.startsWith('a') ? i : -1)).filter((i) => i >= 0);
      const firstAsks = at.filter((i, k) => at.indexOf(i) === k && !asked.slice(0, i).some((x) => x.key === asked[i].key));
      for (let k = 1; k < firstAsks.length; k++) expect(firstAsks[k] - firstAsks[k - 1]).toBeGreaterThanOrEqual(SLIDE_SPACING);
    }
  });

  it('never brings a skipped card straight back, nor an unsure one forever', () => {
    const cands = fresh(20);
    const asked: Asked[] = [{ key: cands[0].key, got: null, unsure: false }];
    for (let i = 0; i < 50; i++) expect(pickNext(cands, asked, { now: NOW, rand: () => i / 50 })?.key).not.toBe(cands[0].key);
    let target = '';
    const all = run(fresh(60), 60, (c, t) => {
      if (t === 0) target = c.key;
      return 'unsure';
    });
    expect(all.filter((a) => a.key === target).length).toBeLessThanOrEqual(5);
  });

  it('a pool of two alternates', () => {
    const asked = run(fresh(2), 6, () => true);
    for (let i = 1; i < asked.length; i++) expect(asked[i].key).not.toBe(asked[i - 1].key);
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

  it('checks what was known before, most faded first (one in six while every answer is right)', () => {
    const cands = [...fresh(30), known('k-faded', 30), known('k-recent', 1)];
    const asked = run(cands, 12, () => true);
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
    for (const k of keys) expect(asked.filter((a) => a.key === k).length).toBeLessThanOrEqual(5);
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

  it('rechecks a card got right at gaps that grow (the owner, 2026-12-15)', () => {
    const cands = fresh(200);
    const right = (key: string): Asked => ({ key, got: true, unsure: false });
    // All right, so on fire: the first recheck of a card right first time is about 50 on.
    const asked: Asked[] = [right('s1q0'), ...cands.slice(1, 53).map((c) => right(c.key))];
    expect(pickNext(cands.slice(0, 53), asked.slice(0, 40), { now: NOW, rand: () => 0 })?.key).not.toBe('s1q0');
    expect(pickNext(cands.slice(0, 53), asked, { now: NOW, rand: () => 0 })?.key).toBe('s1q0');
    // Got right again: the next waits 2.5 times as long, so not 40 later.
    asked.push(right('s1q0'), ...cands.slice(53, 93).map((c) => right(c.key)));
    expect(pickNext(cands.slice(0, 93), asked, { now: NOW, rand: () => 0 })?.key).not.toBe('s1q0');
  });

  it('adapts to the student: on fire moves through more new cards, struggling gets more re-asks and checks', () => {
    const cands = [...fresh(150), ...Array.from({ length: 20 }, (_, i) => known(`k${i}`, 20))];
    const newSeen = (asked: Asked[]) => new Set(asked.filter((a) => a.key.startsWith('s1')).map((a) => a.key)).size;
    const onFire = run(cands, 80, () => true);
    const struggling = run(cands, 80, (_c, t) => t % 5 >= 2);
    expect(newSeen(onFire)).toBeGreaterThan(newSeen(struggling) + 10);
    const checks = (asked: Asked[]) => asked.filter((a) => a.key.startsWith('k')).length;
    expect(checks(struggling)).toBeGreaterThan(checks(onFire));
  });

  it('a card missed once then right every time comes back at most three times, each gap longer (the owner, 2026-12-15)', () => {
    for (const acc of [0.3, 0.6, 1]) {
      let missed = '';
      const asked = run(fresh(300), 150, (c, t) => {
        if (t === 0) {
          missed = c.key;
          return false;
        }
        if (c.key === missed) return true;
        // The rest of the section going badly shrinks the pace; it must not shrink these gaps.
        return (t * 7919) % 100 < acc * 100;
      });
      const at = asked.map((a, j) => (a.key === missed ? j : -1)).filter((j) => j >= 0);
      expect(at.length).toBeLessThanOrEqual(4);
      for (let i = 2; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(at[i - 1] - at[i - 2]);
    }
  });

  it('a card right first time, or unsure then right, comes back at most once, 25+ on (the owner, 2026-12-15)', () => {
    for (const acc of [0.3, 0.7]) {
      let first = '';
      let unsure = '';
      const asked = run(fresh(300), 150, (c, t) => {
        if (t === 0) first = c.key;
        if (t === 1) unsure = c.key;
        if (c.key === first) return true;
        if (c.key === unsure) return 'unsure';
        return (t * 7919) % 100 < acc * 100;
      });
      const at = (k: string) => asked.map((a, j) => (a.key === k ? j : -1)).filter((j) => j >= 0);
      expect(at(first).length).toBeLessThanOrEqual(2);
      if (at(first).length === 2) expect(at(first)[1] - at(first)[0]).toBeGreaterThanOrEqual(25);
      expect(at(unsure).length).toBeLessThanOrEqual(2);
    }
  });

  it('does not spend checks on cards held well and not due', () => {
    const cands = [...fresh(30), known('k-strong', 1, 400)];
    const asked = run(cands, 20, () => true);
    expect(asked.some((a) => a.key === 'k-strong')).toBe(false);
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

describe('the adaptive quiz by the lecture’s ideas (docs/proposals/item-order.md)', () => {
  const onIdea = (id: string, idea: string, needs?: string[]) => cand({ ...mcq(id), _idea: idea, ...(needs ? { _needs: needs } : {}) } as unknown as SessionItem);

  it('asks an idea before the ideas built on it, while still ranging over the lecture', () => {
    const cands = [
      ...Array.from({ length: 10 }, (_, i) => onIdea(`b${i}`, 'b', ['a'])),
      ...Array.from({ length: 3 }, (_, i) => onIdea(`a${i}`, 'a')),
    ];
    const asked = run(cands, 6, () => true);
    // The first card is on what the rest builds on; after it, either may come.
    expect(asked[0].key.startsWith('a')).toBe(true);
    expect(asked.some((a) => a.key.startsWith('b'))).toBe(true);
  });

  it('does not wait on an idea the quiz has no cards for (another kind, or not ticked)', () => {
    const asked = run(Array.from({ length: 5 }, (_, i) => onIdea(`b${i}`, 'b', ['a'])), 3, () => true);
    expect(asked).toHaveLength(3);
  });

  it('draws less from an idea got right every time and more from one with a miss (the owner, 2026-12-14)', () => {
    const cands = [
      ...Array.from({ length: 20 }, (_, i) => onIdea(`s${i}`, 'strong')),
      ...Array.from({ length: 20 }, (_, i) => onIdea(`w${i}`, 'weak')),
    ];
    // Two right on one idea, one missed on the other, then the next new card.
    const asked: Asked[] = [
      { key: 's0', got: true, unsure: false },
      { key: 's1', got: true, unsure: false },
      { key: 'w0', got: false, unsure: false },
    ];
    let strong = 0;
    let weak = 0;
    for (let k = 0; k < 200; k++) {
      const x = (k + 0.5) / 200;
      const next = pickNext(cands, asked, { now: NOW, rand: () => x });
      if (next?.key.startsWith('s')) strong++;
      else if (next?.key.startsWith('w') && next.key !== 'w0') weak++;
    }
    expect(weak).toBeGreaterThan(strong * 2);
    expect(strong).toBeGreaterThan(0);
  });

  describe('a miss brings back the ideas it builds on (2026-12-20)', () => {
    // c builds on a and b; plenty of other cards so nothing comes back by chance.
    const cands = () => [
      ...Array.from({ length: 4 }, (_, i) => onIdea(`a${i}`, 'a')),
      ...Array.from({ length: 4 }, (_, i) => onIdea(`b${i}`, 'b')),
      ...Array.from({ length: 4 }, (_, i) => onIdea(`c${i}`, 'c', ['a', 'b'])),
      ...Array.from({ length: 30 }, (_, i) => onIdea(`z${i}`, 'z')),
    ];
    const pick = (asked: Asked[]) => pickNext(cands(), asked, { now: NOW, rand: () => 0.99 });
    const ans = (key: string, got = true, unsure = false): Asked => ({ key, got, unsure });

    it('asks one question on each foundation before the miss comes back, then moves on', () => {
      const asked: Asked[] = [ans('a0'), ...['z0', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8', 'z9', 'z10'].map((k) => ans(k)), ans('c0', false)];
      const first = pick(asked)!;
      expect(first.key.startsWith('a')).toBe(true);
      // Another card on it, not the one just got right.
      expect(first.key).not.toBe('a0');
      asked.push(ans(first.key));
      const second = pick(asked)!;
      expect(second.key.startsWith('b')).toBe(true);
      asked.push(ans(second.key));
      // Both brought back: nothing more on them for this miss.
      const third = pick(asked)!;
      expect(third.key.startsWith('a') || third.key.startsWith('b')).toBe(false);
      // And the miss still comes back on time.
      for (let i = 0; i < MISS_GAP; i++) asked.push(ans(pick(asked)!.key));
      expect(asked.slice(-MISS_GAP - 1).some((a) => a.key === 'c0')).toBe(true);
    });

    it('leaves a foundation got right, sure, just before the miss', () => {
      const asked: Asked[] = [ans('z0'), ans('b1'), ans('z1'), ans('c0', false)];
      const next = pick(asked)!;
      expect(next.key.startsWith('a')).toBe(true);
      asked.push(ans(next.key));
      expect(pick(asked)!.key.startsWith('b')).toBe(false);
    });

    it('still brings it back when that right answer was unsure', () => {
      const asked: Asked[] = [ans('z0'), ans('a1', true, true), ans('b1', true, true), ans('z1'), ans('c0', false)];
      expect(['a', 'b']).toContain(pick(asked)!.key[0]);
    });

    it('brings nothing back after a right answer, or for an idea that builds on nothing', () => {
      expect(pick([ans('z0'), ans('c0')])!.key[0]).not.toMatch(/[ab]/);
      const missedFoundation = pickNext(cands(), [ans('z0'), ans('a1', false)], { now: NOW, rand: () => 0.99 })!;
      expect(missedFoundation.key[0]).not.toMatch(/[ab]/);
    });
  });
});
