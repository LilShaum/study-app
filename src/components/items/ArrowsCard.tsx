import { useState } from 'react';
import type { McqItem } from '@/schema/course';
import type { MechanismDiagram } from '@/lib/figures/mechanism';
import { DifficultyBadge } from './DifficultyBadge';
import { FRAME, type ItemFrame } from './frame';
import { PushArrows } from './MechanismView';

/**
 * A mechanism asked in Learn, Review and Practice: the student pushes the
 * arrows step by step and is marked as they go. It counts as right only if
 * every step was right first time without "Show me", so Review brings back
 * a mechanism that needed help.
 */
export function ArrowsCard({
  title,
  question,
  diagram,
  difficulty,
  onAnswered,
  onNext,
  frame = 'card',
}: {
  title: string;
  question: string;
  diagram: MechanismDiagram;
  difficulty?: McqItem['difficulty'];
  onAnswered?: (correct: boolean, picked?: number, sure?: boolean) => void;
  onNext?: () => void;
  frame?: ItemFrame;
}) {
  const [result, setResult] = useState<boolean | null>(null);
  return (
    <div className={FRAME[frame]}>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-3">
        On a diagram
        <DifficultyBadge difficulty={difficulty} />
      </div>
      <div className="prose-set mb-4 text-heading text-text">{question}</div>
      <PushArrows
        diagram={diagram}
        title={title}
        onDone={(right) => {
          setResult(right);
          onAnswered?.(right, right ? 0 : 1, true);
        }}
      />
      {result !== null && (
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <span className={`font-medium ${result ? 'text-success' : 'text-text'}`}>{result ? '✓ Every step right' : 'Done. It will come back, since some steps needed another go.'}</span>
          {onNext && (
            <button type="button" onClick={onNext} className="press tap-safe hidden sm:inline-flex">
              Next
            </button>
          )}
        </div>
      )}
    </div>
  );
}
