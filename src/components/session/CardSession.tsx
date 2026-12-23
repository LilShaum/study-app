/**
 * The study screen for every mode but Browse: one card at a time, its keys, the glossary beside it, pauses between Learn steps.
 */
import { partCount } from '@/lib/sessions/partCount';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sessionHome, type SessionFrom } from '@/lib/sessions/sessionHome';
import { useKeyboardShortcuts } from '@/lib/ui/useKeyboardShortcuts';
import type { Course } from '@/schema/course';
import { buildSessionItems, type SessionItem, type StudyMode } from '@/lib/sessions/buildSessionItems';
import { useSessionStore, restartCardTimer, fileItemOf, isFigureMade, isSetAside, lectureOf, cardKey, adaptiveCoverage, adaptiveParts, adaptiveReason } from '@/store/session';
import { onlyStudies } from '@/lib/lecture/studies';
import { toast } from '@/store/toast';
import { resumesOnOpen, takeReload, useResumeStore } from '@/store/resume';
import { dropSitting } from '@/store/adaptiveSitting';
import { syncAfterStudy } from '@/lib/data/autoSync';
import { CourseTree } from '@/components/CourseTree';
import { EMPTY_PROGRESS, useProgressStore } from '@/store/progress';
import { ItemRenderer } from '@/components/items/ItemRenderer';
import { SectionJump } from './SectionJump';
import { SessionGlossary } from './SessionGlossary';
import { AdaptiveBar } from './AdaptiveBar';
import { classGlossaryOf, lectureGlossaryOf } from '@/lib/lecture/glossary';
import { SessionRail } from './SessionRail';
import type { CardStage } from '@/lib/ui/useReportStage';
import { useMediaQuery, WIDE } from '@/lib/ui/useMediaQuery';
import { useSwipe } from '@/lib/ui/useSwipe';
import { ThumbBar } from '@/components/ThumbBar';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { SessionEnd } from './SessionEnd';
import type { Reason } from '@/lib/sessions/adaptivePick';
import { CATCH_UP_HOURS, missedThisSitting, nextDueAt, whenLabel } from '@/lib/scheduling/memory';
import { examRule } from '@/lib/scheduling/exam';
import { useCoursesStore } from '@/store/courses';
import { useLearnStore } from '@/store/learn';
import { measuredPace, useStudyLogStore } from '@/store/studyLog';
import { todayAcrossCourses, type CourseToday } from '@/lib/scheduling/libraryToday';
import { plannedMinutes, studiedToday, todaySitting } from '@/lib/scheduling/todaySitting';
import { CATCH_UP_MINUTES, PART_GAP_HOURS } from '@/lib/scheduling/today';
import { sectionsToLearn } from '@/lib/scheduling/nextToLearn';
import { lectureName, lecturesOf } from '@/lib/progress/classExams';
import { choiceCount, choiceLink, choiceOf, countBasis, practiceCount, practiceLink } from '@/lib/sessions/practice';
import { encodeChoice } from '@/lib/sessions/practiceChoice';
import { answerPoints } from '@/lib/grading/answerPoints';
import { answerKind } from '@/lib/grading/problemAnswer';
import { termPicked } from '@/lib/sessions/mixUps';
import { type CardMode, MODE_LABELS, NAV_HINTS, MULTI_HINTS, KEY_HINTS, WRITTEN_HINTS, STEPS_HINTS, ONE_POINT_HINTS, keyText, keysFor, EMPTY_COPY } from './cardModes';
import { comesBackFor, ideaFor, Pause, shortName } from './cardHelpers';
import { StepLine } from './StepLine';

/** Why the adaptive quiz asks a card, above it. */
const REASON_WORDS: Record<Reason, string> = {
  new: 'New',
  missed: 'Back because you missed it',
  'put right': 'Back because you missed it before getting it right',
  unsure: 'Back because you weren’t sure',
  fading: 'Back because it has been a while',
  checking: 'You got this right: a quick check',
};

/** The cards that ask: while one is unanswered the glossary stays shut. */
/** How soon after a check a second Enter may move on: a double tap is not a decision. */
const ENTER_GAP_MS = 350;

const QUESTION_TYPES = new Set<SessionItem['type']>(['mcq', 'multi', 'flashcard', 'recall', 'problem']);

/** How far back (and ahead, after Prev) answered cards stay as they were left. */
const KEEP_NEAR = 15;
const uids = new WeakMap<SessionItem, number>();
let lastUid = 0;
/** A card's key for the sitting: the object, so it holds while cards are added or dropped around it. */
function cardUid(item: SessionItem): number {
  let uid = uids.get(item);
  if (uid === undefined) uids.set(item, (uid = ++lastUid));
  return uid;
}

interface CardSessionProps {
  courseId: string;
  course: Course;
  mode: CardMode;
  /** Scope the session to one section; undefined studies the whole course. */
  sectionId?: string;
  /** Start from the saved bookmark for this course rather than at item 1. */
  resume?: boolean;
  /** Today from a class page: the next lecture offered is the class's. */
  classCode?: string;
  /**
   * This lecture only, so the end offers no next lecture: the class
   * Practice's choice was one lecture, or Today was started from the
   * library's one-lecture row rather than its Start for the whole day
   * (docs/proposals/design-audit.md §3A).
   */
  single?: boolean;
  /**
   * With classCode: the class's lectures mixed in one sitting
   * (store/session initMixed), rather than this lecture and then the next.
   */
  mixed?: boolean;
  /** The page it was started from, when that is not its lecture (lib/sessions/sessionHome). */
  from?: SessionFrom;
}

/** Every mode except Browse — one item at a time. */
/** A built Practice sitting's choice, as its bookmark keeps it. */
function practiceKeyOf(mode: StudyMode): string | null {
  const p = mode === 'practice' || mode === 'flashcards' ? useSessionStore.getState().pendingPractice : null;
  return p ? encodeChoice(p) : null;
}

export function CardSession({ courseId, course, mode, sectionId, resume = false, classCode, single = false, mixed = false, from }: CardSessionProps) {
  const navigate = useNavigate();
  // A practice session opened from a class's Practice runs through the class:
  // its ways out lead back there, and its end offers the next lecture.
  const practiceClass = classCode && mode !== 'today' && mode !== 'learn' ? classCode : undefined;
  // The class's lectures mixed in one sitting: every card carries its own
  // lecture, and everything done to a card is done in that lecture.
  const mixedClass = practiceClass && mixed && !single ? practiceClass : undefined;
  // Its ways out go back to the page it was started from (lib/sessions/sessionHome).
  const { home, homeLabel } = sessionHome({ courseId, classCode, practiceClass, from });
  // The lecture's glossary, beside the card on a wide screen, with the terms it
  // uses that its class's other lectures define; a mixed sitting has the whole
  // class's (it had none, the owner, 2026-12-15: "the glossary has been gone forever").
  const allCourses = useCoursesStore((s) => s.courses);
  const glossary = useMemo(
    () => (mixedClass ? classGlossaryOf(allCourses, mixedClass) : lectureGlossaryOf({ ...allCourses, [courseId]: course }, courseId)),
    [allCourses, course, courseId, mixedClass],
  );
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  /** The card whose answered question had the margin's glossary opened (1280px up). */
  // The margin glossary is the student's to open, on every card, and stays
  // open once they have opened it (the owner, 2026-12-06: closed until they
  // open it, never opened for them).
  const [marginOpen, setMarginOpen] = useState(false);
  // Three columns from 1280px: the glossary then has its own margin, so the
  // button that swaps it in only exists below that (and is not drawn twice).
  const threeColumns = useMediaQuery('(min-width: 1280px)');
  // A phone: Prev and Next at the bottom in thumb reach, the glossary as a
  // sheet, and a swipe to go on once the answer is in.
  const wideLayout = useMediaQuery(WIDE);
  const [phoneGlossary, setPhoneGlossary] = useState(false);
  /** Where each card is (flipped, answered), as the card reports it: the keys under the card follow. */
  const [stages, setStages] = useState<Record<number, CardStage>>({});
  const [keysOpen, setKeysOpen] = useState(false);
  // Read after the session has recorded its results, so the tree on the
  // finish screen is the tree this session just grew.
  const progress = useProgressStore((s) => s.getProgress(courseId) ?? EMPTY_PROGRESS);
  /** A card's lecture, and that lecture's file: its own in a mixed sitting, else this one. */
  const lectureFor = (item: SessionItem): { id: string; course: Course } | null => {
    const id = lectureOf(item, courseId);
    const c = id === courseId ? course : useCoursesStore.getState().courses[id];
    return c ? { id, course: c } : null;
  };
  /** The class's lectures as they are now, read rather than subscribed to (as the lecture is, below). */
  const classLectures = () => (mixedClass ? lecturesOf(useCoursesStore.getState().courses, mixedClass) : []);
  const init = useSessionStore((s) => s.init);
  const items = useSessionStore((s) => s.items);
  const index = useSessionStore((s) => s.index);
  // Which sitting the store holds as this render saw it. On the first render
  // of a new sitting it is still the last one (the new one starts in an
  // effect), so nothing may be saved for this lecture until they match.
  const storeCourseId = useSessionStore((s) => s.courseId);
  const storeMode = useSessionStore((s) => s.mode);
  const answeredIndices = useSessionStore((s) => s.answeredIndices);
  // Flashcards mode as a deck: the cards still to come (the one showing
  // included), and those already gone to done. A card sent to the back is
  // still to go.
  const deck = useMemo(() => {
    if (mode !== 'flashcards') return { done: 0, toGo: 0 };
    const all = new Set(items.map((i) => i.id)).size;
    const toGo = new Set(items.slice(index + (answeredIndices.has(index) ? 1 : 0)).map((i) => i.id)).size;
    return { done: all - toGo, toGo };
  }, [mode, items, index, answeredIndices]);
  /** The card graded, flying off as the next comes up (Flashcards mode). */
  const sendOff = (got: boolean) => {
    if (mode !== 'flashcards' || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = document.querySelector<HTMLElement>('[data-deck-top] .cue-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('id');
    ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', zIndex: '30', pointerEvents: 'none' });
    document.body.appendChild(ghost);
    const ease = 'cubic-bezier(.55,0,.3,1)';
    if (got) {
      // Into the count of done cards at the top.
      const t = document.querySelector('[data-deck-done]')?.getBoundingClientRect();
      const dx = t ? t.left + t.width / 2 - (r.left + r.width / 2) : 0;
      const dy = t ? t.top + t.height / 2 - (r.top + r.height / 2) : -r.height;
      ghost
        .animate(
          [
            { transform: 'none', opacity: 1 },
            { transform: `translate(${dx * 0.55}px, ${dy * 0.55}px) scale(.5) rotate(-2deg)`, opacity: 1, offset: 0.55 },
            { transform: `translate(${dx}px, ${dy}px) scale(.06) rotate(-4deg)`, opacity: 0 },
          ],
          { duration: 440, easing: ease, fill: 'forwards' },
        )
        .finished.finally(() => ghost.remove());
    } else {
      // Lifted off the top, then slid under the deck: to the back.
      const lift = ghost.animate([{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.01)' }], { duration: 170, easing: 'cubic-bezier(.2,0,.2,1)', fill: 'forwards' });
      lift.finished
        .then(() => {
          ghost.style.zIndex = '-1';
          return ghost.animate(
            [
              { transform: 'translateY(-14px) scale(1.01)', opacity: 1 },
              { transform: 'translateY(14px) scale(.91)', opacity: 1, offset: 0.8 },
              { transform: 'translateY(14px) scale(.91)', opacity: 0 },
            ],
            { duration: 380, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
          ).finished;
        })
        .finally(() => ghost.remove());
    }
  };
  const score = useSessionStore((s) => s.score);
  const current = useSessionStore((s) => s.current());
  const written = current?.type === 'flashcard' ? answerPoints(current) : null;
  const hints = written
    ? written.points.length === 1
      ? ONE_POINT_HINTS
      : WRITTEN_HINTS
    : current?.type === 'problem'
      ? answerKind(current) === 'self'
        ? STEPS_HINTS
        : [{ keys: ['Enter'], label: 'check' }, ...NAV_HINTS]
      : current?.type === 'multi'
        ? [{ keys: ['1', '–', String(Math.min(9, current.options.length))], label: 'tick' }, ...MULTI_HINTS.slice(1)]
        : current?.type === 'mcq'
          ? KEY_HINTS[mode].map((h) =>
              h.keys.length === 3 && h.keys[2] === '4' ? { ...h, keys: ['1', '–', String(Math.min(9, current.options.length))] } : h,
            )
          : KEY_HINTS[mode];
  const total = useSessionStore((s) => s.total());
  const hasNext = useSessionStore((s) => s.hasNext());
  const hasPrev = useSessionStore((s) => s.hasPrev());
  const next = useSessionStore((s) => s.next);
  const prev = useSessionStore((s) => s.prev);
  const record = useSessionStore((s) => s.record);
  const setResult = useSessionStore((s) => s.setResult);
  // `finished` lives in the session store rather than in local state: it
  // describes the session, so init() clears it as part of starting one. Held
  // locally it had to be reset from an effect, which meant a setState during
  // an effect body and an extra render pass on every session start.
  const finished = useSessionStore((s) => s.finished);
  const startProgress = useSessionStore((s) => s.startProgress);
  const finish = useSessionStore((s) => s.finish);
  const resumed = useSessionStore((s) => s.resumed);
  const activeSectionId = useSessionStore((s) => s.activeSectionId);
  const jumpToSection = useSessionStore((s) => s.jumpToSection);
  const stillMissed = useSessionStore((s) => s.stillMissed);
  /** Learn: the pause between two steps, while it is showing. */
  const [pause, setPause] = useState<Pause | null>(null);
  /** A question on screen, not yet answered: the glossary is shut, as it would hold the answer. */
  // The adaptive quiz's bar: how the chosen cards stand, after every answer.
  const sessionResults = useSessionStore((s) => s.results);
  const sessionUnsure = useSessionStore((s) => s.unsure);
  const adaptivePool = useSessionStore((s) => s.adaptivePool);
  const cover = useMemo(
    () => (mode === 'adaptive' ? adaptiveCoverage() : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Recomputed after every answer (and Not sure, and a card set aside).
    [sessionResults, sessionUnsure, adaptivePool, mode],
  );
  const parts = useMemo(
    () => (mode === 'adaptive' ? adaptiveParts() : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- As `cover`, above.
    [sessionResults, sessionUnsure, adaptivePool, mode],
  );
  const reason = useMemo(
    () => (mode === 'adaptive' ? adaptiveReason(index) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Why this card was asked does not change while it is up.
    [index, current, mode],
  );
  // Left by Back, or finished: the sitting's answers go to the student's other devices now.
  useEffect(() => {
    if (finished) syncAfterStudy();
  }, [finished]);
  useEffect(() => syncAfterStudy, []);
  // Subscribed, so the step line's switch follows the section's choice.
  const sectionQuestionsFirst = useLearnStore((s) => (current ? s.startedQuestionsFirst(lectureOf(current, courseId), current._sectionId) : false));
  const questionUp = !pause && !!current && QUESTION_TYPES.has(current.type) && !answeredIndices.has(index);
  /**
   * One way forward on a screen (the owner, 2026-12-06: "the double next
   * buttons"). Where the card holds its own way on (a section's Start
   * reading, a question's Check, a flashcard's grades, the Next after I don't
   * know), the bar's button would move on without counting anything, so it
   * says what it does, Skip, quietly; Next is Next only once the card is done.
   */
  const forward: 'next' | 'skip' | 'none' = current?.type === 'slides' ? 'none' : questionUp ? 'skip' : 'next';
  const forwardLabel = forward === 'skip' ? 'Skip' : hasNext ? 'Next →' : 'Finish';
  // Only once the answer is showing, never on a question still waiting for
  // one (a swipe can be an accident). A flipped flashcard takes its own
  // swipes, as its verdict.
  // The page slides off with the finger and the next comes in from the far
  // edge, one motion (lib/ui/useSwipe).
  const cardSwipe = useSwipe({
    enabled: !wideLayout && !pause && !!current && !questionUp,
    onLeft: () => handleNext(),
    onRight: hasPrev ? () => prev() : undefined,
    at: index,
  });
  // When the card on screen was answered, so Enter can wait a moment before it moves on.
  const answeredAt = useRef({ index: -1, at: 0 });
  const answeredHere = answeredIndices.has(index);
  useEffect(() => {
    if (answeredHere && answeredAt.current.index !== index) answeredAt.current = { index, at: Date.now() };
  }, [answeredHere, index]);
  const keysNow = keysFor(current, hints, written, stages[index] ?? 'front', answeredIndices.has(index), !!pause);

  /** A sitting picked up again carries on its count: its end said "1 correct, 100%" after a night of answers. */
  const keepScore = (bookmark: { score?: { got: number; missed: number } } | null) => {
    const score = bookmark?.score;
    if (score && useSessionStore.getState().resumed) useSessionStore.setState({ score: { got: score.got, missed: score.missed } });
  };

  useEffect(() => {
    // Read the bookmark rather than subscribing to it: this session writes one
    // on every card, and a subscription would re-run this effect and restart
    // the session each time.
    // Continue, or a mode that picks up where it was left (store/resume resumesOnOpen).
    const saved = useResumeStore.getState().getBookmark(courseId);
    const bookmark = saved && (resume || resumesOnOpen(mode, saved, Date.now(), takeReload())) ? saved : null;
    // Learn's own place, kept under another mode's bookmark (store/resume learnAt).
    const learnAt = mode === 'learn' && saved && saved.mode !== 'learn' && !mixedClass ? saved.learnAt : undefined;
    const atLearn = !!learnAt && (learnAt.sectionId ?? undefined) === sectionId;
    const usable = atLearn ? learnAt!.itemId
      : bookmark &&
      bookmark.mode === mode &&
      (bookmark.sectionId ?? undefined) === sectionId &&
      (bookmark.kind ?? null) === useSessionStore.getState().pendingKind &&
      (bookmark.study ?? null) === useSessionStore.getState().pendingStudy &&
      (bookmark.practice ?? null) === practiceKeyOf(mode) &&
      !!bookmark.mixed === !!mixedClass
        ? bookmark.itemId
        : undefined;
    // The lecture as it is now, read rather than subscribed to: setting a
    // card aside mid-sitting (or a sync landing) changes the lecture, and a
    // subscription restarted the sitting from its first card.
    const courses = useCoursesStore.getState().courses;
    if (mixedClass) {
      // Every lecture of the class; the bookmark's card may be in any of them.
      const resumeAt = usable ? { courseId: bookmark?.itemCourseId ?? courseId, itemId: usable } : undefined;
      useSessionStore.getState().initMixed(courseId, lecturesOf(courses, mixedClass), mode, resumeAt);
      keepScore(usable ? bookmark : null);
      return;
    }
    const atStart = courses[courseId];
    if (atStart) init(courseId, atStart, mode, sectionId, usable);
    // Another mode's count is not Learn's.
    keepScore(usable && !atLearn ? bookmark : null);
  }, [courseId, mode, sectionId, resume, init, mixedClass]);

  // Remember where you are, so closing the tab 60 cards into a 151-card
  // session doesn't mean starting again. Item 1 is not worth remembering —
  // that is just "you opened it" — so the bookmark starts once you've moved.
  useEffect(() => {
    if (finished || !current || index === 0) return;
    // Opening a sitting right after another saved the last sitting's card as
    // this lecture's bookmark, losing its Continue (shakedown, 2026-11-29).
    if (storeCourseId !== courseId || storeMode !== mode) return;
    // The adaptive quiz never resumes from a card (it re-plans each sitting),
    // so it must not take the place of this lecture's Learn bookmark.
    if (mode === 'adaptive') return;
    // A mixed sitting keeps its bookmark in the lecture it was opened in, as
    // any sitting does (so it never takes the place of another lecture's own
    // bookmark), and notes which lecture the card is from.
    useResumeStore.getState().save(courseId, {
      mode,
      sectionId: sectionId ?? null,
      kind: useSessionStore.getState().pendingKind,
      study: useSessionStore.getState().pendingStudy,
      practice: practiceKeyOf(mode),
      classCode: practiceClass ?? null,
      single,
      ...(mixedClass ? { mixed: true, itemCourseId: lectureOf(current, courseId) } : {}),
      itemId: current.id,
      index,
      total,
      score,
      updatedAt: Date.now(),
    });
  }, [courseId, mode, sectionId, index, current, total, finished, practiceClass, single, mixedClass, storeCourseId, storeMode, score]);

  /** `fullDay`: "Keep going" carries on past the day's plan, so Today is planned afresh at the full time. */
  const restart = (fullDay = false) => {
    useResumeStore.getState().clear(courseId);
    // The quiz's kept sitting too, or it would carry on (store/adaptiveSitting).
    if (mode === 'adaptive') dropSitting();
    if (mixedClass) useSessionStore.getState().initMixed(courseId, classLectures(), mode);
    else init(courseId, course, mode, sectionId, undefined, fullDay);
  };

  /**
   * The note about your place: shown when a sitting is picked up, closed or
   * passed with the next card, and opened again from the count in the header.
   * Not on the adaptive quiz, which has no beginning to go back to.
   */
  const [noteAt, setNoteAt] = useState<number | null>(null);
  const [justFolded, setJustFolded] = useState(false);
  const placeButton = useRef<HTMLButtonElement>(null);
  const placeOpens = mode !== 'adaptive' && !pause && (resumed || index > 0);
  const noteShown = placeOpens && (resumed || noteAt === index);
  const foldNote = () => {
    useSessionStore.setState({ resumed: false });
    setNoteAt(null);
    // The count lights for a moment, so it is seen where the note went.
    setJustFolded(true);
    setTimeout(() => setJustFolded(false), 1200);
    placeButton.current?.focus({ preventScroll: true });
  };
  /** From the beginning, with a way back: one tap used to give up the place for good. */
  const startOver = () => {
    const before = useSessionStore.getState();
    const bookmark = useResumeStore.getState().getBookmark(courseId);
    setNoteAt(null);
    restart();
    toast('Started from the beginning.', {
      duration: 10_000,
      actionLabel: 'Undo',
      onAction: () => {
        const now = useSessionStore.getState();
        // Moved on to another sitting since: leave that one alone.
        if (now.courseId !== before.courseId || now.mode !== before.mode) return;
        useSessionStore.setState({ ...before, resumed: false });
        useResumeStore.getState().restore(courseId, bookmark);
      },
    });
  };

  /**
   * When what was just studied comes back, said as a plan: "12 of these come
   * back tomorrow". Worked out once, at the moment the session ends — from
   * the answers it just recorded — rather than while rendering, which must
   * not read the clock.
   *
   * This is the app's reason to return, and deliberately not a streak: not
   * "don't break your chain", but the date on which the things you learned
   * today will actually be slipping.
   */
  const [appointment, setAppointment] = useState<string | null>(null);
  /** Review only: how many are still due once this sitting is done. */
  const [moreDue, setMoreDue] = useState(0);
  /** Today only: the next course with something to do, worked out as the sitting ends. */
  const [nextCourse, setNextCourse] = useState<CourseToday | null>(null);
  /** A class's Practice: the class's next lecture with cards for the same choice, worked out as the session ends. */
  const [nextPractice, setNextPractice] = useState<{ title: string; to: string; count: number } | null>(null);
  /** Learn only: the next section with something to learn, worked out as the session ends. */
  const [nextSection, setNextSection] = useState<{ id: string; title: string } | null>(null);
  const nextPracticeFor = (): { title: string; to: string; count: number } | null => {
    // A mixed sitting already had every lecture in it.
    if (!practiceClass || single || mixedClass) return null;
    const built = useSessionStore.getState().pendingPractice;
    if (mode === 'practice' || (mode === 'flashcards' && built)) {
      if (!built) return null;
      const lectures = lecturesOf(useCoursesStore.getState().courses, practiceClass);
      const now = Date.now();
      for (const [id, c] of lectures.slice(lectures.findIndex(([lid]) => lid === courseId) + 1)) {
        const count = choiceCount(c, id, built, useProgressStore.getState().getProgress(id), useProgressStore.getState().missedIds(id), now);
        if (count > 0) return { title: lectureName(c.metadata.title, practiceClass), count, to: choiceLink(id, built, practiceClass) };
      }
      return null;
    }
    const { pendingKind, pendingStudy } = useSessionStore.getState();
    const choice = choiceOf(mode, pendingKind);
    if (!choice) return null;
    const lectures = lecturesOf(useCoursesStore.getState().courses, practiceClass);
    const from = pendingStudy ? { study: pendingStudy } : {};
    const now = Date.now();
    for (const [id, c] of lectures.slice(lectures.findIndex(([lid]) => lid === courseId) + 1)) {
      const progress = useProgressStore.getState().getProgress(id);
      const count = practiceCount(countBasis(c, progress, useProgressStore.getState().missedIds(id), from, now), choice.cards, choice.kind);
      if (count > 0) return { title: lectureName(c.metadata.title, practiceClass), count, to: practiceLink(id, choice.cards, choice.kind, from, practiceClass) };
    }
    return null;
  };
  const nextCourseFor = (): CourseToday | null => {
    const now = Date.now();
    const others = todayAcrossCourses(
      useCoursesStore.getState().courses,
      useProgressStore.getState().byCourse,
      now,
      (id) => plannedMinutes(id, now),
      measuredPace(useStudyLogStore.getState().byCourse),
      (id) => studiedToday(id, now),
    ).filter((c) => c.id !== courseId);
    if (classCode) return others.find((c) => c.code === classCode) ?? null;
    return others[0] ?? null;
  };
  const appointmentFor = (): string | null => {
    const { items: done, results } = useSessionStore.getState();
    const prog = useProgressStore.getState().getProgress(courseId);
    const now = Date.now();
    // Close to the exam the day comes in parts (lib/scheduling/today.ts): say when the
    // next one is, and the misses come back in it.
    if (mode === 'today') {
      const left = todaySitting(courseId, course, prog, now);
      const back = now + PART_GAP_HOURS * 3_600_000;
      if (left.part != null && !left.catchUp && left.minutes >= CATCH_UP_MINUTES && new Date(back).toDateString() === new Date(now).toDateString()) {
        const missedAny = [...results.keys()].some((i) => missedThisSitting(prog[done[i]?.id ?? '']));
        return `Next sitting after ${new Date(back).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${missedAny ? ', and what you missed comes back in it' : ''}. This close to the exam, a few shorter sittings spread over the day do more than one long one.`;
      }
    }
    // Each card answered, once, with its record in its own lecture (a mixed
    // sitting's cards are in several).
    const answered = new Map<string, SessionItem>();
    for (const i of results.keys()) if (done[i]) answered.set(cardKey(done[i]), done[i]);
    const recordOf = (item: SessionItem) => useProgressStore.getState().getProgress(lectureOf(item, courseId))[item.id];
    // Misses first: one more look a few hours on is the cheapest gain there is
    // (lib/scheduling/memory.ts, catchUpDue), but only if the student knows to come back.
    // Put right by a retry still counts: the later look is what lasts.
    const missed = [...answered.values()].filter((item) => missedThisSitting(recordOf(item)));
    if (missed.length) {
      const back = Math.max(...missed.map((item) => recordOf(item)!.lastSeen ?? now)) + CATCH_UP_HOURS * 3_600_000;
      const sameDay = new Date(back).toDateString() === new Date(now).toDateString();
      const n = missed.length === 1 ? 'The one you missed is' : `The ${missed.length} you missed are`;
      return sameDay
        ? `${n} worth one more look after ${new Date(back).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Open Today then: five minutes makes them stick.`
        : `${n} back first thing tomorrow.`;
    }
    const exams = new Map<string, ReturnType<typeof examRule> | null>();
    const examOf = (item: SessionItem) => {
      const id = lectureOf(item, courseId);
      if (!exams.has(id)) {
        const lecture = lectureFor(item);
        exams.set(id, lecture ? examRule(lecture.course, useProgressStore.getState().getProgress(id), now) : null);
      }
      return exams.get(id);
    };
    const dues = [...answered.values()]
      .map((item) => nextDueAt(recordOf(item), now, examOf(item)?.covering(item.id) ?? null))
      .filter((t): t is number => t != null);
    if (!dues.length) return null;
    const first = Math.min(...dues);
    const endOfThatDay = new Date(first);
    endOfThatDay.setHours(23, 59, 59, 999);
    const n = dues.filter((t) => t <= endOfThatDay.getTime()).length;
    const when = whenLabel(first, now);
    if (n === dues.length) return dues.length === 1 ? `This comes back ${when}.` : `These come back ${when}.`;
    return `${n} of these come back ${when}; the rest later.`;
  };

  /** The step that ends at the current card, summed up for the pause. */
  const pauseAfter = (): Pause | null => {
    const { items: all, index: at, results, courseId: sittingId } = useSessionStore.getState();
    const here = all[at];
    const after = all[at + 1];
    if ((mode !== 'learn' && mode !== 'today') || !here?._block || !after || after._block === here._block) return null;
    const inStep = all.map((item, n) => ({ item, n })).filter(({ item }) => item._block === here._block);
    const owner = inStep.find(({ item }) => !item._again)?.item ?? here;
    const sectionDone = after._sectionId !== here._sectionId;
    // At a section's end, the section's steps in this sitting: under "End of
    // <section>", the last step's score alone read as the section's.
    const covered =
      sectionDone && here._block !== 'review'
        ? all
            .slice(0, at + 1)
            .map((item, n) => ({ item, n }))
            .filter(({ item }) => item._sectionId === here._sectionId && item._block !== 'review')
        : inStep;
    const first = covered.filter(({ item, n }) => !item._again && results.has(n));
    return {
      reviewDone: here._block === 'review',
      step: owner._step ?? 0,
      steps: owner._steps ?? 1,
      section: owner._sectionTitle,
      sectionDone,
      terms: covered.flatMap(({ item }) =>
        item.type === 'definition' || (item.type === 'recall' && !item.question && !item._again)
          ? [item.type === 'definition' ? item.term : item.target.term]
          : [],
      ).filter((t, i, list) => t && list.indexOf(t) === i),
      got: first.filter(({ n }) => results.get(n)).length,
      asked: first.length,
      // The latest answer to each card in the step, copies included.
      shaky: [
        ...inStep
          // Set aside as not on the exam: not one that "comes back".
          .filter(({ item, n }) => results.has(n) && !isSetAside(item, sittingId))
          .reduce((last, { item, n }) => last.set(item.id, { item, got: results.get(n)! }), new Map<string, { item: SessionItem; got: boolean }>())
          .values(),
      ]
        .filter((r) => !r.got)
        .map((r) => shortName(r.item))
        .filter(Boolean),
      backAt: Date.now() + CATCH_UP_HOURS * 3_600_000,
    };
  };

  // "Not needed?" under the card: which of the two reasons, once asked.
  // Tied to the card it was opened on, so it closes when the card changes.
  const [askingAt, setAskingAt] = useState<number | null>(null);
  const asking = askingAt === index;
  const setAsking = (on: boolean) => setAskingAt(on ? index : null);
  const setAsideNow = (reason: 'not-needed' | 'wrong') => {
    setAsking(false);
    const card = useSessionStore.getState().current();
    if (!card) return;
    // In the card's own lecture: in a mixed sitting, not necessarily this one.
    const lecture = lectureFor(card);
    if (!lecture) return;
    const fileId = fileItemOf(card);
    const sectionOf = lecture.course.sections.find((sec) => sec.items.some((i) => i.id === fileId));
    if (!sectionOf) return;
    const where = mixedClass ? `in ${lectureName(lecture.course.metadata.title, mixedClass)}` : 'on the lecture page';
    if (isFigureMade(card)) {
      // A question the app asks on a figure goes by itself: the figure and its
      // other questions stay. It is the app's question, so it never goes to Fix.
      const question = 'question' in card && typeof card.question === 'string' ? card.question : '';
      useCoursesStore.getState().setAskAside(lecture.id, sectionOf.id, fileId, card.id, { reason, question });
      useSessionStore.getState().dropAhead(fileId, lecture.id, card.id);
      toast(`Set aside this question${reason === 'wrong' ? ' as wrong' : ''}. The figure stays; the question is under Set aside ${where}.`, {
        type: 'success',
        actionLabel: 'Undo',
        onAction: () => useCoursesStore.getState().setAskAside(lecture.id, sectionOf.id, fileId, card.id, null),
      });
      handleNext();
      return;
    }
    useCoursesStore.getState().setAside(lecture.id, sectionOf.id, fileId, reason);
    useSessionStore.getState().dropAhead(fileId, lecture.id);
    toast(reason === 'wrong' ? `Set aside as wrong. It is under Set aside ${where}, and in Fix.` : `Set aside. It is under Set aside ${where}, to put back any time.`, {
      type: 'success',
      actionLabel: 'Undo',
      onAction: () => useCoursesStore.getState().setAside(lecture.id, sectionOf.id, fileId, null),
    });
    handleNext();
  };

  /** The pause between steps, left backwards: the card that ended the step, as it was left. */
  const backFromPause = () => {
    setPause(null);
    prev();
  };

  const handleNext = () => {
    const stop = pauseAfter();
    if (next()) {
      if (stop) setPause(stop);
      return;
    }
    // Finishing is the one clean end: there is nothing left to come back to.
    useResumeStore.getState().clear(courseId);
    if (mode === 'review') {
      // In every lecture of a mixed sitting.
      const still = (mixedClass ? classLectures() : [[courseId, course] as [string, Course]]).reduce(
        (n, [id, c]) =>
          n +
          buildSessionItems(c, 'review', {
            sectionId,
            progress: useProgressStore.getState().getProgress(id),
            exam: examRule(c, useProgressStore.getState().getProgress(id), Date.now()),
            // Every card still due, not one more sitting's worth.
            minutes: Infinity,
            // The Practice page's kind and studies, which "Keep reviewing" keeps too.
            kind: useSessionStore.getState().pendingKind ?? undefined,
            onlyIds: onlyStudies(c, useSessionStore.getState().pendingStudy),
          }).length,
        0,
      );
      setMoreDue(still);
      // While more is due now, "these come back tomorrow" is not the news.
      setAppointment(still > 0 ? null : appointmentFor());
    } else {
      setMoreDue(0);
      setAppointment(appointmentFor());
    }
    // One lecture was asked for, so the day stops with it.
    setNextCourse(mode === 'today' && !single ? nextCourseFor() : null);
    setNextPractice(nextPracticeFor());
    // Learn's "Keep going": the section Learn would teach next, not this one again.
    const after = mode === 'learn' ? sectionsToLearn(course, useProgressStore.getState().getProgress(courseId)).find(({ section }) => section.id !== sectionId) : undefined;
    setNextSection(after ? { id: after.section.id, title: after.section.title } : null);
    finish();
  };
  const retryMissed = useSessionStore((s) => s.retryMissed);

  // Session-level keys. The cards own their own shortcuts (1-4, Space, G/M,
  // Enter) since only they know their internal state.
  useKeyboardShortcuts(
    (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        // The full list of keys closes first; Escape only leaves with it shut.
        if (keysOpen) setKeysOpen(false);
        else navigate(home);
        return;
      }
      if (pause) {
        if (e.key === 'Enter' || e.key === 'ArrowRight') {
          e.preventDefault();
          setPause(null);
          restartCardTimer();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          backFromPause();
        }
        return;
      }
      // Inside a drawn diagram the keys belong to its own buttons (a step, a part, a what-if).
      if (document.activeElement?.closest('[data-diagram]')) return;
      // Enter checks, and Enter again moves on, so a sitting runs without the
      // mouse (the owner, 2026-12-07). Only on an answer already showing: a
      // held key's repeats and a second press within a moment of the check
      // are ignored, so a double tap cannot skip the feedback. A focused
      // button or link keeps its own Enter.
      if (e.key === 'Enter' && current && QUESTION_TYPES.has(current.type) && answeredIndices.has(index)) {
        const el = document.activeElement;
        const ownEnter = el && el !== document.body && !el.closest('[role="radiogroup"]') && el.closest('button, a, summary, [role="button"], input, textarea, select');
        if (ownEnter || e.repeat || Date.now() - answeredAt.current.at < ENTER_GAP_MS) return;
        e.preventDefault();
        handleNext();
        return;
      }
      // Inside the MCQ radiogroup, arrows move the selection instead — the
      // card's own handler owns them there.
      const inRadioGroup = document.activeElement?.closest('[role="radiogroup"]');
      if (inRadioGroup) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' && hasPrev) {
        e.preventDefault();
        prev();
      } else if (e.key === 'Enter' && (current?.type === 'example' || current?.type === 'explain' || current?.type === 'graphic')) {
        // Cards with no internal state advance on Enter.
        e.preventDefault();
        handleNext();
      }
    },
    !finished && total > 0,
  );

  if (total === 0) {
    const copy = EMPTY_COPY[mode];
    return (
      <div className="mx-auto max-w-2xl py-10 text-center sm:px-10">
        <Link to={home} className="tap-safe inline-flex items-center text-sm text-text-2 hover:text-text">
          ← Back
        </Link>
        <h1 className="mt-4 text-xl font-semibold text-text">{copy.title}</h1>
        <p className="mt-2 text-text-2">{copy.text}</p>
        <Link
          to={home}
          className="press press-ink mt-4"
        >
          {homeLabel}
        </Link>
      </div>
    );
  }

  if (finished) {
    return (
      <SessionEnd
        mode={mode}
        courseId={courseId}
        course={course}
        progress={progress}
        startProgress={startProgress}
        score={score}
        missedKeys={stillMissed()}
        items={items}
        wideLayout={wideLayout}
        mixedClass={mixedClass}
        appointment={appointment}
        moreDue={moreDue}
        adaptiveChange={mode === 'adaptive' && useSessionStore.getState().adaptiveStart ? { before: useSessionStore.getState().adaptiveStart!, after: adaptiveCoverage(), parts } : null}
        nextPractice={nextPractice}
        nextSection={nextSection}
        nextCourse={nextCourse}
        classCode={classCode}
        from={from}
        home={home}
        homeLabel={homeLabel}
        restart={restart}
        retryMissed={retryMissed}
      />
    );
  }

  const place = mode === 'flashcards' ? (
              // A deck: how many are done and how many still to go, the
              // card that is got flying into the first (the owner, 2026-12-06).
              <>
                Done{' '}
                <span key={deck.done} data-deck-done className={deck.done ? 'deck-count-bump text-text' : 'text-text'}>
                  {deck.done}
                </span>
                {' · '}
                {deck.toGo} to go
              </>
            ) : mode === 'adaptive' ? (
              `question ${index + 1}`
            ) : mode === 'learn' || mode === 'today' ? (
              partCount(items, index, course)
            ) : (
              `${index + 1} / ${items.length}`
            );

  return (
    // Phone: the card alone. 1024px: card and a left margin. 1280px: a margin
    // each side, the card centred even when there is no glossary to fill one.
    <div className="mx-auto max-w-2xl pb-28 pt-6 short:pt-2 wide:pb-6 sm:px-6 wide:grid wide:max-w-none wide:grid-cols-[13rem_minmax(0,44rem)] wide:justify-center wide:gap-10 xl:grid-cols-[15rem_minmax(0,42rem)_17rem] xl:gap-8">
      <div className="min-w-0 wide:col-start-2 wide:row-start-1">
      <div className="mb-4 flex items-center justify-between">
        <Link to={home} className="tap-safe inline-flex items-center text-sm text-text-2 hover:text-text">
          ← Back
        </Link>
        <span className="flex items-baseline gap-2">
          <span className="mark text-text-2">
            {MODE_LABELS[mode]}
          </span>
          {/* The adaptive quiz has no end, so no total. Learn and Today
                count within the part you are in ("Review 2 of 5", "Section
                1 · 3 of 9"), which is what the lecture page promised; the
                bar under it keeps the whole sitting. 1 of 57 across it read
                as a broken promise (the fresh-eyes review, 2026-11-27). */}
          {placeOpens ? (
            // Where the note about your place folds to, and where it comes back from.
            <button
              ref={placeButton}
              type="button"
              aria-expanded={noteShown}
              aria-label={`Your place in this sitting: ${mode === 'flashcards' ? `${deck.done} done, ${deck.toGo} to go` : typeof place === 'string' ? place : index + 1}`}
              onClick={() => (noteShown ? foldNote() : setNoteAt(index))}
              className={`tap-safe whitespace-nowrap text-xs tabular-nums transition-colors duration-700 hover:text-text ${justFolded ? 'text-accent' : 'text-text-3'}`}
            >
              {place} {noteShown ? '▾' : '▸'}
            </button>
          ) : (
            <span className="whitespace-nowrap text-xs tabular-nums text-text-3">{place}</span>
          )}
        </span>
        {/* No running score: a tally of ticks and crosses read as a game's
            scoreboard (the fresh-eyes review, 2026-12-06). The end of the
            sitting still says how it went. A twin of Back keeps the mode
            centred. */}
        <span aria-hidden="true" className="invisible text-sm">← Back</span>
      </div>

      {/* The bar alone. Its caption said "12 / 46" directly under a bar that
          was already 26% full, and sat above a section readout and a stage
          readout — four statements of where you are before any content. */}
      {/* A rule that inks in, not a pill that fills with blue. The rounded
          accent bar was the last painted surface in the app and read as a
          browser download bar; a hairline whose left portion is struck in
          full ink says the same thing in the page's own voice. */}
      {/* The adaptive quiz has no end to measure against: its own bar below
          shows the cards chosen, not asked / shaky / solid. */}
      <div className={`mb-4 h-px w-full bg-border-strong ${mode === 'adaptive' ? 'invisible' : ''}`}>
        <div
          className="h-px w-full origin-left bg-text transition-transform duration-200 ease-out"
          style={{ transform: `scaleX(${(index + 1) / items.length})` }}
        />
      </div>

      {/* Sections are a lecture's; a mixed sitting has no runs of one to jump to. */}
      {/* On a phone held sideways it moves to the side column (below), so the
          card is on the first screen. */}
      {!mixedClass && (
        <div className="sideways:hidden">
          <SectionJump items={items} mode={mode} activeSectionId={activeSectionId} onJump={jumpToSection} />
        </div>
      )}

      {/* It closes, goes by itself with the next card, and comes back from the
          count above, where it folds to (the owner, 2026-12-22). */}
      {noteShown && (
        <div className="paper-grain mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-surface px-4 py-2 text-sm">
          <span className="text-text-2">{resumed ? 'Picked up where you left off.' : 'You’re partway through.'}</span>
          <button type="button" onClick={startOver} className="text-accent hover:underline">
            Start from the beginning
          </button>
          <button type="button" onClick={foldNote} aria-label="Close" className="tap-safe -my-1 -mr-2 ml-auto flex items-center justify-center p-1 text-text-3 hover:text-text">
            <Icon name="x" size={16} />
          </button>
        </div>
      )}

      {mode === 'adaptive' && current && !pause && (
        <>
          <AdaptiveBar cover={cover} parts={parts} onStop={() => useSessionStore.getState().finish()} />
          {reason && <p className="mb-3 text-xs text-text-3">{REASON_WORDS[reason]}</p>}
        </>
      )}
      {(mode === 'learn' || mode === 'today') && current && !pause && (
        <StepLine
          item={current}
          questionsFirst={sectionQuestionsFirst}
          onSwitch={() => useSessionStore.getState().switchReading(!sectionQuestionsFirst)}
        />
      )}
      {mixedClass ? (
        // No lecture is named on a card: which one it is from is part of the question.
        <p className="mb-4 text-xs text-text-3">
          {mode === 'review'
            ? 'Fading, every lecture mixed together.'
            : mode === 'weakest'
              ? 'Every lecture mixed together, each one’s likeliest to be forgotten early.'
              : 'Every lecture mixed together.'}
        </p>
      ) : (
        <>
          {mode === 'review' && (
            <p className="mb-4 text-xs text-text-3">
              Fading, faintest first.
            </p>
          )}
          {mode === 'weakest' && (
            <p className="mb-4 text-xs text-text-3">
              Ordered by how likely you are to have forgotten each one, faintest first. Anything you haven&rsquo;t seen yet comes in the middle.
            </p>
          )}
        </>
      )}

      {pause && (
        /*
         * A place to stop. Learn used to run a whole section as one sitting
         * of up to 114 cards with nowhere to put it down; now each step ends
         * here, says what it covered, and the next one is one key away. Stop
         * keeps your place: the bookmark already points at the next step.
         */
        <div className="border-b border-border pb-8 pt-6 text-center">
          <p className="mark text-text-3">
            {pause.reviewDone
              ? 'Review done'
              : pause.sectionDone
                ? `End of ${pause.section}`
                : `Step ${pause.step + 1} of ${pause.steps} done`}
          </p>
          {pause.asked > 0 && (
            <p className="mt-2 font-display text-heading font-semibold text-text">
              {pause.got} of {pause.asked} right first time
            </p>
          )}
          {pause.reviewDone &&
            (() => {
              // What is new, by count and section: the section's name alone
              // read as the one just reviewed when it was half learned.
              const ahead = items.slice(index).filter((i) => !i._again && i._block !== 'review');
              const sections = [...new Set(ahead.map((i) => i._sectionTitle))];
              const inFirst = ahead.filter((i) => i._sectionTitle === sections[0]).length;
              return sections.length ? (
                <p className="mx-auto mt-2 max-w-prose text-small text-text-2">
                  Next, new material you have not met yet: {inFirst} {inFirst === 1 ? 'card' : 'cards'} in {sections[0]}
                  {sections.length > 1 ? `, then ${sections[1]}${sections.length > 2 ? ' and more' : ''}` : ''}.
                </p>
              ) : null;
            })()}
          {!pause.reviewDone && pause.terms.length > 0 && (
            <p className="mx-auto mt-2 max-w-prose text-small text-text-2">
              <span className="text-text-3">Covered: </span>
              {pause.terms.length > 6 ? `${pause.terms.slice(0, 5).join(' · ')} and ${pause.terms.length - 5} more` : pause.terms.join(' · ')}
            </p>
          )}
          {/* What did not settle, by name, and when it comes back: the
              catch-up a few hours on (lib/scheduling/memory.ts, catchUpDue). */}
          {pause.shaky.length > 0 && (
            <p className="mx-auto mt-3 max-w-prose text-small text-text-2">
              <span className="text-error">Not yet: </span>
              {(() => {
                // Four by name at most; the rest as a count, so a hard step
                // does not fill the screen. No full stop after a clipped name.
                const named = pause.shaky.slice(0, 4).join(' · ');
                const more = pause.shaky.length - 4;
                const list = more > 0 ? `${named} and ${more} more` : named;
                return list.endsWith('…') ? list : `${list}.`;
              })()}{' '}
              {pause.shaky.length === 1 ? 'It comes' : 'They come'} back in Today after{' '}
              {new Date(pause.backAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {/* Back to the card just answered (the owner, 2026-11-20: "an
                option to go back beside next section and stop here"). */}
            {/* "Last card", not "Back": the page's own ← Back, above, leaves the sitting. */}
            <button type="button" onClick={backFromPause} className="press tap-safe">
              ← Last card
            </button>
            <button type="button" onClick={() => {
              setPause(null);
              restartCardTimer();
            }} className="press press-ink tap-safe" autoFocus>
              {pause.reviewDone ? 'Start learning' : pause.sectionDone ? 'Next section' : 'Next step'}
            </button>
            <Link to={home} className="press tap-safe">
              Stop here
            </Link>
          </div>
        </div>
      )}

      {/*
        * Going back shows the answer given (the owner, 2026-11-17: going back
        * in Learn showed the card reset). Each answered card nearby stays
        * mounted, hidden, so Prev finds it as it was left: the option picked
        * in the order it was shown, the words written, the verdict and the
        * why. Keyed by the card object, which a copy of a missed card is not,
        * so a card that comes back starts unanswered.
        */}
      {/* Clipped sideways, so a page off the screen never widens it. */}
      <div className="overflow-x-clip">
      <div {...cardSwipe.handlers} style={cardSwipe.style}>
      {items.map((it, n) => {
        const here = n === index;
        if (!here && (!answeredIndices.has(n) || Math.abs(n - index) > KEEP_NEAR)) return null;
        const lecture = lectureFor(it);
        return (
          <div
            key={cardUid(it)}
            hidden={!here || !!pause}
            data-deck-top={here && mode === 'flashcards' ? '' : undefined}
            className={here && mode === 'flashcards' ? `deck-rise ${deck.toGo > 2 ? 'deck-under-2' : deck.toGo > 1 ? 'deck-under-1' : ''}` : undefined}
          >
            <ItemRenderer
              item={it}
              courseId={lectureOf(it, courseId)}
              frame="sheet"
              onAnswered={(got, picked, sure) => {
                record(got, undefined, sure);
                // A wrong pick that is another term of the lecture is a mix-up,
                // kept so Review asks that term beside this question (lib/sessions/mixUps).
                if (got || picked == null || it.type !== 'mcq') return;
                const lectureId = lectureOf(it, courseId);
                const lectureCourse = useCoursesStore.getState().courses[lectureId];
                const other = lectureCourse && termPicked(lectureCourse, it, picked);
                if (other) useProgressStore.getState().noteConfusion(lectureId, it.id, other);
              }}
              // Grading a flashcard also advances it, as the vanilla app did —
              // otherwise the card just flips back and looks like nothing happened.
              onGot={(grade) => {
                sendOff(grade !== 'hard');
                record(true, grade);
                handleNext();
              }}
              comesBack={comesBackFor(it, lectureOf(it, courseId), lecture?.course, mode)}
              idea={ideaFor(it, lecture?.course)}
              onMissed={() => {
                sendOff(false);
                record(false);
                handleNext();
              }}
              onReadThem={() => useSessionStore.getState().askFirst(it._sectionId)}
              onTeachHere={() => useSessionStore.getState().readFirst(it._sectionId)}
              onOverride={setResult}
              onUnsure={() => useSessionStore.getState().markUnsure()}
              onConfused={(otherId) => useProgressStore.getState().noteConfusion(lectureOf(it, courseId), it.id, otherId)}
              onNext={handleNext}
              learning={it._step !== undefined}
              onStage={(st) => setStages((p) => (p[n] === st ? p : { ...p, [n]: st }))}
              keyboardEnabled={here && !pause}
            />
          </div>
        );
      })}
      </div>
      </div>

      {wideLayout ? (
        <div className={`mt-4 flex justify-between ${pause ? 'hidden' : ''}`}>
          <button type="button" disabled={!hasPrev} onClick={prev} className="press">
            ← Prev
          </button>
          <button
            type="button"
            onClick={handleNext}
            className={forward === 'skip' ? 'tap-safe text-small text-text-3 hover:text-text' : forward === 'none' ? 'invisible' : 'press press-ink'}
            aria-hidden={forward === 'none' || undefined}
            tabIndex={forward === 'none' ? -1 : undefined}
          >
            {forwardLabel}
          </button>
        </div>
      ) : (
        !pause && (
          // On a phone the way through the sitting is at the bottom, where the
          // thumb is, with the lecture's glossary between (a sheet, shut
          // while a question waits for its answer, as on a computer).
          <ThumbBar>
            <div className="flex items-center justify-between gap-3">
              <button type="button" disabled={!hasPrev} onClick={prev} className="press tap-safe">
                ← Prev
              </button>
              {glossary.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPhoneGlossary(true)}
                  disabled={questionUp}
                  className="tap-safe flex flex-col items-center justify-center text-small text-text-2 disabled:text-text-3"
                >
                  Glossary
                  {questionUp && <span className="sr-only">, after you answer</span>}
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className={forward === 'skip' ? 'tap-safe min-w-[5.5rem] text-right text-small text-text-3' : forward === 'none' ? 'invisible min-w-[5.5rem]' : 'press press-ink tap-safe'}
                aria-hidden={forward === 'none' || undefined}
                tabIndex={forward === 'none' ? -1 : undefined}
              >
                {forwardLabel}
              </button>
            </div>
          </ThumbBar>
        )
      )}
      {phoneGlossary && !questionUp && (
        <Sheet label="Glossary" onClose={() => setPhoneGlossary(false)}>
          <div className="px-5 py-4">
            <SessionGlossary entries={glossary} card={current} />
          </div>
        </Sheet>
      )}

      {/* Set a card aside without leaving the sitting: a slide shown to
          illustrate, a table the teacher said to skip, a card that is wrong.
          Kept in the file, listed under Set aside on the lecture page. */}
      {current && current.type !== 'slides' && !pause && (
        <div className="mt-3 flex flex-wrap items-baseline justify-end gap-x-4 gap-y-1 text-small">
          {asking ? (
            <>
              <span className="text-text-3">Set aside as</span>
              <button type="button" className="tap-safe text-text-2 underline-offset-4 hover:text-text hover:underline" onClick={() => setAsideNow('not-needed')}>
                not on my exam
              </button>
              <button type="button" className="tap-safe text-text-2 underline-offset-4 hover:text-text hover:underline" onClick={() => setAsideNow('wrong')}>
                wrong or badly written
              </button>
              <button type="button" className="tap-safe text-text-3 hover:text-text" onClick={() => setAsking(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="press tap-safe text-text-3" onClick={() => setAsking(true)}>
              Not needed?
            </button>
          )}
        </div>
      )}

      {/* The keys that work on this card now, one quiet line. Only where there
          is a keyboard to hint about: a wide screen that can hover. */}
      {!pause && keysNow.length > 0 && (
        <div className="mt-4 hidden text-center text-xs text-text-3 wide:[@media(hover:hover)]:block">
          <p>
            {keysNow.map((hint, i) => (
              <span key={hint.keys.join()}>
                {i > 0 && ' · '}
                <span className="font-mono text-[11px] text-text-2">{keyText(hint.keys)}</span> {hint.label}
              </span>
            ))}
            {' · '}
            <button
              type="button"
              onClick={() => setKeysOpen((o) => !o)}
              aria-label="All keys"
              aria-expanded={keysOpen}
              className="font-mono text-[11px] text-text-3 hover:text-text"
            >
              ?
            </button>
          </p>
          {keysOpen && (
            <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
              {hints.map((hint) => (
                <li key={hint.keys.join()}>
                  <span className="font-mono text-[11px] text-text-2">{keyText(hint.keys)}</span> {hint.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      </div>

      {/* Left margin: the tree large and where you are in the sitting. Below
          1280px the glossary swaps in here instead of having a margin. */}
      <div className="hidden min-w-0 wide:col-start-1 wide:row-start-1 wide:block">
        {glossary.length > 0 && wideLayout && !threeColumns && (
          <div className="mb-4">
            <button
              type="button"
              onClick={() => setGlossaryOpen((o) => !o)}
              aria-expanded={glossaryOpen && !questionUp}
              aria-describedby={questionUp ? 'glossary-shut' : undefined}
              disabled={questionUp && !glossaryOpen}
              className="press press-quiet tap-safe"
            >
              {glossaryOpen ? '← This sitting' : 'Glossary'}
            </button>
            {questionUp && !glossaryOpen && (
              // Greyed is enough to see; the reason is for a screen reader (the
              // owner, 2026-11-25: no explainer text under the glossary).
              <span id="glossary-shut" className="sr-only">
                Opens after you answer.
              </span>
            )}
          </div>
        )}
        {glossaryOpen && !threeColumns ? (
          questionUp ? (
            /* Shut while a question is asked: the term asked would be in it
               (the owner, 2026-11-17). A bare rule; the reason is read out only. */
            <p id="glossary-shut" className="border-t border-border pt-3">
              <span className="sr-only">Shut while a question is asked. It opens after you answer.</span>
            </p>
          ) : (
            <SessionGlossary entries={glossary} card={current} />
          )
        ) : (
          <>
            {!mixedClass && (
              <div className="hidden sideways:block">
                <SectionJump items={items} mode={mode} activeSectionId={activeSectionId} onJump={jumpToSection} />
              </div>
            )}
            <SessionRail
              items={items}
              index={index}
              course={course}
              score={score}
              // A mixed sitting shows neither which lecture the card is from (that
              // is part of the question) nor its parts (a run is a card or two).
              parts={!mixedClass}
              figure={
                /* The course's tree with the section you are in lit, and the
                   leaves held at where the sitting began so a miss does not
                   take one off mid-sitting; new ones bud as they are learned. */
                mixedClass ? undefined : (
                  <CourseTree
                    courseId={courseId}
                    course={course}
                    progress={progress}
                    className="h-72 w-full"
                    highlight={activeSectionId}
                    growOnly={startProgress}
                  />
                )
              }
            />
          </>
        )}
      </div>

      {/* Right margin (1280px up): the glossary, always there. */}
      <div className="hidden min-w-0 xl:col-start-3 xl:row-start-1 xl:block">
        {threeColumns && glossary.length > 0 && (
          <div className="sticky top-6 max-h-[calc(100vh-3rem)] self-start overflow-y-auto">
            {questionUp ? (
              <section aria-label="Glossary" className="text-small">
                <h2 className="mark mb-2 text-text-3 opacity-60">Glossary</h2>
                <p id="glossary-shut" className="border-t border-border pt-3">
                  <span className="sr-only">Shut while a question is asked. It opens after you answer.</span>
                </p>
              </section>
            ) : !marginOpen ? (
              // Shut until opened, on reading cards too. The whole list
              // arriving beside an answer just missed, or beside the opening
              // of a lecture, was overwhelming and left nothing to choose
              // (the owner, 2026-12-06: "you are allowed to open it and it
              // opens with the related terms to the question at the top").
              <section aria-label="Glossary" className="text-small">
                <h2 className="mark mb-2 text-text-3">Glossary</h2>
                <div className="border-t border-border pt-3">
                  <button type="button" onClick={() => setMarginOpen(true)} className="press tap-safe text-text-2">
                    Open the glossary ▸
                  </button>
                </div>
              </section>
            ) : (
              <>
                <button type="button" onClick={() => setMarginOpen(false)} className="press tap-safe float-right text-small text-text-3">
                  Close
                </button>
                <SessionGlossary entries={glossary} card={current} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
