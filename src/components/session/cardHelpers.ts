/**
 * What the card session works out about a card: when it comes back, its explanation, a short name for it.
 */
import type { Course } from '@/schema/course';
import { type SessionItem, type StudyMode } from '@/lib/sessions/buildSessionItems';
import { explanationFor } from '@/lib/sessions/learnSteps';
import { isChoice } from '@/lib/lecture/kinds';
import { AGAIN_MAX } from '@/store/session';
import { answered, useProgressStore } from '@/store/progress';
import type { ComesBack } from '@/components/items/FlashcardCard';
import { inWords, nextDueAt, type Grade } from '@/lib/scheduling/memory';
import { examRule } from '@/lib/scheduling/exam';
import { answerPoints } from '@/lib/grading/answerPoints';

/**
 * When a flip card comes back after each grade, for the words under its
 * buttons: the progress store's own after-answer rule, then when that
 * record is next due (an exam near included). A miss in Learn comes back
 * in the same sitting (store/session requeue), and says so. Undefined for
 * any other card.
 */
export function comesBackFor(item: SessionItem, lectureId: string, lecture: Course | undefined, mode: StudyMode): ComesBack | undefined {
  if (item.type !== 'flashcard' || answerPoints(item)) return undefined;
  const now = Date.now();
  const progress = useProgressStore.getState().getProgress(lectureId);
  const was = progress[item.id];
  const examAt = lecture ? examRule(lecture, progress, now).covering(item.id) : null;
  const when = (got: boolean, grade?: Grade) => {
    const at = nextDueAt(answered(was, got, now, grade), now, examAt);
    return at == null ? '' : inWords(at - now);
  };
  // A deck: Got it takes the card out until its day; Hard and Missed it send
  // it to the back of this deck (the owner, 2026-12-06). Each note speaks of
  // one clock only.
  if (mode === 'flashcards') {
    const day = when(true);
    return { got: day ? `back ${day}` : '', hard: 'again this round', missed: 'again this round' };
  }
  const requeues = (mode === 'learn' || (mode === 'today' && item._step !== undefined)) && (item._again ?? 0) < AGAIN_MAX;
  return { got: when(true), hard: when(true, 'hard'), missed: requeues ? 'again this sitting' : when(false) };
}

/** A question's explanation, from its section of its own lecture (lib/sessions/learnSteps explanationFor). */
export function ideaFor(item: SessionItem, lecture: Course | undefined): { title: string; text: string } | null {
  if (!isChoice(item) || !lecture) return null;
  const section = lecture.sections.find((s) => s.id === item._sectionId);
  const ex = section ? explanationFor(item, section.items as SessionItem[]) : null;
  return ex ? { title: ex.title, text: ex.text } : null;
}

/** What the step just finished covered, for the pause after it. */
export interface Pause {
  /** Today only: the review part of the sitting has ended and Learn is next. */
  reviewDone: boolean;
  step: number;
  steps: number;
  section: string;
  /** True when the next card is in another section. */
  sectionDone: boolean;
  terms: string[];
  got: number;
  asked: number;
  /** What the step's last answer to it was wrong, named for the student. */
  shaky: string[];
  /** When those are worth one more look: the catch-up (lib/scheduling/memory.ts). */
  backAt: number;
}

/** A card named in a few words: its term, or the start of its question. */
export function shortName(item: SessionItem): string {
  const clip = (s: string) => {
    const words = s.trim().split(/\s+/);
    return words.length > 7 ? `${words.slice(0, 7).join(' ')}…` : s.trim();
  };
  switch (item.type) {
    case 'recall':
      return item.question ? clip(item.question) : item.target.term;
    case 'flashcard':
      return clip(item.front);
    case 'mcq':
    case 'multi':
      return clip(item.question);
    default:
      return '';
  }
}
