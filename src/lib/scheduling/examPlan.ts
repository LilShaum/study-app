import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import type { Coverage } from '../progress/classExams';
import { scoredEntries } from '../progress/scored';
import { sortedSections } from '../lecture/sortedSections';
import { DUE_BELOW, getPersonalScale, nextStability, stabilityOf } from './memory';
import { cardSeconds, REVIEW_SECONDS } from './today';
import { AGAIN_KEY, AGAIN_SHARE } from '@/store/studyLog';

/**
 * What the whole run to an exam costs, and what a daily time reaches
 * (grading report rework 1, docs/proposals/grade-2026-11-16.md).
 *
 * Today plans one day of one lecture. This adds up the rest: every section
 * the exam covers, across its lectures, met for the first time, plus the
 * reviews the app's own memory model will ask for between that first
 * meeting and the exam. Divided by the days left, that is the daily time
 * that reaches all of it.
 *
 * The reviews are the larger half once anything is studied: a new card comes
 * back the next day and three or four more times before an exam ten days
 * off, and cutting those was the worst thing the simulator ever tried
 * (sim/FINDINGS.md, 2026-09-26). So the estimate counts them rather than
 * hoping they shrink, and a short daily time is answered with what it
 * reaches, section by section in the slides' order, not a trick.
 *
 * The memory model is not calibrated, so the figure is "about" and is
 * rounded; examPlan.test.ts holds it to the simulator.
 */

const DAY_MS = 86_400_000;
/** Seconds a review takes is the card's own time; a catch-up after a miss is a quicker second look. */
const CATCH_UP_SHARE = 0.6;
/** The exam-day target the scheduler reviews towards (memory.ts EXAM_TARGET). */
const EXAM_TARGET = 0.9;
/** Chains are walked this many times per card, each with its own luck, and averaged. */
const RUNS = 8;
/** New material is met over the run, leaving the last days to hold it (lib/scheduling/today CAP_WITHIN_DAYS). */
const HOLD_LAST_DAYS = 2;

interface ExamLecture {
  id: string;
  course: Course;
  covers: Coverage;
  progress: Record<string, ItemResult>;
}

export interface PlanSection {
  lectureId: string;
  sectionId: string;
  title: string;
  /** Scored cards on the exam in this section. */
  cards: number;
  /** Of those, answered at least once. */
  met: number;
  /** Minutes still to meet what has not been met. */
  learnMinutes: number;
  /** Minutes of review its cards will need before the exam. */
  reviewMinutes: number;
}

export interface ExamPlan {
  /** Study days left, today included. */
  days: number;
  sections: PlanSection[];
  learnMinutes: number;
  reviewMinutes: number;
  /** The daily time that reaches everything, rounded up to 5 minutes. */
  perDay: number;
  cards: number;
  met: number;
}

/** Deterministic luck: the same plan every time it is drawn. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Reviews one card needs between `from` (its last answer, with stability
 * `s`) and the exam: one each time it fades below the due line, a catch-up
 * after each miss, and one timed for the exam day if it would arrive below
 * the exam target. Returned as review-equivalents (a catch-up counts part).
 */
function reviewsBefore(s: number, from: number, examAt: number, rand: () => number, sittingAt: number = from): number {
  const scale = getPersonalScale();
  let stability = s;
  let last = from;
  let reviews = 0;
  for (let guard = 0; guard < 60; guard++) {
    const dueAt = last - Math.log(DUE_BELOW) * stability * scale * DAY_MS;
    // Reviews happen in the day's sitting, not the minute a card falls due:
    // the first sitting at or after it (a day apart, at the hour of the first).
    const at = Math.max(sittingAt + Math.ceil((dueAt - sittingAt) / DAY_MS) * DAY_MS, last + DAY_MS / 2);
    // The last useful review is a day out: a sitting, not the exam morning.
    if (at >= examAt - DAY_MS / 2) break;
    const recall = Math.exp(-(at - last) / DAY_MS / (stability * scale));
    const got = rand() < recall;
    stability = nextStability({ stability, lastSeen: last }, got, at);
    last = at;
    reviews += 1;
    if (!got) reviews += CATCH_UP_SHARE;
  }
  // The exam review (memory.ts isDueFor): once, as late as allows.
  const atExam = Math.exp(-(examAt - last) / DAY_MS / (stability * scale));
  if (atExam < EXAM_TARGET && examAt - last > DAY_MS) reviews += 1;
  return reviews;
}

/** Items a student reads in Learn but is never scored on: still time. */
const isReading = (type: string) => type === 'explain' || type === 'example' || type === 'graphic' || type === 'definition';

export function examPlan(lectures: readonly ExamLecture[], examAt: number, now: number, pace?: Record<string, number>): ExamPlan {
  const days = Math.max(1, Math.ceil((examAt - now) / DAY_MS));
  const again = pace?.[AGAIN_KEY] ?? AGAIN_SHARE;
  const learnSpan = Math.max(0, days - HOLD_LAST_DAYS) * DAY_MS;

  // The exam's sections in the order they are taught: lecture by lecture, slides' order within.
  const scoped = lectures.flatMap((l) =>
    sortedSections(l.course)
      .filter((s) => l.covers === 'all' || l.covers.includes(s.id))
      .map((section) => ({ l, section })),
  );
  const unmetTotal = scoped.reduce(
    (n, { l, section }) => n + scoredEntries(section.items).filter(({ id }) => !(l.progress[id]?.got || l.progress[id]?.missed)).length,
    0,
  );

  let unmetSeen = 0;
  let seed = 1;
  const sections: PlanSection[] = scoped.map(({ l, section }) => {
    const entries = scoredEntries(section.items);
    const scoredIds = new Set(entries.map((e) => e.item.id));
    let learn = 0;
    let review = 0;
    let met = 0;
    for (const { id, item } of entries) {
      const r = l.progress[id];
      const rand = rng(seed++);
      const secs = cardSeconds(item, pace);
      let total = 0;
      if (r && r.got + r.missed > 0 && r.lastSeen != null) {
        met++;
        const s = stabilityOf(r)!;
        for (let i = 0; i < RUNS; i++) total += reviewsBefore(s, r.lastSeen, examAt, rand, now);
      } else {
        // First met in the slides' order, spread over the run.
        const at = now + (unmetTotal ? Math.floor(((unmetSeen / unmetTotal) * learnSpan) / DAY_MS) * DAY_MS : 0);
        unmetSeen++;
        learn += secs * (1 + again);
        for (let i = 0; i < RUNS; i++) {
          const got = rand() >= again;
          total += reviewsBefore(nextStability(null, got, at), at, examAt, rand, now);
        }
      }
      // A card seen before goes faster: today.ts budgets review at REVIEW_SECONDS.
      review += (total / RUNS) * Math.min(secs, REVIEW_SECONDS);
    }
    // Reading cards of a section never opened (a definition is read before it is asked).
    if (met === 0) for (const item of section.items) if (isReading(item.type) && !scoredIds.has(item.id) && !item.set_aside) learn += cardSeconds(item, pace);
    return {
      lectureId: l.id,
      sectionId: section.id,
      title: section.title,
      cards: entries.length,
      met,
      learnMinutes: learn / 60,
      reviewMinutes: review / 60,
    };
  });

  const learnMinutes = sections.reduce((n, s) => n + s.learnMinutes, 0);
  const reviewMinutes = sections.reduce((n, s) => n + s.reviewMinutes, 0);
  return {
    days,
    sections,
    learnMinutes,
    reviewMinutes,
    perDay: Math.ceil((learnMinutes + reviewMinutes) / days / 5) * 5,
    cards: sections.reduce((n, s) => n + s.cards, 0),
    met: sections.reduce((n, s) => n + s.met, 0),
  };
}

/**
 * Which of the plan's sections the minutes to the exam (`budgetMinutes`,
 * every day's time added up) reach, in order: what is
 * already met keeps its reviews first (it is the part learned and held, the
 * simulator's winner: sim/FINDINGS.md, 2026-09-26), then each new section
 * in the slides' order while its first meeting and its reviews still fit.
 */
export function reachedSections(plan: ExamPlan, budgetMinutes: number): boolean[] {
  let budget = budgetMinutes;
  const out = plan.sections.map((s) => s.learnMinutes === 0);
  for (const s of plan.sections) if (s.learnMinutes === 0) budget -= s.reviewMinutes;
  for (let i = 0; i < plan.sections.length; i++) {
    const s = plan.sections[i]!;
    if (out[i]) continue;
    const cost = s.learnMinutes + s.reviewMinutes;
    if (cost > budget) break;
    budget -= cost;
    out[i] = true;
  }
  return out;
}

export interface LectureReach {
  id: string;
  /** Sections of it the exam covers. */
  parts: number;
  /** Of those, how many the daily time reaches. */
  reached: number;
}

/** Each lecture's reach, in the plan's order. */
export function lectureReach(plan: ExamPlan, budgetMinutes: number): LectureReach[] {
  const reached = reachedSections(plan, budgetMinutes);
  const out: LectureReach[] = [];
  plan.sections.forEach((s, i) => {
    let l = out.find((r) => r.id === s.lectureId);
    if (!l) out.push((l = { id: s.lectureId, parts: 0, reached: 0 }));
    l.parts++;
    if (reached[i]) l.reached++;
  });
  return out;
}

/** "about 5 hours", "about 35 min": the daily time, as rough as it is. */
/** A daily time as a student says it: "60 min", "1½ hours", "3½ hours". */
export function minutesWord(m: number): string {
  if (m < 90) return `${m} min`;
  const h = Math.round(m / 30) / 2;
  return `${String(h).replace('.5', '½')} hours`;
}

export function aboutTime(minutes: number): string {
  if (minutes < 90) return `about ${Math.max(5, Math.round(minutes / 5) * 5)} min`;
  const h = Math.round(minutes / 30) / 2;
  return `about ${h % 1 ? h.toFixed(1).replace('.5', '½') : h} hour${h === 1 ? '' : 's'}`;
}
