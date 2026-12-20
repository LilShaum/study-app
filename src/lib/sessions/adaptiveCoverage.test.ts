import { describe, expect, it } from 'vitest';
import type { SessionItem } from './buildSessionItems';
import { pickNext, type Asked, type Candidate } from './adaptivePick';

/**
 * Coverage: does the adaptive quiz actually move through a lecture?
 * The owner, 2026-12-17: the quiz kept asking questions already got right,
 * "with coverage barely growing over about 200 questions". Every other test
 * of the engine checks one rule on a small pool; this one checks the whole
 * at the size of a real lecture, so a rule that starves new cards fails here
 * even when each rule passes on its own.
 */
const NOW = new Date('2026-12-20T10:00:00').getTime();
const DIFF = ['easy', 'medium', 'medium', 'hard'];

/** A lecture of `n` cards over 10 sections, two to four cards a slide, never studied. */
function lecture(n: number): Candidate[] {
  return Array.from({ length: n }, (_, i) => {
    const section = `s${Math.floor((i * 10) / n)}`;
    const item = {
      id: `q${i}`, type: 'mcq', question: `q${i}?`, options: ['a', 'b', 'c', 'd'], correct_index: 0,
      difficulty: DIFF[i % 4], _sectionId: section, source: { slides: [Math.floor(i / 3) + 1] },
    } as unknown as SessionItem;
    return { key: item.id, item, examAt: null };
  });
}

/** A student who knows a fixed share of the cards: the same card is always right or always wrong, until a miss is seen twice. */
function sit(cands: Candidate[], turns: number, knows: number): Asked[] {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const known = new Set(cands.filter((_, i) => ((i * 37) % 100) / 100 < knows).map((c) => c.key));
  const misses = new Map<string, number>();
  const asked: Asked[] = [];
  for (let t = 0; t < turns; t++) {
    const next = pickNext(cands, asked, { now: NOW, rand });
    if (!next) break;
    // A missed card is learned from its feedback after two misses.
    const got = known.has(next.key) || (misses.get(next.key) ?? 0) >= 2;
    if (!got) misses.set(next.key, (misses.get(next.key) ?? 0) + 1);
    asked.push({ key: next.key, got, unsure: false });
  }
  return asked;
}

const distinct = (asked: Asked[]) => new Set(asked.map((a) => a.key)).size;

// The floors sit just under what the engine reached on 2026-12-20 (129 and
// 74 new cards in 200 answers), after the fixes of PR 61: misses come back
// and right answers are rechecked once, by design, so not every answer can
// be new. A change that drops below them starves new cards; one that means
// to should move the floor with its reason.

describe('the adaptive quiz moves through a whole lecture', () => {
  it('a strong student keeps meeting new cards: 200 answers reach at least 120 of 300', () => {
    expect(distinct(sit(lecture(300), 200, 0.9))).toBeGreaterThanOrEqual(120);
  });

  it('a struggling student still keeps meeting new cards: 200 answers reach at least 65 of 300', () => {
    expect(distinct(sit(lecture(300), 200, 0.5))).toBeGreaterThanOrEqual(65);
  });

  it('given time, every card of the lecture is asked', () => {
    const cands = lecture(300);
    const seen = new Set(sit(cands, 900, 0.8).map((a) => a.key));
    expect(cands.filter((c) => !seen.has(c.key)).map((c) => c.key)).toEqual([]);
  });
});
