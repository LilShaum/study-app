/**
 * Shows a term's meaning and asks the student to type the word, graded against accepted forms.
 * The student can overrule the grader's verdict; see lib/grading/typedAnswer.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { RecallItem } from '@/lib/sessions/buildSessionItems';
import { gradeTyped, maskTerm, type Verdict } from '@/lib/grading/typedAnswer';
import { DifficultyBadge } from './DifficultyBadge';
import { SourceNote } from './SourceNote';
import { RelatedTerms } from './RelatedTerms';
import { FRAME, type ItemFrame } from './frame';
import { RichText } from './RichText';

interface RecallCardProps {
  item: RecallItem;
  /** The grader's verdict, recorded once. */
  onAnswered?: (correct: boolean) => void;
  /** The student overruling that verdict: corrects the record, never adds to it. */
  onOverride?: (correct: boolean) => void;
  /** The answer named a different term: its definition's id, to remember the pair. */
  onConfused?: (otherDefinitionId: string) => void;
  onNext?: () => void;
  /** True only for the one card in a study session. */
  keyboardEnabled?: boolean;
  frame?: ItemFrame;
  /** Learn: the passage opens after every answer, right or wrong (see SourceNote). */
  learning?: boolean;
}

/** What the verdict says, in the words a student needs to read next. */
function verdictLine(v: Verdict, answer: string, asked: 'term' | 'question'): string {
  switch (v.kind) {
    case 'exact':
      return `✓ Correct: ${answer}`;
    case 'typo':
      // Accepted, but the right spelling is worth seeing once.
      return `✓ Accepted: it is spelled ${v.spelled}`;
    case 'confused':
      return asked === 'term' ? `✗ That is ${v.with}. This one is ${answer}.` : `✗ That is ${v.with}. The answer is ${answer}.`;
    case 'partial':
      return asked === 'term' ? `✗ Part of it. The full term is ${answer}.` : `✗ Part of it. The answer is ${answer}.`;
    case 'wrong':
      return `✗ The answer is ${answer}.`;
  }
}

/**
 * The meaning, and a line to write the word on.
 *
 * Production rather than recognition: nothing on screen contains the answer,
 * so the student has to pull it out of memory — the harder retrieval, and the
 * one that sticks. Grading is forgiving of typing and strict about meaning
 * (see typedAnswer.ts), and because no grader is perfect the verdict can be
 * overruled in one tap — which corrects the recorded attempt instead of
 * adding a second one.
 */
export function RecallCard({
  item,
  onAnswered,
  onOverride,
  onConfused,
  onNext,
  keyboardEnabled = false,
  frame = 'card',
  learning = false,
}: RecallCardProps) {
  const inputId = useId();
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  /** What is recorded now — the verdict, or the student's override of it. */
  const [counted, setCounted] = useState<boolean | null>(null);
  /** Said "I don't know" rather than guess: shown the answer, counted as a miss. */
  const [dontKnow, setDontKnow] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // In a session the card is for typing, so the cursor starts on the line.
  // Not once answered: a card gone back to (Prev) is shown as it was left.
  useEffect(() => {
    if (keyboardEnabled && !verdict) inputRef.current?.focus();
    // Only on coming into view, not on grading (the effect below moves focus then).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyboardEnabled]);

  // Once graded, focus leaves the answer line, which puts a phone's keyboard
  // away so the verdict can be read. Not onto Next: Enter checks and never
  // moves on, so a second press cannot skip the feedback (the owner,
  // 2026-11-20: "that way you don't accidentally go next"). → moves on.
  useEffect(() => {
    if (!verdict || !keyboardEnabled) return;
    inputRef.current?.blur();
  }, [verdict, keyboardEnabled]);

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (verdict || !typed.trim()) return;
    const v = gradeTyped(typed, item.target, item.pool);
    setVerdict(v);
    setCounted(v.correct);
    onAnswered?.(v.correct);
    if (v.kind === 'confused') {
      const other = item.pool.find((d) => d.term === v.with);
      if (other) onConfused?.(other.id);
    }
  };
  // Rather than type something random: the answer and its passage, as a
  // miss (the owner, 2026-10-26). Nothing to overrule, no mix-up to note.
  const giveUp = () => {
    if (verdict) return;
    setDontKnow(true);
    setVerdict({ correct: false, kind: 'wrong' });
    setCounted(false);
    onAnswered?.(false);
  };

  // The term that was typed instead, when there was one — shown with its own
  // definition, so the two meanings sit side by side while the mix-up is
  // fresh. "That is endocytosis" names the mistake; seeing what endocytosis
  // means next to what this one means is what corrects it.
  const mixedUp = verdict?.kind === 'confused' ? item.pool.find((d) => d.term === verdict.with) : undefined;

  const overrule = () => {
    if (counted === null) return;
    const next = !counted;
    setCounted(next);
    onOverride?.(next);
  };

  // Asked as a question (a multiple-choice question without its options) or
  // for a term by its definition.
  const asked = item.question ? 'question' : 'term';
  const answer = item.answer ?? item.target.term;
  const overruled = verdict !== null && counted !== verdict.correct;

  return (
    <div className={FRAME[frame]}>
      <div className="mark mb-3 flex items-center gap-2 text-text-3">
        {asked === 'question' ? 'Type the answer' : 'Name the term'}
        <DifficultyBadge difficulty={item.difficulty} />
      </div>

      {/* Blanked where it names its own term, until answered: then shown whole. */}
      <p className="font-display text-heading text-text">
        <RichText text={item.question ?? (verdict ? item.target.definition : maskTerm(item.target.definition, item.target))} />
      </p>

      <form onSubmit={check} className="mt-5 flex items-baseline gap-3">
        <label htmlFor={inputId} className="sr-only">
          {asked === 'question' ? 'Your answer' : 'The term'}
        </label>
        <input
          id={inputId}
          ref={inputRef}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          readOnly={verdict !== null}
          placeholder={asked === 'question' ? 'Type the answer' : 'Type the term'}
          // A spellchecker would underline a wrong answer and autocorrect
          // would rewrite a right one: both are the device answering for you.
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          className={`field min-w-0 flex-1 text-body ${verdict ? (counted ? 'text-success' : 'text-error') : ''}`}
        />
        {!verdict && (
          <button type="submit" disabled={!typed.trim()} className="press press-ink tap-safe shrink-0">
            Check
          </button>
        )}
      </form>
      {!verdict && (
        <button type="button" onClick={giveUp} className="tap-safe mt-2 text-small text-text-3 underline-offset-4 hover:text-text hover:underline">
          I don&rsquo;t know
        </button>
      )}

      {verdict && (
        <div className="mt-4" aria-live="polite">
          {/* The verdict keeps its own colour when overruled: a green ✗ reads
              as a contradiction. What is counted shows in the answer line. */}
          <p className={`font-medium ${dontKnow ? 'text-text' : verdict.correct ? 'text-success' : 'text-error'}`}>
            {dontKnow ? `The answer is ${answer}.` : verdictLine(verdict, answer, asked)}
          </p>
          {verdict && item.explanation && <p className="mt-2 text-small text-text-2"><RichText text={item.explanation} /></p>}
          {mixedUp && (
            <p className="mt-2 border-l-2 border-border-strong pl-3 text-small text-text-2">
              <span className="mr-1.5 font-semibold uppercase tracking-wider text-text">{mixedUp.term}.</span>
              {mixedUp.definition}
            </p>
          )}
          {/* After any answer, the neighbours to tell it apart from. */}
          {!item.question && (
            <RelatedTerms
              names={item.target.related_terms?.filter((n) => n !== mixedUp?.term)}
              glossary={item.pool}
              self={item.target}
            />
          )}
          {overruled && (
            <p className="mt-1 text-small text-text-3">
              Counted as {counted ? 'right' : 'wrong'}. Your call, not the grader&rsquo;s.
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {onNext && (
              // Hidden on a phone, where the Prev/Next bar below does the job
              // (see McqCard). On a desktop it stays.
              <button type="button" onClick={onNext} className="press tap-safe hidden sm:inline-flex">
                Next
              </button>
            )}
            {/* The fallback for when the grader is wrong. One tap either way,
                and it can be flipped back; it corrects the attempt already
                recorded rather than recording another. */}
            {!dontKnow && (
              <button type="button" onClick={overrule} className="press press-quiet tap-safe">
                {counted ? 'Count it as wrong' : 'I was right, count it'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* After a miss the passage is open: the lesson again, not only the right word. */}
      {verdict && <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={learning || !verdict.correct} />}
    </div>
  );
}
