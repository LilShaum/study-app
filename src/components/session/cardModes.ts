/**
 * The card session's modes: their names, what an empty one says, and the keys that work on each card.
 */
import { type SessionItem, type StudyMode } from '@/lib/sessions/buildSessionItems';
import type { CardStage } from '@/lib/ui/useReportStage';
import { answerPoints } from '@/lib/grading/answerPoints';
import { answerKind } from '@/lib/grading/problemAnswer';

export type CardMode = Exclude<StudyMode, 'browse'>;

export const MODE_LABELS: Record<CardMode, string> = {
  learn: 'Learn',
  weakest: 'Weakest first',
  quiz: 'Multiple choice',
  flashcards: 'Flashcards',
  definitions: 'Terms',
  problems: 'Problems',
  practice: 'Practice',
  mixed: 'Everything',
  missed: 'Mistakes',
  review: 'Review',
  today: 'Today',
  adaptive: 'Adaptive quiz',
};

interface KeyHint {
  keys: string[];
  label: string;
}

export const NAV_HINTS: KeyHint[] = [
  { keys: ['←', '→'], label: 'prev / next' },
  { keys: ['Esc'], label: 'back' },
];

/** A select-all question: a number ticks or unticks its statement. */
export const MULTI_HINTS: KeyHint[] = [
  { keys: ['1', '–', '6'], label: 'tick' },
  { keys: ['Enter'], label: 'check' },
  ...NAV_HINTS,
];

const ALL_CARD_KEYS: KeyHint[] = [
  { keys: ['1', '–', '4'], label: 'choose' },
  { keys: ['Space'], label: 'flip' },
  { keys: ['Enter'], label: 'check' },
  { keys: ['G'], label: 'got' },
  { keys: ['H'], label: 'hard' },
  { keys: ['M'], label: 'missed' },
  ...NAV_HINTS,
];

export const KEY_HINTS: Record<CardMode, KeyHint[]> = {
  adaptive: ALL_CARD_KEYS,
  learn: ALL_CARD_KEYS,
  weakest: ALL_CARD_KEYS,
  review: ALL_CARD_KEYS,
  today: ALL_CARD_KEYS,
  quiz: [
    { keys: ['1', '–', '4'], label: 'choose' },
    { keys: ['Enter'], label: 'check' },
    ...NAV_HINTS,
  ],
  flashcards: [
    { keys: ['Space'], label: 'flip' },
    { keys: ['G'], label: 'got it' },
    { keys: ['H'], label: 'hard' },
    { keys: ['M'], label: 'missed it' },
    ...NAV_HINTS,
  ],
  definitions: [{ keys: ['Enter'], label: 'check' }, ...NAV_HINTS],
  problems: [{ keys: ['Enter'], label: 'check' }, ...NAV_HINTS],
  practice: ALL_CARD_KEYS,
  mixed: [
    { keys: ['1', '–', '4'], label: 'choose' },
    { keys: ['Space'], label: 'flip' },
    { keys: ['Enter'], label: 'check' },
    { keys: ['G'], label: 'got' },
    { keys: ['H'], label: 'hard' },
    { keys: ['M'], label: 'missed' },
    ...NAV_HINTS,
  ],
  missed: [
    { keys: ['1', '–', '4'], label: 'choose' },
    { keys: ['Space'], label: 'flip' },
    { keys: ['Enter'], label: 'check' },
    ...NAV_HINTS,
  ],
};

/** A short- or long-answer card (lib/grading/answerPoints) has its own keys, whatever the mode. */
export const WRITTEN_HINTS: KeyHint[] = [
  { keys: ['Space'], label: 'show the answer' },
  { keys: ['1', '–', '9'], label: 'tick a point' },
  { keys: ['Enter'], label: 'done' },
  ...NAV_HINTS,
];
/** A problem checked against its steps (lib/grading/problemAnswer, 'self'). */
export const STEPS_HINTS: KeyHint[] = [
  { keys: ['Space'], label: 'show the solution' },
  { keys: ['1', '–', '9'], label: 'tick a step' },
  { keys: ['Enter'], label: 'done' },
  ...NAV_HINTS,
];
export const ONE_POINT_HINTS: KeyHint[] = [
  { keys: ['Space'], label: 'show the answer' },
  { keys: ['G'], label: 'got it' },
  { keys: ['M'], label: 'missed it' },
  ...NAV_HINTS,
];

/** "1–4" for a run of number keys, else the keys side by side. */
export function keyText(keys: string[]): string {
  return keys[1] === '–' ? keys.join('') : keys.join(' / ');
}

/**
 * The keys that work on this card right now, for the line under it: from the
 * card, whether it is answered, and the stage it reports (flipped, "I don't
 * know"), so no key is listed that would do nothing. The full list stays
 * behind the ? button.
 */
export function keysFor(
  current: SessionItem | null | undefined,
  hints: KeyHint[],
  written: ReturnType<typeof answerPoints>,
  stage: CardStage,
  answeredNow: boolean,
  pause: boolean,
): KeyHint[] {
  if (!current || pause) return [];
  const next: KeyHint = { keys: ['→'], label: 'next' };
  /** Once a question is answered, Enter moves on as well as the arrow. */
  const onward: KeyHint = { keys: ['Enter', '→'], label: 'next' };
  const pick = (list: KeyHint[], ...first: string[]) => list.filter((h) => first.includes(h.keys[0]));
  /** The number keys run to the card's own count, not the list's. */
  const upTo = (list: KeyHint[], n: number) =>
    list.map((h) => (h.keys.length === 3 ? { ...h, keys: [h.keys[0], '–', String(Math.min(9, Math.max(1, n)))] } : h));
  const enterNext: KeyHint = { keys: ['Enter'], label: 'next' };
  switch (current.type) {
    case 'mcq':
    case 'multi':
      return answeredNow ? [onward] : pick(hints, '1', 'Enter');
    case 'flashcard':
      if (written) {
        if (stage === 'front') return pick(WRITTEN_HINTS, 'Space');
        if (stage === 'dont') return [enterNext];
        return written.points.length === 1 ? pick(ONE_POINT_HINTS, 'G', 'M') : upTo(pick(WRITTEN_HINTS, '1', 'Enter'), written.points.length);
      }
      if (stage === 'front') return pick(KEY_HINTS.flashcards, 'Space');
      return stage === 'dont' ? [enterNext] : pick(KEY_HINTS.flashcards, 'G', 'H', 'M');
    case 'problem':
      if (answeredNow) return [onward];
      if (answerKind(current) !== 'self') return [{ keys: ['Enter'], label: 'check' }];
      if (stage === 'front') return pick(STEPS_HINTS, 'Space');
      return stage === 'dont' ? [{ keys: ['Enter'], label: 'done' }] : upTo(pick(STEPS_HINTS, '1', 'Enter'), current.steps?.length ?? 1);
    case 'recall':
      return [answeredNow ? onward : { keys: ['Enter'], label: 'check' }];
    case 'slides':
      return [next];
    default:
      // Reading cards: Enter moves on as well as the arrow.
      return [{ keys: ['Enter', '→'], label: 'next' }];
  }
}

export const EMPTY_COPY: Record<CardMode, { title: string; text: string }> = {
  // New cards come only from parts already studied (sim/FINDINGS.md, 2026-11-24).
  adaptive: { title: 'Nothing to quiz yet', text: 'The quiz asks about parts you have studied. Learn a section first, then come back.' },
  learn: { title: 'Nothing to learn yet', text: 'This lecture has no items to walk through.' },
  weakest: {
    title: 'Nothing to rank',
    text: 'Nothing to score yet in this lecture.',
  },
  quiz: { title: 'No MCQ items', text: "This lecture doesn't have any MCQ items yet. Try Browse or Mixed mode." },
  flashcards: {
    title: 'No Flashcard items',
    text: "This lecture doesn't have any Flashcard items yet. Try Browse or Mixed mode.",
  },
  definitions: {
    title: 'No terms',
    text: "This lecture doesn't have any definitions to ask you for yet. Try Browse or Mixed mode.",
  },
  practice: {
    title: 'Nothing to practise',
    text: 'No card matches what was ticked. Go back to Practice and tick more kinds, cards or sections.',
  },
  problems: {
    title: 'No problems',
    text: "This lecture doesn't have any problems to work out yet. Add questions, on the lecture page, can write some.",
  },
  review: {
    title: 'Nothing to review',
    text: 'Everything you have studied is still fresh.',
  },
  mixed: { title: 'No items', text: 'This lecture has no items yet.' },
  today: {
    title: 'Nothing for today',
    text: 'Nothing to review, and everything here has been studied.',
  },
  missed: {
    title: 'Nothing to review',
    text: 'Nothing missed yet.',
  },
};
