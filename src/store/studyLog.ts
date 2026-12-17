import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { byCourseStorage } from '@/lib/data/byCourseStorage';

/**
 * What studying actually looks like on this device: how long cards take,
 * and how answers go after a gap.
 *
 * The app plans sittings with guessed seconds per card, and the simulator
 * rests on guessed forgetting (sim/FINDINGS.md). This is where the guesses
 * get replaced: card times feed Today's sizing directly (`pace`), and the
 * answer log is what the simulator's student is calibrated against — above
 * all, how fast a missed card is forgotten, the one number the audit found
 * everything else waits on.
 *
 * Local only, capped, and never exported with a course.
 */

export interface CardTime {
  /** Card type as the session shows it: definition, recall, mcq, … */
  type: string;
  seconds: number;
}

export interface AnswerEvent {
  at: number;
  type: string;
  got: boolean;
  /** Hours since this card was last answered, or null the first time. */
  sinceHours: number | null;
  /** Whether that last answer was a miss. */
  afterMiss: boolean;
  /** Recall the app's model expected at this moment, or null the first time. */
  predicted: number | null;
  /** The personal scale `predicted` was read with (lib/scheduling/personalScale); 1 when absent. */
  scale?: number;
  /**
   * A flip card got right and called Hard (lib/scheduling/memory Grade); absent for Got
   * it and every other card. Kept to test, on real answers, whether Hard
   * cards do fade sooner (sim/FINDINGS.md, 2026-11-03).
   */
  grade?: 'hard' | 'firm';
  /** A multiple-choice answer: whether it was given as sure (Not sure left untapped). Absent elsewhere. */
  sure?: boolean;
  /** The card answered, so "I wasn't sure" after the answer can find it (markUnsure). Absent on older entries. */
  item?: string;
}

export interface CourseLog {
  times: CardTime[];
  answers: AnswerEvent[];
  /** Seconds studied, by local date (YYYY-MM-DD). */
  days: Record<string, number>;
  /**
   * The lecture was removed from the library: only its days are kept, for
   * the heatmap (the owner, 2026-11-11: "even if u dont study that anymore
   * it doesnt mean you didnt spend real time studying it"). Sync keeps a
   * log so marked after its lecture is gone (lib/data/syncMerge).
   */
  removed?: boolean;
  /**
   * A removed lecture's class code and title, kept so its time still counts
   * under its class (the owner, 2026-11-11: "even if ur done with a lecture
   * that doesnt mean you didnt spend 500 hours studying it"). A few bytes.
   */
  code?: string;
  title?: string;
}

// Sized so a course's log stays under about 100 KB: it shares the browser's
// ~5 MB with the courses and progress, and those matter more (see also
// lib/data/safeStorage.ts, which drops the log first when storage is full).
const MAX_TIMES = 500;
export const MAX_ANSWERS = 800;
/** Under a second, the card was skipped past, not studied. */
const MIN_CARD_SECONDS = 1;
/** A card left open longer than this was not being studied. */
const MAX_CARD_SECONDS = 180;

/** Only the fields set, so a log without a code carries no empty key. */
export const pickKept = (k: { code?: string; title?: string }) => ({
  ...(k.code?.trim() ? { code: k.code.trim() } : {}),
  ...(k.title?.trim() ? { title: k.title.trim() } : {}),
});

const EMPTY: CourseLog = { times: [], answers: [], days: {} };

const round = (x: number | null, places: number) => (x == null ? null : Number(x.toFixed(places)));
const compact = (e: AnswerEvent): AnswerEvent => ({ ...e, sinceHours: round(e.sinceHours, 2), predicted: round(e.predicted, 3) });

export const dayKey = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

interface StudyLogState {
  byCourse: Record<string, CourseLog>;
  logCard: (courseId: string, type: string, seconds: number, at: number) => void;
  logAnswer: (courseId: string, event: AnswerEvent) => void;
  /** Several answers in one write (a practice test's whole batch). */
  logAnswers: (courseId: string, events: AnswerEvent[]) => void;
  /**
   * "I wasn't sure", tapped after the answer (the owner, 2026-11-20): the
   * card's latest answer is logged as not sure, as Not sure before checking is.
   */
  markUnsure: (courseId: string, itemId: string) => void;
  clear: (courseId?: string) => void;
  /** A lecture removed from the library: keep its days of study, drop the rest. */
  retire: (courseId: string, kept?: { code?: string; title?: string }) => void;
}

export const useStudyLogStore = create<StudyLogState>()(
  persist(
    (set, get) => ({
      byCourse: {},
      logCard: (courseId, type, seconds, at) => {
        if (!(seconds >= MIN_CARD_SECONDS)) return;
        const s = Math.min(MAX_CARD_SECONDS, seconds);
        set((state) => {
          const log = state.byCourse[courseId] ?? EMPTY;
          const day = dayKey(at);
          return {
            byCourse: {
              ...state.byCourse,
              [courseId]: {
                ...log,
                times: [...log.times, { type, seconds: Math.round(s) }].slice(-MAX_TIMES),
                days: { ...log.days, [day]: (log.days[day] ?? 0) + s },
              },
            },
          };
        });
      },
      logAnswer: (courseId, event) => get().logAnswers(courseId, [event]),
      logAnswers: (courseId, events) =>
        set((state) => {
          if (!events.length) return state;
          const log = state.byCourse[courseId] ?? EMPTY;
          return {
            byCourse: { ...state.byCourse, [courseId]: { ...log, answers: [...log.answers, ...events.map(compact)].slice(-MAX_ANSWERS) } },
          };
        }),
      markUnsure: (courseId, itemId) =>
        set((state) => {
          const log = state.byCourse[courseId];
          if (!log) return state;
          let at = -1;
          for (let i = log.answers.length - 1; i >= 0; i--) if (log.answers[i].item === itemId) { at = i; break; }
          if (at < 0 || log.answers[at].sure === false) return state;
          const answers = log.answers.map((a, i) => (i === at ? { ...a, sure: false } : a));
          return { byCourse: { ...state.byCourse, [courseId]: { ...log, answers } } };
        }),
      retire: (courseId, kept = {}) =>
        set((state) => {
          const log = state.byCourse[courseId];
          const rest = { ...state.byCourse };
          if (log && Object.keys(log.days ?? {}).length) rest[courseId] = { times: [], answers: [], days: log.days, removed: true, ...pickKept(kept) };
          else delete rest[courseId];
          return { byCourse: rest };
        }),
      clear: (courseId) =>
        set((state) => {
          if (!courseId) return { byCourse: {} };
          const rest = { ...state.byCourse };
          delete rest[courseId];
          return { byCourse: rest };
        }),
    }),
    // A lecture to a key, and only the lecture studied is written (lib/data/byCourseStorage).
    { name: 'arborous:study-log', storage: byCourseStorage<{ byCourse: Record<string, CourseLog> }>(), partialize: (state) => ({ byCourse: state.byCourse }) },
  ),
);

/** Enough of one card type to trust its median. */
const MIN_SAMPLES = 15;

/**
 * Median seconds per card type across every course on this device, for the
 * types with enough samples; the rest keep the built-in guesses.
 */
/** The key in a pace record for the share of first tries missed (not a card type). */
export const AGAIN_KEY = 'again';
/** First tries missed, before there are answers: the owner's first sittings missed about a third. */
export const AGAIN_SHARE = 0.3;
const AGAIN_PRIOR = 20;

export function measuredPace(byCourse: Record<string, CourseLog>): Record<string, number> {
  const byType = new Map<string, number[]>();
  for (const log of Object.values(byCourse)) {
    for (const t of log.times.slice(-400)) {
      const list = byType.get(t.type) ?? [];
      list.push(t.seconds);
      byType.set(t.type, list);
    }
  }
  const out: Record<string, number> = {};
  for (const [type, list] of byType) {
    if (list.length < MIN_SAMPLES) continue;
    const sorted = [...list].sort((a, b) => a - b);
    // A floor, so a run of fast taps can never make a sitting limitless.
    out[type] = Math.max(3, sorted[Math.floor(sorted.length / 2)]);
  }
  // Share of first tries missed: each comes back in its step (store/session,
  // requeue), so new material takes longer than its cards. Pulled toward
  // AGAIN_SHARE until there are answers to say otherwise.
  const firsts = Object.values(byCourse).flatMap((log) => log.answers.filter((a) => a.sinceHours == null));
  const missed = firsts.filter((a) => !a.got).length;
  out[AGAIN_KEY] = (missed + AGAIN_SHARE * AGAIN_PRIOR) / (firsts.length + AGAIN_PRIOR);
  return out;
}
