import { describe, expect, it } from 'vitest';
import type { ItemResult } from '@/store/progress';
import type { SessionItem } from './buildSessionItems';
import { coverage, pickNext, reasonFor, SLIDE_SPACING, standingByPart, type Asked, type Candidate, type Tune } from './adaptivePick';

const NOW = new Date('2026-12-14T10:00:00').getTime();
const DAY = 86_400_000;
const mcq = (id: string, section = 's1', difficulty = 'medium') =>
  ({ id, type: 'mcq', question: `${id}?`, options: ['a', 'b', 'c', 'd'], correct_index: 0, difficulty, _sectionId: section }) as unknown as SessionItem;
const cand = (item: SessionItem, record?: ItemResult): Candidate => ({ key: item.id, item, record, examAt: null });
const fresh = (n: number, section = 's1') => Array.from({ length: n }, (_, i) => cand(mcq(`${section}q${i}`, section)));
const known = (id: string, daysAgo: number, stability = 3): Candidate =>
  cand(mcq(id, 'old'), { got: 2, missed: 0, lastSeen: NOW - daysAgo * DAY, stability, lastGot: true } as ItemResult);

/** Run the quiz for `turns` answers, answering by `answer`. */
function run(cands: Candidate[], turns: number, answer: (c: Candidate, turn: number) => boolean | 'unsure', opts: { tune?: (courseId: string | undefined, sectionId: string | null) => Tune; seed?: number } = {}) {
  const asked: Asked[] = [];
  let seed = opts.seed ?? 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let t = 0; t < turns; t++) {
    const next = pickNext(cands, asked, { now: NOW, rand, ...opts });
    if (!next) break;
    const a = answer(next, t);
    asked.push({ key: next.key, got: a !== false, unsure: a === 'unsure' });
  }
  return asked;
}

/** A figure over a few sittings that differ only in what chance drew. */
const mean = (of: (seed: number) => number) => [1, 77, 1234, 99_991, 5_000_011, 31_337].reduce((sum, seed) => sum + of(seed), 0) / 6;

const ans = (key: string, got = true, unsure = false): Asked => ({ key, got, unsure });

describe('the adaptive quiz engine (the owner, 2026-12-14)', () => {
  it('quizzes a lecture never studied, straight away', () => {
    const asked = run(fresh(20), 5, () => true);
    expect(asked).toHaveLength(5);
    expect(new Set(asked.map((a) => a.key)).size).toBe(5);
  });

  it('brings a miss back after a few others, and again later, until right twice', () => {
    let target = '';
    const asked = run(fresh(40), 60, (c, t) => {
      if (t === 0) {
        target = c.key;
        return false;
      }
      return true;
    });
    const at = asked.map((a, i) => (a.key === target ? i : -1)).filter((i) => i >= 0);
    expect(at[0]).toBe(0);
    // Not straight back, and not forgotten about either.
    expect(at[1] - at[0]).toBeGreaterThan(3);
    expect(at[1] - at[0]).toBeLessThan(20);
    // Each gap longer than the last.
    expect(at.length).toBeGreaterThanOrEqual(3);
    for (let i = 2; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(at[i - 1] - at[i - 2]);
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
    const asked = run(fresh(40), 32, (c, t) => {
      if (t === 0) {
        target = c.key;
        return 'unsure';
      }
      return true;
    });
    expect(asked.filter((a) => a.key === target)).toHaveLength(2);
  });

  it('checks what was known before, most faded first', () => {
    const cands = [...fresh(30), known('k-faded', 30), known('k-recent', 2)];
    const asked = run(cands, 32, () => true).map((a) => a.key);
    expect(asked).toContain('k-faded');
    const recent = asked.indexOf('k-recent');
    expect(recent === -1 || asked.indexOf('k-faded') < recent).toBe(true);
  });

  it('comes back to open misses instead of piling new cards on top of them', () => {
    // Six misses, then everything right: most of them are settled before many new cards more.
    const missed = new Set<string>();
    const asked = run(fresh(80), 45, (c) => {
      if (missed.size < 6 && !missed.has(c.key)) {
        missed.add(c.key);
        return false;
      }
      return true;
    });
    const back = [...missed].filter((k) => asked.filter((a) => a.key === k).length > 1);
    expect(back.length).toBeGreaterThanOrEqual(5);
  });

  it('holds a section’s apply-it questions until something easier on it was asked', () => {
    const hard = cand(mcq('hard', 'sx', 'hard'));
    const easy = cand(mcq('easy', 'sx', 'easy'));
    const first = pickNext([hard, easy], [], { now: NOW, rand: () => 0 });
    expect(first?.key).toBe('easy');
  });

  it('on a lecture never studied, a student missing everything still meets new cards, and no card is hammered', () => {
    const asked = run(fresh(60), 40, () => false);
    const keys = new Set(asked.map((a) => a.key));
    expect(keys.size).toBeGreaterThan(10);
    for (const k of keys) {
      const at = asked.map((a, i) => (a.key === k ? i : -1)).filter((i) => i >= 0);
      // Left for a later day after three misses, and never back with fewer than three others between.
      expect(at.length).toBeLessThanOrEqual(3);
      for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(3);
    }
  });

  it('doubts a right answer on a topic going badly sooner than one on a topic going well', () => {
    // One right on each, then the first section goes well and every other card of the second is missed until it is left for a later day.
    const asked: Asked[] = [ans('goodq0'), ans('badq0')];
    for (let n = 0; n < 3; n++) for (let i = 1; i < 12; i++) asked.push(ans(`badq${i}`, false));
    for (let i = 1; i < 12; i++) asked.push(ans(`goodq${i}`));
    asked.push(...Array.from({ length: 20 }, () => ans('elsewhere')));
    const scope = [...fresh(12, 'good'), ...fresh(12, 'bad')];
    expect(pickNext(scope, asked, { now: NOW, rand: () => 0 })?.key).toBe('badq0');
    const parts = standingByPart(scope, asked, NOW);
    expect(parts.find((p) => p.sectionId === 'bad')!.known).toBeLessThan(parts.find((p) => p.sectionId === 'good')!.known - 0.2);
  });

  it('does not come back to a card got right while there is more to gain elsewhere (the owner, 2026-12-15: repeats were "slowing me down")', () => {
    // Now and then one is still checked: right once is not known for good.
    const asked = run(fresh(200), 100, () => true);
    expect(new Set(asked.map((a) => a.key)).size).toBeGreaterThanOrEqual(95);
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
    // Two right on one idea, one missed on the other: the next new cards are the weak one's.
    const asked: Asked[] = [
      { key: 's0', got: true, unsure: false },
      { key: 's1', got: true, unsure: false },
      { key: 'w0', got: false, unsure: false },
      ...Array.from({ length: 6 }, () => ({ key: 'gone', got: true, unsure: false })),
    ];
    for (let k = 0; k < 20; k++) expect(pickNext(cands, asked, { now: NOW, rand: () => k / 20 })?.key.startsWith('w')).toBe(true);
    // Not for ever: once the weak idea is put right, the other's come too.
    const all = run(cands, 40, () => true);
    expect(all.some((a) => a.key.startsWith('s'))).toBe(true);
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
    it('asks one question on each foundation before the miss comes back, then moves on', () => {
      const asked: Asked[] = [ans('a0'), ...['z0', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8', 'z9', 'z10'].map((k) => ans(k)), ans('c0', false)];
      for (let i = 0; i < 16; i++) asked.push(ans(pick(asked)!.key));
      const after = asked.slice(-16).map((a) => a.key);
      const back = after.indexOf('c0');
      // One on each idea underneath, in either order, then the miss; and another question on the missed idea too.
      expect(after.slice(0, 2).map((k) => k[0]).sort()).toEqual(['a', 'b']);
      expect(after.slice(0, 2)).not.toContain('a0');
      expect(back).toBeGreaterThan(1);
      expect(after.some((k) => k[0] === 'c' && k !== 'c0')).toBe(true);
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
  });
});

/** What makes it adaptive: two students on the same cards get different quizzes (the owner, 2026-12-22: "how adaptive is the engine?"). */
describe('the adaptive quiz adapts', () => {
  const PARTS = ['p1', 'p2', 'p3', 'p4'];
  // Each part 30 cards on 15 ideas, so there is always another side of an idea to ask.
  const scope = PARTS.flatMap((p) => Array.from({ length: 30 }, (_, i) => cand({ ...mcq(`${p}-${i}`, p), _idea: `${p}-i${Math.floor(i / 2)}` } as unknown as SessionItem)));
  const partOf = (key: string) => key.split('-')[0];
  const weakIn = (part: string) => (c: Candidate) => partOf(c.key) !== part;
  const share = (asked: Asked[], part: string) => {
    const seen = [...new Set(asked.map((a) => a.key))];
    return seen.filter((k) => partOf(k) === part).length / seen.length;
  };

  it('spends more new questions where the student is weak, wherever that is', () => {
    // Over a few sittings: one sitting's draw is luck.
    for (const part of PARTS) expect(mean((seed) => share(run(scope, 60, weakIn(part), { seed }), part))).toBeGreaterThan(0.36);
  });

  it('meets every part early, so it can find the weak one', () => {
    expect(new Set(run(scope, 10, () => true).map((a) => partOf(a.key))).size).toBe(4);
  });

  it('leads with a weak part without letting it take over: a student who never learns it still gets the rest', () => {
    const asked = run(scope, 80, weakIn('p2'));
    const count = (part: string) => asked.filter((a) => partOf(a.key) === part).length;
    expect(count('p2')).toBeGreaterThan(80 * 0.3);
    expect(count('p2')).toBeLessThan(80 * 0.6);
    for (const part of ['p1', 'p3', 'p4']) expect(count(part)).toBeGreaterThan(80 * 0.09);
  });

  it("follows the student's own pace: returns that hold are spaced out, returns that slip come sooner", () => {
    const firstReturn = (holds: boolean) => {
      const tries = new Map<string, number>();
      // Every other new card is missed; what differs is whether a card holds when it comes back.
      const asked = run(scope, 110, (c, t) => {
        const n = tries.get(c.key) ?? 0;
        tries.set(c.key, n + 1);
        return n === 0 ? t % 2 === 0 : holds;
      });
      const gaps: number[] = [];
      asked.forEach((a, i) => {
        if (a.got || i < 50 || asked.slice(0, i).some((b) => b.key === a.key)) return;
        const back = asked.findIndex((b, j) => j > i && b.key === a.key);
        if (back > 0) gaps.push(back - i);
      });
      return gaps.reduce((x, y) => x + y, 0) / gaps.length;
    };
    expect(firstReturn(true)).toBeGreaterThan(firstReturn(false) + 1);
  });

  it('heads for the key ideas, through what they build on', () => {
    // Twelve asides, and a key idea two steps up.
    const on = (id: string, idea: string, weight: string, needs?: string[]) =>
      cand({ ...mcq(id), _idea: idea, _weight: weight, ...(needs ? { _needs: needs } : {}) } as unknown as SessionItem);
    const cands = [
      ...Array.from({ length: 12 }, (_, i) => on(`aside${i}`, `aside${i}`, 'background')),
      on('base', 'base', 'background'),
      on('middle', 'middle', 'supporting', ['base']),
      on('key', 'key', 'key', ['middle']),
    ];
    const asked = run(cands, 6, () => true).map((a) => a.key);
    expect(asked).toContain('key');
    expect(asked.indexOf('base')).toBeLessThan(asked.indexOf('middle'));
    expect(asked.indexOf('middle')).toBeLessThan(asked.indexOf('key'));
  });

  it('takes a slow right answer as a shakier one than a quick one', () => {
    const timed = (key: string, secs: number, got = true): Asked => ({ key, got, unsure: false, secs });
    // A topic going middling: every other card missed, then two right, one of them slowly.
    const asked = [...Array.from({ length: 8 }, (_, i) => timed(`s1q${i}`, 10, i % 2 === 0)), timed('quick', 10), timed('slow', 40), ...[8, 9, 10, 11].map((i) => timed(`s1q${i}`, 10, i % 2 === 0))];
    // Long enough on other cards for both to have faded.
    asked.push(...Array.from({ length: 15 }, () => timed('elsewhere', 60)));
    const cands = [...fresh(12), cand(mcq('quick', 's1')), cand(mcq('slow', 's1'))];
    const order: string[] = [];
    for (let i = 0; i < 25; i++) {
      const next = pickNext(cands, asked, { now: NOW, rand: () => 0 })!.key;
      order.push(next);
      asked.push(timed(next, 10));
    }
    expect(order).toContain('slow');
    expect(order.indexOf('quick') === -1 || order.indexOf('slow') < order.indexOf('quick')).toBe(true);
  });

  it('starts from what Learn already found: a section missed there is asked about first', () => {
    const record = (got: boolean) => ({ got: got ? 1 : 0, missed: got ? 0 : 1, lastSeen: NOW - 2 * 3_600_000, stability: got ? 2 : 1, lastGot: got }) as ItemResult;
    const cands = scope.map((c, i) => (i % 30 < 8 ? { ...c, record: record(partOf(c.key) !== 'p3') } : c));
    expect(share(run(cands, 24, () => true), 'p3')).toBeGreaterThan(0.4);
  });

  it('reads the slides a card is from as numbers: 11 and "11, 13" share one', () => {
    const on = (id: string, page: string) => cand({ ...mcq(id), source_page: page } as unknown as SessionItem);
    const cands = [on('a', 'Lecture 16, slide 11'), on('b', 'Lecture 16, slides 11, 13'), on('c', 'Lecture 16, slides 10–12'), ...Array.from({ length: 8 }, (_, i) => on(`o${i}`, `Lecture 16, slide ${20 + i}`))];
    const asked: Asked[] = [ans('a')];
    for (let i = 0; i < 5; i++) asked.push(ans(pickNext(cands, asked, { now: NOW, rand: () => 0 })!.key));
    expect(asked.slice(1).some((a) => a.key === 'b' || a.key === 'c')).toBe(false);
  });
});

describe('turning a part up or down (the owner, 2026-12-22)', () => {
  const four = () => ['a', 'b', 'c', 'd'].flatMap((s) => fresh(40, s));
  const shareOfB = (tune: Tune) =>
    mean((seed) => {
      const asked = run(four(), 80, (_c, t) => t % 3 !== 0, { seed, tune: (_l, s) => (s === 'b' ? tune : 'normal') });
      return asked.filter((a) => a.key.startsWith('b')).length / asked.length;
    });

  it('asks a part turned up more, one turned down less but still some, and one that is off never', () => {
    const [off, less, normal, more] = (['off', 'less', 'normal', 'more'] as const).map((t) => shareOfB(t));
    expect(off).toBe(0);
    expect(less).toBeGreaterThan(0);
    // Its open misses still come back, so in this small scope it falls by a quarter; on a real lecture by two thirds (sim/FINDINGS.md).
    expect(less).toBeLessThan(normal * 0.8);
    expect(more).toBeGreaterThan(normal * 1.4);
    // Turned up, it leads; it does not become the whole quiz.
    expect(more).toBeLessThan(0.7);
  });

  it('changes nothing when every part is turned the same way, and keeps asking when all are off', () => {
    const keys = (t: Tune) => run(four(), 40, (_c, n) => n % 3 !== 0, { tune: () => t }).map((a) => a.key);
    expect(keys('more')).toEqual(keys('normal'));
    expect(keys('off')).toHaveLength(40);
  });

  it('turns whole lectures when the quiz is on several', () => {
    const of = (l: string) => fresh(30, 's1').map((c) => ({ ...c, key: `${l}${c.key}`, item: { ...c.item, id: `${l}${c.key}`, _courseId: l } as unknown as SessionItem }));
    const seen: (string | null)[] = [];
    const asked = run([...of('x'), ...of('y')], 20, () => true, { tune: (l, s) => (seen.push(s), l === 'x' ? 'off' : 'normal') });
    expect(asked.every((a) => a.key.startsWith('y'))).toBe(true);
    expect(seen.every((s) => s === null)).toBe(true);
  });
});

it('mixes kinds of card: flashcards, which cannot be guessed, do not crowd out multiple choice', () => {
  const cards = Array.from({ length: 40 }, (_, i) => cand({ id: `f${i}`, type: 'flashcard', front: `${i}?`, back: 'b', difficulty: 'medium', _sectionId: 's1' } as unknown as SessionItem));
  const share = mean((seed) => {
    const asked = run([...fresh(80), ...cards], 60, (_c, t) => t % 3 !== 0, { seed });
    return asked.filter((a) => a.key.startsWith('f')).length / asked.length;
  });
  expect(share).toBeGreaterThan(0.1);
  expect(share).toBeLessThan(0.6);
});

describe('what Learn left behind (the owner, 2026-12-22)', () => {
  const HOUR = 3_600_000;
  /** Right first time in Learn, or missed there and put right a few minutes later. */
  const right = (c: Candidate, hoursAgo = 2): Candidate => ({ ...c, record: { got: 1, missed: 0, lastSeen: NOW - hoursAgo * HOUR, lastGot: true, stability: 2 } as ItemResult });
  const putRight = (c: Candidate, hoursAgo = 2): Candidate => ({ ...c, record: { got: 1, missed: 1, lastSeen: NOW - hoursAgo * HOUR, missedAt: NOW - hoursAgo * HOUR - 300_000, lastGot: true, stability: 1 } as ItemResult });

  it('counts one missed then put right as to revisit from the start, not once hours have passed; one right first time as known', () => {
    const [a, b] = fresh(2);
    for (const hours of [0.2, 2, 5]) expect(coverage([right(a, hours), putRight(b, hours)], [], NOW)).toEqual({ new: 0, shaky: 1, solid: 1 });
    // Right once more is enough.
    expect(coverage([putRight(b)], [ans(b.key)], NOW).solid).toBe(1);
  });

  it('asks what was missed before what was right first time', () => {
    const cards = fresh(40);
    const asked = run([...cards.slice(0, 20).map((c) => right(c)), ...cards.slice(20).map((c) => putRight(c))], 15, () => true);
    const first = new Set(cards.slice(0, 20).map((c) => c.key));
    expect(asked.filter((a) => first.has(a.key)).length).toBeLessThanOrEqual(1);
  });

  it('does not take a topic as known because its misses were put right: its unseen cards still come up', () => {
    const cards = fresh(40);
    const scope = [...cards.slice(0, 20).map((c) => putRight(c)), ...cards.slice(20)];
    const unseen = new Set(cards.slice(20).map((c) => c.key));
    expect(mean((seed) => run(scope, 20, () => true, { seed }).filter((a) => unseen.has(a.key)).length / 20)).toBeGreaterThan(0.4);
  });

  it('says why each card is there', () => {
    const [c] = fresh(1);
    expect(reasonFor(c, [], NOW)).toBe('new');
    expect(reasonFor(right(c), [], NOW)).toBe('checking');
    expect(reasonFor(putRight(c), [], NOW)).toBe('put right');
    expect(reasonFor(right(c, 40), [], NOW)).toBe('fading');
    expect(reasonFor(c, [ans(c.key, false)], NOW)).toBe('missed');
    expect(reasonFor(c, [ans(c.key, true, true)], NOW)).toBe('unsure');
    expect(reasonFor(c, [ans(c.key, false), ans(c.key)], NOW)).toBe('put right');
  });
});
