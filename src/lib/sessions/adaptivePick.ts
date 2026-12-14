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
 * - with four misses still open, what is known is checked in place of new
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
export const SHAKY_GAP = 8;
/** One question in this many checks what is already known. */
export const CHECK_EVERY = 4;
export const CHECK_EVERY_NEAR_EXAM = 3;
/** With this many misses still open, no new cards while anything known can be checked instead. */
export const OPEN_MISS_BRAKE = 4;
/** A card missed this many times in one sitting is left for a later day, as in Learn (store/session AGAIN_MAX). */
export const MISSES_PER_SITTING = 3;
/** A card got right this sitting can be checked again this many questions later. */
export const RECHECK_AFTER = 12;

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
type Settled = { kind: 'solid' } | { kind: 'missed' };
export type SittingMark = Open | Settled;

/**
 * Whether a miss can be asked again minutes later. A problem's whole
 * solution was just shown, and a written answer of several points would be
 * a list memorised on the spot (as Learn's re-ask, store/session requeue):
 * those wait for a later day.
 */
export function retestable(item: SessionItem): boolean {
  if (item.type === 'problem') return false;
  if (item.type === 'flashcard' && (answerPoints(item)?.points.length ?? 0) >= 2) return false;
  return true;
}

/** What this sitting has made of each card it asked, from its answers in order. */
export function sittingMarks(asked: readonly Asked[], byKey: ReadonlyMap<string, Candidate>): Map<string, SittingMark> {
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
      marks.set(a.key, was.streak >= 1 ? { kind: 'solid' } : { kind: 'miss', streak: 1, dueAt: n + SECOND_GAP });
    } else {
      // Right: solid, unless marked unsure (again, for one already shaky).
      marks.set(a.key, a.unsure ? { kind: 'shaky', dueAt: n + SHAKY_GAP } : { kind: 'solid' });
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
export function standing(c: Candidate, mark: SittingMark | undefined, now: number): Standing {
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

  // 1. A miss or an unsure answer whose time has come: misses first, the longest waiting first.
  const open = cands
    .map((c) => ({ c, m: marks.get(c.key) }))
    .filter((e): e is { c: Candidate; m: Open } => !!e.m && (e.m.kind === 'miss' || e.m.kind === 'shaky'));
  const ready = open
    .filter((e) => e.m.dueAt <= n && fresh(e.c))
    .sort((a, b) => (a.m.kind === b.m.kind ? 0 : a.m.kind === 'miss' ? -1 : 1) || a.m.dueAt - b.m.dueAt);
  if (ready.length) return ready[0].c;

  const unasked = cands.filter((c) => !marks.has(c.key));
  const newOnes = unasked.filter((c) => !answeredBefore(c));
  // 2. A check on what was learned before: an old mistake first, then what
  // is due, then whatever is held least well; never one already asked today
  // in this sitting.
  // After those, a card got right earlier in this sitting, long enough ago
  // that answering it again is recall, not the echo of the last time: on a
  // lecture never studied before, these are the only things known.
  const lastAsked = new Map<string, number>();
  asked.forEach((a, i) => lastAsked.set(a.key, i));
  const checks = [
    ...unasked
      .filter(answeredBefore)
      .map((c) => ({ c, mistake: isMissed(c.record), u: reviewUrgency(c.record, now, c.examAt) }))
      .sort((a, b) => (a.mistake === b.mistake ? 0 : a.mistake ? -1 : 1) || a.u - b.u)
      .map((e) => e.c),
    ...cands
      .filter((c) => marks.get(c.key)?.kind === 'solid' && asked.length - 1 - (lastAsked.get(c.key) ?? 0) >= RECHECK_AFTER)
      .sort((a, b) => (lastAsked.get(a.key) ?? 0) - (lastAsked.get(b.key) ?? 0)),
  ];
  const every = examSoon ? CHECK_EVERY_NEAR_EXAM : CHECK_EVERY;
  const openMisses = open.filter((e) => e.m.kind === 'miss').length;
  const checkTurn = n % every === every - 1;
  if ((checkTurn || openMisses >= OPEN_MISS_BRAKE || !newOnes.length) && checks.length) return checks[0];

  // 3. A card never asked. A section's apply-it questions wait until some
  // question on that section has been asked (here or before), so the first
  // one met on an idea is not its hardest.
  // With the brake on and nothing known to check, a new card rather than a
  // miss asked again before its time.
  if (newOnes.length) {
    const touched = new Set(cands.filter((c) => marks.has(c.key) || answeredBefore(c)).map((c) => sectionOf(c)));
    const easyFirst = newOnes.filter((c) => phaseOfItem(c.item) !== 'apply' || touched.has(sectionOf(c)));
    const from = easyFirst.length ? easyFirst : newOnes;
    return from[Math.floor(rand() * from.length)];
  }

  // 4. Nothing else: the open miss due soonest, early; then the card asked
  // longest ago, so the questions keep coming.
  const soonest = open.filter((e) => fresh(e.c)).sort((a, b) => a.m.dueAt - b.m.dueAt)[0];
  if (soonest) return soonest.c;
  const oldest = cands.filter(fresh).sort((a, b) => (lastAsked.get(a.key) ?? -1) - (lastAsked.get(b.key) ?? -1))[0];
  return oldest ?? cands[0];
}

function sectionOf(c: Candidate): string {
  return `${c.item._courseId ?? ''}\u0000${c.item._sectionId}`;
}
