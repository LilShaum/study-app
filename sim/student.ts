import type { SessionItem } from '@/lib/sessions/buildSessionItems';

/**
 * The simulated student: how they actually forget, answer and spend time.
 *
 * This is the "truth" the app is scored against, and it must NOT be the
 * app's own memory model (lib/scheduling/memory.ts). Scoring the app against itself
 * only measures whether it agrees with itself. So truth models here are
 * written independently, and any conclusion worth acting on should hold
 * under more than one of them.
 *
 * Every number below is an assumption. Change them freely, but say what
 * changed in sim/FINDINGS.md, because it moves every result.
 */

export interface MemoryModel {
  name: string;
  source: string;
  /**
   * Recall `days` after the last answer, at stability `s` (days to ~37%).
   * The app's curve is exponential; a truth model with the same shape only
   * tests how stability is updated, not whether the shape is right.
   */
  recall: (days: number, s: number) => number;
  /** Days an item holds (stability) after its first right answer. */
  first: (ease: number) => number;
  /** Stability after a wrong answer, given what it was (null if never learned). */
  lapse: (before: number | null, ease: number) => number;
  /** Stability after a right answer at recall R. */
  grow: (s: number, recall: number, ease: number) => number;
}

const exponential = (days: number, s: number) => Math.exp(-Math.max(0, days) / s);
/**
 * A power-law curve through the same 37% point: R = 1 / (1 + (e − 1)·t/S).
 * Drops faster than the exponential at first and slower later, as forgetting
 * curves fitted to real data do (FSRS uses a power curve).
 */
const powerLaw = (days: number, s: number) => 1 / (1 + (Math.E - 1) * (Math.max(0, days) / s));

export const MEMORY: Record<string, MemoryModel> = {
  // Shaped like FSRS, the model behind Anki's current scheduler, with its
  // published defaults rounded: a first success holds a couple of days, and
  // a success multiplies stability more the more it had faded (desirable
  // difficulty), and less the more stable it already was.
  fsrs: {
    name: 'fsrs',
    source: 'FSRS-shaped (Anki default parameters, rounded). Not fitted to this student.',
    recall: exponential,
    first: (ease) => 2.4 * ease,
    lapse: (before) => (before == null ? 0.4 : 0.4 + 0.15 * before),
    grow: (s, recall, ease) => s * (1 + 11 * ease * Math.pow(s, -0.14) * (Math.exp(0.94 * (1 - recall)) - 1)),
  },
  // Pessimistic: slow first learning and small gains per review. The first
  // simulation in this project used this, and every schedule looked hopeless
  // under it; kept as the bad case a conclusion should survive.
  harsh: {
    name: 'harsh',
    source: 'Pessimistic hand-set values; the lower bound, not a prediction.',
    recall: exponential,
    first: (ease) => 1.2 * ease,
    lapse: (_before, ease) => 0.3 * ease,
    grow: (s, recall, ease) => s * (1.15 + 2.5 * ease * (1 - recall)),
  },
};
// Added 2026-10-13: a student who forgets much more slowly than either of
// the above, as the owner's first backup suggested (reviews a week after
// first answers: about 8% expected, 11 of 12 right; likely material met in
// lectures). FSRS-shaped, with first learning and lapses held four times as
// long. A third case for conclusions to survive, not a fit.
MEMORY.slow = {
  ...MEMORY.fsrs,
  name: 'slow',
  source: 'As fsrs, with first stability and lapses four times as long. A slow forgetter; not a fit.',
  first: (ease) => 4 * 2.4 * ease,
  lapse: (before) => 4 * (before == null ? 0.4 : 0.4 + 0.15 * before),
};

// Added 2026-09-26 (audit): `fsrs` shares the app's exponential curve, so
// agreement between "App thinks" and the truth under it is partly built in.
// This is the same student with a power-law curve, for that one question.
MEMORY['fsrs-power'] = {
  ...MEMORY.fsrs,
  name: 'fsrs-power',
  source: 'As fsrs, with a power-law forgetting curve through the same 37% point. A shape check, not a prediction.',
  recall: powerLaw,
};

/**
 * Seconds a card takes, by what the student is doing with it. The first
 * real student's medians (study log, 2026-10-12) since 2026-10-13; the
 * guesses before ran about a quarter short (typed term 15 s, MCQ 35 s).
 */
/** What a section builds to, read before it starts: a guess, one to three sentences. */
export const OPENING_SECONDS = 20;

export const SECONDS: Record<SessionItem['type'], number> = {
  definition: 22,
  // An assumption until a real log has one: a few sentences to read.
  explain: 30,
  example: 40,
  graphic: 25,
  flashcard: 13,
  recall: 25,
  mcq: 40,
  // A guess until a real log has one: four to six statements, each judged.
  // Simulated lectures have none.
  multi: 60,
  // A guess until a real log has one: worked on paper, then checked.
  problem: 120,
  preview: 5,
  // The card that sends the student to their own slides; the reading itself
  // happens outside the app. Simulated courses have no slide ranges.
  slides: 5,
};

/**
 * Chance of a right answer on a card never answered before.
 *
 * A typed term straight after reading it is mostly right, and that fades
 * over an hour; cold, it is mostly wrong. Questions and flashcards seen for
 * the first time are answered from whatever the reading left.
 */
export const FIRST_TIME = {
  primedRecall: 0.9,
  primedFadeMinutes: 60,
  coldRecall: 0.15,
  mcq: 0.6,
  flashcard: 0.65,
};

/** Four options: a guess is right a quarter of the time. */
export const MCQ_GUESS = 0.25;

/** Recall R as a chance of getting this card right. */
export function chanceRight(item: SessionItem, recall: number): number {
  // A typed MCQ (question with options removed) has no options to guess from.
  return item.type === 'mcq' ? recall + (1 - recall) * MCQ_GUESS : recall;
}
