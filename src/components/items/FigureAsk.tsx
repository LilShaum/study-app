import { useState } from 'react';
import { shuffle } from '@/lib/ui/shuffle';
import { RichText } from './RichText';

/**
 * "Predict, then see" on a figure: the question comes before the figure
 * moves, the other outcomes are the wrong options, and once answered the
 * figure plays the case (docs/proposals/interactive.md). Committing to a
 * guess first is what makes the moment the figure moves teach something.
 */
export function FigureAsk({
  question,
  options,
  answer,
  why,
  moves = true,
  onAnswer,
}: {
  question: string;
  options: string[];
  answer: string;
  why?: string;
  /** The figure changes once this is answered. Where the case asked about is the one it already stands at, it does not. */
  moves?: boolean;
  onAnswer: (correct: boolean) => void;
}) {
  // Shuffled once: the answer is never always first.
  const [order] = useState(() => shuffle(options));
  const [picked, setPicked] = useState<string | null>(null);
  const done = picked !== null;
  return (
    <div className="mb-3 border-l-2 border-border-strong pl-3">
      <p className="font-display text-body font-semibold text-text">
        <RichText text={question} />
      </p>
      <div className="mt-2 flex flex-col items-start gap-1" role="group" aria-label="Your prediction">
        {order.map((o) => {
          const right = done && o === answer;
          const wrong = done && o === picked && o !== answer;
          return (
            <button
              key={o}
              type="button"
              disabled={done}
              onClick={() => {
                setPicked(o);
                onAnswer(o === answer);
              }}
              className={
                'tap-safe py-1 text-left font-display text-body ' +
                (!done ? 'text-accent hover:text-accent-hover' : right ? 'font-semibold text-text' : wrong ? 'text-text-3 line-through' : 'text-text-3')
              }
            >
              {right && <span aria-hidden className="mr-1.5">✓</span>}
              <RichText text={o} />
            </button>
          );
        })}
      </div>
      {done && (
        <div aria-live="polite" className="mt-2 text-small">
          <p className="font-semibold text-text"><RichText text={picked === answer ? 'Right.' : `Not quite: ${answer}.`} />{moves ? ' The figure now shows it.' : ''}</p>
          {why && (
            <p className="mt-1 text-text-2">
              <RichText text={why} />
            </p>
          )}
        </div>
      )}
    </div>
  );
}
