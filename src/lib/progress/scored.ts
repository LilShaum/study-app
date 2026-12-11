import type { StudyItem } from '@/schema/course';
import { givesAway } from '../checks/contentChecks';
import { isWrittenExample } from '../grading/answerPoints';
import { figureQuestions } from '../figures/questions';

/** The id a definition's typed-recall question is scored under. */
export const recallId = (definitionId: string) => `${definitionId}~recall`;

/** The id of a flashcard's reading card in Learn (see PreviewItem). Never scored. */
export const previewId = (flashcardId: string) => `${flashcardId}~preview`;

/**
 * Everything in a list of file items that a student can be scored on, under
 * the id its score is stored against.
 *
 * MCQs and flashcards are scored under their own ids. A definition is scored
 * too, but not as itself: its typed-recall question (see RecallItem) is
 * scored under recallId(definition.id), an id that exists in progress and
 * nowhere in the course file.
 *
 * That is why this has to be the one place the question is answered. Six
 * parts of the app used to decide "what counts" by looking for mcq and
 * flashcard in the file, and each would have been blind to recall: accuracy,
 * the library's figures, the progress page, and the Review Missed count —
 * which would then have shown fewer items than the session it opens.
 *
 * The file item comes back alongside the id, so callers can still read its
 * tags and section.
 */
export function scoredEntries(items: readonly StudyItem[]): { id: string; item: StudyItem }[] {
  const out: { id: string; item: StudyItem }[] = [];
  for (const item of items) {
    // Set aside by the student: out of every count, as it is out of every session.
    if (item.set_aside) continue;
    if (item.type === 'mcq' || item.type === 'multi' || item.type === 'flashcard' || item.type === 'problem') out.push({ id: item.id, item });
    // A long answer laid out as an example is asked as a written question
    // (lib/grading/answerPoints isWrittenExample), so it is scored like one.
    else if (isWrittenExample(item)) out.push({ id: item.id, item });
    // A definition whose own words spell out its term is read, never asked
    // as "name the term": the answer is on the card (lib/checks/contentChecks).
    else if (item.type === 'definition' && !givesAway(item.term, item.definition)) out.push({ id: recallId(item.id), item });
    // A figure to know is asked about, on the figure (lib/figures/questions).
    // One set aside on its own (schema: asks_aside) is out of the count, as it is out of study.
    else if (item.type === 'graphic') for (const q of figureQuestions(item)) if (!item.asks_aside?.[q.id]) out.push({ id: q.id, item: q });
  }
  return out;
}
