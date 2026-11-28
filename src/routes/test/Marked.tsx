/**
 * One question of a handed-in practice test, marked: multiple choice, select all, a problem or a written answer.
 */
import { DONT_KNOW, type CheckedProblem, type TestAnswer, type TestQuestion } from '@/lib/sessions/practiceTest';
import { multiKey, statementsRight, negativeMulti } from '@/lib/grading/multiKey';
import { checkAnswer, shownAnswer } from '@/lib/grading/problemAnswer';
import { answerPoints } from '@/lib/grading/answerPoints';
import type { MultiItem } from '@/schema/course';
import { SourceNote } from '@/components/items/SourceNote';
import { RichText } from '@/components/items/RichText';
import { SolutionSteps } from '@/components/items/ProblemCard';

/** A select-all question marked as it was answered: right, or how many statements were, with the explanation. */
export function MultiMarked({ item, chosen }: { item: MultiItem; chosen: TestAnswer }) {
  const key = multiKey(item);
  const n = item.options.length;
  const right = !!key && Array.isArray(chosen) && statementsRight(key, chosen, n) === n;
  return (
    <div className="mt-4" aria-live="polite">
      <p className={`font-medium ${chosen === DONT_KNOW ? 'text-text' : right ? 'text-success' : 'text-error'}`}>
        {right
          ? '✓ Correct'
          : chosen === DONT_KNOW || !key
            ? negativeMulti(item.question)
              ? 'The ones to tick are marked ✓.'
              : 'The true statements are marked ✓.'
            : `✗ Not this time: ${statementsRight(key, Array.isArray(chosen) ? chosen : [], n)} of ${n} statements right.`}
      </p>
      {item.explanation && <p className="mt-1 text-sm text-text-2"><RichText text={item.explanation} /></p>}
      <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={!right} />
    </div>
  );
}

/** A problem marked: right, or the answer and the mistake it came from, then the solution. */
export function ProblemMarked({ item, chosen }: { item: CheckedProblem; chosen: TestAnswer }) {
  const typed = typeof chosen === 'string' ? chosen.trim() : '';
  const verdict = chosen === DONT_KNOW || !typed ? null : checkAnswer(item, typed);
  const right = !!verdict?.right;
  const answer = shownAnswer(item);
  return (
    <div className="mt-4" aria-live="polite">
      {typed && <p className="text-small text-text-3">You answered {typed}</p>}
      <p className={`font-medium ${chosen === DONT_KNOW ? 'text-text' : right ? 'text-success' : 'text-error'}`}>
        {right ? `✓ Right: ${answer}.` : chosen === DONT_KNOW ? `The answer is ${answer}.` : `✗ Not this time: the answer is ${answer}.`}
      </p>
      {verdict?.mistake && (
        <p className="mt-2 text-small text-text-2">
          <span className="font-semibold text-text">Where that answer comes from: </span>
          <RichText text={verdict.mistake} />
        </p>
      )}
      <p className="mark mt-4 text-text-3">The solution</p>
      <SolutionSteps steps={item.steps ?? []} />
      {item.takeaway?.trim() && (
        <p className="mt-3 text-small text-text-2">
          <span className="font-semibold text-text">The method: </span>
          <RichText text={item.takeaway} />
        </p>
      )}
      <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={!right} />
    </div>
  );
}

/** A question marked as it was answered: right, or the answer and why the pick was wrong. */
export function McqMarked({ item, chosen, order }: { item: Extract<TestQuestion['item'], { type: 'mcq' }>; chosen: TestAnswer; order: number[] }) {
  const letter = 'ABCDE'[order.indexOf(item.correct_index)] ?? '';
  const right = chosen === item.correct_index;
  return (
    <div className="mt-4" aria-live="polite">
      <p className={`font-medium ${chosen === DONT_KNOW ? 'text-text' : right ? 'text-success' : 'text-error'}`}>
        {right ? '✓ Correct' : chosen === DONT_KNOW ? `The answer is ${letter}.` : `✗ Not this time: the answer is ${letter}.`}
      </p>
      {item.explanation && <p className="mt-1 text-sm text-text-2"><RichText text={item.explanation} /></p>}
      {/* After a miss the passage is open: the lesson again, not only the right option. */}
      <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={!right} />
    </div>
  );
}

/** A written answer marked as it was given: its points to tick, and whether that is full marks. */
export function WrittenMarked({ item, chosen, ticks, onTick }: { item: Extract<TestQuestion['item'], { type: 'flashcard' }>; chosen: TestAnswer; ticks: boolean[] | null; onTick: (point: number) => void }) {
  const ap = answerPoints(item);
  const points = ap?.points ?? [];
  const need = ap?.need ?? points.length;
  const made = (ticks ?? []).filter(Boolean).length;
  const unknown = chosen === DONT_KNOW;
  const wrote = typeof chosen === 'string' ? chosen.trim() : '';
  return (
    <div className="mt-4" aria-live="polite">
      <div className="whitespace-pre-wrap border-l-2 border-border-strong pl-3 text-small text-text-2">
        {unknown ? 'You didn’t know.' : wrote || 'Answered in your head.'}
      </div>
      {ap?.lead && <p className="mt-3 text-small text-text">{ap.lead}</p>}
      <p className="mt-3 text-small text-text-3">
        {unknown ? 'The points to make' : `Tick each point you made${need < points.length ? ` (any ${need} of these ${points.length})` : ''}`}
      </p>
      <ul className="mt-1">
        {points.map((point, k) => (
          <li key={k}>
            <label className="flex cursor-pointer items-start gap-3 py-1.5 text-small text-text">
              {unknown ? (
                <span className="mt-0.5 shrink-0 tabular-nums text-text-3">{k + 1}.</span>
              ) : (
                <input type="checkbox" checked={!!ticks?.[k]} onChange={() => onTick(k)} className="tap-safe mt-1 shrink-0 accent-accent" />
              )}
              <span><RichText text={point} /></span>
            </label>
          </li>
        ))}
      </ul>
      {!unknown && (
        <p className={`mt-2 text-small font-medium ${made >= need ? 'text-success' : 'text-text-2'}`}>
          {made >= need ? `✓ ${made} of ${need}: counted as right.` : `${made} of ${need}: short of full marks, counted as wrong.`}
        </p>
      )}
    </div>
  );
}
