/**
 * The study simulator: runs a month of simulated study through the app and scores it against a model of forgetting.
 */
import type { Course } from '@/schema/course';
import { recallId, type SessionItem } from '@/lib/sessions/buildSessionItems';
import { examRule } from '@/lib/scheduling/exam';
import { partMinutes, PART_GAP_HOURS, splitSitting } from '@/lib/scheduling/today';
import { daysToExam } from '@/lib/scheduling/libraryToday';
import { forecast } from './experiments/forecast';
import { examTime, isDueFor, retrievability, setPersonalScale, stabilityOf, type Grade } from '@/lib/scheduling/memory';
import { nextSectionToLearn } from '@/lib/scheduling/nextToLearn';
import { scoredEntries } from '@/lib/progress/scored';
import { sortedSections } from '@/lib/lecture/sortedSections';
import { useProgressStore } from '@/store/progress';
import { usePlanStore } from '@/store/plan';
import { useStudyLogStore } from '@/store/studyLog';
import { useSessionStore } from '@/store/session';
import { useLearnStore } from '@/store/learn';
import { useCoursesStore } from '@/store/courses';
import { makeCourse, SHAPES } from './course';
import { rng, type Rand } from './random';
import { chanceRight, FIRST_TIME, MCQ_GUESS, MEMORY, OPENING_SECONDS, SECONDS } from './student';

const DAY = 864e5;
const MIN = 6e4;
const COURSE_ID = 'sim';
/** Day 0 is a Saturday evening, a month before a late-October midterm. */
const START = new Date(2026, 8, 26, 19).getTime();

export interface Scenario {
  name: string;
  /** What this scenario is for, in a line. */
  why: string;
  shape: keyof typeof SHAPES | string;
  memory: keyof typeof MEMORY | string;
  /** Days of study before exam morning. */
  days: number;
  /** Minutes studied on a given day. */
  minutes: (day: number, r: Rand) => number;
  /** Sections released so far: `atStart`, then one every `everyDays`. */
  release: { atStart: number; everyDays: number };
  /** Whether the student gave the app the exam date. */
  examDate: boolean;
  /** Which sections the exam covers (0-based). All when omitted. */
  scope?: number[];
  /**
   * The exam covers only sections released at least this many days before
   * it: what is taught in the last days before a test is usually not on it.
   * Ignored when `scope` is given.
   */
  scopeCutoffDays?: number;
  /** Whether the student told the app which sections the exam covers. */
  tellsScope?: boolean;
  policy: keyof typeof POLICIES | string;
}

export interface DayRow {
  day: number;
  minutes: number;
  available: number;
  dueAtStart: number;
  reviewed: number;
  learnedNew: number;
  studied: number;
  /** In-scope items released but never studied, and whether the exam was steering Review. */
  unseen: number;
  protecting: boolean;
}

export interface Metrics {
  /** Expected exam score on the scope, 0-1: MCQs get the guessing floor, the rest do not. */
  expectedScore: number;
  /** Expected exam score on the flashcards in scope alone: where a flip's grade acts. */
  flashScore: number;
  /** Review answers given on flashcards. */
  flashReviews: number;
  /** Share of scope items still held at R >= 0.8 on exam morning. */
  held: number;
  /** Share of scope items never answered once. */
  neverStudied: number;
  /** What the app itself would have estimated the expected score to be. */
  appEstimate: number;
  /** Total minutes studied, and the share of them spent in Review. */
  minutes: number;
  reviewShare: number;
  /** Share of review answers given while the item was still >= 0.95 (too early to help much). */
  earlyReviews: number;
  /** Share of review answers given after it had fallen below 0.5 (too late: relearning). */
  lateReviews: number;
  /**
   * The late ones split by what the item was, as shares of all reviews: its
   * first review after being learned, its first after a miss, or a mature
   * item (reviewed right at least once before). They sum to lateReviews.
   */
  lateFirst: number;
  lateAfterMiss: number;
  lateMature: number;
  /** The most items due at the start of any one day. */
  peakDue: number;
  /** Day every scope section had been opened, or null if one never was. */
  allStartedDay: number | null;
  /** Expected score per scope section, in course order. */
  bySection: number[];
  /**
   * What the app's forecast (lib/scheduling/forecast.ts) said on day 0 and day 10, as
   * [low, high, truth]: truth is the exam score on the sections the app had
   * when it said it (it cannot know later lectures).
   */
  forecast0: [number, number, number] | null;
  forecast10: [number, number, number] | null;
  /** Share of the known sections the forecast said would never be studied on day 0 / 10, and the truth: [said, truth]. */
  unseen0: [number, number] | null;
  unseen10: [number, number] | null;
}

export interface RunResult {
  scenario: string;
  seed: number;
  metrics: Metrics;
  days: DayRow[];
}

interface Truth {
  s: number;
  last: number;
  /** The last answer was a miss: the next review is the first since it was shown. */
  lapsed: boolean;
  /** Right answers since it was first learned or last missed. */
  successes: number;
  /**
   * Never learned, and the one try so far was wrong, with the answer shown
   * after. Its next right answer counts as the first (2026-10-12).
   */
  firstMiss?: boolean;
}

/** The context a policy gets each day: its budget and the app's two doors. */
export interface Day {
  day: number;
  budgetMs: number;
  usedMs: () => number;
  /** Sections released so far. */
  available: number;
  /** Open Review, as the course page does, and study until it ends or time does. */
  review: (capMs?: number) => 'done' | 'out' | 'empty';
  /** Whether the app plans this day in parts a few hours apart (lib/scheduling/today.ts, partMinutes). */
  parts: boolean;
  /** Press Today: one sitting the app sizes to the day's minutes (or to capMs). */
  today: (capMs?: number) => 'done' | 'out' | 'empty';
  /** A fresh Today sitting of this many ms, whatever was studied earlier in the day. */
  todayFor: (ms: number) => 'done' | 'out' | 'empty';
  /** Let hours pass on the clock without studying. */
  later: (hours: number) => void;
  /** A sitting of only the cards missed so far today, up to capMs. Experiment. */
  missedAgain: (capMs: number) => 'done' | 'out' | 'empty';
  /** Open Learn on the section the course page suggests. False when there is none to learn. */
  learn: (capMs?: number) => boolean;
  /** The adaptive quiz over the sections released so far, until capMs (docs/proposals/zen.md). */
  adaptive: (capMs?: number) => 'done' | 'out' | 'empty';
  /** Scored items released but never answered. */
  unseen: () => number;
  /** How the app's Today plan would divide this day's minutes (lib/scheduling/today.ts). */
  split: (cap?: number, withinDays?: number | null) => { reviewMs: number; learnMs: number };
  daysLeft: number;
}

export type Policy = (d: Day) => void;

/**
 * The Today plan: the split lib/scheduling/today.ts computes, then Review up to its
 * share, Learn with the rest, and anything left over back to Review.
 */
const today =
  (cap?: number, withinDays?: number | null): Policy =>
  (d) => {
    const { reviewMs } = d.split(cap, withinDays);
    for (let k = 0; k < 20 && d.usedMs() < reviewMs; k++) if (d.review(reviewMs) !== 'done') break;
    while (d.usedMs() < d.budgetMs && d.learn()) {
      /* keep learning */
    }
    for (let k = 0; k < 20 && d.usedMs() < d.budgetMs; k++) if (d.review() !== 'done') break;
  };

const eveningMisses =
  (hours: number, minutes: number): Policy =>
  (d) => {
    const main = Math.max(0, d.budgetMs - minutes * MIN);
    for (let k = 0; k < 5 && d.usedMs() < main; k++) if (d.today(main) !== 'done') break;
    d.later(hours);
    d.missedAgain(d.usedMs() + minutes * MIN);
  };

/**
 * The student presses Today, and takes "Keep going" while they still have
 * time. When the app plans the day in parts (the last days before an exam),
 * they come back for the next part a few hours later, as it says.
 */
const todayButton: Policy = (d) => {
  for (let k = 0; k < 5 && d.usedMs() < d.budgetMs; k++) {
    if (k && d.parts) d.later(PART_GAP_HOURS);
    if (d.today() !== 'done') break;
  }
};

/**
 * Experiment, 2026-10-12: the last `days` days in `sittings` sittings three
 * hours apart, through Today with the time set by hand, before the app had
 * parts. A Cram mode was tried the same way and lost (sim/FINDINGS.md).
 */
const splitLast =
  (days: number, sittings: number): Policy =>
  (d) => {
    if (d.daysLeft > days) {
      for (let k = 0; k < 5 && d.usedMs() < d.budgetMs; k++) if (d.today() !== 'done') break;
      return;
    }
    const each = d.budgetMs / sittings;
    for (let k = 0; k < sittings; k++) {
      if (k) d.later(3);
      const until = Math.min(d.budgetMs, (k + 1) * each);
      for (let n = 0; n < 5 && d.usedMs() < until - 60_000; n++) if (d.todayFor(until - d.usedMs()) !== 'done') break;
    }
  };

export const POLICIES: Record<string, Policy> = {
  /** The adaptive quiz alone, every day, for the day's minutes (2026-11-24). */
  'adaptive-daily': (d) => {
    d.adaptive();
  },
  /**
   * The ways to study as planned (docs/proposals/ecosystem.md): Learn the
   * next section while there is one, for up to half the day, then the
   * adaptive quiz for the rest.
   */
  /**
   * The quiz as the extra (docs/proposals/ecosystem.md, as the simulator left
   * it): Today for two thirds of the day, the adaptive quiz for the rest.
   */
  'today-then-adaptive': (d) => {
    const main = (d.budgetMs * 2) / 3;
    for (let k = 0; k < 5 && d.usedMs() < main; k++) if (d.today(main) !== 'done') break;
    d.adaptive();
  },
  /** Control for learn-then-adaptive: the same split with Review in place of the quiz. */
  'learn-then-review': (d) => {
    const half = d.budgetMs / 2;
    for (let k = 0; k < 5 && d.usedMs() < half; k++) if (!d.learn(half)) break;
    for (let k = 0; k < 20 && d.usedMs() < d.budgetMs; k++) if (d.review() !== 'done') break;
  },
  'learn-then-adaptive': (d) => {
    const half = d.budgetMs / 2;
    for (let k = 0; k < 5 && d.usedMs() < half; k++) if (!d.learn(half)) break;
    d.adaptive();
  },
  /**
   * Experiment, 2026-10-02: the day's minutes less five in one sitting, then
   * six hours later five minutes on only what was missed in it.
   */
  'evening-misses': (d) => {
    const main = Math.max(0, d.budgetMs - 5 * MIN);
    for (let k = 0; k < 5 && d.usedMs() < main; k++) if (d.today(main) !== 'done') break;
    d.later(6);
    d.missedAgain(d.usedMs() + 5 * MIN);
  },
  /**
   * The same through the app's own doors: Today with five minutes less, then
   * four hours later Today again for five minutes (SIM_GAP to change the gap).
   */
  'evening-today': (d) => {
    const main = Math.max(0, d.budgetMs - 5 * MIN);
    for (let k = 0; k < 5 && d.usedMs() < main; k++) if (d.today(main) !== 'done') break;
    d.later(Number(process.env.SIM_GAP ?? 4));
    d.todayFor(5 * MIN);
  },
  /**
   * Experiment, 2026-10-12: a student who crams. Today less ten minutes,
   * then straight away the sitting's misses again, then four hours later
   * Today for five minutes, the catch-up.
   */
  'retry-then-evening': (d) => {
    const main = Math.max(0, d.budgetMs - 10 * MIN);
    for (let k = 0; k < 5 && d.usedMs() < main; k++) if (d.today(main) !== 'done') break;
    d.missedAgain(d.usedMs() + 5 * MIN);
    d.later(4);
    d.todayFor(5 * MIN);
  },
  'evening-misses-3h': eveningMisses(3, 5),
  'evening-misses-10h': eveningMisses(10, 5),
  'evening-misses-0h': eveningMisses(0, 5),
  /**
   * Experiment, 2026-10-02: the Today button, with the app's memory model
   * fitted to this student's own review answers each morning (see engine's
   * personal-pace fit). Same minutes as today-button.
   */
  'today-personal': todayButton,
  'today-3-split': splitLast(3, 3),
  /** Experiment, 2026-10-12: Today with Learn set to questions first (store/learn.ts). */
  'questions-first': todayButton,
  /** The student presses Today once, with their minutes set, and stops when it ends. */
  'today-button-once': (d) => {
    d.today();
  },
  /**
   * The same, and takes "Keep going" at the end while they still have time:
   * the sitting is planned in whole steps and usually ends a little early.
   * Near the exam, the next part a few hours later (todayButton).
   */
  'today-button': todayButton,
  /** The Today plan as the app ships it (lib/scheduling/today.ts defaults). */
  today: today(),
  /**
   * Experiment, 2026-09-26: cap Review at 60% whenever anything is unseen,
   * all month. Much worse at 30 min/day; kept for reference.
   */
  'today-cap-always': today(0.6, null),
  /**
   * Experiment, 2026-09-27: the exam-week choice, as the two things a student
   * could pick in the last week. "Learn what's left": Review held to 20% for
   * the final 7 days while anything on the exam is unseen. "Hold on to what
   * I know": Review is never capped.
   */
  'week-learn': today(0.2, 7),
  'week-review': today(1, 4),
  /**
   * What the app suggests today: Review leads the course page while
   * anything is due, then Learn carries on with the next section.
   */
  'follow-app': (d) => {
    for (let k = 0; k < 20 && d.usedMs() < d.budgetMs; k++) if (d.review() !== 'done') break;
    while (d.usedMs() < d.budgetMs && d.learn()) {
      /* keep learning */
    }
  },
  /**
   * An experiment: give new material its share first — what is unseen,
   * spread over the days left — then review. Tested 2026-09-25 and found far
   * worse at 30-45 min/day; kept as a reference point.
   */
  'learn-quota-first': (d) => {
    const perItemMs = 1.2 * MIN;
    const quota = Math.min(d.budgetMs * 0.7, (d.unseen() / Math.max(1, d.daysLeft - 2)) * perItemMs * 1.3);
    while (d.usedMs() < quota && d.learn(quota)) {
      /* keep learning */
    }
    for (let k = 0; k < 20 && d.usedMs() < d.budgetMs; k++) if (d.review() !== 'done') break;
    while (d.usedMs() < d.budgetMs && d.learn()) {
      /* keep learning */
    }
  },
};

export function simulate(sc: Scenario, seed: number): RunResult {
  const shape = SHAPES[sc.shape];
  const memory = MEMORY[sc.memory];
  const policy = POLICIES[sc.policy];
  if (!shape || !memory || !policy) throw new Error(`${sc.name}: unknown shape, memory or policy`);

  const full: Course = makeCourse(shape, 1);
  const examDay = new Date(START + sc.days * DAY);
  const examIso = `${examDay.getFullYear()}-${String(examDay.getMonth() + 1).padStart(2, '0')}-${String(examDay.getDate()).padStart(2, '0')}`;
  const examAt = examTime(examIso)!;
  const sections = sortedSections(full);
  const idsOf = (i: number) => scoredEntries(sections[i].items).map((e) => e.id);
  const releasedOn = (i: number) =>
    i < sc.release.atStart ? 0 : Math.ceil((i - sc.release.atStart + 1) * sc.release.everyDays);
  const scope =
    sc.scope ??
    sections.map((_, i) => i).filter((i) => sc.scopeCutoffDays == null || releasedOn(i) <= sc.days - sc.scopeCutoffDays);
  const scopeIds = scope.flatMap(idsOf);
  // The app sees the course as the student has built it so far: a section
  // is added when its lecture is, as with Add material.
  const courseOn = (available: number): Course => ({
    ...full,
    metadata: {
      ...full.metadata,
      ...(sc.examDate ? { exam_date: examIso } : {}),
      ...(sc.tellsScope ? { exam_sections: scope.map((i) => sections[i].id) } : {}),
    },
    sections: sections.slice(0, available),
  });
  const typeOf = new Map(sections.flatMap((s) => scoredEntries(s.items).map((e) => [e.id, e.item.type] as const)));

  const r = rng(seed * 7919 + 17);
  // How easy each item is for this student, 0.5-1.5.
  const ease = new Map<string, number>();
  const easeOf = (id: string) => ease.get(id) ?? (ease.set(id, 0.5 + r()), ease.get(id)!);
  /**
   * What a student presses on a flip card, when SIM_GRADING is set
   * (docs/proposals/practice.md, graded flips). They feel how well they
   * knew it: true recall plus noise (sd 0.15) plus a bias. A right answer is
   * Hard below 0.6, Easy above 0.9, Got it between. Every mode draws the same
   * random numbers, so they differ only in what is pressed.
   * - 'two': Got it or Missed, honestly. The control.
   * - 'calibrated' / 'overconfident' (+0.2) / 'underconfident' (−0.2): four
   *   buttons, honest about right and wrong.
   * - 'lenient-two': a near miss (recall at least 0.3) is called Got it half
   *   the time: "Got it is the kindest grade" (docs/ASKS.md).
   * - 'lenient-four': the same near misses are called Hard instead, and right
   *   answers are graded as 'calibrated'.
   * The app is told what was pressed; the truth follows what happened.
   * Assumptions, not a fit.
   */
  const grading = process.env.SIM_GRADING ?? '';
  const lenient = grading.includes('lenient');
  const buttons = grading.includes('two') ? 2 : grading.includes('three') ? 3 : 4;
  const bias = grading.includes('over') ? 0.2 : grading.includes('under') ? -0.2 : 0;
  const pressed = (item: SessionItem, got: boolean, recall: number): { said: boolean; grade?: Grade } => {
    if (!grading || item.type !== 'flashcard') return { said: got };
    const noise = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()) * 0.15;
    const kind = r() < 0.5;
    if (!got) return lenient && kind && recall >= 0.3 ? { said: true, grade: buttons === 2 ? 'good' : 'hard' } : { said: false };
    if (buttons === 2) return { said: true, grade: 'good' };
    const felt = recall + bias + noise;
    if (felt < 0.6) return { said: true, grade: 'hard' };
    return { said: true, grade: buttons === 4 && felt > 0.9 ? 'easy' : 'good' };
  };
  let flashReviews = 0;
  /**
   * Saying how sure, on multiple choice (SIM_CONFIDENCE, docs/proposals/
   * understanding.md). The answer is split into knowing it (at the chance
   * that gives p overall) or guessing among four. 'calibrated' marks a guess
   * Not sure, with 10% slips; 'cautious' also marks 40% of what it knew;
   * 'never' never marks. SIM_CONFIDENCE_DOES: 'guess' (an unsure right
   * answer counts as Hard), 'firm' (a sure miss goes to the floor), 'both'.
   * 'none' as the student draws the same numbers and changes nothing.
   */
  const confidence = process.env.SIM_CONFIDENCE ?? '';
  const does = process.env.SIM_CONFIDENCE_DOES ?? 'both';
  const answerMcq = (p: number): { got: boolean; knew: boolean; said: boolean; grade?: Grade } => {
    const knowsP = Math.max(0, (p - MCQ_GUESS) / (1 - MCQ_GUESS));
    const knows = r() < knowsP;
    const lucky = r() < MCQ_GUESS;
    const slip = r();
    const got = knows || lucky;
    if (confidence === 'none') return { got, knew: knows, said: got };
    const unsure = confidence === 'never' ? false : confidence === 'cautious' ? !knows || slip < 0.4 : knows ? slip < 0.1 : slip >= 0.1;
    if (got && unsure && (does === 'guess' || does === 'both')) return { got, knew: knows, said: true, grade: 'hard' };
    if (!got && !unsure && (does === 'firm' || does === 'both')) return { got, knew: knows, said: false, grade: 'firm' };
    return { got, knew: knows, said: got };
  };
  const truth = new Map<string, Truth>();
  const primed = new Map<string, number>();
  const recallAt = (id: string, t: number) => {
    const T = truth.get(id);
    return T ? memory.recall((t - T.last) / DAY, T.s) : null;
  };
  const reviewing = (item: SessionItem, mode: string) => mode === 'review' || item._block === 'review';

  useProgressStore.setState({ byCourse: {} });
  useLearnStore.setState({ everySection: sc.policy === 'questions-first' });
  // The simulated student's card times are the simulator's own assumptions;
  // logging them would feed them back as "measured" pace.
  // SIM_KEEP_LOG keeps it, so scripts/calibrate-log.mjs can be checked on a
  // student whose forgetting is known (sim/calibrate.sim.ts).
  // Answers are logged as in the app: the app fits the student's forgetting
  // rate from them (lib/scheduling/personalScale, 2026-10-13). SIM_NO_PERSONAL drops
  // them, which leaves the app on its default rate, as before.
  if (process.env.SIM_KEEP_LOG) useStudyLogStore.setState({ byCourse: {} });
  else
    useStudyLogStore.setState({
      byCourse: {},
      logCard: () => {},
      ...(process.env.SIM_NO_PERSONAL ? { logAnswer: () => {} } : {}),
    });
  const store = useSessionStore.getState;
  let now = START;
  Date.now = () => now;
  // today-personal: the app's review answers so far, as the app saw them
  // (its own stability, time since), to fit how fast this student forgets.
  setPersonalScale(1);
  const seenByApp: { days: number; s: number; mcq: boolean; got: boolean }[] = [];

  const rows: DayRow[] = [];
  let reviewMs = 0;
  let totalMs = 0;
  let reviews = 0;
  let early = 0;
  let late = 0;
  let lateFirst = 0;
  let lateAfterMiss = 0;
  let lateMature = 0;
  let peakDue = 0;
  let allStartedDay: number | null = null;
  let resume: { section: string; item: string } | null = null;
  const forecasts: Record<number, { f: [number, number]; ids: string[]; unseen: number } | null> = {};

  for (let day = 0; day < sc.days; day++) {
    now = START + day * DAY;
    const available = Math.min(sections.length, sc.release.atStart + Math.floor(day / sc.release.everyDays));
    const budgetMs = sc.minutes(day, r) * MIN;
    let used = 0;
    let reviewed = 0;
    let learnedNew = 0;
    const course = courseOn(available);
    if (sc.policy === 'today-personal' && seenByApp.length >= 30) setPersonalScale(fitScale(seenByApp));
    const missedToday = new Map<string, SessionItem>();
    const progAtStart = useProgressStore.getState().getProgress(COURSE_ID);
    const exam = examRule(course, progAtStart, now);
    const dueAtStart = Object.keys(progAtStart).filter((id) => isDueFor(progAtStart[id], now, exam.forItem(id))).length;
    peakDue = Math.max(peakDue, dueAtStart);

    const answer = (item: SessionItem, mode: string) => {
      const R = recallAt(item.id, now);
      let p: number;
      // Questions first (store/learn.ts): nothing in the step was read, so a
      // first answer is what the student brought with them. SIM_COLD is how
      // much that is: 0.15 never met (FIRST_TIME.coldRecall), about 0.5 for
      // a student who sat the lecture or read the slides.
      const cold = Number(process.env.SIM_COLD) || FIRST_TIME.coldRecall;
      if (R == null && item._step !== undefined && useLearnStore.getState().everySection)
        p = item.type === 'mcq' ? cold + (1 - cold) * MCQ_GUESS : cold;
      else if (R != null) p = chanceRight(item, R);
      else if (item.type === 'recall' || (item.type === 'flashcard' && primed.has(item.id))) {
        const at = primed.get(item.id);
        p = at != null ? FIRST_TIME.primedRecall * Math.exp(-(now - at) / (FIRST_TIME.primedFadeMinutes * MIN)) : FIRST_TIME.coldRecall;
        // Reading a flashcard never makes it harder than meeting it cold.
        if (item.type === 'flashcard') p = Math.max(p, FIRST_TIME.flashcard);
      } else p = item.type === 'mcq' ? FIRST_TIME.mcq : FIRST_TIME.flashcard;
      const mcq = confidence && item.type === 'mcq' ? answerMcq(p) : null;
      const got = mcq ? mcq.got : r() < p;
      const { said, grade } = mcq ?? pressed(item, got, R ?? p);
      const e = easeOf(item.id);
      const T = truth.get(item.id);
      // A review is a review whichever door it came through: Today's sitting
      // opens with its due cards. Judged by session mode alone, the suite's
      // default policy reported no reviews at all (2026-09-26 audit).
      if (reviewing(item, mode) && R != null && T) {
        reviews++;
        if (R >= 0.95) early++;
        if (R < 0.5) {
          late++;
          if (T.lapsed) lateAfterMiss++;
          else if (T.successes === 0) lateFirst++;
          else lateMature++;
        }
      }
      if (T == null) learnedNew++;
      else if (reviewing(item, mode)) reviewed++;
      const before = useProgressStore.getState().getProgress(COURSE_ID)[item.id];
      const appS = stabilityOf(before);
      if (appS != null) seenByApp.push({ days: (now - before!.lastSeen!) / DAY, s: appS, mcq: item.type === 'mcq', got: said });
      if (!said) missedToday.set(item.id, { ...item, _again: undefined, _block: 'review' });
      // A wrong first try with the answer shown after teaches at least as
      // well as reading it (Kornell, Hays & Bjork 2009, docs/evidence.md):
      // the next right answer counts as the first, not as a review of a
      // memory of a few hours. Counted as equal to reading, no bonus.
      // SIM_OLD_FIRST_MISS restores the rule before 2026-10-12.
      const fromFirstMiss = !!T?.firstMiss && !process.env.SIM_OLD_FIRST_MISS;
      // In the confidence experiment a lucky guess is not a retrieval: the
      // answer was shown, as after a miss (sim/FINDINGS.md, 2026-11-03).
      const retrieved = mcq ? mcq.knew : got;
      truth.set(item.id, {
        s: retrieved ? (T && !fromFirstMiss ? memory.grow(T.s, R ?? 0, e) : memory.first(e)) : memory.lapse(T?.s ?? null, e),
        last: now,
        lapsed: !retrieved,
        // A first right answer starts the count; a right review adds to it.
        successes: retrieved ? (T && !T.lapsed ? T.successes + 1 : 0) : 0,
        firstMiss: !retrieved && (T == null || !!T.firstMiss),
      });
      if (item.type === 'flashcard' && reviewing(item, mode) && T) flashReviews++;
      // As the app: a multiple-choice answer is sure unless Not sure was
      // tapped, and this student never taps it outside SIM_CONFIDENCE.
      store().record(said, grade, item.type === 'mcq' && !mcq ? true : undefined);
    };

    const run = (mode: 'review' | 'learn' | 'today' | 'adaptive', capMs: number, sectionId?: string, resumeId?: string, items?: SessionItem[]) => {
      // The quiz draws on every section it is given: only those released so far.
      const given = mode === 'adaptive' ? { ...course, sections: sortedSections(course).slice(0, available) } : course;
      if (mode === 'adaptive') useCoursesStore.setState({ courses: { ...useCoursesStore.getState().courses, [COURSE_ID]: given } });
      store().init(COURSE_ID, given, mode, sectionId, resumeId);
      if (items) useSessionStore.setState({ items, index: 0 });
      if (!store().items.length) return 'empty' as const;
      for (;;) {
        if (used >= capMs) return 'out' as const;
        const item = store().current()!;
        const ms = (item.type === 'slides' && item.buildsTo ? OPENING_SECONDS : SECONDS[item.type]) * 1000;
        now += ms;
        used += ms;
        if (reviewing(item, mode)) reviewMs += ms;
        if (item.type === 'definition') primed.set(recallId(item.id), now);
        // A flashcard read open just before it is asked is primed like a
        // term just read (2026-10-11). SIM_NO_PREVIEW_PRIMING counts only its
        // cost in time, the conservative case.
        if (item.type === 'preview' && !process.env.SIM_NO_PREVIEW_PRIMING) primed.set(item.target.id, now);
        if (item.type === 'mcq' || item.type === 'flashcard' || item.type === 'recall' || item.type === 'problem') answer(item, mode);
        if (!store().next()) return 'done' as const;
      }
    };

    const d: Day = {
      day,
      budgetMs,
      parts: sc.examDate && partMinutes(budgetMs / MIN, daysToExam(examIso, now)) != null,
      usedMs: () => used,
      available,
      daysLeft: sc.days - day,
      review: (capMs = budgetMs) => run('review', capMs),
      today: (capMs = budgetMs) => {
        usePlanStore.setState({ byCourse: { [COURSE_ID]: { minutes: capMs / MIN } } });
        return run('today', capMs);
      },
      todayFor: (ms) => {
        usePlanStore.setState({ byCourse: { [COURSE_ID]: { minutes: ms / MIN } } });
        return run('today', used + ms);
      },
      later: (hours) => {
        now += hours * 3_600_000;
      },
      missedAgain: (capMs) => run('review', capMs, undefined, undefined, [...missedToday.values()]),
      adaptive: (capMs = budgetMs) => run('adaptive', capMs),
      learn: (capMs = budgetMs) => {
        const next = nextSectionToLearn(course, useProgressStore.getState().getProgress(COURSE_ID));
        if (!next || next.index >= available || used >= capMs) return false;
        const out = run('learn', capMs, next.section.id, resume?.section === next.section.id ? resume.item : undefined);
        resume = out === 'out' ? { section: next.section.id, item: store().current()!.id } : null;
        return out === 'done';
      },
      split: (cap, withinDays) => {
        const plan = splitSitting(course, useProgressStore.getState().getProgress(COURSE_ID), now, budgetMs / MIN, cap, withinDays);
        return { reviewMs: plan.reviewMinutes * MIN, learnMs: plan.learnMinutes * MIN };
      },
      unseen: () => {
        const prog = useProgressStore.getState().getProgress(COURSE_ID);
        let n = 0;
        for (let i = 0; i < available; i++) for (const id of idsOf(i)) if (!prog[id]) n++;
        return n;
      },
    };
    // What the app would have told the student this morning. The forecast
    // uses the whole course's released sections; it is scored against the
    // scenario's true exam scope only when the student told the app.
    if ((day === 0 || day === 10) && sc.examDate) {
      const f = forecast(course, progAtStart, now, budgetMs / MIN || 1);
      const known = course.sections.map((s) => sections.indexOf(s)).filter((i) => !sc.tellsScope || scope.includes(i));
      forecasts[day] = f ? { f: [f.low, f.high], ids: known.flatMap(idsOf), unseen: f.unseen } : null;
    }
    if (budgetMs > 0) policy(d);
    totalMs += used;

    const prog = useProgressStore.getState().getProgress(COURSE_ID);
    if (allStartedDay == null && scope.every((i) => idsOf(i).some((id) => prog[id]))) allStartedDay = day;
    rows.push({
      day,
      minutes: Math.round(used / MIN),
      available,
      dueAtStart,
      reviewed,
      learnedNew,
      studied: Object.keys(prog).length,
      unseen: exam.unseen,
      protecting: exam.protecting,
    });
  }

  // Exam morning.
  const score = (id: string, R: number) => (typeOf.get(id) === 'mcq' ? R + (1 - R) * 0.25 : R);
  const prog = useProgressStore.getState().getProgress(COURSE_ID);
  let expected = 0;
  let flash = 0;
  let flashN = 0;
  let held = 0;
  let never = 0;
  let app = 0;
  for (const id of scopeIds) {
    const R = recallAt(id, examAt) ?? 0;
    expected += score(id, R);
    if (typeOf.get(id) === 'flashcard') {
      flash += R;
      flashN++;
    }
    if (R >= 0.8) held++;
    if (!truth.has(id)) never++;
    app += score(id, retrievability(prog[id], examAt) ?? 0);
  }
  const n = scopeIds.length || 1;
  const truthOn = (ids: string[]) => ids.reduce((sum, id) => sum + score(id, recallAt(id, examAt) ?? 0), 0) / (ids.length || 1);
  const unseenOn = (d: number): [number, number] | null => {
    const f = forecasts[d];
    return f ? [f.unseen, f.ids.filter((id) => !truth.has(id)).length / (f.ids.length || 1)] : null;
  };
  const scored = (d: number): [number, number, number] | null => {
    const f = forecasts[d];
    return f ? [f.f[0], f.f[1], truthOn(f.ids)] : null;
  };
  const bySection = scope.map((i) => {
    const ids = idsOf(i);
    return ids.reduce((sum, id) => sum + score(id, recallAt(id, examAt) ?? 0), 0) / (ids.length || 1);
  });

  return {
    scenario: sc.name,
    seed,
    days: rows,
    metrics: {
      expectedScore: expected / n,
      flashScore: flashN ? flash / flashN : 0,
      flashReviews,
      held: held / n,
      neverStudied: never / n,
      appEstimate: app / n,
      minutes: Math.round(totalMs / MIN),
      reviewShare: totalMs ? reviewMs / totalMs : 0,
      earlyReviews: reviews ? early / reviews : 0,
      lateReviews: reviews ? late / reviews : 0,
      lateFirst: reviews ? lateFirst / reviews : 0,
      lateAfterMiss: reviews ? lateAfterMiss / reviews : 0,
      lateMature: reviews ? lateMature / reviews : 0,
      peakDue,
      allStartedDay,
      bySection,
      forecast0: scored(0),
      forecast10: scored(10),
      unseen0: unseenOn(0),
      unseen10: unseenOn(10),
    },
  };
}

/**
 * How much slower (above 1) or faster than the app's model this student
 * forgets: the scale on the app's stabilities that best explains their
 * answers, by maximum likelihood (a four-option question can be guessed).
 */
function fitScale(seen: { days: number; s: number; mcq: boolean; got: boolean }[]): number {
  let best = 1;
  let bestLl = -Infinity;
  for (let m = 0.3; m <= 3; m *= 1.05) {
    let ll = 0;
    for (const a of seen) {
      const R = Math.exp(-a.days / (a.s * m));
      const p = Math.min(0.999, Math.max(0.001, a.mcq ? R + (1 - R) * 0.25 : R));
      ll += a.got ? Math.log(p) : Math.log(1 - p);
    }
    if (ll > bestLl) {
      bestLl = ll;
      best = m;
    }
  }
  return best;
}
