import type { ItemResult } from '@/store/progress';
import { isDueFor, reviewUrgency } from '../scheduling/memory';
import { answerPoints } from '../grading/answerPoints';
import { phaseOfItem } from './learnSteps';
import type { SessionItem } from './buildSessionItems';

/**
 * The adaptive quiz's engine (docs/proposals/zen.md, "2026-12-14: the
 * rebuild"). A quiz on any part of any lecture, studied or not: it never
 * teaches first, and the why and the passage come after each answer. After
 * every answer it picks the next question from where the student is now:
 *
 * - a miss comes back a few questions on, and again about ten later: it is
 *   put right only when got right twice, apart (successive relearning,
 *   Rawson & Dunlosky);
 * - a right answer marked unsure comes back once, later;
 * - about one question in four checks something already known, the most
 *   faded first, so it is not lost while the focus is elsewhere (one in
 *   three within a week of an exam);
 * - the rest are cards never asked, from anywhere in the chosen scope, a
 *   section's "apply it" questions held until an easier one on it was asked;
 * - with six misses still open, what is known is checked in place of new
 *   cards until some are put right (on a lecture never studied, what was
 *   got right earlier in the sitting);
 * - a card missed three times in a sitting waits for a later day.
 *
 * Picked one at a time rather than planned in windows: the master prompt's
 * batches came from a chat that had to write fifteen questions at once.
 * Here the plan can change after every answer, which is what adapting is
 * (ARTS, Mettler, Massey & Kellman: a priority re-scored after each answer,
 * with a minimum gap, beat fixed schedules).
 */

/** Other questions between a miss and its first re-test. */
export const MISS_GAP = 4;
/** Questions between a miss's first right re-test and its second. */
export const SECOND_GAP = 10;
/** Questions before an unsure right answer is asked again. */
const SHAKY_GAP = 8;
/** One question in this many checks what is already known. */
const CHECK_EVERY = 4;
const CHECK_EVERY_NEAR_EXAM = 3;
/**
 * With this many misses still open, no new cards while anything known can be
 * checked instead. Was 4: at 70% right on new cards that held back more than
 * half the new cards in a simulated 200-question cram (31 new against 81),
 * the "not moving through the content" the owner felt (2026-12-15).
 */
export const OPEN_MISS_BRAKE = 6;
/** A new card's weight when its idea was got right every time (twice or more), and when it has a miss. */
const IDEA_STRONG = 0.4;
const IDEA_WEAK = 1.5;
/** After a miss, at most this many of the ideas it builds on are asked about. */
const FOUNDATIONS_PER_MISS = 2;
/** A foundation got right, sure, within this many answers before the miss is not asked again. */
const FOUNDATION_SECURE = 10;
/** New cards wait until this many questions have passed since one from their slide. */
export const SLIDE_SPACING = 6;
/** A card missed this many times in one sitting is left for a later day, as in Learn (store/session AGAIN_MAX). */
const MISSES_PER_SITTING = 3;
/**
 * A card got right this sitting is checked again later, at gaps that grow
 * (expanding retrieval; the owner, 2026-12-15: rechecks "too linear …
 * should probably scale"): first after RECHECK_FIXED questions for a card
 * put right after a miss or an unsure answer, RECHECK_KNOWN for one right
 * first time; each later gap RECHECK_GROWTH times the last; at most
 * MAX_RECHECKS times a sitting (one since 2026-12-15, the owner: repeats of
 * what he got right were "slowing me down"). After that it is the memory model's, on a
 * later day: asking a card known three times over is the mud a cram has no
 * time for.
 */
/**
 * How the student is doing, from this sitting's answers: the last
 * RECENT_WINDOW overall, and each section's own once it has SECTION_MIN.
 * The owner, 2026-12-15: "someone on fire will move through content with
 * less frequent previous correct answers/topics retested whereas someone who
 * struggles more will have the quiz adapt to be showing them more of what they
 * should be focusing on". So accuracy stretches or shrinks the recheck gaps
 * (by the card's section), sets how often a check comes round, and weights
 * which section a new card is drawn from.
 */
const RECENT_WINDOW = 12;
const SECTION_MIN = 3;
/** Before any answer: neither on fire nor struggling. */
const NEUTRAL_ACCURACY = 0.7;
/** Recheck gaps times this: 0.5 at no right answers, about 1.2 at 70%, 2 at all right. */
const paceOf = (acc: number) => 0.5 + 1.5 * acc * acc;
const RECHECK_FIXED = 25;
const RECHECK_KNOWN = 25;
const RECHECK_GROWTH = 2.5;
const MAX_RECHECKS = 1;

/** A card the quiz may ask: its identity in the sitting, the card, and its record before the sitting. */
export interface Candidate {
  key: string;
  item: SessionItem;
  record?: ItemResult;
  /** The exam it counts toward, as a time, or null. */
  examAt: number | null;
}

/** A question already put this sitting, in order: its answer, or null while it is on screen. */
export interface Asked {
  key: string;
  got: boolean | null;
  unsure: boolean;
}

/** Where a card stands, as the bar shows it. */
export type Standing = 'new' | 'shaky' | 'solid';

type Open = { kind: 'miss'; streak: number; dueAt: number } | { kind: 'shaky'; dueAt: number };
/** Solid this sitting: when last got right (answer number), how many rechecks since, and whether it was ever wrong or unsure. */
type Settled = { kind: 'solid'; at: number; rechecks: number; fixed: boolean } | { kind: 'missed' };
export type SittingMark = Open | Settled;

/**
 * Whether a miss can be asked again minutes later. A problem's whole
 * solution was just shown, and a written answer of several points would be
 * a list memorised on the spot (as Learn's re-ask, store/session requeue):
 * those wait for a later day.
 */
function retestable(item: SessionItem): boolean {
  if (item.type === 'problem') return false;
  if (item.type === 'flashcard' && (answerPoints(item)?.points.length ?? 0) >= 2) return false;
  return true;
}

/** What this sitting has made of each card it asked, from its answers in order. */
function sittingMarks(asked: readonly Asked[], byKey: ReadonlyMap<string, Candidate>): Map<string, SittingMark> {
  const marks = new Map<string, SittingMark>();
  const missCount = new Map<string, number>();
  let n = 0;
  for (const a of asked) {
    if (a.got == null) continue;
    n++;
    const was = marks.get(a.key);
    const item = byKey.get(a.key)?.item;
    if (!a.got) {
      const misses = (missCount.get(a.key) ?? 0) + 1;
      missCount.set(a.key, misses);
      // Hammering one card more than this in a sitting teaches nothing more:
      // it waits for a later day (Review), and stays shaky on the bar.
      const park = (item && !retestable(item)) || misses >= MISSES_PER_SITTING;
      marks.set(a.key, park ? { kind: 'missed' } : { kind: 'miss', streak: 0, dueAt: n + MISS_GAP });
    } else if (was?.kind === 'miss') {
      marks.set(a.key, was.streak >= 1 ? { kind: 'solid', at: n, rechecks: 0, fixed: true } : { kind: 'miss', streak: 1, dueAt: n + SECOND_GAP });
    } else if (a.unsure && was?.kind !== 'shaky') {
      marks.set(a.key, { kind: 'shaky', dueAt: n + SHAKY_GAP });
    } else if (was?.kind === 'solid') {
      // A recheck passed: the next one waits longer.
      marks.set(a.key, { ...was, at: n, rechecks: was.rechecks + 1 });
    } else {
      // Right and sure: solid. Fixed if it was shaky here, or a standing mistake from before.
      const record = byKey.get(a.key)?.record;
      // Unsure, then right when it came back: right twice already, so no
      // more this sitting (the owner, 2026-12-15: repeats of what he got
      // right were "slowing me down").
      marks.set(a.key, { kind: 'solid', at: n, rechecks: was?.kind === 'shaky' ? 1 : 0, fixed: was?.kind === 'shaky' || isMissed(record) });
    }
  }
  return marks;
}

/** Its latest answer was wrong (as store/progress isMissed, kept here so the engine needs no store). */
function isMissed(r: ItemResult | undefined): boolean {
  if (!r || r.got + r.missed === 0) return false;
  return r.lastGot != null ? !r.lastGot : r.missed > r.got;
}

const answeredBefore = (c: Candidate) => !!c.record && c.record.got + c.record.missed > 0;

/** Where a card stands now: this sitting's mark if it has one, else its record. */
function standing(c: Candidate, mark: SittingMark | undefined, now: number): Standing {
  if (mark) return mark.kind === 'solid' ? 'solid' : 'shaky';
  if (!answeredBefore(c)) return 'new';
  if (isMissed(c.record) || isDueFor(c.record, now, c.examAt)) return 'shaky';
  return 'solid';
}

/** How the chosen scope stands: cards not asked yet, shaky (missed, unsure or fading) and solid. */
export function coverage(cands: readonly Candidate[], asked: readonly Asked[], now: number): Record<Standing, number> {
  const byKey = new Map(cands.map((c) => [c.key, c]));
  const marks = sittingMarks(asked, byKey);
  const out: Record<Standing, number> = { new: 0, shaky: 0, solid: 0 };
  for (const c of cands) out[standing(c, marks.get(c.key), now)]++;
  return out;
}

/**
 * The next question, or null when the scope holds nothing to ask. `rand`
 * is injectable so tests can pin it.
 */
export function pickNext(
  cands: readonly Candidate[],
  asked: readonly Asked[],
  { now, examSoon = false, rand = Math.random }: { now: number; examSoon?: boolean; rand?: () => number },
): Candidate | null {
  if (!cands.length) return null;
  const byKey = new Map(cands.map((c) => [c.key, c]));
  const marks = sittingMarks(asked, byKey);
  const n = asked.filter((a) => a.got != null).length;
  // Never the card just asked, nor the one before it: with nothing between,
  // a re-ask is only the answer just seen, clicked again.
  const recent = new Set(asked.slice(-2).map((a) => a.key));
  const fresh = (c: Candidate) => !recent.has(c.key);

  // How the student is doing, overall and by section.
  const answers = asked.filter((a) => a.got != null);
  const recentAns = answers.slice(-RECENT_WINDOW);
  const overall = recentAns.length ? recentAns.filter((a) => a.got).length / recentAns.length : NEUTRAL_ACCURACY;
  const bySection = new Map<string, { got: number; all: number }>();
  for (const a of answers) {
    const c = byKey.get(a.key);
    if (!c) continue;
    const k = sectionOf(c);
    const e = bySection.get(k) ?? { got: 0, all: 0 };
    e.all++;
    if (a.got) e.got++;
    bySection.set(k, e);
  }
  const accOf = (c: Candidate) => {
    const e = bySection.get(sectionOf(c));
    return e && e.all >= SECTION_MIN ? e.got / e.all : overall;
  };

  // 1. A miss or an unsure answer whose time has come: misses first, the longest waiting first.
  const open = cands
    .map((c) => ({ c, m: marks.get(c.key) }))
    .filter((e): e is { c: Candidate; m: Open } => !!e.m && (e.m.kind === 'miss' || e.m.kind === 'shaky'));
  const ready = open
    .filter((e) => e.m.dueAt <= n && fresh(e.c))
    .sort((a, b) => (a.m.kind === b.m.kind ? 0 : a.m.kind === 'miss' ? -1 : 1) || a.m.dueAt - b.m.dueAt);
  if (ready.length) return ready[0].c;

  // 1b. Missed an idea that builds on others: a question on what it builds on,
  // in the gap before the miss comes back, so a gap underneath is found and
  // the re-ask meets the idea on firm ground.
  const under = foundationFor(cands, asked, marks, fresh);
  if (under) return under;

  // Fresh too: a skipped card has no mark, and must not come straight back.
  const unasked = cands.filter((c) => !marks.has(c.key) && fresh(c));
  const newOnes = unasked.filter((c) => !answeredBefore(c));
  // 2. A check on what is known, only where one is worth it: a standing
  // mistake from before; a card put right this sitting whose growing gap has
  // passed; what the memory model says is fading (by the exam, if one is
  // set); a card right first time whose gap has passed. Never one held well
  // and not due: asking it again is time not spent on what is shaky.
  const recheckDue = (c: Candidate, fixed: boolean) => {
    const m = marks.get(c.key);
    // A miss put right has already been got right twice, the last time
    // SECOND_GAP on: one more check this sitting, and never sooner than that
    // gap grown (the owner, 2026-12-15: a card missed once then right every
    // time came back four times, "too soon"; with a weak section the pace
    // had shrunk its first recheck below the gap before it).
    if (m?.kind !== 'solid' || m.fixed !== fixed || m.rechecks >= MAX_RECHECKS || !fresh(c)) return null;
    const paced = (fixed ? RECHECK_FIXED : RECHECK_KNOWN) * RECHECK_GROWTH ** m.rechecks * paceOf(accOf(c));
    // Never sooner than 25 questions on, however the section is going: a
    // card got right is not what a struggling student needs more of.
    const gap = Math.max(paced, fixed ? SECOND_GAP * RECHECK_GROWTH : RECHECK_KNOWN);
    const over = n - m.at - gap;
    return over >= 0 ? over : null;
  };
  const rechecks = (fixed: boolean) =>
    cands
      .map((c) => ({ c, over: recheckDue(c, fixed) }))
      .filter((e): e is { c: Candidate; over: number } => e.over != null)
      .sort((a, b) => b.over - a.over)
      .map((e) => e.c);
  const before = unasked.filter(answeredBefore);
  const checks = [
    ...before.filter((c) => isMissed(c.record)),
    ...rechecks(true),
    ...before
      .filter((c) => !isMissed(c.record) && isDueFor(c.record, now, c.examAt))
      .sort((a, b) => reviewUrgency(a.record, now, a.examAt) - reviewUrgency(b.record, now, b.examAt)),
    ...rechecks(false),
  ];
  // On fire, checks come round less often (one in six); struggling, more
  // (one in three); an exam within a week takes one off.
  const every = Math.max(2, (overall >= 0.85 ? 6 : overall < 0.6 ? 3 : CHECK_EVERY) - (examSoon ? CHECK_EVERY - CHECK_EVERY_NEAR_EXAM : 0));
  const openMisses = open.filter((e) => e.m.kind === 'miss').length;
  const checkTurn = n % every === every - 1;
  if ((checkTurn || openMisses >= OPEN_MISS_BRAKE || !newOnes.length) && checks.length) return checks[0];

  // 3. A card never asked. A section's apply-it questions wait until some
  // question on that section has been asked (here or before), so the first
  // one met on an idea is not its hardest.
  // With the brake on and nothing known to check, a new card rather than a
  // miss asked again before its time.
  if (newOnes.length) {
    // By idea: the lecture's own plan, or Learn's step for a lecture without
    // one (buildSessionItems withTeachingOrder); the section when neither is known.
    const met = cands.filter((c) => marks.has(c.key) || answeredBefore(c));
    const touched = new Set(met.map(ideaKeyOf));
    // An idea's apply-it questions wait for an easier one on it, where it has one.
    const easier = new Set(newOnes.filter((c) => phaseOfItem(c.item) !== 'apply').map(ideaKeyOf));
    const easyFirst = newOnes.filter((c) => phaseOfItem(c.item) !== 'apply' || touched.has(ideaKeyOf(c)) || !easier.has(ideaKeyOf(c)));
    // And what an idea builds on is asked before it, where the lecture says
    // (an idea's builds_on): the quiz still ranges over the whole lecture, but
    // a card is not the student's first meeting with the idea under it.
    const present = new Set(cands.map(ideaKeyOf));
    const ready = easyFirst.filter((c) => (c.item._needs ?? []).every((n) => touched.has(ideaKey(c, n)) || !present.has(ideaKey(c, n))));
    // Not from a slide just asked about: a dense slide's cards are often
    // versions of one another, and back to back they are the answer just
    // seen, asked again (the owner, 2026-12-17: it "bunches near-duplicate
    // items from the same slide together"; Digestion has 117 of 140
    // questions sharing a slide). Spaced, the second is real recall.
    const nearSlides = new Set(
      asked
        .slice(-SLIDE_SPACING)
        .map((a) => slideOf(byKey.get(a.key)))
        .filter((x): x is string => !!x),
    );
    const spaced = (list: Candidate[]) => list.filter((c) => !nearSlides.has(slideOf(c) ?? ''));
    const from = [spaced(ready), ready, spaced(easyFirst), easyFirst, spaced(newOnes), newOnes].find((l) => l.length)!;
    // How each idea stands, from this sitting and before: got right every
    // time (twice or more), or missed at least once.
    const byIdea = new Map<string, { got: number; missed: number }>();
    for (const c of met) {
      const m = marks.get(c.key);
      const right = m ? m.kind === 'solid' : !isMissed(c.record);
      const e = byIdea.get(ideaKeyOf(c)) ?? { got: 0, missed: 0 };
      if (right) e.got++;
      else e.missed++;
      byIdea.set(ideaKeyOf(c), e);
    }
    // Weighted toward the sections going worst: a section at 40% draws about
    // twice as often as an untried one, one at 100% a little less. Then by
    // idea (the owner, 2026-12-14: strong on a topic, its unseen cards that
    // add nothing new need not rush in): an idea got right every time draws
    // less, one with a miss more.
    const weight = (c: Candidate) => {
      const e = bySection.get(sectionOf(c));
      const section = e && e.all >= SECTION_MIN ? 0.6 + 2 * (1 - e.got / e.all) : 1;
      const i = byIdea.get(ideaKeyOf(c));
      const idea = !i ? 1 : i.missed > 0 ? IDEA_WEAK : i.got >= 2 ? IDEA_STRONG : 1;
      return section * idea;
    };
    const total = from.reduce((t, c) => t + weight(c), 0);
    let r = rand() * total;
    for (const c of from) {
      r -= weight(c);
      if (r < 0) return c;
    }
    return from[from.length - 1];
  }

  // 4. Nothing else: the open miss due soonest, early; then the card asked
  // longest ago, so the questions keep coming.
  const soonest = open.filter((e) => fresh(e.c)).sort((a, b) => a.m.dueAt - b.m.dueAt)[0];
  if (soonest) return soonest.c;
  const lastAsked = new Map<string, number>();
  asked.forEach((x, i) => lastAsked.set(x.key, i));
  // A card parked after three misses waits for a later day, unless it is all there is.
  const notParked = cands.filter((c) => fresh(c) && marks.get(c.key)?.kind !== 'missed');
  const oldest = (notParked.length ? notParked : cands.filter(fresh)).sort((a, b) => (lastAsked.get(a.key) ?? -1) - (lastAsked.get(b.key) ?? -1))[0];
  const last = asked.at(-1)?.key;
  return oldest ?? cands.find((c) => c.key !== last) ?? cands[0];
}

/**
 * After a miss on an idea that builds on others (its plan's builds_on), one
 * question on each of those, in the gap before the miss comes back: a miss
 * on what rests on a foundation is often a gap in the foundation, and asking
 * it again on its own only tests the top. Not one got right sure in the last
 * FOUNDATION_SECURE answers before the miss (that ground was firm), nor one
 * asked since the miss (brought back already). A card met before first, then
 * an easier one, then the idea's core (its earliest in the teaching order).
 */
function foundationFor(
  cands: readonly Candidate[],
  asked: readonly Asked[],
  marks: ReadonlyMap<string, SittingMark>,
  fresh: (c: Candidate) => boolean,
): Candidate | null {
  const byKey = new Map(cands.map((c) => [c.key, c]));
  const byIdea = new Map<string, Candidate[]>();
  for (const c of cands) {
    const k = ideaKeyOf(c);
    byIdea.set(k, [...(byIdea.get(k) ?? []), c]);
  }
  const answered = asked.map((a, at) => ({ ...a, at })).filter((a) => a.got != null);
  // The misses whose re-ask has not come yet, latest first.
  for (const miss of answered.slice(-MISS_GAP).reverse()) {
    if (miss.got) continue;
    const c = byKey.get(miss.key);
    for (const need of (c?.item._needs ?? []).slice(0, FOUNDATIONS_PER_MISS)) {
      const idea = ideaKey(c!, need);
      const on = byIdea.get(idea);
      if (!on?.length) continue;
      const keys = new Set(on.map((x) => x.key));
      if (asked.slice(miss.at + 1).some((a) => keys.has(a.key))) continue;
      const firm = answered.filter((a) => a.at < miss.at).slice(-FOUNDATION_SECURE).some((a) => a.got && !a.unsure && keys.has(a.key));
      if (firm) continue;
      const usable = on.filter((x) => fresh(x) && marks.get(x.key)?.kind !== 'missed');
      const score = (x: Candidate) =>
        (marks.has(x.key) ? 4 : 0) + (answeredBefore(x) ? 0 : 2) + (phaseOfItem(x.item) === 'apply' ? 1 : 0);
      const pick = usable.sort((a, b) => score(a) - score(b) || (a.item._rank ?? Infinity) - (b.item._rank ?? Infinity))[0];
      if (pick) return pick;
    }
  }
  return null;
}

/** The slide a card is from, within its lecture, or null when the file does not say. */
function slideOf(c: Candidate | undefined): string | null {
  const p = c && 'source_page' in c.item && typeof c.item.source_page === 'string' ? c.item.source_page.trim() : '';
  return c && p ? `${c.item._courseId ?? ''}\u0000${p}` : null;
}

/** The idea a card serves, within its lecture (buildSessionItems withTeachingOrder), or its section. */
function ideaKeyOf(c: Candidate): string {
  return ideaKey(c, c.item._idea ?? `section:${c.item._sectionId}`);
}

function ideaKey(c: Candidate, idea: string): string {
  return `${c.item._courseId ?? ''}\u0000${idea}`;
}

function sectionOf(c: Candidate): string {
  return `${c.item._courseId ?? ''}\u0000${c.item._sectionId}`;
}
