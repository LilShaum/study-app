/**
 * Shows a multiple choice question, shuffles the options, and marks the pick with its reasons.
 * Reports the pick and whether the student was sure to the session through onAnswered.
 */
import { useMemo, useState, type KeyboardEvent } from 'react';
import type { McqItem } from '@/schema/course';
import { useKeyboardShortcuts } from '@/lib/ui/useKeyboardShortcuts';
import { normalisedRationale } from '@/lib/grading/mcqRationale';
import { inOrder, orderForShowing } from '@/lib/sessions/optionOrder';
import { DifficultyBadge } from './DifficultyBadge';
import { FRAME, type ItemFrame } from './frame';
import { SourceNote } from './SourceNote';
import { IdeaNote } from './IdeaNote';
import { isFigureMcq } from '@/lib/figures/questions';
import { FigureQuestion } from './FigureQuestion';
import { isChainMcq } from '@/lib/figures/chains';
import { ChainQuestion } from './ChainQuestion';
import { RichText } from './RichText';
import { ArrowsCard } from './ArrowsCard';
import { FigureTaskCard } from './FigureTaskCard';

interface McqCardProps {
  item: McqItem;
  /** `picked`: the chosen option's index in the lecture file, whatever order it was shown in. */
  /** `sure`: false when Not sure was tapped before checking; absent for I don't know. */
  onAnswered?: (correct: boolean, picked?: number, sure?: boolean) => void;
  /** Only true for the single card in a study session, never in Browse. */
  keyboardEnabled?: boolean;
  /** "I wasn't sure", tapped after checking (the owner, 2026-11-20). */
  onUnsure?: () => void;
  frame?: ItemFrame;
  /** Learn: the passage opens after every answer, right or wrong (see SourceNote). */
  learning?: boolean;
  /** The explanation the question rests on: open after a miss, folded after a right answer (IdeaNote). */
  idea?: { title: string; text: string } | null;
  /** For the figure tasks (rebuild, sketch, fill), which move on from their own result. A chosen answer moves on by the bar alone. */
  onNext?: () => void;
}

/** A question on a mechanism is drawn, not chosen (ArrowsCard); every other one is picked from options. */
export function McqCard(props: McqCardProps) {
  const w = props.item;
  if (isFigureMcq(w) && w.figure.ask.kind === 'arrows' && w.figure.diagram.kind === 'mechanism') {
    return <ArrowsCard title={w.figure.title} question={w.question} diagram={w.figure.diagram} difficulty={w.difficulty} onAnswered={props.onAnswered} frame={props.frame} />;
  }
  if (isFigureMcq(w) && (w.figure.ask.kind === 'rebuild' || w.figure.ask.kind === 'sketch' || w.figure.ask.kind === 'fill' || w.figure.ask.kind === 'order' || w.figure.ask.kind === 'trace' || w.figure.ask.kind === 'push')) {
    return <FigureTaskCard figure={w.figure} question={w.question} difficulty={w.difficulty} onAnswered={props.onAnswered} onNext={props.onNext} frame={props.frame} />;
  }
  return <ChoiceCard {...props} />;
}

/**
 * The letter of the option you picked is struck in ink (the ink and margin
 * look, 2026-12-06): before checking, your choice; after, your choice in the
 * colour of its verdict, and a right one settles once (pulse to confirm).
 */
function letterInk(revealed: boolean, picked: boolean, right: boolean): string {
  if (!picked) return 'border-current';
  if (!revealed) return 'border-text bg-text text-bg';
  return right ? 'settle border-success bg-success text-bg' : 'border-error bg-error text-bg';
}

function ChoiceCard({ item: written, onAnswered, onUnsure, keyboardEnabled = false, frame = 'card', learning = false, idea }: McqCardProps) {
  // A new order at every showing, the key and notes following (lib/sessions/optionOrder).
  const [seed] = useState(() => Math.random().toString(36));
  const order = useMemo(() => orderForShowing(written.id, written.options ?? [], written.correct_index, seed), [written, seed]);
  const item = useMemo(() => inOrder(written, order), [written, order]);
  const [selected, setSelected] = useState(-1);
  const [revealed, setRevealed] = useState(false);
  /** Said "I don't know" rather than guess: shown the answer, counted as a miss. */
  const [dontKnow, setDontKnow] = useState(false);
  /**
   * Not sure, tapped before checking (docs/proposals/understanding.md). A
   * right answer given unsure gets its feedback open, as a miss does: it
   * doubled what was kept of such answers (Butler, Karpicke & Roediger 2008).
   */
  const [unsure, setUnsure] = useState(false);
  const options = item.options ?? [];
  /** A question asked on a figure (lib/figures/questions): the figure goes with it. */
  const figure = isFigureMcq(written) ? written.figure : null;
  /** A question joining figures across slides (lib/figures/chains). */
  const chain = isChainMcq(written) ? written.chain : null;

  /**
   * A `correct_index` that points outside the options — the fault the health
   * panel calls "answer index pointing outside its options".
   *
   * Left unhandled this is worse than a missing question: no option can ever
   * equal correct_index, so the card marked every answer wrong, recorded a
   * miss against the student, and printed "the answer is" followed by
   * nothing. A broken key is the course's fault, so the card says so and
   * scores nothing.
   */
  const keyBroken =
    !Number.isInteger(item.correct_index) || item.correct_index < 0 || item.correct_index >= options.length;

  const rationales = useMemo(() => normalisedRationale(item), [item]);

  const selectOption = (i: number) => {
    if (!revealed) setSelected(i);
  };

  // Arrow/Home/End radiogroup navigation, matching the vanilla app's a11y pattern.
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (revealed || options.length === 0) return;
    const cur = selected >= 0 ? selected : 0;
    let next: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (cur + 1) % options.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (cur - 1 + options.length) % options.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = options.length - 1;
    if (next !== null) {
      e.preventDefault();
      setSelected(next);
    }
  };

  const check = () => {
    if (selected < 0 || revealed) return;
    setRevealed(true);
    if (!keyBroken) onAnswered?.(selected === item.correct_index, order[selected] ?? selected, !unsure);
  };

  // Rather than guess (the owner, 2026-10-26): the answer, every option's
  // reason and the explanation, as a miss. A guess that happens to be right
  // would have counted as known.
  const giveUp = () => {
    if (revealed) return;
    setSelected(-1);
    setDontKnow(true);
    setRevealed(true);
    if (!keyBroken) onAnswered?.(false);
  };

  // 1-9 picks an option, Enter checks. → moves on.
  useKeyboardShortcuts((e) => {
    if (!revealed) {
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= options.length) {
        e.preventDefault();
        setSelected(n - 1);
        return;
      }
      if (e.key === 'Enter' && selected >= 0) {
        e.preventDefault();
        check();
      }
    }
    // Enter checks here; once checked, Enter again moves on (CardSession's
    // keys, which ignore a second press made within a moment of the check).
  }, keyboardEnabled);

  const correct = selected === item.correct_index;
  // Only when the key can be trusted. With a broken key nothing is known to
  // be right, so telling the student their pick is wrong would be a claim
  // the file cannot support.
  const chosenWrongOf = (i: number) => revealed && i === selected && i !== item.correct_index && !keyBroken;

  return (
    <div className={FRAME[frame]}>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-3">
        {chain ? 'Across diagrams' : figure ? 'On a diagram' : 'Multiple Choice'}
        <DifficultyBadge difficulty={item.difficulty} />
      </div>
      <div className="prose-set mb-4 text-heading text-text"><RichText text={item.question} /></div>
      {figure && <FigureQuestion figure={figure} revealed={revealed} />}
      {chain && !revealed && <ChainQuestion chain={chain} revealed={false} right="" />}

      <div
        role="radiogroup"
        aria-label="Answer options"
        className="space-y-2"
        onKeyDown={handleKeyDown}
      >
        {options.map((opt, i) => {
          const isSelected = i === selected;
          const isCorrectOpt = i === item.correct_index;
          // One colour class each: a default text colour beside a state one
          // let the default win, and the right answer was never marked.
          let stateClasses = 'border-border text-text hover:border-text-3';
          if (revealed && keyBroken) {
            // Nothing is known to be right, so colour nothing.
            if (isSelected) stateClasses = 'border-text text-text';
          } else if (revealed) {
            if (isCorrectOpt) stateClasses = 'border-success text-success';
            else if (isSelected) stateClasses = 'border-error text-error';
            else stateClasses = 'border-border text-text-2';
          } else if (isSelected) {
            stateClasses = 'border-text text-text';
          }
          // Once checked, the answer you gave is filled across, in its
          // verdict's colour (the owner, 2026-12-06: "letter filled before
          // checking and whole answer filled after checking").
          if (revealed && isSelected) stateClasses += ' picked-fill';
          // Once revealed a mark beside the letter says what the letter cannot:
          // this one is the answer, this one was yours and wrong. The letter
          // stays: the mark used to replace it, so "The answer is D" named a
          // letter no longer on the screen (shakedown, 2026-11-29).
          const letter = 'ABCDE'[i] ?? String(i + 1);
          const mark = revealed && !keyBroken && isCorrectOpt ? '✓' : chosenWrongOf(i) ? '✗' : '';
          const rationale = revealed ? rationales?.[i] || undefined : undefined;
          const chosenWrong = chosenWrongOf(i);
          return (
            <div key={i}>
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isSelected || (selected < 0 && i === 0) ? 0 : -1}
                disabled={revealed}
                onClick={() => selectOption(i)}
                className={`flex w-full items-center gap-3 border-0 border-b px-1 py-3 text-left text-small transition-colors disabled:cursor-default ${stateClasses}`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${letterInk(revealed && !keyBroken, isSelected, isCorrectOpt)}`}
                  aria-label={mark === '✓' ? `${letter}, the answer` : mark === '✗' ? `${letter}, your answer` : undefined}
                >
                  {letter}
                </span>
                {mark && (
                  <span aria-hidden="true" className="-ml-1.5 w-3 shrink-0 text-xs font-semibold">
                    {mark}
                  </span>
                )}
                <span><RichText text={opt} /></span>
              </button>
              {rationale && (
                /* The rationale under the option the student actually chose
                   is set to be read; the rest are there to be glanced at.
                   A wrong answer you picked is a misconception you just
                   acted on, and it is the one worth correcting — giving it
                   the same muted treatment as three options nobody touched
                   buries the only feedback that was earned. */
                <div
                  className={
                    chosenWrong
                      ? 'reveal mt-1.5 border-l-2 border-error py-0.5 pl-3 text-small text-text-2'
                      : 'reveal mt-1 pl-3 text-xs text-text-3'
                  }
                >
                  <span className={chosenWrong ? 'text-error' : 'text-text-2'}>
                    {chosenWrong ? 'Why that is wrong: ' : 'Why not: '}
                  </span>
                  <RichText text={rationale} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!revealed ? (
        <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <button type="button" disabled={selected < 0} onClick={check} className="press press-ink tap-safe">
            Check answer
          </button>
          <button
            type="button"
            aria-pressed={unsure}
            onClick={() => setUnsure((u) => !u)}
            className={`press tap-safe ${unsure ? 'text-text decoration-2' : 'text-text-2'}`}
          >
            Not sure
          </button>
          <button
            type="button"
            onClick={giveUp}
            className="press tap-safe text-text-2"
          >
            I don&rsquo;t know
          </button>
        </div>
      ) : (
        <div className="reveal mt-4" aria-live="polite">
          {keyBroken ? (
            <div className="font-medium text-warning">
              This question&rsquo;s answer key points outside its {options.length} option
              {options.length === 1 ? '' : 's'}, so none of them can be marked correct. Your answer
              wasn&rsquo;t scored. The fault is in the lecture file, not your answer.
            </div>
          ) : (
            <div className={`font-medium ${dontKnow ? 'text-text' : correct ? 'text-success' : 'text-error'}`}>
              {/* The answer is marked in the list above; naming its letter is enough. */}
              {dontKnow
                ? `The answer is ${'ABCDE'[item.correct_index] ?? item.correct_index + 1}.`
                : correct
                  ? '✓ Correct'
                  : `✗ Not this time: the answer is ${'ABCDE'[item.correct_index] ?? item.correct_index + 1}.`}
            </div>
          )}
          {item.explanation && <div className="mt-1 text-sm text-text-2"><RichText text={item.explanation} /></div>}
          {/* The chain walked step by step under the verdict, so the verdict stays beside the options. */}
          {chain && <div className="mt-3"><ChainQuestion chain={chain} revealed right={options[item.correct_index] ?? ''} chosen={selected >= 0 ? options[selected] : undefined} /></div>}
          <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2 empty:hidden">
            
            {/* Not sure, after the answer too: a right guess is said to be one,
                and its why opens, as Not sure before checking does. */}
            {!dontKnow && !keyBroken && (unsure ? (
              <span className="text-small text-text-3">Marked not sure</span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setUnsure(true);
                  onUnsure?.();
                }}
                className="press tap-safe text-text-2"
              >
                I wasn&rsquo;t sure
              </button>
            ))}
          </div>
        </div>
      )}
      {/* After a miss the why is open, then the passage: the lesson again, not only the right option. */}
      {revealed && !keyBroken && <IdeaNote idea={idea} open={!correct || unsure} />}
      {revealed && <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={(learning || !correct || unsure) && !keyBroken} />}
    </div>
  );
}
