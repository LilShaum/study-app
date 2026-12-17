/**
 * Which item types are one kind of thing: the lists that were written out by
 * hand in several files. Each list is exact; two lists that differ stay two
 * names, never one.
 */

type Typed = { type: string };

/** Multiple choice of either sort: pick one, or select all that apply. */
export const isChoice = (i: Typed): boolean => i.type === 'mcq' || i.type === 'multi';

/** An authored question the student answers: choice, flashcard or problem. */
export const isAsked = (i: Typed): boolean => isChoice(i) || i.type === 'flashcard' || i.type === 'problem';

/** Everything a card session scores: the asked kinds and the recall (name the term) card. */
export const isScoredCard = (i: Typed): boolean => isAsked(i) || i.type === 'recall';

/** Choice or flashcard, without problems: what the question-quality checks read. */
export const isChoiceOrFlashcard = (i: Typed): boolean => isChoice(i) || i.type === 'flashcard';
