/**
 * Builds the list of cards for a sitting in each study mode: Learn, Practice, Review, Today and the rest.
 */
import { isKeyIdeaCard, keyIdeaCards } from '../lecture/keyIdeas';
import { tellApartCards } from './tellApart';
import type { Course, StudyItem } from '@/schema/course';
import { isWrittenExample, writtenFromExample } from '../grading/answerPoints';
import type { ItemResult } from '@/store/progress';
import { shuffle } from '../ui/shuffle';
import { sortedSections } from '../lecture/sortedSections';
import { recallId, scoredEntries } from '../progress/scored';
import { CATCH_UP_HOURS, isDueFor, retrievability, reviewUrgency } from '../scheduling/memory';
import { acceptedForms, normalise } from '../grading/typedAnswer';
import { ideaOf, spaced, stepSection } from './learnSteps';
import { givesAway, restatesDefinition } from '../checks/contentChecks';
import { sectionsToLearn } from '../scheduling/nextToLearn';
import { cardSeconds, DEFAULT_MINUTES, splitSitting } from '../scheduling/today';
import type { ExamRule } from '../scheduling/exam';
import { AGAIN_KEY, AGAIN_SHARE } from '@/store/studyLog';
import { asksAside, figureQuestions, graphicsOf, isFigureTask, withItsFigure } from '../figures/questions';
import { chainQuestions } from '../figures/chains';
import { pathwayQuestions } from '../figures/pathways';
import { kindOfItem, whichOf, type Order, type PracticeKind, type Which } from './practiceChoice';

export const STUDY_MODES = [
  'browse',
  'learn',
  'quiz',
  'flashcards',
  'definitions',
  'problems',
  'practice',
  'mixed',
  'weakest',
  'missed',
  'review',
  'today',
  'adaptive',
] as const;
export type StudyMode = (typeof STUDY_MODES)[number];

/**
 * The first cards of a list that fit in `minutes`, at the seconds each takes
 * (measured on this device when there is enough, lib/scheduling/today.ts). Always at
 * least one, so a short sitting still does something.
 *
 * A Review sitting is sized this way. It used to be a fixed 50 cards, which
 * was an hour of MCQs or ten minutes of flashcards; now it is the student's
 * own time a day, most urgent first, and the end of a sitting offers more.
 */
/** However long the minutes, a sitting past this many cards is one nobody finishes; the end offers more. */
export const REVIEW_MAX = 200;

export function fitMinutes<T extends { type: string }>(list: T[], minutes: number, pace?: Record<string, number>): T[] {
  const out: T[] = [];
  let spent = 0;
  for (const item of list) {
    const s = cardSeconds(item, pace);
    // The small allowance keeps float rounding from dropping a card that fits.
    if (out.length && spent + s > minutes * 60 + 1e-6) break;
    out.push(item);
    spent += s;
  }
  return out;
}

type DefinitionItem = Extract<StudyItem, { type: 'definition' }>;
type FlashcardItem = Extract<StudyItem, { type: 'flashcard' }>;

export { recallId } from '../progress/scored';

/**
 * A question the APP writes, from a definition the generator wrote: here is
 * the meaning, type the term.
 *
 * It exists because definitions were half of a generated course and none of
 * them could be scored — read, never retrieved. And recall is the stronger
 * kind of practice: the testing-effect meta-analysis in docs/evidence.md
 * finds recall tests beat recognition tests, and every other gradable item in
 * the app is either multiple choice or a self-graded flip.
 *
 * It lives only in a session and never in the course file, so it cannot leak
 * into an export or fail an import — and asks nothing more of the generator.
 * It carries the ORIGINAL definition object and the course's whole list of
 * them, both by reference: the grader caches each term's accepted forms
 * against the object, and it needs every term in the course to tell a slipped
 * key from a confused term.
 */
export interface RecallItem {
  id: string;
  type: 'recall';
  source_excerpt?: string;
  source_page?: string;
  difficulty?: DefinitionItem['difficulty'];
  tags?: string[];
  /** The definition this asks for. */
  target: DefinitionItem;
  /** Every definition in the course, shared by all recall items. */
  pool: readonly DefinitionItem[];
  /**
   * Set when this asks a multiple-choice QUESTION with its options taken
   * away, rather than asking for a term by its definition: the question's
   * text, its right option as written, and its explanation. The id is then
   * the question's own, so it is scored as the same question.
   */
  question?: string;
  answer?: string;
  explanation?: string;
}

/**
 * Learn's reading card for a flashcard not yet answered: the front and the
 * back shown together, to read, before the flashcard itself is asked a few
 * cards later. A friend found Learn asking for facts it had never shown;
 * the reading cards were one-line definitions and the flashcards asked for
 * what was only in the notes. Session-only, never scored, like RecallItem.
 */
export interface PreviewItem {
  id: string;
  type: 'preview';
  source_excerpt?: string;
  source_page?: string;
  difficulty?: FlashcardItem['difficulty'];
  tags?: string[];
  target: FlashcardItem;
}

/**
 * Learn's first card in a section, when the course says what the section
 * builds to (Section.builds_to) or where it is in the student's own slides
 * (Section.source_range). What it builds to is read first, the way a teacher
 * opens a new part of a lecture. Where the place is known: read those slides,
 * then either be asked first, with the answers after, or be taught here as
 * usual (components/items/SlidesCard). Session-only, never scored.
 */
export interface SlidesItem {
  id: string;
  type: 'slides';
  /** "slides 12–18", as the course gives it. */
  range?: string;
  /** What the section builds to, as the course gives it. */
  buildsTo?: string;
  /** On the lecture's first section: what the whole lecture builds to. */
  lectureBuildsTo?: string;
}

export type AnyItem = StudyItem | RecallItem | PreviewItem | SlidesItem;

// A discriminated union, so this must be an intersection (an `interface
// extends` can't add fields to a non-object union type).
export type SessionItem = AnyItem & {
  _sectionTitle: string;
  _sectionId: string;
  _sectionOrder: number;
  /** Learn only: which step of its section this is, of how many (see lib/sessions/learnSteps). */
  _step?: number;
  _steps?: number;
  /** Learn only: the part of its step the card is in, as the step line shows it (lib/sessions/learnSteps). */
  _phase?: 'read' | 'recall' | 'apply';
  /**
   * Learn only: the step this card sits in, as "section#step". A missed card
   * that comes back is placed a few cards on and takes the block of wherever
   * it lands, so a pause between steps falls where the steps change on
   * screen, not where the item came from.
   */
  _block?: string;
  /** How many times this card has come back after a miss in this sitting. */
  _again?: number;
  /**
   * Learn's second look at a section (lib/sessions/learnSteps): cards held back from
   * the first meeting, a repeat that could not be spaced or one card too
   * many on one term. Asked at the start of the next sitting, never in the
   * sitting that teaches the rest of the section.
   */
  _second?: boolean;
  /**
   * A class's Practice with the lectures mixed (lib/sessions/mixLectures): the
   * lecture this card is from, where its answer, its time and anything done
   * to it are recorded. Absent everywhere else: the session's own lecture.
   */
  _courseId?: string;
  /**
   * Where the card sits in the lecture's teaching order, the same for every
   * mode (teachingOrder): its place in Learn, the idea it serves (the
   * lecture's own, or Learn's step for a lecture without a plan), and the
   * ideas that idea builds on. Set on the cards of Practice and the adaptive quiz.
   */
  _rank?: number;
  _idea?: string;
  _needs?: readonly string[];
  /** What the lecture's plan says that idea is worth (schema/course Idea `weight`), for the adaptive quiz. */
  _weight?: 'key' | 'supporting' | 'background' | 'scene';
};

function toRecall(item: SessionItem & DefinitionItem, pool: readonly DefinitionItem[], original: DefinitionItem): SessionItem {
  return {
    id: recallId(item.id),
    type: 'recall',
    source_excerpt: item.source_excerpt,
    source_page: item.source_page,
    difficulty: item.difficulty,
    tags: item.tags,
    target: original,
    pool,
    _sectionTitle: item._sectionTitle,
    _sectionId: item._sectionId,
    _sectionOrder: item._sectionOrder,
  };
}

export interface SessionOptions {
  /** Item ids the student has missed more often than got. 'missed', 'practice' and 'adaptive' use it. */
  missedIds?: ReadonlySet<string>;
  /** 'adaptive': cards already in this sitting, not to be planned again (a miss's re-test is the session's own). */
  exclude?: ReadonlySet<string>;
  /** Restrict the session to one section. Undefined studies the whole course. */
  sectionId?: string;
  /** Restrict the session to these cards (the Practice page's studies, lib/lecture/studies.ts). */
  onlyIds?: ReadonlySet<string>;
  /** Per-item history. 'weakest' and 'review' rank by it; 'definitions' and 'review' pair confused terms from it. */
  progress?: Record<string, ItemResult>;
  /** The time to judge "due" at. 'review' only; defaults to the clock. */
  now?: number;
  /** How the exam steers Review (lib/scheduling/exam.ts). 'review' and 'today'. */
  exam?: ExamRule;
  /** Minutes the student has today. 'today' only. */
  minutes?: number;
  /** Measured seconds per card type (store/studyLog). 'today' only. */
  pace?: Record<string, number>;
  /**
   * Keep only one kind of card: questions, flashcards or terms. 'review',
   * 'weakest' and 'missed' only; the other modes are already one kind or the
   * whole lecture.
   */
  kind?: CardKind;
  /**
   * Learn and Today's new material: no reading cards (definitions, and
   * flashcards shown open), so each card is asked before it is shown
   * (store/learn.ts).
   */
  questionsFirst?: boolean;
  /**
   * Practice as the student builds it (lib/sessions/practiceChoice): the kinds, which
   * cards, the order and the sections. 'practice', and 'flashcards' when a
   * Practice choice is only flashcards (lib/sessions/practice choiceLink).
   */
  practice?: {
    kinds: ReadonlySet<PracticeKind>;
    which: ReadonlySet<Which>;
    order: Order;
    /** The sections kept; all of them when absent. */
    sectionIds?: ReadonlySet<string> | null;
    /** At most this many never answered, after all the rest (PracticeChoice.newCap). */
    newCap?: number;
  };
}

export type CardKind = 'questions' | 'flashcards' | 'terms' | 'problems';

/**
 * The file item types each kind keeps (a term is a definition until a mode
 * asks for it). Questions are multiple choice of both sorts: one answer, or
 * select all that apply (docs/proposals/multi-select.md).
 */
const KIND_TYPES: Record<CardKind, readonly AnyItem['type'][]> = {
  questions: ['mcq', 'multi'],
  flashcards: ['flashcard'],
  terms: ['definition'],
  problems: ['problem'],
};

const isGradable = (i: AnyItem) => i.type === 'mcq' || i.type === 'multi' || i.type === 'flashcard' || i.type === 'recall' || i.type === 'problem';

/**
 * Order the items as a taught sequence rather than a filter.
 *
 * Every other card mode answers "show me one type"; this one answers "teach
 * me this section", which is the question a student actually has. Sections
 * stay in their authored order, and each is taught in steps of a few terms
 * (see lib/sessions/learnSteps), so studying the whole course walks it section by
 * section, a few terms at a time.
 */
function learnOrder(
  items: SessionItem[],
  progress?: Record<string, ItemResult>,
  /** Section id to how it opens: where it is in the student's slides, what it (and for the first, the lecture) builds to. */
  openings?: ReadonlyMap<string, { range?: string; buildsTo?: string; lectureBuildsTo?: string }>,
  /** Questions first (store/learn.ts): no reading cards, and no slides card to ask for it. */
  questionsFirst = false,
  /** Each section's plan of ideas, in order, where the lecture wrote one (ideasOf). */
  ideas?: ReadonlyMap<string, readonly string[]>,
): SessionItem[] {
  // Grouped by section first: the sections are already in authored order,
  // and ordering across a boundary would put the whole course's terms first.
  const groups = new Map<string, SessionItem[]>();
  for (const item of items) {
    const group = groups.get(item._sectionId);
    if (group) group.push(item);
    else groups.set(item._sectionId, [item]);
  }
  return [...groups.values()].flatMap((group) => {
    const all = stepSection(group, progress, ideas?.get(group[0]._sectionId));
    // The steps are cut with the reading in, so a step still holds the
    // terms it would have taught; only the cards that give answers go.
    // The simulator's every-section questions first (store/learn.ts everySection).
    const steps = questionsFirst ? all.filter((i) => i.type !== 'definition' && i.type !== 'preview' && i.type !== 'explain') : all;
    if (questionsFirst) return steps;
    const opening = openings?.get(group[0]._sectionId);
    const first = steps[0];
    // Every section opens with its first card: what it builds to and where
    // it is in the student's notes, when the file says, and the choice of
    // reading it here first or questions first, asked at each section's
    // start (the owner, 2026-11-22). Part of the first step: once the step
    // is done, the card goes with it.
    if (!first || first._step !== 0) return steps;
    const slides: SessionItem = {
      id: `${first._sectionId}~slides`,
      type: 'slides',
      range: opening?.range,
      buildsTo: opening?.buildsTo,
      lectureBuildsTo: opening?.lectureBuildsTo,
      _sectionTitle: first._sectionTitle,
      _sectionId: first._sectionId,
      _sectionOrder: first._sectionOrder,
      _step: 0,
      _steps: first._steps,
      _block: first._block,
    };
    return [slides, ...steps];
  });
}

/**
 * Each section's plan of ideas, in teaching order, where the lecture wrote
 * one (docs/proposals/prompt-ideas.md): the ids only, read loosely so a file
 * from before the plan, or a malformed entry, simply has none.
 */
function ideasOf(course: Course): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const section of course.sections) {
    const raw = (section as { ideas?: unknown }).ideas;
    if (!Array.isArray(raw)) continue;
    const ids = raw.map((e) => (e && typeof e === 'object' && typeof (e as { id?: unknown }).id === 'string' ? (e as { id: string }).id.trim() : '')).filter(Boolean);
    if (ids.length) out.set(section.id, ids);
  }
  return out;
}

/** What each idea of a lecture builds on, from its plan (empty for a lecture without one). */
function needsOf(course: Course): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const section of course.sections) {
    const raw = (section as { ideas?: unknown }).ideas;
    if (!Array.isArray(raw)) continue;
    for (const e of raw) {
      const id = e && typeof e === 'object' ? (e as { id?: unknown }).id : null;
      const on = e && typeof e === 'object' ? (e as { builds_on?: unknown }).builds_on : null;
      if (typeof id === 'string' && Array.isArray(on)) out.set(id.trim(), on.filter((x): x is string => typeof x === 'string').map((x) => x.trim()));
    }
  }
  return out;
}

/** What each idea of a lecture is worth, by its plan (empty for a lecture without one). */
function weightsOf(course: Course): Map<string, SessionItem['_weight']> {
  const out = new Map<string, SessionItem['_weight']>();
  for (const section of course.sections) for (const idea of section.ideas ?? []) out.set(idea.id.trim(), idea.weight);
  return out;
}

/**
 * One teaching order for every mode (docs/proposals/item-order.md): each
 * card's place in Learn's walk of the whole lecture, the idea it serves and
 * what that idea builds on. Practice "in order" follows it and the adaptive
 * quiz uses it to ask what a card builds on before the card. A lecture with
 * a plan of ideas names them; one without gets Learn's steps as its ideas,
 * so every lecture has one order, the same in every mode.
 */
function withTeachingOrder(cards: SessionItem[], taught: readonly SessionItem[], needs: ReadonlyMap<string, string[]>, weights: ReadonlyMap<string, SessionItem['_weight']>): SessionItem[] {
  const place = new Map<string, { rank: number; idea: string }>();
  taught.forEach((item, rank) => {
    if (place.has(item.id)) return;
    const own = ideaOf(item);
    place.set(item.id, { rank, idea: own ?? item._block ?? item._sectionId });
  });
  return cards.map((card) => {
    const p = place.get(card.id);
    if (!p) return card;
    const n = needs.get(p.idea);
    const w = weights.get(p.idea);
    return { ...card, _rank: p.rank, _idea: p.idea, ...(n?.length ? { _needs: n } : {}), ...(w ? { _weight: w } : {}) };
  });
}

/**
 * The ideas of a lecture's plan the student has got right every time, at
 * least twice (the adaptive quiz's "strong", lib/sessions/adaptivePick).
 * Only a lecture with a plan has ideas to be strong on.
 */
function strongIdeas(items: readonly SessionItem[], progress?: Record<string, ItemResult>): Set<string> {
  const tally = new Map<string, { got: number; missed: number }>();
  for (const item of items) {
    const idea = ideaOf(item);
    const r = progress?.[item.id];
    if (!idea || !r || r.got + r.missed === 0) continue;
    const t = tally.get(idea) ?? { got: 0, missed: 0 };
    const wrong = r.lastGot != null ? !r.lastGot : r.missed > r.got;
    if (wrong) t.missed++;
    else t.got++;
    tally.set(idea, t);
  }
  return new Set([...tally].filter(([, t]) => t.got >= 2 && !t.missed).map(([idea]) => idea));
}

/** At most this many cards a Today sitting brings in under ideas got wrong. */
const FOUNDATIONS_PER_SITTING = 4;

/** How many cards apart two due cards on one idea are kept, where the sitting allows. */
const IDEA_GAP = 3;

/**
 * A list with cards on one idea of the lecture's plan kept IDEA_GAP apart
 * where it can be, otherwise in its own order. A lecture without a plan is
 * left as it is.
 */
function apartByIdea(list: SessionItem[]): SessionItem[] {
  const out: SessionItem[] = [];
  const left = [...list];
  const lastAt = new Map<string, number>();
  while (left.length) {
    // How long since this card's idea was asked: the first far enough, or
    // else the one asked longest ago.
    const since = (i: SessionItem) => {
      const idea = ideaOf(i);
      const at = idea ? lastAt.get(idea) : undefined;
      return at === undefined ? Infinity : out.length - at;
    };
    let k = left.findIndex((i) => since(i) > IDEA_GAP);
    if (k < 0) k = left.reduce((best, i, n) => (since(i) > since(left[best]) ? n : best), 0);
    const [item] = left.splice(k, 1);
    const idea = ideaOf(item);
    if (idea) lastAt.set(idea, out.length);
    out.push(item);
  }
  return out;
}

/**
 * How well the student knows one item right now, 0-1: the memory model's
 * recall estimate (lib/scheduling/memory.ts), the same one Review runs on. Lifetime
 * accuracy, which this used to be, never forgets: a term got right five
 * times a month ago ranked as known, however faded it was.
 *
 * Never-attempted items score 0.5 deliberately: an item you have never seen
 * is a bigger risk than one you are likely to recall, and a smaller one than
 * an item you have mostly forgotten. Sorting them into the middle is the
 * honest ranking, and it also means this mode is never empty on a fresh
 * course.
 */
function recallOf(item: SessionItem, now: number, progress?: Record<string, ItemResult>): number {
  return retrievability(progress?.[item.id], now) ?? 0.5;
}

/**
 * Gradable items, worst-known first.
 *
 * Distinct from Review Missed, which holds only what the latest answer got
 * wrong, and from Review, which holds only what has faded past its point:
 * this is everything, faintest first.
 */
function weakestFirst(items: SessionItem[], now: number, progress?: Record<string, ItemResult>): SessionItem[] {
  return items
    .filter(isGradable)
    .map((item, i) => ({ item, i, acc: recallOf(item, now, progress) }))
    .sort((a, b) => {
      if (a.acc !== b.acc) return a.acc - b.acc;
      const ra = progress?.[a.item.id];
      const rb = progress?.[b.item.id];
      // Same recall: the one you've got wrong more times is the weaker.
      const missedDiff = (rb?.missed ?? 0) - (ra?.missed ?? 0);
      if (missedDiff !== 0) return missedDiff;
      // Then the one you haven't seen in longest (never seen sorts first).
      const seenA = ra?.lastSeen ?? 0;
      const seenB = rb?.lastSeen ?? 0;
      if (seenA !== seenB) return seenA - seenB;
      return a.i - b.i;
    })
    .map((e) => e.item);
}

/**
 * A section's second look (SessionItem._second) is left out of a sitting
 * that also teaches the rest of that section, and for CATCH_UP_HOURS after
 * the section was last studied: those cards were held back so they come a
 * sitting later, not minutes later when Learn is pressed again. After that,
 * the next Learn or Today opens with them.
 */
function withoutSecondLook(list: SessionItem[], recent: (sectionId: string) => boolean): SessionItem[] {
  const teaching = new Set(list.filter((i) => !i._second).map((i) => i._sectionId));
  return list.filter((i) => !i._second || !(teaching.has(i._sectionId) || recent(i._sectionId)));
}

/**
 * Flattens a course's sections into one item list for a study mode,
 * porting Session._buildList from the vanilla app 1:1 (including the
 * per-mode filtering/shuffling rules).
 */
export function buildSessionItems(
  course: Course,
  mode: StudyMode,
  { missedIds, sectionId, onlyIds, progress, now = Date.now(), exam, minutes = DEFAULT_MINUTES, pace, kind, questionsFirst, practice, exclude }: SessionOptions = {},
): SessionItem[] {
  const sections = sectionId
    ? sortedSections(course).filter((s) => s.id === sectionId)
    : sortedSections(course);

  // Questions joining figures across slides come after the later figure's section:
  // a connection the lecture lists (lib/figures/chains), and a lesion across pathways that share parts (lib/figures/pathways).
  const chains = new Map<string, StudyItem[]>();
  if (mode !== 'browse') for (const c of [...chainQuestions(course), ...pathwayQuestions(course)]) chains.set(c.sectionId, [...(chains.get(c.sectionId) ?? []), c.item]);

  const graphics = graphicsOf(course);
  // A question the app asks on a figure, set aside on its own (schema: asks_aside).
  const askedAside = mode === 'browse' ? new Set<string>() : asksAside(course);
  let items: SessionItem[] = sections.flatMap((section) =>
    // Set aside by the student (schema: set_aside): out of every session.
    // Browse renders from the file and shows them with Put back.
    // A key idea's card for the Key ideas deck (lib/lecture/keyIdeas) comes after the section's own.
    [...section.items, ...(chains.get(section.id) ?? []), ...(mode === 'browse' ? [] : keyIdeaCards(section))]
      // A figure to know brings the questions asked on it (lib/figures/questions), right behind it.
      .flatMap((item): StudyItem[] => (mode !== 'browse' && item.type === 'graphic' ? [item, ...figureQuestions(item)] : [mode === 'browse' ? item : (withItsFigure(item, graphics) as StudyItem)]))
      .filter((item) => (mode === 'browse' || !item.set_aside) && !askedAside.has(item.id) && (!onlyIds || onlyIds.has(item.id))).map((item) => ({
      // A long answer laid out as an example is asked, not shown (lib/grading/answerPoints).
      ...(mode !== 'browse' && isWrittenExample(item) ? writtenFromExample(item) : item),
      _sectionTitle: section.title,
      _sectionId: section.id,
      _sectionOrder: section.order ?? 0,
    })),
  );

  // Before the mode turns definitions into typed recall, and right-answered
  // questions into typed questions, so each kind keeps what it was.
  if (kind && (mode === 'review' || mode === 'weakest' || mode === 'missed')) {
    items = items.filter((i) => KIND_TYPES[kind].includes(i.type) && !(kind === 'questions' && isFigureTask(i)));
  }

  const firstSectionId = sortedSections(course).find((s) => s.items.some((i) => !i.set_aside))?.id;
  const lectureBuildsTo = course.metadata.builds_to;
  const openings = new Map(
    course.sections
      .filter((s) => s.source_range?.trim() || s.builds_to || (lectureBuildsTo && s.id === firstSectionId))
      .map((s) => [
        s.id,
        {
          range: s.source_range?.trim() || undefined,
          buildsTo: s.builds_to,
          lectureBuildsTo: s.id === firstSectionId ? lectureBuildsTo : undefined,
        },
      ]),
  );

  // The pool is the WHOLE course's definitions even when the session is one
  // section: a term confused with one from another section is still a
  // confusion. Built from the course's own objects, so the grader's cache of
  // accepted forms survives from one question to the next.
  const ideas = ideasOf(course);
  /** The lecture's teaching order on a list of cards (withTeachingOrder), for the modes that pick across it. */
  const inTeachingOrder = (cards: SessionItem[]) =>
    withTeachingOrder(cards, learnOrder(withRecall(items), {}, openings, false, ideas), needsOf(course), weightsOf(course));

  const pool: DefinitionItem[] = course.sections.flatMap((s) =>
    s.items.filter((i): i is DefinitionItem => i.type === 'definition'),
  );
  const originals = new Map(pool.map((d) => [d.id, d]));
  // A definition that spells out its own term ("pressure in the root that
  // pushes water up" for root pressure) is still read, but
  // never asked as "name the term": the card would answer itself
  // (lib/checks/contentChecks; scored.ts leaves it out of every count the same way).
  const recallFor = (item: SessionItem): SessionItem | null =>
    item.type === 'definition' && !givesAway(item.term, item.definition) ? toRecall(item, pool, originals.get(item.id) ?? item) : null;
  /** Each definition followed by its recall question. */
  const withRecall = (list: SessionItem[]) =>
    list.flatMap((i) => {
      const r = recallFor(i);
      return r ? [i, r] : [i];
    });
  /** Each definition REPLACED by its recall question. */
  const asRecall = (list: SessionItem[]) => list.map((i) => recallFor(i) ?? i);

  // Every definition in the course with its section, so a term can be asked
  // for next to the one it was mistaken for even when that one lives in
  // another section, or is not otherwise due.
  const placedDefs = new Map<string, SessionItem>();
  for (const section of course.sections) {
    for (const item of section.items) {
      if (item.type !== 'definition') continue;
      placedDefs.set(item.id, {
        ...item,
        _sectionTitle: section.title,
        _sectionId: section.id,
        _sectionOrder: section.order ?? 0,
      });
    }
  }
  /**
   * Put each term straight after the one it has been mistaken for.
   *
   * The interleaving meta-analysis in docs/evidence.md finds that setting
   * things side by side helps most when they are easy to confuse — and a
   * typed answer that named the wrong term is the most direct evidence there
   * is of that. So a pair the student actually mixed up comes back as a
   * pair, one after the other, until they stop mixing it up.
   */
  /*
   * A multiple-choice question, asked again without its options.
   *
   * Only once it has been answered right as multiple choice — recognising
   * the answer comes first, producing it is the step after, and the harder
   * retrieval is the one that sticks (docs/evidence.md). And only when its
   * right option is itself a term the course defines, so the grader knows
   * every name the answer goes by and which near misses are other terms.
   * Stems that lean on the options ("which of these…") cannot stand alone
   * and are left as they are.
   */
  const defByForm = new Map<string, DefinitionItem>();
  for (const d of pool) for (const f of acceptedForms(d)) if (!defByForm.has(f.norm)) defByForm.set(f.norm, d);
  const NEEDS_OPTIONS = /\b(of these|the following|which option|options?\b)/i;
  const typedFrom = (item: SessionItem): SessionItem | null => {
    if (item.type !== 'mcq' || !progress?.[item.id]?.got) return null;
    if (NEEDS_OPTIONS.test(item.question)) return null;
    const answer = item.options[item.correct_index];
    const target = answer ? defByForm.get(normalise(answer)) : undefined;
    if (!answer || !target) return null;
    // Typed, a stem that spells out its answer answers itself, and one that
    // is the term's own definition is that term's typed card again: both
    // stay multiple choice (lib/checks/contentChecks).
    if (givesAway(answer, item.question) || restatesDefinition(item.question, target.definition)) return null;
    return {
      id: item.id,
      type: 'recall',
      source_excerpt: item.source_excerpt,
      source_page: item.source_page,
      difficulty: item.difficulty,
      tags: item.tags,
      target,
      pool,
      question: item.question,
      answer,
      explanation: item.explanation,
      _sectionTitle: item._sectionTitle,
      _sectionId: item._sectionId,
      _sectionOrder: item._sectionOrder,
    };
  };
  // Multiple choice chosen as the kind (Practice) is asked with its options,
  // even once right before: typed it would not be what was asked for.
  const asTyped = (list: SessionItem[]) => (kind === 'questions' ? list : list.map((i) => typedFrom(i) ?? i));

  /** Studied in the last few hours: a section's second look waits (see withoutSecondLook). */
  const lastStudied = new Map<string, number>();
  for (const section of course.sections)
    for (const { id } of scoredEntries(section.items)) {
      const at = progress?.[id]?.lastSeen;
      if (at != null && at > (lastStudied.get(section.id) ?? 0)) lastStudied.set(section.id, at);
    }
  const recent = (sectionId: string) => now - (lastStudied.get(sectionId) ?? -Infinity) < CATCH_UP_HOURS * 3_600_000;

  /**
   * A step's new material only: the cards never answered, and the reading
   * for terms not yet asked. Anything answered belongs to Review, on its own
   * schedule. A step was served whole while any card in it was unanswered,
   * so a sitting's new material repeated the typed terms its review had just
   * asked (the owner: 12 of 12 on feedback loops, then "new" material that
   * asked negative feedback again, 2026-10-13). Empty when nothing is new.
   */
  const seen = (id: string) => {
    const r = progress?.[id];
    return !!r && r.got + r.missed > 0;
  };
  const newOnly = (step: SessionItem[]): SessionItem[] => {
    if (!step.some((i) => isGradable(i) && !seen(i.id))) return [];
    return step.filter((i) => (isGradable(i) ? !seen(i.id) : i.type === 'definition' ? !seen(recallId(i.id)) : true));
  };

  const pairConfusions = (list: SessionItem[]): SessionItem[] => {
    const byId = new Map(list.map((i) => [i.id, i]));
    const placed = new Set<string>();
    const out: SessionItem[] = [];
    for (const item of list) {
      if (placed.has(item.id)) continue;
      out.push(item);
      placed.add(item.id);
      for (const defId of progress?.[item.id]?.confusedWith ?? []) {
        const rid = recallId(defId);
        if (placed.has(rid)) continue;
        const def = placedDefs.get(defId);
        const partner = byId.get(rid) ?? (def ? recallFor(def) : null);
        if (!partner) continue;
        out.push(partner);
        placed.add(rid);
      }
    }
    return out;
  };

  /**
   * What has been studied and is fading, faintest first — or, with an exam
   * date, what would be faintest on the day (see lib/scheduling/memory.ts). Never-seen
   * items are not here: new material comes through Learn.
   */
  /**
   * Linked terms to tell apart (lib/sessions/tellApart), for Review and
   * Today's review: once two of a family are met, and again when due.
   */
  const toTellApart = (): SessionItem[] =>
    (!kind || kind === 'terms' || kind === 'questions') && !onlyIds
      ? tellApartCards(course, progress, now)
          .filter((c) => (!sectionId || c._home === sectionId) && !exclude?.has(c.id))
          .map(({ _home, ...card }) => {
            const s = course.sections.find((x) => x.id === _home);
            return { ...card, _sectionTitle: s?.title ?? '', _sectionId: _home, _sectionOrder: s?.order ?? 0 } as SessionItem;
          })
      : [];
  const dueFirst = (list: SessionItem[]) =>
    asTyped(asRecall(list))
      .filter(isGradable)
      .filter((i) => isDueFor(progress?.[i.id], now, exam?.forItem(i.id) ?? null))
      .map((item, i) => ({ item, i, u: reviewUrgency(progress?.[item.id], now, exam?.forItem(item.id) ?? null) }))
      .sort((a, b) => a.u - b.u || a.i - b.i)
      .map((e) => e.item);
  /**
   * A due card last got wrong, on an idea of the lecture's plan that builds
   * on others: one card on each of those comes just before it, the most
   * faded studied one (as the adaptive quiz does after a miss,
   * lib/sessions/adaptivePick foundationFor). A miss on what rests on a
   * foundation is often a gap in the foundation, and the re-ask then meets
   * the idea on firm ground. Only cards studied before (new material is
   * Learn's), none on an idea the review already has, at most
   * FOUNDATIONS_PER_SITTING in all.
   */
  const withFoundations = (list: SessionItem[], pool: SessionItem[]): SessionItem[] => {
    const needs = needsOf(course);
    if (!needs.size) return list;
    const ideasIn = new Set(list.map((i) => ideaOf(i)).filter(Boolean));
    const studied = asTyped(asRecall(pool))
      .filter(isGradable)
      .filter((i) => {
        const r = progress?.[i.id];
        return !!r && r.got + r.missed > 0;
      });
    const out: SessionItem[] = [];
    let added = 0;
    for (const item of list) {
      const r = progress?.[item.id];
      const wrong = !!r && r.got + r.missed > 0 && (r.lastGot != null ? !r.lastGot : r.missed > r.got);
      const idea = ideaOf(item);
      if (wrong && idea) {
        for (const need of (needs.get(idea) ?? []).slice(0, 2)) {
          if (added >= FOUNDATIONS_PER_SITTING || ideasIn.has(need)) continue;
          const under = studied
            .filter((i) => ideaOf(i) === need)
            .sort((a, b) => reviewUrgency(progress?.[a.id], now, exam?.forItem(a.id) ?? null) - reviewUrgency(progress?.[b.id], now, exam?.forItem(b.id) ?? null))[0];
          if (!under) continue;
          out.push(under);
          ideasIn.add(need);
          added++;
        }
      }
      out.push(item);
    }
    return out;
  };

  // No cap on due cards per term (tried 2026-10-13): holding a due card back
  // a day lets it fade past its point, and cost a 20-minute student 3 to 5
  // points in the simulator (sim/FINDINGS.md). A card is asked when it is due.

  /**
   * The adaptive quiz (docs/proposals/zen.md): every card it may ask, in the
   * scope and kinds the student chose (`practice`; its "which" and order are
   * not used). The engine (lib/sessions/adaptivePick) picks from these one
   * at a time, after every answer. Studied or not: it is a quiz, never a
   * lesson (the owner, 2026-12-14). Never a reading card.
   */
  const adaptivePool = (list: SessionItem[]): SessionItem[] =>
    inTeachingOrder(asRecall(list))
      .filter(isGradable)
      .filter((i) => !exclude?.has(i.id))
      .filter((i) => {
        if (!practice) return true;
        const k = kindOfItem(i);
        if (!k || !practice.kinds.has(k)) return false;
        return !practice.sectionIds || practice.sectionIds.has(i._sectionId);
      });

  /**
   * What the student ticked in Practice (lib/sessions/practiceChoice), in the
   * order chosen: Practice's own sitting, and a deck of flashcards built there.
   */
  const ticked = (list: SessionItem[], practice: NonNullable<SessionOptions['practice']>): SessionItem[] => {
    const due = (id: string) => isDueFor(progress?.[id], now, exam?.forItem(id) ?? null);
    const kept = asRecall(list).filter((i) => {
      const k = kindOfItem(i);
      if (!k || !practice.kinds.has(k) || !isGradable(i)) return false;
      if (practice.sectionIds && !practice.sectionIds.has(i._sectionId)) return false;
      for (const w of whichOf(i, progress, missedIds, due)) if (practice.which.has(w)) return true;
      return false;
    });
    // In order is the lecture's teaching order, as Learn walks it
    // (withTeachingOrder), not the order the file lists the cards in.
    const byRank = (list: SessionItem[]) =>
      inTeachingOrder(list)
        .map((item, i) => ({ item, i }))
        .sort((a, b) => (a.item._rank ?? Infinity) - (b.item._rank ?? Infinity) || a.i - b.i)
        .map(({ item }) => item);
    const ordered = (list: SessionItem[]) =>
      practice.order === 'weakest' ? weakestFirst(list, now, progress) : practice.order === 'mixed' ? spaced(shuffle(list)) : byRank(list);
    if (practice.newCap == null) return ordered(kept);
    // Every card already met first, in the order chosen; then new ones in
    // the lecture's order, as many as the cap. Weakest first alone would
    // put a fresh lecture's new cards ahead of the ones fading.
    const isNew = (i: SessionItem) => {
      const r = progress?.[i.id];
      return !r || r.got + r.missed === 0;
    };
    return [...ordered(kept.filter((i) => !isNew(i))), ...kept.filter(isNew).slice(0, practice.newCap)];
  };

  switch (mode) {
    case 'quiz':
      // Multiple choice, chosen as such: asked with its options, even once
      // right before. Review and the mixed sittings ask those typed. Select
      // all that apply is multiple choice too, never typed. A task done on a
      // figure (drawn, placed, filled) is not a choice, so it is left out.
      items = items.filter((i) => (i.type === 'mcq' || i.type === 'multi') && !isFigureTask(i));
      break;
    case 'flashcards':
      // The deck (the owner, 2026-12-06), of every flashcard or of those a
      // Practice choice picked: Practice's Flashcards row opens it too.
      items = (practice ? ticked(items, practice) : items).filter((i) => i.type === 'flashcard');
      break;
    case 'problems':
      // A problem set: every problem, in the lecture's order.
      items = items.filter((i) => i.type === 'problem');
      break;
    case 'practice':
      // What the student ticked (lib/sessions/practiceChoice): each card asked as its
      // own kind, a multiple-choice question with its options, and every
      // answer marked as it is given.
      items = practice ? ticked(items, practice) : [];
      break;
    case 'definitions':
      // Terms: type the word from its meaning. Reading the glossary is what
      // Browse is for.
      items = pairConfusions(asRecall(items.filter((i) => i.type === 'definition')));
      break;
    case 'mixed':
      // Practice, so a definition is asked for rather than shown.
      items = shuffle(asTyped(asRecall(items)));
      break;
    case 'learn': {
      // Read the definition, then recall it a few cards later in its step.
      // Never a key idea's card (lib/lecture/keyIdeas): Learn teaches its pieces.
      const all = learnOrder(withRecall(items.filter((i) => !isKeyIdeaCard(i))), progress, openings, questionsFirst, ideas);
      // Pick up where you stopped, as Today does: a step whose every question
      // has been answered is done, and Review brings it back when it fades.
      // Once every step is done, Learn is the whole thing again.
      const done = new Set<string>();
      const blocks = new Map<string, SessionItem[]>();
      for (const i of all) {
        const list = blocks.get(i._block!);
        if (list) list.push(i);
        else blocks.set(i._block!, [i]);
      }
      // A step with nothing to ask (every term in it spells itself out, see
      // recallFor) was read on the way to the step after it, and is done
      // when that one is. Walked from the end so a run of them follows.
      const order = [...blocks.entries()].reverse();
      order.forEach(([block, list], k) => {
        const asks = list.filter(isGradable);
        const next = order[k - 1];
        if (asks.length ? asks.every((i) => { const r = progress?.[i.id]; return !!r && r.got + r.missed > 0; }) : !!next && done.has(next[0])) done.add(block);
      });
      const byBlock = new Map<string, SessionItem[]>();
      for (const i of withoutSecondLook(all.filter((x) => !done.has(x._block!)), recent)) byBlock.set(i._block!, [...(byBlock.get(i._block!) ?? []), i]);
      const left = [...byBlock.values()].flatMap(newOnly);
      // Learn on one section with little left in it (only its second look,
      // or a couple of cards) carries on into the next section to learn, in the
      // same sitting: it used to ask two cards and stop (fresh-eyes review,
      // 2026-10-13). With nothing after it, the section is the whole thing again.
      let next: SessionItem[] = [];
      // Only while the section still has unanswered cards (held back, or a
      // few): a section chosen when it is all done is studied again whole.
      const unfinished = all.some((i) => isGradable(i) && !seen(i.id));
      if (sectionId && unfinished && (left.every((i) => i._second) || left.filter(isGradable).length < 3)) {
        // Forward only: the sections Learn takes after this one.
        const order = sectionsToLearn(course, progress ?? {}, now);
        const at = order.findIndex(({ section }) => section.id === sectionId);
        for (const { section } of order.slice(at + 1)) {
          const more = buildSessionItems(course, 'learn', { progress, now, exam, questionsFirst, sectionId: section.id });
          if (more.some((i) => isGradable(i) && !seen(i.id))) {
            next = more;
            break;
          }
        }
      }
      items = next.length ? [...left, ...next] : left.length ? left : all;
      break;
    }
    case 'weakest':
      items = weakestFirst(asTyped(asRecall(items)), now, progress);
      break;
    case 'review':
      // Unlimited minutes is how the finish screen counts everything due.
      items = spaced(fitMinutes([...dueFirst(items), ...toTellApart()], minutes, pace).slice(0, Number.isFinite(minutes) ? REVIEW_MAX : undefined));
      // A mixed-up partner is a typed term: not in a session kept to questions or flashcards.
      if (!kind || kind === 'terms') items = pairConfusions(items);
      break;
    case 'today': {
      // Nothing left of the day's time and nothing to catch up on (lib/scheduling/today.ts, minutesLeft).
      if (minutes <= 0) {
        items = [];
        break;
      }
      // One sitting sized to the student's minutes: what is due, for Review's
      // share of the time, then Learn's steps for the rest (lib/scheduling/today.ts).
      const due = [...dueFirst(items), ...toTellApart()];
      const plan = splitSitting(course, progress ?? {}, now, minutes, undefined, undefined, due.reduce((n, i) => n + cardSeconds(i, pace), 0));
      // The most urgent first, as many as fit; then cards on one idea kept
      // apart, so one does not hand the next its answer (docs/proposals/item-order.md).
      const review = plan.reviewMinutes > 0 ? withFoundations(spaced(apartByIdea(fitMinutes(due, plan.reviewMinutes, pace))), items) : [];
      const strong = strongIdeas(withRecall(items), progress);
      const learn: SessionItem[] = [];
      let learnSpent = 0;
      // Time ran out at a step that would not fit. Stop there: going on to a
      // later section whose step is smaller would teach it out of order,
      // while the one Learn left off in stays unfinished.
      let full = false;
      for (const { section } of sectionsToLearn(course, progress ?? {}, now)) {
        if (full) break;
        const steps = learnOrder(withRecall(items.filter((i) => i._sectionId === section.id && !isKeyIdeaCard(i))), progress, openings, questionsFirst, ideas);
        for (let s = 0; s < (steps[0]?._steps ?? 0); s++) {
          const step = steps.filter((i) => i._step === s);
          // Carry on where Learn left off: a step whose every question has
          // been answered is done, and Review brings it back when it fades.
          let fresh = newOnly(step);
          // Strong on an idea, its held-back cards that only ask it again
          // need not take today's minutes (the owner, 2026-12-14: "if strong
          // on a topic, unseen items that add nothing new" need not rush
          // in). Written answers and problems still come: they practise
          // what the exam asks. Learn and the quiz still have the rest.
          if (fresh[0]?._second) fresh = fresh.filter((i) => !isGradable(i) || i.type === 'problem' || kindOfItem(i) === 'written' || !strong.has(ideaOf(i) ?? ''));
          if (!fresh.some(isGradable)) continue;
          // The second look waits for the next sitting when this one has
          // already taught the section (see withoutSecondLook).
          if (fresh[0]._second && (recent(section.id) || learn.some((i) => i._sectionId === section.id && !i._second))) continue;
          // A missed first try comes back in its step: new material costs
          // its cards and the expected re-asks (store/studyLog, AGAIN_KEY).
          // Questions first asks before it shows, so far more first tries miss.
          const again = Math.max(pace?.[AGAIN_KEY] ?? AGAIN_SHARE, questionsFirst ? 0.6 : 0);
          const cost = fresh.reduce((n, i) => n + cardSeconds(i, pace) * (isGradable(i) ? 1 + again : 1), 0);
          // Whole steps only, so the sitting ends where a step does; the
          // first one always fits, or a short sitting would teach nothing.
          if ((learn.length || review.length) && learnSpent + cost > plan.learnMinutes * 60) {
            full = true;
            break;
          }
          learn.push(...fresh);
          learnSpent += cost;
        }
        if (learnSpent >= plan.learnMinutes * 60) break;
      }
      // A mixed-up partner brought in beside a due card is part of the review
      // too, whether or not it was due itself.
      items = [...pairConfusions(review).map((i) => ({ ...i, _block: 'review' })), ...learn];
      break;
    }
    case 'missed':
      items = shuffle(asRecall(items).filter((i) => missedIds?.has(i.id)));
      break;
    case 'adaptive':
      items = adaptivePool(items);
      break;
    case 'browse':
      // Browse renders straight from course.sections and only uses this
      // list for the "no items" empty-state check — left unfiltered.
      break;
  }

  return items;
}
