import { create } from 'zustand';
import type { Course, FlashcardItem, ProblemItem } from '@/schema/course';
import { buildSessionItems, recallId, type CardKind, type SessionItem, type StudyMode } from '@/lib/sessions/buildSessionItems';
import { sectionsFor, type PracticeChoice } from '@/lib/sessions/practiceChoice';
import { isMissed, useProgressStore, type ItemResult } from './progress';
import { answerPoints } from '@/lib/grading/answerPoints';
import { answerKind } from '@/lib/grading/problemAnswer';
import { logAnswers, type HowGiven, type LoggedAnswer } from '@/lib/data/answerLog';
import { examRule } from '@/lib/scheduling/exam';
import { usePlanStore } from './plan';
import { useLearnStore } from './learn';
import { todaySitting } from '@/lib/scheduling/todaySitting';
import { measuredPace, useStudyLogStore, type AnswerEvent } from './studyLog';
import { getPersonalScale, retrievability, type Grade } from '@/lib/scheduling/memory';
import { applyPersonalScale } from '@/lib/scheduling/personalScale';
import { twinsOf } from '@/lib/progress/linkedTerms';
import { useCoursesStore } from './courses';
import { onlyStudies } from '@/lib/lecture/studies';
import { mixLectures } from '@/lib/sessions/mixLectures';
import { coverage, pickNext, reasonFor, standingByPart, type Asked, type Candidate, type PartStanding, type Reason, type Standing } from '@/lib/sessions/adaptivePick';
import { tuneIn, useQuizTune } from './quizTune';
import { dropSitting, keepSitting, keptSitting, sittingScope } from './adaptiveSitting';

/**
 * When the current card was put in front of the student. Kept outside the
 * store: it changes on every card and nothing renders from it.
 */
let shownAt = Date.now();

/**
 * The lecture a card belongs to: its own in a class's mixed Practice
 * (lib/sessions/mixLectures), else the session's.
 */
export function lectureOf(item: SessionItem, sessionCourseId: string): string {
  return item._courseId ?? sessionCourseId;
}

/**
 * A card's identity within a sitting. Two lectures can use the same item id,
 * so a mixed sitting tells them apart by lecture; anywhere else it is the id.
 */
export function cardKey(item: SessionItem): string {
  return item._courseId ? `${item._courseId}\u0000${item.id}` : item.id;
}

/** Log how long the card now showing was up, as the student leaves it. */
function logCurrentCard(state: { courseId: string | null; items: SessionItem[]; index: number }) {
  const item = state.items[state.index];
  if (!item || !state.courseId) return;
  const now = Date.now();
  useStudyLogStore.getState().logCard(lectureOf(item, state.courseId), item.type, (now - shownAt) / 1000, now);
  shownAt = now;
}

/**
 * Starts the current card's clock afresh: for a card shown again after the
 * student sat on a pause screen, which is not time spent on the card.
 */
export function restartCardTimer() {
  shownAt = Date.now();
}

interface SessionState {
  courseId: string | null;
  mode: StudyMode | null;
  items: SessionItem[];
  index: number;
  score: { got: number; missed: number };
  activeSectionId: string | null;
  answeredIndices: Set<number>;
  /** What each answered index was recorded as, so an override knows what it is correcting. */
  results: Map<number, boolean>;
  /**
   * The course's progress as the session began, so its end can show what the
   * session changed on the tree. Progress records are replaced, never
   * mutated, so holding the object is a true snapshot.
   */
  startProgress: Record<string, ItemResult>;
  /** The same for every lecture in the sitting (a mixed sitting has several). */
  startByCourse: Record<string, Record<string, ItemResult>>;
  /**
   * A class's Practice with the lectures mixed (initMixed): the lectures in
   * it, in class order. Null for a session of one lecture.
   */
  lectures: string[] | null;
  /** True once the student has advanced past the last item. */
  finished: boolean;
  /**
   * The adaptive quiz: every card it may ask (lib/sessions/adaptivePick),
   * each with its lecture in a class's sitting. `items` holds only what has
   * been asked, and the next is picked as the last is left.
   */
  adaptivePool: SessionItem[];
  /** How the adaptive quiz's cards stood as it began, for its end to compare. */
  adaptiveStart: Record<Standing, number> | null;
  /** Positions answered right but marked Not sure or "I wasn't sure": the adaptive quiz asks those again. */
  unsure: Set<number>;
  /** By position, how the answer was given: the seconds it took, and whether it was given as sure. The adaptive quiz reads both. */
  given: Map<number, { secs: number; sure?: boolean }>;
  /** True when this session started from a saved bookmark rather than item 1, until the student moves on or closes the note that says so. */
  resumed: boolean;

  /**
   * Which kind of card Review, Weakest and Missed keep (the Practice page's
   * "Kind"), or null for all of them. Set by SessionRoute before the session
   * starts and left set, so restarting or "Keep reviewing" keeps the filter.
   */
  pendingKind: CardKind | null;
  setPendingKind: (kind: CardKind | null) => void;
  /**
   * The Practice page's studies choice: 'all', one study's key
   * (lib/lecture/studies.ts), or null for every card. Set and kept like pendingKind.
   */
  pendingStudy: string | null;
  setPendingStudy: (study: string | null) => void;
  /** A Practice sitting as the student built it (lib/sessions/practiceChoice). Set and kept like pendingKind. */
  pendingPractice: PracticeChoice | null;
  setPendingPractice: (choice: PracticeChoice | null) => void;
  /**
   * The minutes the student picked for this Today sitting on the lecture
   * page ("I have 15"), or null for the planned time. Set like pendingKind;
   * a resumed sitting or Keep going ignores it.
   */
  pendingMinutes: number | null;
  setPendingMinutes: (minutes: number | null) => void;
  /** `fullDay`: Today planned at the full daily time, ignoring what was studied today ("Keep going"). */
  init: (courseId: string, course: Course, mode: StudyMode, sectionId?: string, resumeItemId?: string, fullDay?: boolean) => void;
  /**
   * A class's Practice with the lectures mixed in one sitting
   * (lib/sessions/mixLectures): each lecture's list as its own session of `mode`
   * builds it (with the pending kind and studies), spread through the
   * sitting. Each card carries its lecture, and its answer is recorded there.
   * `courseId` is the lecture the session was opened from; `resume` a
   * bookmark's card, by lecture and id. Practice modes only: not Learn or
   * Today, whose steps and plan are one lecture's.
   */
  initMixed: (courseId: string, lectures: [string, Course][], mode: StudyMode, resume?: { courseId: string; itemId: string }) => void;
  /** The section this session is scoped to, or null for the whole course. */
  sectionId: string | null;
  current: () => SessionItem | null;
  total: () => number;
  hasNext: () => boolean;
  hasPrev: () => boolean;
  next: () => boolean;
  prev: () => boolean;
  /** Records the current item's result exactly once per index, mirroring Session.record. */
  /** `grade`: how well a right answer was known, when the student said (a flip card's Hard or Easy). */
  /**
   * `sure`: a multiple-choice answer given as sure (true) or marked Not
   * sure (false), logged with the answer. It changes no schedule: the
   * simulator found both rules tried cost more than they gave
   * (sim/FINDINGS.md, 2026-11-03); the log is there to test them on real
   * answers.
   */
  record: (got: boolean, grade?: Grade, sure?: boolean) => void;
  /** Learn only: put a missed card back a few cards on. */
  requeue: (index: number) => void;
  /** Take back a requeued copy that has not been reached, when a miss is overruled. */
  unqueue: (index: number) => void;
  /**
   * The student overruling a verdict on the current item. Corrects the
   * recorded attempt — in the session tally and in stored progress — instead
   * of adding a second one. Records normally if nothing was recorded yet.
   */
  setResult: (got: boolean) => void;
  /** "I wasn't sure", after the current card was answered: its logged answer becomes not sure. */
  markUnsure: () => void;
  jumpToSection: (sectionId: string) => void;
  /**
   * Learn, at a section's start: questions first. Its reading cards still
   * ahead (definitions, flashcards shown open, explanations, worked examples,
   * figures) are dropped, so each card is asked before anything explains it,
   * the why and the passage shown after a miss; then the session moves on.
   */
  askFirst: (sectionId: string) => void;
  /** Learn: this section read here first, as usual; the next card. */
  readFirst: (sectionId: string) => void;
  /**
   * Partway into a section, the other way (the owner, 2026-11-22: "ensure
   * that you can change … even after first selecting one option and having
   * starting the section"). Questions first drops the reading still ahead;
   * read first puts the current step's reading back in front of the card on
   * screen, and the rest of the section's ahead. Answers so far are kept.
   */
  switchReading: (questionsFirst: boolean) => void;
  /**
   * The card on screen was set aside: it and every copy of it still ahead
   * leave the sitting (their file item, so a definition takes its typed term
   * with it). The caller moves the session on. `lecture`: the card's own
   * lecture, so a mixed sitting drops only that lecture's copies. `onlyId`:
   * a question the app asks on a figure, set aside by itself, so only its
   * copies go and the figure's other questions stay.
   */
  dropAhead: (fileItemId: string, lecture?: string, onlyId?: string) => void;
  /** Marks the session complete; cleared by init(). */
  finish: () => void;
  /**
   * Go straight back over what this session got wrong: the same items, just
   * the missed ones, as a fresh run. Answers are recorded as usual — and the
   * memory model gives an answer seconds after the last one almost no credit,
   * so a retry cannot inflate how well an item is held; it only teaches it.
   */
  retryMissed: () => void;
  /**
   * Ids whose latest answer in this sitting was wrong. In Learn a missed card
   * comes back until it is right, so a first miss that was put right later
   * is not still missed.
   */
  stillMissed: () => string[];
}

/** How many cards on a missed card comes back in Learn. */
const AGAIN_AFTER = 3;
/** Comes back at most this many times; after that it is left to Review. */
export const AGAIN_MAX = 3;

/** The by-position answer records, renumbered after a card is added or taken out. */
function shifted(s: { answeredIndices: Set<number>; results: Map<number, boolean>; unsure?: Set<number>; given?: SessionState['given'] }, move: (n: number) => number) {
  return {
    answeredIndices: new Set([...s.answeredIndices].map(move)),
    unsure: new Set([...(s.unsure ?? [])].map(move)),
    given: new Map([...(s.given ?? [])].map(([n, g]) => [move(n), g] as const)),
    results: new Map([...s.results].map(([n, got]) => [move(n), got] as [number, boolean])),
  };
}

/**
 * The course-file item a session card comes from: a typed term is its
 * definition's, and a question the app asks on a figure (lib/figures:
 * questions, chains, pathways, all scored as `<figure id>~…`) is that
 * figure's: the figure it is kept on when set aside by itself (schema:
 * asks_aside; the owner, 2026-12-11: "there is no way to say not needed to
 * any of the diagrams question's").
 */
export function fileItemOf(item: SessionItem): string {
  if (item.type === 'recall') return item.question ? item.id : item.target.id;
  if (item.type === 'preview') return item.target.id;
  if (isFigureMade(item)) return item.id.slice(0, item.id.indexOf('~'));
  return item.id;
}

/** A question the app made from a figure rather than one in the file. */
export function isFigureMade(item: SessionItem): boolean {
  const made = item as { figure?: unknown; chain?: unknown };
  return !!(made.figure || made.chain) && item.id.indexOf('~') > 0;
}

/**
 * Whether a card is set aside in its lecture now. A miss set aside as not on
 * the exam is not one to go over again (the owner, 2026-11-17: "when i hit
 * not on exam on a question i got wrong, it shows up again in the review what
 * you got wrong section"). Read live, so Undo on the toast puts it back.
 */
export function isSetAside(item: SessionItem, sessionCourseId: string | null): boolean {
  if (!sessionCourseId) return false;
  const course = useCoursesStore.getState().courses[lectureOf(item, sessionCourseId)];
  const id = fileItemOf(item);
  const mine = isFigureMade(item) ? item.id : null;
  return !!course?.sections.some((s) => s.items.some((i) => i.id === id && (i.set_aside || (mine && i.type === 'graphic' && i.asks_aside?.[mine]))));
}

/**
 * The cards that teach before asking: left out of a section started
 * questions first, so nothing explains a question before it is asked (the
 * owner, 2026-11-22: "when you do click skip the reading the explanations
 * still show up before questions"). The why and the passage open after a
 * miss or Not sure instead.
 */
const READING_TYPES = new Set<SessionItem['type']>(['definition', 'preview', 'explain', 'example', 'graphic', 'slides']);

/** The section's reading cards after `from`, unanswered, taken out, the answers by position moved with their cards. */
function withoutReading(
  s: { items: SessionItem[]; answeredIndices: Set<number>; results: Map<number, boolean> },
  sectionId: string,
  from: number,
) {
  const keep = s.items.map((item, n) => !(n > from && item._sectionId === sectionId && READING_TYPES.has(item.type) && !s.answeredIndices.has(n)));
  const moved = new Map<number, number>();
  let to = 0;
  keep.forEach((k, n) => {
    if (k) moved.set(n, to++);
  });
  return { items: s.items.filter((_, n) => keep[n]), ...shifted(s, (n) => moved.get(n) ?? n) };
}

const isGradable = (item: SessionItem) =>
  item.type === 'mcq' || item.type === 'multi' || item.type === 'flashcard' || item.type === 'recall' || item.type === 'problem';

/** Ephemeral, in-memory only — an active study session is not persisted. */
/**
 * A term or question never answered in this lecture but answered in another
 * one where it is the same (lib/progress/linkedTerms) starts from that record, so what the
 * student studied before answers were mirrored counts too. Only fills gaps:
 * a record this lecture already has is its own.
 */
function adoptLinkedTerms(courseId: string): void {
  const courses = useCoursesStore.getState().courses;
  const all = useProgressStore.getState().byCourse;
  const mine = all[courseId] ?? {};
  const course = courses[courseId];
  if (!course) return;
  const adopted: Record<string, ItemResult> = {};
  for (const section of course.sections) {
    for (const item of section.items) {
      // A term is scored as its typed recall; a question as itself (lib/progress/linkedTerms).
      const id = item.type === 'definition' ? recallId(item.id) : item.id;
      if (mine[id]) continue;
      const from = twinsOf(courses, courseId, id)
        .map((t) => all[t.courseId]?.[t.id])
        .filter((r): r is ItemResult => !!r && r.lastSeen != null)
        .sort((a, b) => (b.lastSeen ?? 0) - (a.lastSeen ?? 0))[0];
      if (from) {
        const { confusedWith: _ids, ...record } = from;
        void _ids;
        adopted[id] = record;
      }
    }
  }
  if (Object.keys(adopted).length)
    useProgressStore.setState((st) => ({ byCourse: { ...st.byCourse, [courseId]: { ...(st.byCourse[courseId] ?? {}), ...adopted } } }));
}

/**
 * The first card of Learn's list that comes after `itemId` in the lecture's
 * whole Learn order, or -1 when the id is not in it or nothing follows.
 */
function nextAfter(course: Course, items: SessionItem[], itemId: string, sectionId: string | undefined): number {
  const whole = buildSessionItems(course, 'learn', { progress: {}, sectionId, questionsFirst: useLearnStore.getState().everySection });
  const pos = new Map<string, number>();
  whole.forEach((i, n) => {
    if (!pos.has(i.id)) pos.set(i.id, n);
  });
  const at = pos.get(itemId) ?? pos.get(recallId(itemId));
  if (at == null) return -1;
  return items.findIndex((i) => (pos.get(i.id) ?? -1) > at);
}

/** What every new sitting starts from, whichever way it is built. */
const freshSitting = () => ({
  score: { got: 0, missed: 0 },
  answeredIndices: new Set<number>(),
  results: new Map<number, boolean>(),
  finished: false,
  unsure: new Set<number>(),
  given: new Map() as SessionState['given'],
  adaptivePool: [] as SessionItem[],
  adaptiveStart: null as Record<Standing, number> | null,
});

/**
 * One lecture's list for a mode, as a session of it asks it: init's, and
 * each lecture's part of a mixed sitting. `resuming`: Today's sitting is
 * already under way, or carries on past the plan.
 */
function listFor(
  courseId: string,
  course: Course,
  mode: StudyMode,
  { sectionId, resuming, kind, study, practice, exclude }: { sectionId?: string; resuming: boolean; kind: CardKind | null; study: string | null; practice?: PracticeChoice | null; exclude?: ReadonlySet<string> },
): { items: SessionItem[]; progress: Record<string, ItemResult> } {
  const progressStore = useProgressStore.getState();
  // Flashcards too: Practice's Flashcards row opens the deck with its choice.
  const built = mode === 'practice' || mode === 'adaptive' || mode === 'flashcards';
  const missedIds = mode === 'missed' || built ? progressStore.missedIds(courseId) : undefined;
  // Weakest-first ranks by the student's own history, so it is the one mode
  // that needs the full per-item record rather than a set of ids.
  // Weakest and Review rank by history, Terms pairs mixed-up terms from it,
  // and a question already answered right comes back typed — so every mode
  // that builds from it gets it.
  const progress = progressStore.getProgress(courseId);
  const items = buildSessionItems(course, mode, {
    missedIds,
    sectionId,
    progress,
    exam: examRule(course, progress, Date.now()),
    minutes:
      mode === 'today'
        ? // A resumed sitting is the one already under way: the time spent in it
          // is already in the day's total, so re-planning from what is left
          // would shrink it, or empty it, under the bookmark.
          (!resuming && useSessionStore.getState().pendingMinutes) ||
          todaySitting(courseId, course, progress, Date.now(), resuming).minutes
        : usePlanStore.getState().minutesFor(courseId),
    pace: measuredPace(useStudyLogStore.getState().byCourse),
    kind: kind ?? undefined,
    onlyIds: onlyStudies(course, (mode === 'practice' || mode === 'flashcards') && practice ? (practice.study ?? null) : study),
    ...(built && practice
      ? {
          practice: {
            kinds: new Set(practice.kinds),
            which: new Set(practice.which),
            order: practice.order,
            sectionIds: sectionsFor(practice, courseId),
            newCap: practice.newCap,
          },
        }
      : {}),
    questionsFirst: useLearnStore.getState().everySection,
    exclude,
  });
  return { items, progress };
}

export const useSessionStore = create<SessionState>()((set, get) => ({
  courseId: null,
  mode: null,
  items: [],
  index: 0,
  score: { got: 0, missed: 0 },
  activeSectionId: null,
  answeredIndices: new Set(),
  results: new Map(),
  startProgress: {},
  startByCourse: {},
  lectures: null,
  finished: false,
  resumed: false,
  adaptivePool: [],
  adaptiveStart: null,
  unsure: new Set(),
  given: new Map(),
  sectionId: null,
  pendingKind: null,
  setPendingKind: (kind) => set({ pendingKind: kind }),
  pendingStudy: null,
  setPendingStudy: (study) => set({ pendingStudy: study }),
  pendingPractice: null,
  setPendingPractice: (choice) => set({ pendingPractice: choice }),
  pendingMinutes: null,
  setPendingMinutes: (minutes) => set({ pendingMinutes: minutes }),

  init: (courseId, course, mode, sectionId, resumeItemId, fullDay = false) => {
    adoptLinkedTerms(courseId);
    // The student's own forgetting rate, refitted from their answers so far.
    applyPersonalScale();
    const { items, progress } = listFor(courseId, course, mode, {
      sectionId,
      resuming: fullDay || !!resumeItemId,
      kind: get().pendingKind,
      study: get().pendingStudy,
      practice: get().pendingPractice,
    });
    shownAt = Date.now();
    // Resume by id, not position: Mixed and Review Missed reshuffle each start
    // and Weakest First reorders as accuracy changes, so a saved index would
    // land on a different item. An id the list no longer holds (the item was
    // edited away, or the mode now filters it out) falls back to the start.
    // A bookmark saved before typed recall existed points at a DEFINITION, and
    // the modes that now ask for definitions rather than show them serve its
    // recall question under a different id. Without the second lookup those
    // bookmarks silently restarted from item 1.
    const find = (id: string) => items.findIndex((i) => i.id === id);
    let resumeIndex = resumeItemId
      ? find(resumeItemId) >= 0
        ? find(resumeItemId)
        : find(recallId(resumeItemId))
      : -1;
    // Learn's bookmark is the card that was on screen, and a card answered
    // before leaving is no longer in Learn's list (a step's answered cards
    // are dropped). Not found, Learn opened at the earliest step with a card
    // left: a question skipped in part 1 pulled a student in part 3 back to
    // part 1 (the owner, 2026-12-17). It carries on from the first card after
    // the bookmark in the lecture's own order; the gap behind stays, for
    // Prev, Today and the next time through.
    if (resumeItemId && resumeIndex < 0 && mode === 'learn') resumeIndex = nextAfter(course, items, resumeItemId, sectionId);
    const index = resumeIndex >= 0 ? resumeIndex : 0;
    // Carried on partway into a section started questions first: it carries
    // on that way. At a section's start its first card asks again.
    let list = { items, answeredIndices: new Set<number>(), results: new Map<number, boolean>() };
    const here = items[index];
    if (here && (mode === 'learn' || mode === 'today') && here.type !== 'slides' && useLearnStore.getState().startedQuestionsFirst(courseId, here._sectionId))
      list = withoutReading(list, here._sectionId, index);
    set({
      ...freshSitting(),
      courseId,
      mode,
      sectionId: sectionId ?? null,
      items: list.items,
      index,
      resumed: resumeIndex >= 0,
      activeSectionId: items[index]?._sectionId ?? null,
      startProgress: progress,
      startByCourse: { [courseId]: progress },
      lectures: null,
    });
    if (mode === 'adaptive') startAdaptive(items);
  },

  initMixed: (courseId, lectures, mode, resume) => {
    if (mode === 'learn' || mode === 'today' || mode === 'browse') {
      // Not a practice mode: one lecture's session, as before.
      const own = lectures.find(([id]) => id === courseId);
      if (own) get().init(courseId, own[1], mode, undefined, resume?.courseId === courseId ? resume.itemId : undefined);
      return;
    }
    for (const [id] of lectures) adoptLinkedTerms(id);
    applyPersonalScale();
    const lists = lectures.map(([id, course]) => ({
      courseId: id,
      ...listFor(id, course, mode, { resuming: false, kind: get().pendingKind, study: get().pendingStudy, practice: get().pendingPractice }),
    }));
    const items = mixLectures(lists);
    shownAt = Date.now();
    // As init: by id, and a definition's bookmark finds its typed term. Here
    // the id is only unique with its lecture.
    const find = (id: string) => items.findIndex((i) => i._courseId === resume?.courseId && i.id === id);
    const found = resume ? find(resume.itemId) : -1;
    const resumeIndex = resume && found < 0 ? find(recallId(resume.itemId)) : found;
    const index = resumeIndex >= 0 ? resumeIndex : 0;
    const startByCourse = Object.fromEntries(lists.map((l) => [l.courseId, l.progress]));
    set({
      ...freshSitting(),
      courseId,
      mode,
      sectionId: null,
      items,
      index,
      resumed: resumeIndex >= 0,
      activeSectionId: items[index]?._sectionId ?? null,
      startProgress: startByCourse[courseId] ?? useProgressStore.getState().getProgress(courseId),
      startByCourse,
      lectures: lectures.map(([id]) => id),
    });
    if (mode === 'adaptive') startAdaptive(lists.flatMap((l) => l.items.map((i) => ({ ...i, _courseId: l.courseId }))));
  },

  current: () => get().items[get().index] ?? null,
  total: () => get().items.length,
  // The adaptive quiz never runs out while it has cards: the next is picked when asked for.
  hasNext: () => get().index < get().items.length - 1 || (get().mode === 'adaptive' && get().adaptivePool.length > 0),
  hasPrev: () => get().index > 0,

  next: () => {
    // The adaptive quiz picks the next question as the last is left, from
    // every answer so far (lib/sessions/adaptivePick).
    if (get().mode === 'adaptive' && get().index >= get().items.length - 1) appendAdaptive();
    if (!get().hasNext()) return false;
    logCurrentCard(get());
    set((state) => {
      const index = state.index + 1;
      // Moved on: the note that it was picked up has been read.
      return { index, resumed: false, activeSectionId: state.items[index]?._sectionId ?? null };
    });
    return true;
  },

  prev: () => {
    if (!get().hasPrev()) return false;
    logCurrentCard(get());
    set((state) => {
      const index = state.index - 1;
      return { index, activeSectionId: state.items[index]?._sectionId ?? null };
    });
    return true;
  },

  record: (got, grade, sure) => {
    const state = get();
    const item = state.current();
    const { courseId, index } = state;
    if (!item || !courseId || state.answeredIndices.has(index)) return;

    // The tally counts first attempts: a card that came back after a miss
    // and was then got right is one miss, not a miss and a correct answer.
    const first = !item._again;
    const secs = (Date.now() - shownAt) / 1000;
    set((s) => ({
      answeredIndices: new Set(s.answeredIndices).add(index),
      results: new Map(s.results).set(index, got),
      given: new Map(s.given).set(index, { secs, ...(sure ? { sure } : {}) }),
      score: first
        ? { got: s.score.got + (got ? 1 : 0), missed: s.score.missed + (got ? 0 : 1) }
        : s.score,
    }));
    if (sure === false) set((s) => ({ unsure: new Set(s.unsure).add(index) }));
    recordAnswers([
      {
        courseId: lectureOf(item, courseId),
        item,
        got,
        grade: got || grade === 'firm' ? grade : undefined,
        sure,
        secs,
        mode: state.mode ?? undefined,
      },
    ]);
    // The adaptive quiz brings a miss back by its own plan, from the answers.
    if (state.mode === 'adaptive') return;
    // In Flashcards mode a Hard goes to the back of the deck too (the owner, 2026-12-06).
    if (!got || (grade === 'hard' && state.mode === 'flashcards')) get().requeue(index);
  },

  requeue: (index) => {
    const { mode, items } = get();
    const item = items[index];
    // Flashcards mode is a deck (the owner, 2026-12-06): a card not yet got
    // goes to the back and comes round again this sitting, until Got it.
    // The memory model is not fooled by the repeat: a second right answer
    // minutes later adds next to nothing (lib/scheduling/memory nextStability).
    if (mode === 'flashcards') {
      if (!item || item.type !== 'flashcard') return;
      set({ items: [...items, { ...item, _again: (item._again ?? 0) + 1 }] });
      return;
    }
    // The adaptive quiz re-asks a miss a few cards on too (docs/proposals/zen.md).
    const learning = mode === 'learn' || mode === 'adaptive' || (mode === 'today' && item?._step !== undefined);
    if (!learning || !item || !isGradable(item) || (item._again ?? 0) >= AGAIN_MAX) return;
    // A written answer of several points is not asked again minutes later:
    // that is memorising a list on the spot, again and again (the owner,
    // 2026-10-26). Review brings it back on a later day, which is what held
    // in the simulator (sim/FINDINGS.md, 2026-10-12).
    if (item.type === 'flashcard' && (answerPoints(item)?.points.length ?? 0) >= 2) return;
    // Nor a problem: its whole solution was just shown, so minutes later it
    // would be worked from memory of that, not from the method.
    if (item.type === 'problem') return;
    // Until it is right once, and no more: a higher bar in the first sitting
    // buys nothing that lasts once it is relearned on a later day (Vaughn,
    // Dunlosky & Rawson 2016, in docs/evidence.md). Review is that later day.
    // It stays in its own step: a few cards on, or as the step's last card
    // if the step ends sooner. A miss that came back in the next step, still
    // labelled with the old one, was a friend's complaint.
    let end = index;
    while (end + 1 < items.length && items[end + 1]._block === item._block) end++;
    let at = Math.min(index + 1 + AGAIN_AFTER, end + 1);
    // Before the step's question to write, which is asked last as the
    // thorough test (lib/sessions/learnSteps): a retry after it read as the order
    // going wrong (the owner, 2026-10-26). Unless that is straight after itself.
    const writing = items.findIndex((i, n) => n > index + 1 && n < at && ((i.type === 'flashcard' && !!answerPoints(i)) || i.type === 'problem'));
    if (writing > 0) at = writing;
    // Never straight after itself: with nothing in between it is only the
    // answer just seen, clicked again. Left to the catch-up and Review.
    if (at === index + 1) return;
    const copy: SessionItem = { ...item, _again: (item._again ?? 0) + 1 };
    // Answers are kept by position, so anything already answered past the
    // insertion (reached by going back with Prev) moves along with its card.
    set((s) => ({
      items: [...items.slice(0, at), copy, ...items.slice(at)],
      ...shifted(s, (n) => (n >= at ? n + 1 : n)),
    }));
  },

  unqueue: (index) => {
    const { items } = get();
    const item = items[index];
    if (!item) return;
    const pending = items.findIndex((i, n) => n > index && i.id === item.id && (i._again ?? 0) > (item._again ?? 0));
    if (pending < 0 || get().answeredIndices.has(pending)) return;
    set((s) => ({
      items: items.filter((_, n) => n !== pending),
      ...shifted(s, (n) => (n > pending ? n - 1 : n)),
    }));
  },

  setResult: (got) => {
    const state = get();
    const item = state.current();
    const { courseId, index } = state;
    if (!item || !courseId) return;
    const was = state.results.get(index);
    if (was === undefined) {
      state.record(got);
      return;
    }
    if (was === got) return;
    const first = !item._again;
    set((s) => ({
      results: new Map(s.results).set(index, got),
      score: first
        ? { got: s.score.got + (got ? 1 : -1), missed: s.score.missed + (got ? -1 : 1) }
        : s.score,
    }));
    reviseAnswer(lectureOf(item, courseId), item.id, got);
    if (state.mode === 'adaptive') return;
    if (got) get().unqueue(index);
    else get().requeue(index);
  },

  markUnsure: () => {
    const { courseId, index } = get();
    const item = get().current();
    if (!item || !courseId || !get().answeredIndices.has(index)) return;
    set((s) => ({ unsure: new Set(s.unsure).add(index) }));
    useStudyLogStore.getState().markUnsure(lectureOf(item, courseId), item.id);
    logAnswers([{ c: lectureOf(item, courseId), i: item.id, at: Date.now(), kind: 'unsure' }]);
  },

  jumpToSection: (sectionId) => {
    const idx = get().items.findIndex((i) => i._sectionId === sectionId);
    if (idx < 0) return;
    logCurrentCard(get());
    set({ index: idx, activeSectionId: sectionId });
  },

  dropAhead: (fileItemId, lecture, onlyId) => {
    const { items, index, courseId } = get();
    // In a mixed sitting two lectures can share an item id: only this lecture's goes.
    // A question set aside by itself takes only its own copies (onlyId), never its figure's other questions.
    const same = (item: SessionItem) =>
      fileItemOf(item) === fileItemId && (!onlyId || item.id === onlyId) && (!lecture || !courseId || lectureOf(item, courseId) === lecture);
    const keep = items.map((item, n) => n <= index || !same(item) || get().answeredIndices.has(n));
    const moved = new Map<number, number>();
    let to = 0;
    keep.forEach((k, n) => {
      if (k) moved.set(n, to++);
    });
    set((s) => ({
      items: items.filter((_, n) => keep[n]),
      adaptivePool: s.adaptivePool.filter((i) => !same(i)),
      ...shifted(s, (n) => moved.get(n) ?? n),
    }));
  },

  askFirst: (sectionId) => {
    const { items, index, courseId } = get();
    if (courseId) useLearnStore.getState().setQuestionsFirst(lectureOf(items[index] ?? items[0], courseId), sectionId, true);
    set((s) => withoutReading(s, sectionId, s.index));
    get().next();
  },

  readFirst: (sectionId) => {
    const { items, index, courseId } = get();
    if (courseId && items[index]) useLearnStore.getState().setQuestionsFirst(lectureOf(items[index], courseId), sectionId, false);
    get().next();
  },

  switchReading: (questionsFirst) => {
    const { items, index, courseId, mode, sectionId } = get();
    const here = items[index];
    if (!here || !courseId || (mode !== 'learn' && mode !== 'today')) return;
    const lecture = lectureOf(here, courseId);
    useLearnStore.getState().setQuestionsFirst(lecture, here._sectionId, questionsFirst);
    if (questionsFirst) {
      set((s) => withoutReading(s, here._sectionId, s.index));
      return;
    }
    const course = useCoursesStore.getState().courses[lecture];
    if (!course) return;
    const fresh = listFor(lecture, course, mode, {
      sectionId: sectionId ?? undefined,
      resuming: true,
      kind: null,
      study: null,
    }).items;
    const at = fresh.findIndex((i) => i.id === here.id && !i._again);
    if (at < 0) return;
    // The step's reading before this card, not already met in this sitting.
    const seen = new Set(items.slice(0, index).map((i) => i.id));
    let from = at;
    while (from > 0 && fresh[from - 1]._sectionId === here._sectionId && fresh[from - 1]._step === fresh[at]._step) from--;
    const reading = fresh.slice(from, at).filter((i) => READING_TYPES.has(i.type) && i.type !== 'slides' && !seen.has(i.id));
    const ahead = fresh.slice(at);
    set((s) => ({
      items: [...s.items.slice(0, index), ...reading, ...ahead],
      // What was answered past here belongs to cards now rebuilt: only answers up to here are kept.
      answeredIndices: new Set([...s.answeredIndices].filter((n) => n < index)),
      results: new Map([...s.results].filter(([n]) => n < index)),
    }));
  },

  finish: () => {
    logCurrentCard(get());
    set({ finished: true });
    // The quiz's sitting is over: the next one starts afresh (store/adaptiveSitting).
    if (get().mode === 'adaptive') dropSitting();
  },

  stillMissed: () => {
    const { items, results, courseId } = get();
    const last = new Map<string, boolean>();
    for (const [i, got] of [...results].sort((a, b) => a[0] - b[0])) {
      const item = items[i];
      if (item && !isSetAside(item, courseId)) last.set(cardKey(item), got);
    }
    return [...last].filter(([, got]) => !got).map(([id]) => id);
  },

  retryMissed: () => {
    const { items } = get();
    const ids = new Set(get().stillMissed());
    const seen = new Set<string>();
    const missed = items
      .filter((item) => {
        const key = cardKey(item);
        if (!ids.has(key) || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((item) => ({ ...item, _again: undefined }));
    if (!missed.length) return;
    set({
      items: missed,
      index: 0,
      resumed: false,
      score: { got: 0, missed: 0 },
      activeSectionId: missed[0]._sectionId,
      answeredIndices: new Set(),
      results: new Map(),
      finished: false,
    });
  },
}));

/**
 * One answer into the memory model and the study log, with the same term in
 * the student's other lectures. Every way of answering a card goes through
 * here: a study session (record, above) and a practice test (TestRoute).
 */
/** The adaptive quiz's cards as the engine reads them, each with its record from before the sitting. */
function adaptiveCandidates(): { cands: Candidate[]; now: number } {
  const { adaptivePool, startByCourse, courseId } = useSessionStore.getState();
  const now = Date.now();
  const courses = useCoursesStore.getState().courses;
  const rules = new Map<string, ReturnType<typeof examRule> | null>();
  const ruleFor = (lecture: string) => {
    if (!rules.has(lecture)) {
      const course = courses[lecture];
      rules.set(lecture, course ? examRule(course, startByCourse[lecture] ?? {}, now) : null);
    }
    return rules.get(lecture) ?? null;
  };
  const cands = adaptivePool
    .filter((item) => !isSetAside(item, courseId))
    .map((item) => {
      const lecture = lectureOf(item, courseId ?? '');
      const examAt = ruleFor(lecture)?.forItem(item.id) ?? null;
      return { key: cardKey(item), item, record: startByCourse[lecture]?.[item.id], examAt };
    });
  return { cands, now };
}

/** The sitting's questions so far, in order, as the engine reads them. */
function adaptiveAsked(): Asked[] {
  const { items, results, unsure, given } = useSessionStore.getState();
  return items.map((item, n) => ({ key: cardKey(item), got: results.get(n) ?? null, unsure: unsure.has(n), ...given.get(n) }));
}

/** How the adaptive quiz's chosen cards stand now: not asked yet, shaky, solid. */
export function adaptiveCoverage(): Record<Standing, number> {
  const { cands, now } = adaptiveCandidates();
  return coverage(cands, adaptiveAsked(), now);
}

/** How each part of the adaptive quiz's scope stands now, named: a lecture's sections, or a class's lectures. */
export function adaptiveParts(): PartStanding[] {
  const { cands, now } = adaptiveCandidates();
  const courses = useCoursesStore.getState().courses;
  const here = useSessionStore.getState().courseId ?? undefined;
  return standingByPart(cands, adaptiveAsked(), now).map((p) => ({
    ...p,
    // A sitting on one lecture does not mark its cards with it.
    courseId: p.courseId ?? here,
    title: p.sectionId == null && p.courseId ? (courses[p.courseId]?.metadata.title ?? p.title) : p.title,
  }));
}

/** Why the card at `index` was asked, from what came before it. */
export function adaptiveReason(index: number): Reason | null {
  const { cands, now } = adaptiveCandidates();
  const asked = adaptiveAsked();
  const card = cands.find((c) => c.key === asked[index]?.key);
  return card ? reasonFor(card, asked.slice(0, index), now) : null;
}

/** Put the engine's next question at the end of the sitting. False when there is nothing to ask. */
function appendAdaptive(): boolean {
  const { cands, now } = adaptiveCandidates();
  const asked = adaptiveAsked();
  const { courseId } = useSessionStore.getState();
  const { byPart } = useQuizTune.getState();
  const next = pickNext(cands, asked, { now, tune: (lecture, section) => tuneIn(byPart, lecture ?? courseId ?? '', section) });
  if (!next) return false;
  // Asked before in this sitting: the tally counts first attempts only.
  const times = asked.filter((a) => a.key === next.key).length;
  const item: SessionItem = times ? { ...next.item, _again: times } : next.item;
  useSessionStore.setState((s) => ({ items: [...s.items, item] }));
  return true;
}

/** Begin an adaptive quiz on these cards: nothing asked yet, the first question picked. */
function startAdaptive(all: SessionItem[]): void {
  // A question in two of the chosen lectures (a lecture and its exam-review
  // file) is one card: answering it counts for both (lib/progress/linkedTerms).
  const courses = useCoursesStore.getState().courses;
  const { courseId } = useSessionStore.getState();
  const taken = new Set<string>();
  const pool = all.filter((item) => {
    const lecture = lectureOf(item, courseId ?? '');
    if (taken.has(`${lecture}|${item.id}`)) return false;
    taken.add(`${lecture}|${item.id}`);
    for (const t of twinsOf(courses, lecture, item.id)) taken.add(`${t.courseId}|${t.id}`);
    return true;
  });
  useSessionStore.setState({ adaptivePool: pool, items: [], index: 0, resumed: false });
  // The same quiz reloaded, or opened again within a few hours before it
  // was stopped: it carries on from its answers (store/adaptiveSitting).
  const kept = keptSitting(adaptiveScope(), Date.now());
  if (kept) useSessionStore.setState((s) => ({ startByCourse: asItBegan(s.startByCourse, kept) }));
  useSessionStore.setState({ adaptiveStart: adaptiveCoverage() });
  if (kept) carryOn(kept, pool);
  else useQuizTune.getState().newSitting();
  appendAdaptive();
  const items = useSessionStore.getState().items;
  useSessionStore.setState({ index: items.length - 1, activeSectionId: items.at(-1)?._sectionId ?? null });
}

/** What makes two quizzes the same sitting: the lecture, the lectures in it and the setup's ticks. */
function adaptiveScope(): string {
  const { courseId, lectures, pendingPractice } = useSessionStore.getState();
  const choice = pendingPractice ? { ...pendingPractice, kinds: [...pendingPractice.kinds].sort() } : null;
  return sittingScope(courseId ?? '', lectures, choice);
}

/** The records as they stood before a kept sitting: its own answers are in it, and must not count as an earlier day's too. */
function asItBegan(now: SessionState['startByCourse'], kept: NonNullable<ReturnType<typeof keptSitting>>): SessionState['startByCourse'] {
  const out = { ...now };
  for (const a of kept.asked) {
    if (!a.first || !out[a.c]?.[a.id]) continue;
    out[a.c] = { ...out[a.c] };
    delete out[a.c][a.id];
  }
  return out;
}

/** Put a kept sitting's answers back as this sitting's, in order: the engine plans from them as if it never stopped. */
function carryOn(kept: NonNullable<ReturnType<typeof keptSitting>>, pool: SessionItem[]): void {
  const { courseId } = useSessionStore.getState();
  const byKey = new Map(pool.map((item) => [`${lectureOf(item, courseId ?? '')}\u0000${item.id}`, item]));
  const items: SessionItem[] = [];
  const results = new Map<number, boolean>();
  const unsure = new Set<number>();
  const given: SessionState['given'] = new Map();
  const times = new Map<string, number>();
  const score = { got: 0, missed: 0 };
  for (const a of kept.asked) {
    const item = byKey.get(`${a.c}\u0000${a.id}`);
    // A card set aside, or a lecture edited, since: left out.
    if (!item) continue;
    const n = times.get(cardKey(item)) ?? 0;
    times.set(cardKey(item), n + 1);
    if (!n) score[a.got ? 'got' : 'missed']++;
    results.set(items.length, a.got);
    if (a.unsure) unsure.add(items.length);
    if (a.secs != null) given.set(items.length, { secs: a.secs, ...(a.sure ? { sure: true } : {}) });
    items.push(n ? { ...item, _again: n } : item);
  }
  if (!items.length) return;
  useSessionStore.setState({
    items,
    results,
    answeredIndices: new Set(results.keys()),
    unsure,
    given,
    score,
    resumed: true,
    ...(kept.start ? { adaptiveStart: kept.start } : {}),
  });
}

// Every answer in the quiz keeps the sitting, so a reload carries it on.
useSessionStore.subscribe((s, before) => {
  if (s.mode !== 'adaptive' || s.finished || (s.results === before.results && s.unsure === before.unsure)) return;
  const answered = [...s.results.keys()].sort((a, b) => a - b);
  // A sitting starting has nothing to keep, and must not wipe the one it may carry on.
  if (!answered.length) return;
  keepSitting({
    scope: adaptiveScope(),
    asked: answered.map((n) => {
      const item = s.items[n];
      const c = lectureOf(item, s.courseId ?? '');
      return {
        c,
        id: item.id,
        got: s.results.get(n)!,
        ...(s.unsure.has(n) ? { unsure: true } : {}),
        ...s.given.get(n),
        ...(s.startByCourse[c]?.[item.id] ? {} : { first: true }),
      };
    }),
    start: s.adaptiveStart,
    savedAt: Date.now(),
  });
});

/** How a card's answer was given, for the answer log (lib/data/answerLog). */
function howGiven(item: { type: string }): HowGiven | undefined {
  try {
    return howGivenOf(item);
  } catch {
    // Never in the way of the answer itself.
    return undefined;
  }
}

function howGivenOf(item: { type: string }): HowGiven | undefined {
  switch (item.type) {
    case 'mcq':
    case 'multi':
      return 'picked';
    case 'recall':
      return 'typed';
    case 'flashcard':
      return answerPoints(item as FlashcardItem) ? 'written' : 'flipped';
    case 'problem':
      return answerKind(item as ProblemItem) === 'self' ? 'worked' : 'typed';
    default:
      return undefined;
  }
}

interface AnswerGiven {
  courseId: string;
  item: { id: string; type: string };
  got: boolean;
  grade?: Grade;
  sure?: boolean;
  /** Seconds the card was up before the answer, where timed. */
  secs?: number;
  mode?: string;
}

/**
 * Several answers at once (a practice test's whole batch): one write per
 * lecture to each store, rather than two for every card, which on a big
 * library froze a phone for a moment when a 40-question test was marked.
 * Each is also kept whole in the answer log (lib/data/answerLog), with the
 * same time as its progress, so replaying the log gives the same records.
 */
export function recordAnswers(answers: AnswerGiven[]): void {
  const now = Date.now();
  const scale = getPersonalScale();
  const courses = useCoursesStore.getState().courses;
  const events = new Map<string, AnswerEvent[]>();
  const results = new Map<string, { itemId: string; got: boolean; grade?: Grade }[]>();
  const kept: LoggedAnswer[] = [];
  const add = <T,>(m: Map<string, T[]>, k: string, v: T) => m.set(k, [...(m.get(k) ?? []), v]);
  for (const { courseId, item, got, grade, sure, secs, mode } of answers) {
    const before = useProgressStore.getState().getProgress(courseId)[item.id];
    add(events, courseId, {
      at: now,
      type: item.type,
      got,
      sinceHours: before?.lastSeen != null ? (now - before.lastSeen) / 3_600_000 : null,
      // The record keeps the memory before its latest answer; stability
      // that did not rise means that answer was a miss.
      afterMiss: isMissed(before),
      predicted: retrievability(before, now),
      scale,
      ...(got && grade === 'hard' ? { grade: 'hard' as const } : !got && grade === 'firm' ? { grade: 'firm' as const } : {}),
      ...(sure != null ? { sure } : {}),
      item: item.id,
    });
    add(results, courseId, { itemId: item.id, got, ...(grade ? { grade } : {}) });
    const how = howGiven(item);
    kept.push({
      c: courseId,
      i: item.id,
      at: now,
      got,
      type: item.type,
      ...(how ? { how } : {}),
      ...(grade ? { grade } : {}),
      ...(sure != null ? { sure } : {}),
      ...(secs != null && secs >= 0 ? { secs: Math.round(secs * 10) / 10 } : {}),
      ...(mode ? { mode } : {}),
    });
    // The same term in the student's other lectures (lib/progress/linkedTerms).
    for (const twin of twinsOf(courses, courseId, item.id)) {
      add(results, twin.courseId, { itemId: twin.id, got, ...(grade ? { grade } : {}) });
      kept.push({ c: twin.courseId, i: twin.id, at: now, got, ...(grade ? { grade } : {}), twinOf: `${courseId}|${item.id}` });
    }
  }
  for (const [courseId, list] of events) useStudyLogStore.getState().logAnswers(courseId, list);
  for (const [courseId, list] of results) useProgressStore.getState().recordResults(courseId, list, now);
  logAnswers(kept);
}

/**
 * The student overruling the verdict on a card's latest answer: corrected in
 * its progress and its twins' (store/progress reviseResult), and kept in the
 * answer log as a correction, not a second answer.
 */
export function reviseAnswer(courseId: string, itemId: string, got: boolean): void {
  const at = Date.now();
  const kept: LoggedAnswer[] = [{ c: courseId, i: itemId, at, kind: 'revise', got }];
  useProgressStore.getState().reviseResult(courseId, itemId, got);
  for (const twin of twinsOf(useCoursesStore.getState().courses, courseId, itemId)) {
    useProgressStore.getState().reviseResult(twin.courseId, twin.id, got);
    kept.push({ c: twin.courseId, i: twin.id, at, kind: 'revise', got, twinOf: `${courseId}|${itemId}` });
  }
  logAnswers(kept);
}
