import type { ItemResult } from '@/store/progress';
import type { AnyItem, SessionItem } from './buildSessionItems';
import { previewId, recallId } from '../progress/scored';
import { answeredBy, revealsAnswer, type Asked } from '../checks/contentChecks';
import { coversTokens, normaliseTerm, termTokens } from '../grading/termMatch';
import { answerPoints } from '../grading/answerPoints';
import { multiKey } from '../grading/multiKey';

/**
 * Learn, in steps.
 *
 * Learn used to serve a section as three blocks: every definition, then
 * every flashcard and typed term, then every question. Measured on a real
 * course, one section read as 37 definitions in a row before a single
 * question, and a term was asked for 50 to 60 cards after it was read. By
 * then the reading has been displaced by thirty-six other definitions, and
 * the recall tests which of them survived, not whether this one was learned.
 *
 * So a section is cut into steps of a few terms each, and each step teaches
 * its terms and then asks about them: read, recall, apply. A question joins
 * the step whose terms it uses, so it arrives once everything it needs has
 * been taught and not much later. Quizzing straight after teaching, with
 * the answer shown, is the classroom testing effect in docs/evidence.md
 * (Yang et al. 2021).
 */

/** Terms taught per step. Four keeps a step to roughly ten cards on a dense section. */
export const STEP_TERMS = 4;

/** Cards to write that a section asks in its first sitting; the rest wait for the next. */
const WRITTEN_PER_SITTING = 2;

/**
 * Problems a step asks at the first meeting, one after each worked example
 * first; the rest wait for the next sitting: classroom experiments find
 * maths learned far better when problems of one kind are spread over
 * several assignments and mixed with other kinds (docs/evidence.md).
 */
export const PROBLEMS_PER_STEP = 2;

/** A problem takes the time of a few cards: it counts as this many in a step's size. */
const PROBLEM_WEIGHT = 3;

/** A step's size in cards, a problem counting as several. */
const sizeOf = (step: readonly SessionItem[]) => step.reduce((n, i) => n + (i.type === 'problem' ? PROBLEM_WEIGHT : 1), 0);

/** Cards asked on one term at its first meeting, its typed name included; the rest wait a sitting. */
export const TERM_BUDGET = 3;

/**
 * A term that turns up in more than this share of a section's other items is
 * the section's subject, not a step's. "Receptor" in a section on receptors
 * would otherwise pull every question into whichever step happened to
 * define it.
 */
const GENERIC_SHARE = 0.4;

export type LearnPhase = 'read' | 'recall' | 'apply';

export function phaseOf(type: AnyItem['type']): LearnPhase | null {
  if (type === 'definition' || type === 'explain' || type === 'example' || type === 'graphic' || type === 'preview' || type === 'slides') return 'read';
  if (type === 'flashcard' || type === 'recall') return 'recall';
  // Select all that apply is Apply at any difficulty: judging several
  // statements asks more than picking one (docs/proposals/multi-select.md).
  if (type === 'mcq' || type === 'multi' || type === 'problem') return 'apply';
  return null;
}

// Inside a step: everything to read, then the asking in the order it was
// read, the questions last. First read, first asked puts every ask as far
// from its reading as the step allows: asked two cards after it was shown,
// the answer is still in mind and is repeated, not recalled. Delaying the
// first test is what helped long-term retention in Karpicke & Roediger
// (2007, docs/evidence.md).
const ORDER: Record<AnyItem['type'], number> = {
  slides: -1,
  definition: 0,
  // After the terms it uses, before the worked example that applies it.
  explain: 0.5,
  example: 1,
  graphic: 2,
  preview: 3,
  // Recall, easy to hard: an easy question recognises what was just read
  // (rankOf puts it here), then the flashcards, then each term named from
  // its meaning, never straight after reading it (the owner, 2026-10-26:
  // "accomplishing no teaching and slows shit down").
  flashcard: 5,
  recall: 6,
  // Apply: the medium and hard questions, which use the ideas, select all
  // that apply among them; then a problem to work out, and a card to write
  // after them (rankOf).
  mcq: 7,
  multi: 7,
  problem: 8.5,
};

/**
 * Where a card sits in its step: what is read, then recall from easy to
 * hard, then apply. An easy question is recall (it recognises a fact as
 * stated, as the practice test also judges it, lib/sessions/practiceTest); a
 * question with no difficulty counts as medium. The owner's order
 * (2026-10-26): "easy multiple choice … before writing questions that are
 * easy and then in apply it goes to the more conceptual multiple choice and
 * the annoying write the answer questions".
 */
function rankOf(item: SessionItem, namesInRecall: boolean): number {
  if (isWrittenCard(item)) return 9;
  if (item.type === 'mcq' && item.difficulty === 'easy') return 4;
  if (item.type === 'recall' && !namesInRecall) return 8;
  return ORDER[item.type];
}

/**
 * Whether a step names its terms in recall: only after an easy question or
 * a flashcard has gone first. With neither, the terms are named after the
 * step's other questions, never straight after reading them.
 */
const namesInRecall = (step: readonly SessionItem[]): boolean =>
  step.some((i) => (i.type === 'mcq' && i.difficulty === 'easy') || (i.type === 'flashcard' && !isWrittenCard(i)));

/** The part of a step a card belongs to, by the card: an easy question is recall, a card to write is apply. */
export function phaseOfItem(item: SessionItem): LearnPhase | null {
  if (item.type === 'mcq' && item.difficulty === 'easy') return 'recall';
  if (isWrittenCard(item)) return 'apply';
  return phaseOf(item.type);
}

type Def = Extract<AnyItem, { type: 'definition' }>;

/** Every name a definition goes by, as token sets: "Michaelis constant (Km)" is also "Km". */
function namesOf(def: Def): Set<string>[] {
  const term = def.term ?? '';
  const inner = [...term.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]);
  const outer = term.replace(/\([^)]*\)/g, ' ');
  return (
    [term, outer, ...inner, ...(def.also_known_as ?? [])]
      // One letter is not a name anything can be matched on.
      .filter((n) => normaliseTerm(n).replace(/ /g, '').length >= 2)
      .map(termTokens)
      .filter((t) => t.size > 0)
  );
}

/** A select-all question's true statements: what it asks the student to know (none when its key is broken). */
const trueStatements = (item: SessionItem & { type: 'multi' }): string[] => [...(multiKey(item) ?? [])].map((i) => item.options[i] ?? '');

/** The words an item puts in front of the student. */
function textOf(item: SessionItem): string {
  switch (item.type) {
    case 'mcq':
      return [item.question, item.options?.[item.correct_index] ?? '', item.explanation ?? ''].join(' ');
    case 'multi':
      // Its question and what is true, as an MCQ its question and its answer:
      // it is placed by the terms those use, not by its false statements.
      return [item.question, ...trueStatements(item), item.explanation ?? ''].join(' ');
    case 'flashcard':
      return [item.front, item.back].join(' ');
    case 'example':
      return [item.title, item.context ?? '', ...(item.steps ?? []), item.takeaway ?? ''].join(' ');
    case 'explain':
      return [item.title, item.text].join(' ');
    case 'graphic':
      return [item.title, item.caption ?? '', item.alt_text].join(' ');
    case 'problem':
      return [item.question, item.code ?? '', ...(item.steps ?? []), item.takeaway ?? ''].join(' ');
    default:
      return '';
  }
}

/**
 * Two excerpts are the same passage when most of the shorter one's words are
 * in the longer. Short words ("the", "and", "is") say nothing about a passage.
 */
const MIN_OVERLAP = 0.6;

function excerptWords(item: SessionItem): Set<string> {
  const excerpt = 'source_excerpt' in item ? item.source_excerpt : undefined;
  return new Set([...termTokens(excerpt ?? '')].filter((w) => w.length >= 4));
}

/**
 * A card practises a worked example when most of its own words are in the
 * example: the same quantities, the same method. Measured on five real
 * lectures, such pairs share 0.5 to 0.84 of the card's words; unrelated
 * cards of the same section, under 0.4.
 */
const PRACTISES = 0.5;

function contentWords(item: SessionItem): Set<string> {
  return new Set([...termTokens(textOf(item))].filter((w) => w.length >= 4));
}

/**
 * The explanation a card rests on, from its own section: the one most of the
 * card's words are in (as Learn places a card after it), or failing that one
 * quoting the same passage. Null when none fits: a wrong "why" misleads more
 * than none (docs/proposals/understanding.md).
 */
export function explanationFor(item: SessionItem, section: readonly SessionItem[]): (SessionItem & { type: 'explain' }) | null {
  const own = contentWords(item);
  const passage = excerptWords(item);
  let best: { ex: SessionItem & { type: 'explain' }; score: number } | null = null;
  for (const ex of section) {
    if (ex.type !== 'explain' || ex.id === item.id) continue;
    const words = contentWords(ex);
    const shared = own.size >= 3 ? [...own].filter((w) => words.has(w)).length / own.size : 0;
    const quoted = overlap(passage, excerptWords(ex));
    const score = shared >= PRACTISES ? shared : quoted >= MIN_OVERLAP ? quoted / 2 : 0;
    if (score > 0 && (!best || score > best.score)) best = { ex: ex as SessionItem & { type: 'explain' }, score };
  }
  return best?.ex ?? null;
}

/** Answered at least once: past its first meeting. */
const answeredBefore = (item: SessionItem, progress?: Record<string, ItemResult>): boolean => {
  const r = progress?.[item.id];
  return !!r && r.got + r.missed > 0;
};

/**
 * A short or long answer of several points to write (lib/grading/answerPoints): the
 * synthesis a section builds to. A one-point written card (a calculation)
 * is not: it practises a method its worked example shows, and its outline
 * would be the worked answer before the method.
 */
const isWritten = (item: SessionItem): boolean => item.type === 'flashcard' && (answerPoints(item)?.points.length ?? 0) >= 2;

/**
 * Any card asked as "Write the answer", one point or several: the hardest
 * kind of ask, so it comes after the multiple choice on the same material,
 * as the more thorough test (the owner, 2026-10-26: "these long written
 * questions should usually come after multiple choice since they are
 * harder").
 */
const isWrittenCard = (item: SessionItem): boolean => item.type === 'flashcard' && !!answerPoints(item);

function overlap(a: Set<string>, b: Set<string>): number {
  const small = a.size <= b.size ? a : b;
  const large = small === a ? b : a;
  // Fewer than three words is too little to call two passages the same.
  if (small.size < 3) return 0;
  let shared = 0;
  for (const w of small) if (large.has(w)) shared++;
  return shared / small.size;
}

/** Answered right before, and not more often wrong than right: no need to read it again first. */
function knows(def: Def, progress?: Record<string, ItemResult>): boolean {
  const r = progress?.[recallId(def.id)];
  return !!r && r.got > 0 && r.got >= r.missed;
}

/**
 * Cards in a step, at most, readings included. A friend found a step of "4
 * terms" was 22 cards before any misses came back, which did not feel like 4
 * terms. A step this size is a few minutes.
 */
export const STEP_CARDS = 12;

/** What a card asks and wants, for telling two cards on one fact apart. */
export function askedOf(item: SessionItem): Asked | null {
  switch (item.type) {
    case 'mcq':
      return {
        question: item.question,
        answer: item.options[item.correct_index] ?? '',
        after: item.explanation,
      };
    case 'multi':
      // Once marked it shows every true statement: a later card they answer waits.
      return { question: item.question, answer: trueStatements(item).join('; '), after: item.explanation };
    case 'flashcard':
      return { question: item.front, answer: item.back };
    case 'recall':
      return item.question
        ? { question: item.question, answer: item.answer ?? item.target.term }
        : { question: item.target.definition, answer: item.target.term };
    default:
      return null;
  }
}

/**
 * Cards between a card and a later one it answers, at least, wherever they
 * fall: by then the first card's wording is out of mind. Held by
 * sessionAudit.test.ts on the test lectures.
 */
export const MIN_GAP = 5;

/**
 * What a card puts in front of the student that could answer a later card:
 * what it asks and its answer, or a definition read (its meaning and term).
 */
interface Shown {
  asked: Asked;
  /** A read definition's id: its own typed term is meant to follow it. */
  def?: string;
  /** An explanation read: it can print a later card's answer, and asks nothing itself. */
  explains?: boolean;
  /**
   * What a section builds to: it can print a question's answer, but naming
   * a term it teaches is not giving away the term typed from its meaning,
   * which follows the term's own definition by design.
   */
  frames?: boolean;
}

export function shownOf(item: SessionItem): Shown | null {
  if (item.type === 'definition') return { asked: { question: item.definition, answer: item.term }, def: item.id };
  // Prose that teaches, so a card whose answer it prints waits as it would
  // after a definition that prints it.
  if (item.type === 'explain') return { asked: { question: `${item.title}. ${item.text}`, answer: '' }, explains: true };
  // What a section builds to is read the same way, and can print an answer too.
  if (item.type === 'slides') {
    const framing = [item.lectureBuildsTo, item.buildsTo].filter(Boolean).join(' ');
    return framing ? { asked: { question: framing, answer: '' }, explains: true, frames: true } : null;
  }
  const asked = item._again ? null : askedOf(item);
  return asked ? { asked } : null;
}

/** An earlier card that answers a later ask, the definition and its own typed term aside. */
export function answers(earlier: Shown, item: SessionItem, asked: Asked): boolean {
  if (item.type === 'explain') return false;
  if (earlier.def && item.type === 'recall' && item.target.id === earlier.def) return false;
  if (earlier.frames && item.type === 'recall' && !item.question) return false;
  // An explanation has no answer of its own to be the same fact as.
  if (earlier.explains) return revealsAnswer(earlier.asked, asked);
  return answeredBy(earlier.asked, asked);
}

/** The first card too close after one that answers it, as [earlier, later] positions, or null. */
export function tooClose(list: readonly SessionItem[]): [number, number] | null {
  const shown = list.map((item, n) => ({ n, item, shown: shownOf(item) })).filter((x) => x.shown);
  for (let j = 0; j < shown.length; j++) {
    const later = shown[j];
    if (later.item.type === 'definition') continue;
    for (let i = j - 1; i >= 0 && later.n - shown[i].n - 1 < MIN_GAP; i--) {
      if (answers(shown[i].shown!, later.item, later.shown!.asked)) return [shown[i].n, later.n];
    }
  }
  return null;
}

/**
 * A review list in the same order, except that no card comes fewer than
 * MIN_GAP cards after one that answers it, where the list allows. Learn
 * spaces its cards this way (apart, below) but Review had no rule: due cards
 * sorted by urgency put a term's cards side by side, and on the owner's five
 * lectures 2 to 16 cards a review sitting came a card or two after one that
 * printed their answer (sim/lecture.sim.ts, 2026-10-13). Same cards, so the
 * same time; each takes the first place far enough from its twins, and one
 * that fits nowhere keeps its place at the end.
 */
export function spaced(list: SessionItem[]): SessionItem[] {
  const out: SessionItem[] = [];
  const left = [...list];
  while (left.length) {
    const k = left.findIndex((item) => {
      const shown = shownOf(item);
      if (!shown) return true;
      for (let i = Math.max(0, out.length - MIN_GAP); i < out.length; i++) {
        const before = shownOf(out[i]);
        if (before && out[i].id !== item.id && answers(before, item, shown.asked)) return false;
      }
      return true;
    });
    out.push(...left.splice(k < 0 ? 0 : k, 1));
  }
  return out;
}

/**
 * Steps with no card asked in the step of one that answers it, or fewer than
 * MIN_GAP cards after it, as far as the section allows. A definition read
 * counts as showing its meaning: an MCQ whose answer is the term just read
 * and typed, or a flashcard whose answer that definition spells out, is the
 * definition again, not a new question (the owner's "rereading the same
 * definition"). Such a card goes to the end of the next step, and on again
 * if it is still too close there. In the last step it goes to the end if
 * that is MIN_GAP cards on, and otherwise gets a step of its own, a second
 * look at the section once everything else has been asked.
 */
function apart(steps: SessionItem[][]): SessionItem[][] {
  const out = steps.map((s) => [...s]);
  const before: { n: number; shown: Shown }[] = [];
  let n = 0;
  for (let s = 0; s < out.length; s++) {
    const inStep: Shown[] = [];
    const stay: SessionItem[] = [];
    const moved: SessionItem[] = [];
    for (const item of out[s]) {
      const shown = shownOf(item);
      const at = n + stay.length;
      // Past the last step a card only moves on from a twin in its own step:
      // there the gap cannot grow, and each new step holds fewer cards.
      const clash =
        !!shown &&
        item.type !== 'definition' &&
        (inStep.some((k) => answers(k, item, shown.asked)) ||
          (s < steps.length && before.some((k) => at - k.n - 1 < MIN_GAP && answers(k.shown, item, shown.asked))));
      if (clash) {
        moved.push(item);
        continue;
      }
      if (shown) inStep.push(shown);
      stay.push(item);
    }
    stay.forEach((item, k) => {
      const shown = shownOf(item);
      if (shown) before.push({ n: n + k, shown });
    });
    // The section's last step: at its end, if that is far enough from the
    // twin, rather than a step of one or two cards with a pause after it.
    if (moved.length && s === steps.length - 1) {
      // In the step's order if that keeps them apart, at its end if only that does.
      const sorted = inOrder([...stay, ...moved]);
      const kept = !tooClose(sorted) ? sorted : !tooClose([...stay, ...moved]) ? [...stay, ...moved] : null;
      if (kept) {
        out[s] = kept;
        break;
      }
    }
    n += stay.length;
    out[s] = stay;
    if (!moved.length) continue;
    if (s + 1 === out.length) out.push([]);
    // Among the next step's cards in their order (a question before its
    // typed terms), then checked there in turn.
    out[s + 1] = s + 1 < steps.length ? inOrder([...out[s + 1], ...moved]) : [...out[s + 1], ...moved];
  }
  // Steps past the original last are the second look.
  return out
    .map((st, k) => (k < steps.length ? st : st.map((item) => ({ ...item, _second: true }))))
    .filter((st) => st.length);
}

/** A step's cards in the order they are met: reading, questions, typed terms, a card to write last. */
const inOrder = (step: SessionItem[]): SessionItem[] => {
  const early = namesInRecall(step);
  return step
    .map((item, i) => ({ item, i }))
    .sort((a, b) => rankOf(a.item, early) - rankOf(b.item, early) || a.i - b.i)
    .map(({ item }) => item);
};

/**
 * A step with no question or flashcard, only terms to read and then name,
 * joins the next step when a later question uses one of its terms: they are
 * read with that step's, used in its questions, and named after them. Read
 * and then named straight away was "accomplishing no teaching" (the owner,
 * 2026-10-26). A step whose terms no question uses joins the
 * next step too when that step asks something and the two fit in one: until
 * 2026-11-29 it kept its own, so its terms were named the moment they were
 * read (two real statistics lectures opened sections that way). Named after
 * the next step's questions, other work comes between.
 */
function withQuestions(steps: SessionItem[][], termsIn: (item: SessionItem) => readonly number[]): SessionItem[][] {
  const isAsk = (i: SessionItem) => i.type === 'mcq' || i.type === 'multi' || i.type === 'flashcard' || i.type === 'problem';
  const out: SessionItem[][] = [];
  let carry: SessionItem[] = [];
  steps.forEach((step, s) => {
    const own = [...carry, ...step];
    if (!step.some(isAsk) && s + 1 < steps.length) {
      const terms = new Set(own.filter((i) => i.type === 'recall').flatMap(termsIn));
      const usedLater = steps.slice(s + 1).some((later) => later.some((i) => isAsk(i) && termsIn(i).some((k) => terms.has(k))));
      // Unused terms join only a next step that asks something and still
      // fits, so a run of reading steps never piles into one long step.
      const next = steps[s + 1];
      const fits = next.some(isAsk) && sizeOf([...own, ...next]) <= STEP_CARDS;
      if (usedLater || fits) {
        carry = own;
        return;
      }
    }
    out.push(carry.length ? inOrder(own) : step);
    carry = [];
  });
  return out;
}

/**
 * Each step put back in its order once the spacing has moved cards about:
 * a card moved away can change where a step names its terms (namesInRecall).
 * Kept only where every card stays clear of one that answers it.
 */
function reordered(steps: SessionItem[][]): SessionItem[][] {
  const out = steps.map((step) => [...step]);
  for (let s = 0; s < out.length; s++) {
    if (out[s][0]?._second) continue;
    const sorted = inOrder(out[s]);
    if (sorted.every((item, k) => item === out[s][k])) continue;
    // This sitting's steps only: the second look is another day.
    const trial = out.filter((step) => !step[0]?._second).map((step) => (step === out[s] ? sorted : step));
    if (!tooClose(trial.flat())) out[s] = sorted;
  }
  return out;
}

/**
 * A step of a card or two is a pause screen after every card or two. One
 * that small joins the step before it when the two fit in one and no card
 * comes too soon after one that answers it; its reading moves up with the
 * rest of the step's reading, so it is still read before it is asked.
 */
function joinSmall(steps: SessionItem[][]): SessionItem[][] {
  const SMALL = 3;
  const out: SessionItem[][] = [];
  steps.forEach((step, k) => {
    const prev = out.at(-1);
    const joined = prev && inOrder([...prev, ...step]);
    // Sorting the two together moves cards nearer the steps on either side,
    // so their edges are checked too.
    const before = (out.at(-2) ?? []).slice(-MIN_GAP);
    const after = (steps[k + 1] ?? []).slice(0, MIN_GAP);
    if (
      prev &&
      !!prev[0]._second === !!step[0]._second &&
      sizeOf(joined!) <= STEP_CARDS &&
      Math.min(prev.length, step.length) <= SMALL &&
      !tooClose([...before, ...joined!, ...after])
    )
      out[out.length - 1] = joined!;
    else out.push(step);
  });
  return out;
}

/**
 * A step left with only reading in it, once spacing has moved its questions
 * on, reads with the next step instead. Learn serves only steps with
 * something new to ask (buildSessionItems newOnly), so on its own such a
 * step was skipped, reading and all: in a real statistics lecture
 * (2026-12-17) the definitions of "test statistic" and "p-value", two
 * explanations and a figure were never shown, and the next step asked
 * about them. Read with the next step, they come just before its questions.
 * When every question on them was held for the next sitting (the second
 * look), they are read then, with those questions (Frank–Starling in a real
 * circulatory lecture).
 */
export function withReadingAhead(steps: SessionItem[][]): SessionItem[][] {
  const out: SessionItem[][] = [];
  let carry: SessionItem[] = [];
  steps.forEach((step, k) => {
    const own = [...carry, ...step];
    carry = [];
    const next = steps[k + 1];
    if (next && own.every((i) => phaseOf(i.type) === 'read')) {
      // Into the second look too, when that is where its questions went:
      // read in the next sitting, just before they are asked.
      carry = own.map((i) => (next[0]?._second ? { ...i, _second: true } : i));
      return;
    }
    out.push(own);
  });
  return out;
}

/** The idea a card says it serves (docs/proposals/prompt-ideas.md), or null. A typed term serves its definition's. */
export function ideaOf(item: SessionItem | AnyItem): string | null {
  const from = item.type === 'recall' ? item.target : item;
  const raw = (from as { idea?: unknown }).idea;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

/** A step this small that already asks something is closed before the next idea joins it. */
const IDEA_STEP_MIN = 6;

/**
 * A section taught idea by idea, in the order its plan lists them
 * (docs/proposals/item-order.md): each idea's reading, then recall, then
 * apply, as any step. The lecture says which idea each card serves, the
 * latest one it relies on, so a card never comes before what it builds on;
 * the old way guessed that from the words a card shares with a term, and
 * "tidally" or a paraphrase slipped past (9 real lectures, 2026-12-17).
 *
 * Small ideas share a step until it asks something and has about six cards;
 * an idea is never split between steps here (a long one is cut after its
 * reading later on, as any long step). Null when the section has no plan
 * or most of its cards name no idea in it: those keep the word matching.
 */
function ideaSteps(group: readonly SessionItem[], order: readonly string[], progress?: Record<string, ItemResult>): SessionItem[][] | null {
  const at = new Map(order.map((id, k) => [id, k]));
  const known = group.filter((i) => {
    const id = ideaOf(i);
    return id != null && at.has(id);
  }).length;
  if (!order.length || known * 2 < group.length) return null;
  const perIdea: SessionItem[][] = order.map(() => []);
  // A card naming no idea, or one not in this section, goes with the card before it.
  let last = 0;
  for (const item of group) {
    const id = ideaOf(item);
    const k = id != null ? at.get(id) : undefined;
    if (k !== undefined) last = k;
    if (item.type === 'definition' && knows(item, progress)) continue;
    perIdea[k ?? last].push(item);
  }
  const asks = (i: SessionItem) => i.type === 'mcq' || i.type === 'multi' || i.type === 'flashcard' || i.type === 'problem';
  const steps: SessionItem[][] = [];
  let acc: SessionItem[] = [];
  for (const items of perIdea) {
    if (!items.length) continue;
    if (acc.some(asks) && (sizeOf(acc) >= IDEA_STEP_MIN || sizeOf([...acc, ...items]) > STEP_CARDS)) {
      steps.push(inOrder(acc));
      acc = [];
    }
    acc.push(...items);
  }
  // Ideas at the end with nothing to ask but their terms are read with the
  // step before, never read and named on the spot.
  if (acc.length) {
    if (!acc.some(asks) && steps.length) steps.push(inOrder([...steps.pop()!, ...acc]));
    else steps.push(inOrder(acc));
  }
  return steps;
}

/**
 * One section's items as a sequence of steps.
 *
 * Each item comes back carrying `_step`, `_steps` and `_block`, which the
 * session uses to say where you are and to pause between steps. A term you
 * have already answered right skips its reading card; it is still asked.
 *
 * A flashcard is asked, never shown open first. It used to be: its answer
 * on a reading card, then the same card asked a few cards later, which the
 * owner's first real study read as being handed the answer and then asked
 * for it (docs/proposals/content-quality.md). The flip shows the answer
 * anyway, and a wrong first try with the answer after teaches at least as
 * well as reading it (Kornell, Hays & Bjork 2009, docs/evidence.md).
 *
 * Two cards that ask one fact, or where the first prints the second's answer
 * (lib/checks/contentChecks, answeredBy), are kept apart: the later one moves to the
 * next step (see apart), so it is answered from memory of the subject and not
 * of the card before.
 */
export function stepSection(group: SessionItem[], progress?: Record<string, ItemResult>, ideaOrder?: readonly string[]): SessionItem[] {
  const defs = group.filter((i): i is SessionItem & Def => i.type === 'definition');
  const others = group.filter((i) => i.type !== 'definition' && i.type !== 'recall' && i.type !== 'preview');
  const texts = new Map(others.map((i) => [i, termTokens(textOf(i))]));
  const uses = (text: Set<string>, n: Set<string>[]) => n.some((t) => coversTokens(text, t));
  const defNames = defs.map((d) => namesOf(d));
  // Judged on the cards, examples and figures: an explanation's prose names
  // many terms, and adding explanations must not move the cards.
  const counted = others.filter((i) => i.type !== 'explain');
  const genericIdx = new Set(
    defNames
      .map((n, k) => ({ n, k }))
      .filter(({ n }) => counted.length > 4 && counted.filter((o) => uses(texts.get(o)!, n)).length > counted.length * GENERIC_SHARE)
      .map(({ k }) => k),
  );
  const defWords = defs.map((d) => excerptWords(d));
  // What each item matches does not depend on how the terms are cut into
  // steps, so it is worked out once, not once per try below.
  const termsOf = new Map<SessionItem, number[]>();
  const passagesOf = new Map<SessionItem, { k: number; score: number }[]>();
  for (const item of others) {
    const hits = defs.map((_, k) => k).filter((k) => uses(texts.get(item)!, defNames[k]));
    const specific = hits.filter((k) => !genericIdx.has(k));
    const pick = specific.length ? specific : hits;
    if (pick.length) termsOf.set(item, pick);
    const words = excerptWords(item);
    passagesOf.set(
      item,
      defs.map((_, k) => ({ k, score: overlap(words, defWords[k]) })).filter((p) => p.score >= MIN_OVERLAP),
    );
  }

  const readAt = new Map(defs.map((d, k) => [d.id, k]));
  // An explanation teaches as a worked example does: a card on it comes after it.
  const exampleWords = new Map(others.filter((i) => i.type === 'example' || i.type === 'explain').map((ex) => [ex, contentWords(ex)]));
  const cardWords = new Map<SessionItem, Set<string>>(
    others.filter((i) => i.type === 'flashcard' || i.type === 'mcq' || i.type === 'multi' || i.type === 'problem').map((i) => [i, contentWords(i)]),
  );
  /** A question, flashcard or problem most of whose words are in this example or explanation. */
  const practises = (item: SessionItem, words: Set<string>) => {
    const own = cardWords.get(item);
    return !!own && own.size >= 3 && [...own].filter((w) => words.has(w)).length / own.size >= PRACTISES;
  };

  /** Which step every item goes in, with the terms cut into `defSteps` steps. */
  const place = (defSteps: number) => {
    const stepOfK = (k: number) => Math.floor((k * defSteps) / defs.length);
    const stepOfDef = new Map<string, number>();
    // Spread evenly, so 9 terms are 3+3+3 and not 4+4+1.
    defs.forEach((d, k) => stepOfDef.set(d.id, stepOfK(k)));
    const stepOf = new Map<SessionItem, number>();
    const leftover: SessionItem[] = [];
    for (const item of others) {
      // An item that quotes the same passage as a definition was written from
      // what that definition teaches. Ties go to the later step: by then both
      // have been read.
      let best: { step: number; score: number } | null = null;
      for (const { k, score } of passagesOf.get(item) ?? []) {
        const step = stepOfK(k);
        if (!best || score > best.score || (score === best.score && step > best.step)) best = { step, score };
      }
      const terms = termsOf.get(item);
      // The LAST step among the terms it uses: by then all of them are taught.
      // And never before the passage it was written from: a question that
      // names only an earlier term can ask about a later idea (a decay-chain
      // question in step 1 of a real lecture, 2026-10-26, its passage taught
      // in step 2). Later only, so naming still sets the earliest it can be.
      if (terms) {
        stepOf.set(item, Math.max(...terms.map(stepOfK), best?.step ?? 0));
        continue;
      }
      if (best) stepOf.set(item, best.step);
      else leftover.push(item);
    }
    // What still matches nothing waits for a last step of its own, after every
    // term is taught. An early step must never ask about what it did not show.
    // A section with no terms has nothing to wait for and is cut by count; one
    // with a single step already reads everything before it asks anything.
    let steps = defSteps;
    const rest = leftover.filter((i) => i.type !== 'explain');
    if (defs.length && defSteps > 1 && rest.length) {
      for (const item of rest) stepOf.set(item, defSteps);
      steps = defSteps + 1;
    } else {
      for (const type of ['example', 'graphic', 'flashcard', 'mcq', 'multi', 'problem'] as const) {
        const ofType = rest.filter((i) => i.type === type);
        ofType.forEach((item, k) => stepOf.set(item, Math.floor((k * defSteps) / ofType.length)));
      }
    }
    // An explanation that names no term is read with the first card it
    // teaches, or first of all: never after the questions it prepares for.
    for (const ex of leftover) {
      if (ex.type !== 'explain') continue;
      const words = exampleWords.get(ex)!;
      const taught = others.filter((item) => practises(item, words)).map((item) => stepOf.get(item) ?? 0);
      stepOf.set(ex, taught.length ? Math.min(...taught) : 0);
    }
    // A card that practises a worked example comes after it, never before:
    // placed by the terms it names, a calculation could be set a step before
    // the formula and the example that shows the method (a real lecture,
    // 2026-10-26). The example teaches, then the card asks.
    for (const [ex, words] of exampleWords) {
      const at = stepOf.get(ex);
      if (at == null) continue;
      for (const item of others) {
        if ((stepOf.get(item) ?? 0) >= at) continue;
        if (practises(item, words)) stepOf.set(item, at);
      }
    }
    // An exam question to write (a short or long answer) pulls the section
    // together: it is asked in the last step, once its parts have been taught
    // and asked, so the whole answer is recalled rather than just read.
    for (const item of others) if (isWrittenCard(item)) stepOf.set(item, steps - 1);
    for (const item of group) {
      if (item.type === 'definition') stepOf.set(item, stepOfDef.get(item.id)!);
      if (item.type === 'recall') stepOf.set(item, stepOfDef.get(item.target.id) ?? 0);
    }

    const out: SessionItem[][] = [];
    for (let s = 0; s < steps; s++) {
      const inStep: SessionItem[] = [];
      group.forEach((item) => {
        if (stepOf.get(item) !== s) return;
        if (item.type === 'definition' && knows(item, progress)) return;
        inStep.push(item);
      });
      // A typed term is asked in the order its definition was read, which is
      // the order of the definitions in the section; one whose definition is
      // not here goes after them.
      const rank = (item: SessionItem, i: number) =>
        item.type === 'recall' ? (readAt.get(item.target.id) ?? group.length + i) : i;
      const early = namesInRecall(inStep);
      out.push(
        inStep
          .map((item, i) => ({ item, i: rank(item, i) }))
          // A written question last of all: it gathers what the step asked.
          .sort((a, b) => rankOf(a.item, early) - rankOf(b.item, early) || a.i - b.i)
          .map(({ item }) => item),
      );
    }
    return out;
  };

  // A lecture that writes down its plan of ideas is taught idea by idea
  // (ideaSteps); one without is cut by its terms, as before.
  const byIdea = ideaOrder ? ideaSteps(group, ideaOrder, progress) : null;
  // A section with no terms is cut by count instead, about ten cards a step.
  let defSteps = defs.length ? Math.ceil(defs.length / STEP_TERMS) : Math.max(1, Math.ceil(others.length / (STEP_TERMS * 2.5)));
  let built = byIdea ?? place(defSteps);
  // Fewer terms a step while a step runs long, down to one term each.
  while (!byIdea && defs.length && defSteps < defs.length && Math.max(...built.map(sizeOf)) > STEP_CARDS) {
    built = place(++defSteps);
  }
  // A first meeting asks at most TERM_BUDGET cards on one term (in step
  // order: the questions on it, then its typed name); the rest wait for the second look, the next
  // sitting. Every card on a basic idea in one go was the owner's "all my
  // time on feedback loops, the same question in different formats".
  const perTerm = new Map<number, number>();
  const held: SessionItem[] = [];
  // A written question in a section of one step would be asked a few cards
  // after its outline is read (below): that is reading it back. It waits for
  // the second look, the next sitting, and is recalled then.
  if (built.length === 1 && built[0].some(isWritten) && built[0].some((i) => !isWritten(i))) {
    held.push(...built[0].filter(isWritten));
    built = [built[0].filter((i) => !isWritten(i))];
  }
  // No more than WRITTEN_PER_SITTING cards to write in a section's first
  // sitting: four in a row at a section's end was the owner's "five write
  // the answer questions about shit I don't know" (2026-10-26). The rest wait
  // for the second look, the next sitting.
  let writtenLeft = WRITTEN_PER_SITTING;
  built = built.map((step) =>
    step.filter((item) => {
      if (!isWrittenCard(item)) return true;
      if (writtenLeft-- > 0) return true;
      held.push(item);
      return false;
    }),
  );
  // At most PROBLEMS_PER_STEP problems a step, the first that practises each
  // worked example in it before any other. The rest wait for the second look.
  built = built.map((step) => {
    const problems = step.filter((i) => i.type === 'problem');
    if (problems.length <= PROBLEMS_PER_STEP) return step;
    const keep = new Set<SessionItem>();
    for (const ex of step) {
      const words = ex.type === 'example' ? exampleWords.get(ex) : undefined;
      const first = words && problems.find((p) => !keep.has(p) && practises(p, words));
      if (first && keep.size < PROBLEMS_PER_STEP) keep.add(first);
    }
    for (const p of problems) if (keep.size < PROBLEMS_PER_STEP) keep.add(p);
    held.push(...problems.filter((p) => !keep.has(p)));
    return step.filter((i) => i.type !== 'problem' || keep.has(i));
  });
  // By terms only: an idea's few cards, each from another side, are the
  // plan (the prompt's "plan each idea"), not one term asked over and over.
  if (!byIdea) {
    built = built.map((step) =>
      step.filter((item) => {
        // A problem is not a term's question in another format: it has its own limit, above.
        if (phaseOf(item.type) === 'read' || item.type === 'problem') return true;
        const k = item.type === 'recall' ? readAt.get(item.target.id) : termsOf.get(item)?.at(-1);
        if (k === undefined) return true;
        const n = (perTerm.get(k) ?? 0) + 1;
        perTerm.set(k, n);
        if (n <= TERM_BUDGET) return true;
        held.push(item);
        return false;
      }),
    );
  }
  // Ideas already join a step with no question to the next (ideaSteps).
  if (!byIdea) built = withQuestions(built, (item) => (item.type === 'recall' ? [readAt.get(item.target.id) ?? -1] : (termsOf.get(item) ?? [])));
  built = reordered(apart(built));
  if (held.length) built.push(held.map((item) => ({ ...item, _second: true })));
  // A step still too long (one term with many questions, or the last step of
  // what fits no term) asks the rest in a step of its own, after its reading,
  // so nothing is asked before it is shown.
  const cut: SessionItem[][] = [];
  for (const step of built) {
    if (sizeOf(step) <= STEP_CARDS) {
      cut.push(step);
      continue;
    }
    const reads = step.filter((i) => phaseOf(i.type) === 'read');
    const asks = step.filter((i) => phaseOf(i.type) !== 'read');
    let part = { asks: [] as SessionItem[], size: reads.length };
    const parts = [part];
    for (const ask of asks) {
      const size = sizeOf([ask]);
      // Every part asks at least one thing, however much it has to read.
      if (part.asks.length && part.size + size > STEP_CARDS) {
        part = { asks: [], size: 0 };
        parts.push(part);
      }
      part.asks.push(ask);
      part.size += size;
    }
    parts.forEach((p, k) => cut.push([...(k === 0 ? reads : []), ...p.asks]));
  }
  // A step can end up empty: every term known and nothing else placed in it.
  const steps = withReadingAhead(joinSmall(cut.filter((s) => s.length)));
  // Last, after every other rule has moved cards about: in every step, the
  // second look included, a card to write comes after everything else. The
  // second look opens the next sitting, and it used to open with the written
  // questions held back from a one-step section (the owner, 2026-10-26).
  for (let k = 0; k < steps.length; k++) steps[k] = [...steps[k].filter((i) => !isWrittenCard(i)), ...steps[k].filter(isWrittenCard)];
  // What the section builds to, first: each written question not yet
  // answered opens the section with its points, to read, and is asked at the
  // section's end (or the next sitting). Asked cold, a three-point answer
  // the student had never met was "get it wrong on purpose, then memorise
  // the answer" (the owner, 2026-10-26). The section between the two is what
  // makes it a recall, not a reading back. Skip the reading leaves it out
  // (buildSessionItems learnOrder), for a student who has read the slides.
  const outlines = steps
    .flat()
    .filter((i): i is SessionItem & { type: 'flashcard' } => isWritten(i) && !answeredBefore(i, progress))
    .map(
      (card): SessionItem => ({
        id: previewId(card.id),
        type: 'preview',
        target: card,
        ...(card.difficulty ? { difficulty: card.difficulty } : {}),
        _sectionTitle: card._sectionTitle,
        _sectionId: card._sectionId,
        _sectionOrder: card._sectionOrder,
        _courseId: card._courseId,
      }) as SessionItem,
    );
  if (outlines.length && steps.length) steps[0] = [...outlines, ...steps[0]];
  return steps.flatMap((step, s) => {
    // The part of the step each card is in, never going back: terms named
    // after the questions (namesInRecall) are part of applying them.
    let reached = 0;
    return step.map((item) => {
      const phase = phaseOfItem(item);
      if (phase) reached = Math.max(reached, PHASE_RANK[phase]);
      return {
        ...item,
        _step: s,
        _steps: steps.length,
        _block: `${item._sectionId}#${s}`,
        ...(phase ? { _phase: PHASES_IN_ORDER[reached] } : {}),
      };
    });
  });
}

const PHASES_IN_ORDER: LearnPhase[] = ['read', 'recall', 'apply'];
const PHASE_RANK: Record<LearnPhase, number> = { read: 0, recall: 1, apply: 2 };
