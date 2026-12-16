/**
 * How well an item is remembered right now, and how that changes with each
 * answer.
 *
 * The model is the simplest one that captures what docs/evidence.md supports:
 * memory for an item fades with time, a successful retrieval makes it fade
 * more slowly, and the right time to review depends on how well that ITEM is
 * held — not on a fixed ladder of intervals (see the expanding-interval
 * entry there: an expanding schedule helped only when the earlier learning
 * was weak, which is exactly what a per-item estimate adapts to).
 *
 *   R(t) = exp(−t / S)
 *
 * R is the chance of recalling the item t days after it was last answered; S
 * is its stability, in days — how long until R falls to about 37%. Each
 * answer updates S.
 *
 * The exponential shape and every constant below are MODELLING CHOICES, not
 * findings. Nothing in the evidence file fixes them, and they are grouped
 * here so they can be tuned against real use rather than defended as
 * science.
 */

import type { ItemResult } from '@/store/progress';

const DAY_MS = 86_400_000;

/*
 * These two were first set at one day and about five hours, and a simulated
 * student showed what that did (the whole real course, a section learned a
 * day, every review done, exam on day 21): a missed item dropped to five
 * hours, was forgotten again by the next day's sitting, missed again, and
 * stayed there — reviews climbed past 400 a day and on the exam morning the
 * average item stood at 27%. The mistake was treating a miss as if nothing
 * had been learned. After a miss the app shows the right answer, and that is
 * a fresh encoding: so a miss, like a first wrong attempt, leaves an item
 * about as strong as learning it the first time. With that, the same student
 * peaked at 264 reviews a day, falling towards the exam, and averaged 85%
 * on the morning of it.
 */
/** Stability after a first attempt that was right. */
const FIRST_RIGHT_DAYS = 2;
/** …after one that was wrong, and the floor after any miss: the answer has just been shown. */
const FLOOR_DAYS = 1;
/**
 * How much a right answer can grow stability. The growth is scaled by how
 * much had been forgotten, 1 − R: recalling something you still knew cold
 * adds almost nothing, recalling it just before it slipped adds the most.
 * That is the study-phase-retrieval reading of the spacing studies, and it is
 * what makes cramming the same item five times in a row worth one answer.
 */
const GROWTH = 4;
/** What a miss keeps of the stability it had. */
const LAPSE_KEEPS = 0.5;
/** No item's stability passes this: a year is past any course's exam. */
const CEILING_DAYS = 365;

/** An item is due for review once its recall chance falls below this. */
export const DUE_BELOW = 0.75;

const clamp = (s: number) => Math.min(CEILING_DAYS, Math.max(FLOOR_DAYS, s));

/**
 * How much slower (above 1) or faster (below 1) this student forgets than
 * the model assumes, applied to every stability when reading recall. 1 until
 * there are enough of the student's own answers to fit it (lib/scheduling/personalScale).
 */
let personalScale = 1;
export function setPersonalScale(scale: number): void {
  personalScale = scale;
}
/** The scale in effect (lib/scheduling/personalScale), logged with each answer so a later fit can undo it. */
export function getPersonalScale(): number {
  return personalScale;
}

/**
 * The item's stability, in days, or null if it has never been answered.
 *
 * Records written before this model existed carry only counts. Those get a
 * stability from the counts — one that doubles with each net right answer —
 * so a course studied last month does not wake up looking untouched, nor
 * looking perfectly remembered.
 */
export function stabilityOf(r: ItemResult | undefined): number | null {
  if (!r || r.lastSeen == null || r.got + r.missed === 0) return null;
  if (r.stability != null) return r.stability;
  const net = r.got - r.missed;
  return net > 0 ? clamp(FIRST_RIGHT_DAYS * 2 ** (net - 1)) : FLOOR_DAYS;
}

/** Recall chance at time `at` (ms), or null if the item has never been answered. */
export function retrievability(r: ItemResult | undefined, at: number): number | null {
  const s = stabilityOf(r);
  if (s == null) return null;
  const days = Math.max(0, (at - r!.lastSeen!) / DAY_MS);
  return Math.exp(-days / (s * personalScale));
}

/**
 * How well a right answer was known, when the student says so: a flip
 * card's Hard or Got it (docs/proposals/practice.md). Every other right
 * answer is 'good'. 'easy' is modelled for the simulator only: it gave a
 * student who grades well nothing and cost one who grades kindly, so no
 * card offers it (sim/FINDINGS.md, 2026-11-03).
 */
export type Grade = 'hard' | 'good' | 'easy' | 'firm';
/**
 * What each grade does to the growth of a right answer, and to a first
 * right answer's stability. The shape of FSRS's hard penalty and easy bonus,
 * milder than its defaults (a first Easy there is five times a Good): there
 * is no fit to this app's students yet. Modelling choices, like the rest.
 */
const GRADE_GROWTH: Record<Grade, number> = { hard: 0.5, good: 1, easy: 2, firm: 1 };
const GRADE_FIRST: Record<Grade, number> = { hard: FLOOR_DAYS, good: FIRST_RIGHT_DAYS, easy: 2 * FIRST_RIGHT_DAYS, firm: FIRST_RIGHT_DAYS };

/**
 * Stability after answering, from the stability before and when it was last
 * answered. `before` of null means this is the first attempt. `grade` is
 * how well a right answer was known, when the student said.
 */
export function nextStability(
  before: { stability: number; lastSeen: number } | null,
  got: boolean,
  at: number,
  grade: Grade = 'good',
): number {
  if (!before) return got ? GRADE_FIRST[grade] : FLOOR_DAYS;
  // 'firm': a miss answered as sure, back to the floor rather than halved.
  // Simulator only: across the suite it cost a point, every default miss
  // counting as sure (sim/FINDINGS.md, 2026-11-03).
  if (!got) return grade === 'firm' ? FLOOR_DAYS : clamp(before.stability * LAPSE_KEEPS);
  const days = Math.max(0, (at - before.lastSeen) / DAY_MS);
  const R = Math.exp(-days / (before.stability * personalScale));
  return clamp(before.stability * (1 + GROWTH * GRADE_GROWTH[grade] * (1 - R)));
}

/** The pre-answer state nextStability needs, read from a stored record. */
export function memoryBefore(r: ItemResult | undefined): { stability: number; lastSeen: number } | null {
  const stability = stabilityOf(r);
  return stability == null ? null : { stability, lastSeen: r!.lastSeen! };
}

/**
 * The moment an exam date stands for: 9am local on that day. A bare
 * "2026-11-12" parsed as a Date is midnight UTC, which west of Greenwich is
 * the evening BEFORE the exam.
 */
export function examTime(date: string | undefined): number | null {
  const m = date?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 9).getTime();
}

/**
 * How strongly an item should be held on the exam day. Higher than the
 * everyday threshold: between exams, letting an item fade to DUE_BELOW before
 * reviewing it is what makes the review worth most; on the day, it has to be
 * there.
 */
const EXAM_TARGET = 0.9;
/**
 * Slack before the last useful moment. Study happens in sittings, not at the
 * minute the model names, so an exam review comes up a day early rather than
 * at 11pm the night before.
 */
const SITTING_MARGIN_DAYS = 1;

/**
 * Whether a studied item should be reviewed now.
 *
 * Without an exam, that is simply "has faded below the threshold". With one
 * there is a second case, and it is the reason to ask for the date: an item
 * that would arrive at the exam below EXAM_TARGET gets a review timed so that
 * it arrives above it — as LATE as that allows, because the later the review
 * the stronger the item on the day. That is the retention interval steering
 * the gap (Cepeda 2006, docs/evidence.md) without inventing a ratio for how.
 *
 * (The obvious version — "due if its next review would fall after the exam"
 * — never fires: an item not yet due is by definition still above the
 * threshold, so it is above it on the exam day too.)
 *
 * That exam review happens once. The window is a stretch of time, and an
 * item answered inside it is still inside it a minute later — with the
 * sitting's slack it rarely projects above the target even then — so
 * without this an item came straight back as due after the very review the
 * rule asked for, and in the last day or two before an exam Review never
 * emptied. Once answered in the window, only fading brings it back.
 */
export function isDueFor(r: ItemResult | undefined, now: number, examAt: number | null): boolean {
  const s = stabilityOf(r);
  if (s == null) return false;
  if (retrievability(r, now)! < DUE_BELOW) return true;
  if (catchUpDue(r, now)) return true;
  const latest = examReviewFrom(r, s * personalScale, now, examAt);
  return latest != null && now >= latest;
}

/**
 * A miss is worth one more look a few hours later the same day: the
 * simulator found a five-minute second sitting on the day's misses worth
 * several points on the exam under both students, and nothing when the
 * same cards were re-asked minutes later at the end of the first sitting
 * (sim/FINDINGS.md, 2026-10-02). After a miss the model's floor puts the
 * card due only about seven hours on, so a student back in the evening
 * often found nothing waiting; this brings it forward to CATCH_UP_HOURS.
 */
export const CATCH_UP_HOURS = 3;

/**
 * The catch-up after a retry graded Hard: half as long. Hard and Got it both
 * said "in 3 hours" on a card missed earlier in the sitting, so Hard meant
 * nothing there (the owner, 2026-12-16: "Hard should come back sooner").
 */
export const CATCH_UP_HARD_HOURS = 1.5;

/** How long after this record's latest answer its catch-up falls. */
export function catchUpHours(r: ItemResult | undefined): number {
  return r?.lastHard ? CATCH_UP_HARD_HOURS : CATCH_UP_HOURS;
}

/**
 * A sitting, for telling a retry from a later look: answers within this of
 * the miss are the same sitting.
 */
const SITTING_MS = 3_600_000;

/**
 * Missed in its latest sitting: the last answer was wrong, or it was wrong
 * and then put right by a retry within the hour. The retry helps for now,
 * but it is not the later look the catch-up is for, and it used to take the
 * card out of it (the owner, cramming before a midterm, 2026-10-12).
 */
export function missedThisSitting(r: ItemResult | undefined): boolean {
  if (!r || r.lastSeen == null) return false;
  if (r.lastGot === false) return true;
  return r.missedAt != null && r.lastSeen - r.missedAt < SITTING_MS;
}

export function catchUpDue(r: ItemResult | undefined, now: number): boolean {
  if (!missedThisSitting(r)) return false;
  return now - r!.lastSeen! >= catchUpHours(r) * 3_600_000;
}

/**
 * When the exam review window opens for a studied item — the latest moment
 * a review still leaves it at EXAM_TARGET on the day, less the sitting's
 * slack — or null when there is no exam to time it by, the item will be
 * strong enough on the day anyway, or it has already been answered inside
 * the window.
 */
function examReviewFrom(r: ItemResult | undefined, s: number, now: number, examAt: number | null): number | null {
  if (examAt == null || examAt <= now) return null;
  if (retrievability(r, examAt)! >= EXAM_TARGET) return null;
  // After a review at time x, recall on the day is at least exp(−(exam − x)/s),
  // so the review must fall within s·ln(1/target) of the exam.
  const latest = examAt - (-Math.log(EXAM_TARGET) * s + SITTING_MARGIN_DAYS) * DAY_MS;
  return r!.lastSeen! >= latest ? null : latest;
}

/**
 * Review order: lowest recall first — as of the exam when there is one, since
 * that is the day it has to be there, and as of now when there is not.
 */
export function reviewUrgency(r: ItemResult | undefined, now: number, examAt: number | null): number {
  const at = examAt != null && examAt > now ? examAt : now;
  return retrievability(r, at) ?? 1;
}

/**
 * When a studied item next comes due — the moment isDueFor turns true, if
 * nothing is answered before then. Null for an item never answered.
 */
export function nextDueAt(r: ItemResult | undefined, now: number, examAt: number | null): number | null {
  const s = stabilityOf(r);
  if (s == null) return null;
  let normal = r!.lastSeen! + -Math.log(DUE_BELOW) * s * personalScale * DAY_MS;
  if (missedThisSitting(r)) normal = Math.min(normal, r!.lastSeen! + catchUpHours(r) * 3_600_000);
  const latest = examReviewFrom(r, s * personalScale, now, examAt);
  return latest == null ? normal : Math.min(normal, latest);
}

/**
 * "in 7 hours", "in 3 days", "in 2 weeks": how long from now, as Anki shows
 * under its buttons. Under a flip card's grades, where "later today" would
 * name Got it, Hard and Missed it alike on a first answer (14, 7 and a few
 * hours).
 */
export function inWords(ms: number): string {
  const hours = ms / 3_600_000;
  if (hours < 1.5) return 'within the hour';
  if (hours < 20) return `in ${Math.round(hours)} hours`;
  const days = Math.max(1, Math.round(hours / 24));
  if (days === 1) return 'in a day';
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}

/**
 * "later today", "tomorrow", "on Thursday", "on 12 Nov" — when, in the words
 * a person plans with. Days are calendar days, not 24-hour spans: something
 * due at 9am after a 10pm session is tomorrow, not "in 11 hours".
 */
export function whenLabel(at: number, now: number): string {
  const day = (t: number) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const days = Math.round((day(at) - day(now)) / DAY_MS);
  if (days <= 0) return 'later today';
  if (days === 1) return 'tomorrow';
  const d = new Date(at);
  if (days < 7) return `on ${d.toLocaleDateString(undefined, { weekday: 'long' })}`;
  return `on ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}
