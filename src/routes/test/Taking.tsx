/**
 * The practice test being taken: one question at a time, the list of questions, and handing it in.
 */
import { isFigureMcq } from '@/lib/figures/questions';
import { FigureQuestion } from '@/components/items/FigureQuestion';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DONT_KNOW, isMulti, isProblem, isWritten, type CheckedProblem, type TestAnswer, type TestQuestion } from '@/lib/sessions/practiceTest';
import { multiKey, multiReasons } from '@/lib/grading/multiKey';
import { answerKind, checkAnswer, unitOf } from '@/lib/grading/problemAnswer';
import { optionOrder } from '@/lib/sessions/optionOrder';
import type { MultiItem } from '@/schema/course';
import { normalisedRationale } from '@/lib/grading/mcqRationale';
import { useKeyboardShortcuts } from '@/lib/ui/useKeyboardShortcuts';
import { CodeBlock, RichText } from '@/components/items/RichText';
import { MultiStatements } from '@/components/items/MultiCard';
import { Sheet } from '@/components/Sheet';
import { ThumbBar } from '@/components/ThumbBar';
import { useMediaQuery, WIDE } from '@/lib/ui/useMediaQuery';
import { PROBLEM_FORM, toggled, isAnswered } from './kinds';
import { MultiMarked, ProblemMarked, McqMarked, WrittenMarked } from './Marked';

export function Taking({
  test,
  at,
  answers,
  flagged,
  onFlag,
  onJump,
  marks,
  shown,
  instant,
  unmarked,
  seed,
  onPick,
  onCheck,
  onTick,
  onBack,
  onNext,
  onEnd,
  backTo,
  left,
}: {
  /** A timed test's time left, in ms; null when untimed. */
  left: number | null;
  test: TestQuestion[];
  at: number;
  answers: TestAnswer[];
  /** Marked to come back to. */
  flagged: boolean[];
  onFlag: () => void;
  /** Go to a question, as a page of a paper test is turned to. */
  onJump: (n: number) => void;
  marks: (boolean[] | null)[];
  /** This question is marked: right or wrong shown, the answer kept. */
  shown: boolean;
  /** Marked as each is answered; otherwise all at the end, as an exam does. */
  instant: boolean;
  /** Written answers still to tick at the end. */
  unmarked: boolean;
  seed: string;
  /** `andCheck`: mark it at once (an option picked, or I don't know). */
  onPick: (a: TestAnswer, andCheck?: boolean) => void;
  onCheck: () => void;
  onTick: (point: number) => void;
  onBack: () => void;
  onNext: () => void;
  onEnd: () => void;
  backTo: string;
}) {
  const q = test[at];
  const chosen = answers[at];
  const last = at + 1 === test.length;
  const answered = answers.filter(isAnswered).length;
  /** Every question's number, to turn to any of them. */
  const [pages, setPages] = useState(false);
  const wide = useMediaQuery(WIDE);
  const blank = typeof chosen === 'string' ? !chosen.trim() : chosen == null;
  // Shown in the test's own order; answers are kept by the file's index.
  const options = useMemo(() => (q.item.type === 'mcq' || q.item.type === 'multi' ? q.item.options : []), [q]);
  const rationales = useMemo(() => (q.item.type === 'mcq' ? normalisedRationale(q.item) : null), [q]);
  const order = useMemo(() => optionOrder(options, `${seed}/${q.courseId}/${q.item.id}`), [options, q, seed]);
  // A written answer is checked by hand, once something is written; a problem by the checker.
  const toCheck = instant && q.item.type !== 'mcq' && !shown && !blank;

  useKeyboardShortcuts((e) => {
    // Enter on a focused control (Back, Leave, End and mark it) does what
    // that control says, and arrows inside the options are the options'
    // own; only an option or the page itself moves the test on.
    const focus = e.target instanceof HTMLElement ? e.target : null;
    const inOptions = !!focus?.closest('[role=radiogroup], [data-statements]');
    if (e.key === 'Enter' && focus?.closest('button, a') && !inOptions) return;
    if (focus?.closest('textarea')) return;
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && inOptions) return;
    const n = Number(e.key);
    if (q.item.type === 'mcq' && !shown && Number.isInteger(n) && n >= 1 && n <= order.length) {
      e.preventDefault();
      onPick(order[n - 1], true);
    } else if (q.item.type === 'multi' && !shown && Number.isInteger(n) && n >= 1 && n <= order.length) {
      // A number ticks or unticks its statement; nothing is marked until the end.
      e.preventDefault();
      onPick(toggled(chosen, order[n - 1]));
    } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (toCheck) onCheck();
      else onNext();
    } else if (e.key === 'ArrowLeft' && at > 0) {
      e.preventDefault();
      onBack();
    }
  });

  const timer =
    left != null ? (
      <span className={left <= 60_000 ? 'text-error' : ''} role="timer" aria-live="off">
        {Math.floor(left / 60_000)}:{String(Math.floor((left % 60_000) / 1000)).padStart(2, '0')} left
      </span>
    ) : null;
  const ask = (
    <>
      {isProblem(q.item) ? (
        <ProblemAsk
          // Its own box per question, so a half-typed answer is never carried to the next.
          key={`${q.courseId}/${q.item.id}`}
          item={q.item}
          chosen={chosen}
          shown={shown}
          onPick={onPick}
          onSubmit={toCheck ? onCheck : onNext}
        />
      ) : isMulti(q.item) ? (
        <MultiAsk item={q.item} chosen={chosen} order={order} shown={shown} onPick={onPick} />
      ) : isWritten(q.item) ? (
        <>
          <div className="prose-set mt-4 text-heading text-text">
            <RichText text={q.item.front} />
          </div>
          {shown ? (
            <WrittenMarked item={q.item} chosen={chosen} ticks={marks[at]} onTick={onTick} />
          ) : (
            <>
              <label htmlFor="test-written" className="sr-only">
                Your answer
              </label>
              <textarea
                id="test-written"
                // Its own box per question, so a half-written answer is never carried to the next.
                key={`${q.courseId}/${q.item.id}`}
                value={typeof chosen === 'string' ? chosen : ''}
                onChange={(e) => onPick(e.target.value)}
                rows={7}
                placeholder="Write it as you would in the exam, or answer in your head and check"
                className="field mt-4 block w-full resize-y text-body"
              />
            </>
          )}
        </>
      ) : (
        <>
          <div className="prose-set mt-4 text-heading text-text"><RichText text={q.item.question} /></div>
          {isFigureMcq(q.item) && (
            <div className="mt-4">
              <FigureQuestion figure={q.item.figure} revealed={shown} />
            </div>
          )}
          <div role="radiogroup" aria-label="Answer options" className="mt-4 space-y-2">
            {order.map((k, i) => {
              const opt = options[k];
              const picked = chosen === k;
              const right = k === q.item.correct_index;
              // Marked: the right answer and a wrong pick show as such.
              const tone = shown
                ? right
                  ? 'border-success text-success'
                  : picked
                    ? 'border-error text-error'
                    : 'border-border text-text-2'
                : picked
                  ? 'border-text text-text font-semibold'
                  : 'border-border text-text hover:border-text-3';
              // As in a study session (McqCard): each wrong option's reason,
              // the one picked set to be read.
              const why = shown && !right ? rationales?.[k] : undefined;
              const pickedWrong = shown && picked && !right;
              return (
                <div key={i}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={picked}
                    disabled={shown}
                    onClick={() => onPick(k, true)}
                    className={`flex w-full items-center gap-3 border-0 border-b px-1 py-3 text-left text-small transition-colors disabled:cursor-default ${tone}${shown && picked ? ' picked-fill' : ''}`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${picked ? (shown ? (right ? 'border-success bg-success text-bg' : 'border-error bg-error text-bg') : 'border-text bg-text text-bg') : 'border-current'}`}>
                      {shown && right ? '✓' : pickedWrong ? '✗' : ('ABCDE'[i] ?? i + 1)}
                    </span>
                    <span><RichText text={opt} /></span>
                  </button>
                  {why && (
                    <div className={pickedWrong ? 'mt-1.5 border-l-2 border-error py-0.5 pl-3 text-small text-text-2' : 'mt-1 pl-3 text-xs text-text-3'}>
                      <span className={pickedWrong ? 'text-error' : 'text-text-2'}>{pickedWrong ? 'Why that is wrong: ' : 'Why not: '}</span>
                      <RichText text={why} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {shown && <McqMarked item={q.item} chosen={chosen} order={order} />}
        </>
      )}
    </>
  );
  const extras = (
    <>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4">
        {!shown && (
          <button
            type="button"
            aria-pressed={chosen === DONT_KNOW}
            onClick={() => onPick(DONT_KNOW, true)}
            className={`press tap-safe block ${chosen === DONT_KNOW ? 'text-text decoration-2' : 'text-text-2'}`}
          >
            I don&rsquo;t know
          </button>
        )}
        <button
          type="button"
          aria-pressed={!!flagged[at]}
          onClick={onFlag}
          className={`press tap-safe ml-auto block ${flagged[at] ? 'text-text decoration-2' : 'text-text-2'}`}
        >
          {flagged[at] ? 'Marked to come back to' : 'Mark to come back to'}
        </button>
      </div>
    </>
  );
  const backButton = (
    <>
        <button type="button" onClick={onBack} disabled={at === 0} className="press tap-safe disabled:opacity-40">
          Back
        </button>
    </>
  );
  const nextButton = (
    <>
        {toCheck ? (
          // A problem's Check goes through its form, which first asks for a number it can read.
          <button
            type={isProblem(q.item) ? 'submit' : 'button'}
            form={isProblem(q.item) ? PROBLEM_FORM : undefined}
            onClick={isProblem(q.item) ? undefined : onCheck}
            className="press press-ink tap-safe"
          >
            Check
          </button>
        ) : (
          // Skip is quiet and Next is ink, as in every sitting: one way forward that says what it does.
          <button type="button" onClick={onNext} className={blank && !last ? 'tap-safe min-w-[5.5rem] text-right text-small text-text-3' : 'press press-ink tap-safe'}>
            {last ? (unmarked ? 'Finish and mark it' : 'See my score') : blank ? 'Skip' : 'Next'}
          </button>
        )}
    </>
  );

  if (wide) {
    // The pages of a paper test: its list of questions at the left margin,
    // the question at reading width, the clock and the end at the right.
    return (
      <div className="grid grid-cols-[12rem_minmax(0,42rem)_12rem] justify-center gap-10">
        <div className="sticky top-6 max-h-[calc(100vh-3rem)] self-start overflow-y-auto [scrollbar-width:thin]">
          <p className="mark mb-1 text-text-3">Questions</p>
          <QuestionList test={test} answers={answers} flagged={flagged} at={at} onJump={onJump} />
        </div>
        <div className="min-w-0">
          <p className="mark border-b border-border pb-2 text-text-3">
            Question {at + 1} of {test.length}
          </p>
          {ask}
          {extras}
          <div className="mt-6 flex items-center gap-3">
            {backButton}
            {nextButton}
          </div>
        </div>
        <aside className="sticky top-6 self-start">
          <Link to={backTo} className="tap-safe inline-flex items-center text-sm text-text-2 hover:text-text">
            ← Leave
          </Link>
          {timer && <p className="mt-4 font-display text-heading tabular-nums text-text">{timer}</p>}
          <p className="mt-2 text-small tabular-nums text-text-3">{answered} answered</p>
          <button type="button" onClick={onEnd} className="press tap-safe mt-4">
            End and see my score
          </button>
        </aside>
      </div>
    );
  }

  return (
    <div className="pb-24">
      <div className="flex items-baseline justify-between gap-3">
        <Link to={backTo} className="tap-safe inline-flex items-center text-sm text-text-2 hover:text-text">
          ← Leave
        </Link>
        <button type="button" onClick={onEnd} className="tap-safe text-sm text-text-3 hover:text-text">
          End and see my score
        </button>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-3 border-b border-border pb-2">
        <span className="mark text-text-3">
          Question {at + 1} of {test.length}
        </span>
        <span className="text-xs tabular-nums text-text-3">
          {answered} answered
          {timer && <span className="ml-2"> · {timer}</span>}
        </span>
      </div>
      {ask}
      {extras}
      {/* Back and Next where the thumb is, with the list of questions between. */}
      <ThumbBar>
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={onBack} disabled={at === 0} className="press tap-safe disabled:opacity-40">
            Back
          </button>
          <button type="button" onClick={() => setPages(true)} className="tap-safe mark text-text-3 hover:text-text">
            Questions
          </button>
          {nextButton}
        </div>
      </ThumbBar>
      {pages && (
        <Sheet label="Questions" onClose={() => setPages(false)}>
          <div className="px-5 pb-4">
            <QuestionGrid
              test={test}
              answers={answers}
              flagged={flagged}
              at={at}
              onJump={(n) => {
                onJump(n);
                setPages(false);
              }}
            />
          </div>
        </Sheet>
      )}
    </div>
  );
}

/**
 * Select all that apply, asked in a test: the statements to tick, in the
 * test's order, kept by the file's index; nothing marked until the end, as
 * every question there. How many are true is never said.
 */
function MultiAsk({
  item,
  chosen,
  order,
  shown,
  onPick,
}: {
  item: MultiItem;
  chosen: TestAnswer;
  /** Entry k is the file index of the statement shown k-th (lib/sessions/optionOrder). */
  order: number[];
  shown: boolean;
  onPick: (a: TestAnswer, andCheck?: boolean) => void;
}) {
  const key = multiKey(item);
  const reasons = multiReasons(item);
  const at = (k: number) => order.indexOf(k);
  return (
    <>
      <div className="prose-set mt-4 text-heading text-text">
        <RichText text={item.question} />
      </div>
      <p className="mt-1 text-small text-text-3">Select all that apply.</p>
      <div className="mt-3">
        <MultiStatements
          options={order.map((k) => item.options[k])}
          trueOnes={key ? new Set([...key].map(at)) : null}
          picked={new Set(Array.isArray(chosen) ? chosen.map(at) : [])}
          marked={shown}
          reasons={reasons ? order.map((k) => reasons[k]) : undefined}
          dontKnow={chosen === DONT_KNOW}
          onToggle={shown ? undefined : (i) => onPick(toggled(chosen, order[i]))}
          question={item.question}
        />
      </div>
      {shown && <MultiMarked item={item} chosen={chosen} />}
    </>
  );
}

/**
 * Every question by number, to turn to any of them as the pages of a paper
 * test (the owner, 2026-11-03): answered ones in ink, the rest faint, a
 * question marked to come back to with a "?", as pencilled beside it.
 */
function QuestionGrid({
  test,
  answers,
  flagged,
  at,
  onJump,
}: {
  test: TestQuestion[];
  answers: TestAnswer[];
  flagged: boolean[];
  at: number | null;
  onJump: (n: number) => void;
}) {
  return (
    <div className="mt-3 border-b border-border pb-3">
      <ol aria-label="Questions" className="flex flex-wrap gap-x-1">
        {test.map((q, n) => {
          const done = isAnswered(answers[n]);
          const here = n === at;
          return (
            <li key={`${q.courseId}/${q.item.id}`}>
              <button
                type="button"
                onClick={() => onJump(n)}
                aria-current={here ? 'step' : undefined}
                aria-label={`Question ${n + 1}, ${done ? 'answered' : 'not answered'}${flagged[n] ? ', marked to come back to' : ''}`}
                className={`tap-safe min-w-[2.25rem] px-1 py-1 text-center text-small tabular-nums ${
                  here
                    ? 'text-accent underline decoration-accent decoration-2 underline-offset-4'
                    : done
                      ? 'font-semibold text-text hover:text-accent'
                      : 'text-text-3 hover:text-text'
                }`}
              >
                {n + 1}
                {/* Not blue: it marks, it is not something to tap (the owner, 2026-11-26). */}
                {flagged[n] && <sup className="ml-px font-semibold text-text">?</sup>}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The same list down the margin of a wide page: numbered, answered ones marked, here underscored. */
function QuestionList({
  test,
  answers,
  flagged,
  at,
  onJump,
}: {
  test: TestQuestion[];
  answers: TestAnswer[];
  flagged: boolean[];
  at: number;
  onJump: (n: number) => void;
}) {
  return (
    <ol aria-label="Questions" className="border-t border-border">
      {test.map((q, n) => {
        const done = isAnswered(answers[n]);
        const here = n === at;
        return (
          <li key={`${q.courseId}/${q.item.id}`} className="border-b border-border">
            <button
              type="button"
              onClick={() => onJump(n)}
              aria-current={here ? 'step' : undefined}
              aria-label={`Question ${n + 1}, ${done ? 'answered' : 'not answered'}${flagged[n] ? ', marked to come back to' : ''}`}
              className={`tap-safe flex w-full items-baseline gap-2 py-1.5 text-left text-small tabular-nums ${done ? 'text-text' : 'text-text-3'} hover:text-accent`}
            >
              <span className={here ? 'text-accent underline decoration-accent decoration-2 underline-offset-4' : done ? 'font-semibold' : ''}>{n + 1}</span>
              <span className="ml-auto text-xs font-semibold text-text">{flagged[n] ? '?' : ''}</span>
              <span className="w-3 text-xs text-text-3" aria-hidden="true">
                {done ? '✓' : ''}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Before a test is handed in with questions blank or marked: every question
 * by number, what is still open, and the choice to go back or end. A timed
 * test that runs out is handed in as it is, without this.
 */
export function HandIn({
  test,
  answers,
  flagged,
  left,
  onJump,
  onBack,
  onEnd,
}: {
  test: TestQuestion[];
  answers: TestAnswer[];
  flagged: boolean[];
  left: number | null;
  onJump: (n: number) => void;
  onBack: () => void;
  onEnd: () => void;
}) {
  const blank = test.filter((_, n) => !isAnswered(answers[n])).length;
  const marked = test.filter((_, n) => flagged[n]).length;
  const open = [blank ? `${blank} not answered` : '', marked ? `${marked} marked to come back to` : ''].filter(Boolean).join(' · ');
  return (
    <div>
      <p className="mark text-text-3">Before you hand it in</p>
      <p className="mt-2 font-display text-heading text-text">{open}.</p>
      {left != null && (
        <p className={`mt-1 text-small tabular-nums ${left <= 60_000 ? 'text-error' : 'text-text-3'}`} role="timer" aria-live="off">
          {Math.floor(left / 60_000)}:{String(Math.floor((left % 60_000) / 1000)).padStart(2, '0')} left
        </p>
      )}
      <QuestionGrid test={test} answers={answers} flagged={flagged} at={null} onJump={onJump} />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} className="press tap-safe">
          Back to the test
        </button>
        <button type="button" onClick={onEnd} className="press press-ink tap-safe">
          End and see my score
        </button>
      </div>
    </div>
  );
}

/**
 * A problem whose answer the app checks, asked in a test: worked out, the
 * answer typed (its unit beside it), marked as it is given or at the end.
 * No steps as hints here: it is a test.
 */
function ProblemAsk({
  item,
  chosen,
  shown,
  onPick,
  onSubmit,
}: {
  item: CheckedProblem;
  chosen: TestAnswer;
  shown: boolean;
  onPick: (a: TestAnswer) => void;
  onSubmit: () => void;
}) {
  const unit = answerKind(item) === 'number' ? unitOf(item) : '';
  const typed = typeof chosen === 'string' ? chosen : '';
  const [nudge, setNudge] = useState(false);
  return (
    <>
      <div className="prose-set mt-4 text-heading text-text">
        <RichText text={item.question} />
      </div>
      {item.code?.trim() && <CodeBlock code={item.code} />}
      {shown ? (
        <ProblemMarked item={item} chosen={chosen} />
      ) : (
        <form
          id={PROBLEM_FORM}
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim() && checkAnswer(item, typed) === null) setNudge(true);
            else onSubmit();
          }}
          className="mt-4 flex items-baseline gap-3"
        >
          <label htmlFor="test-problem-answer" className="sr-only">
            Your answer{unit ? `, in ${unit}` : ''}
          </label>
          <input
            id="test-problem-answer"
            value={typed}
            onChange={(e) => {
              onPick(e.target.value);
              setNudge(false);
            }}
            placeholder="Your answer"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            autoComplete="off"
            className="field min-w-0 flex-1 text-body"
          />
          {unit && <span className="shrink-0 text-body text-text-2">{unit}</span>}
        </form>
      )}
      {nudge && !shown && (
        <p className="mt-2 text-small text-text-3" role="status">
          Type the answer as a number{unit ? `, in ${unit}` : ''}.
        </p>
      )}
    </>
  );
}
