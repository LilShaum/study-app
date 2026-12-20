import { useState } from 'react';
import type { McqItem } from '@/schema/course';
import type { FigureMcq } from '@/lib/figures/questions';
import { sketchProcess } from '@/lib/figures/modes';
import { DifficultyBadge } from './DifficultyBadge';
import { FRAME, type ItemFrame } from './frame';
import { RebuildView } from './RebuildView';
import { FillTableView } from './FillTableView';
import { SketchView } from './SketchView';
import { TraceView } from './TraceView';
import { PushView } from './PushView';
import { StallView } from './StallView';
import { SceneView } from './SceneView';

/**
 * A figure's own modes that are done on the figure, not picked from options
 * (lib/figures/modes): rebuild a pathway, fill in a table's stressed rows, sketch a graph over time first,
 * say what gets through a cut,
 * say which way a push goes, say where a blocked sequence gets stuck. Like the arrows (ArrowsCard), it counts as right only when all of
 * it was, so Review brings back a figure that was half known.
 */
export function FigureTaskCard({
  figure,
  question,
  difficulty,
  onAnswered,
  onNext,
  frame = 'card',
  learning = false,
}: {
  figure: FigureMcq['figure'];
  question: string;
  difficulty?: McqItem['difficulty'];
  onAnswered?: (correct: boolean, picked?: number, sure?: boolean) => void;
  onNext?: () => void;
  frame?: ItemFrame;
  /** Learn: a table is filled by placing its values; back in Review and Practice, short ones are typed. */
  learning?: boolean;
}) {
  const [result, setResult] = useState<boolean | null>(null);
  const { diagram, ask, title } = figure;
  const done = (right: boolean) => {
    setResult(right);
    onAnswered?.(right, right ? 0 : 1, true);
  };
  let body: React.ReactNode = null;
  if (ask.kind === 'rebuild' && (diagram.kind === 'flow' || diagram.kind === 'cycle')) {
    body = <RebuildView diagram={diagram} title={title} blanks={ask.blanks} onDone={done} />;
  } else if (ask.kind === 'fill' && diagram.kind === 'compare') {
    body = <FillTableView diagram={diagram} title={title} rows={ask.rows} typed={!learning} onDone={done} />;
  } else if (ask.kind === 'trace' && diagram.kind === 'flow') {
    body = <TraceView diagram={diagram} title={title} cut={ask.cut} onDone={done} />;
  } else if (ask.kind === 'push' && (diagram.kind === 'flow' || diagram.kind === 'cycle')) {
    body = <PushView diagram={diagram} title={title} push={{ from: ask.from, dir: ask.dir }} ask={ask.ask} whatIf={ask.whatIf} onDone={done} />;
  } else if (ask.kind === 'stall' && (diagram.kind === 'flow' || diagram.kind === 'cycle')) {
    body = <StallView diagram={diagram} title={title} link={ask.link} onDone={done} />;
  } else if (ask.kind === 'scene' && diagram.kind === 'scene') {
    body = <SceneView diagram={diagram} title={title} ask={ask.scene} onDone={done} />;
  } else if (ask.kind === 'sketch' && diagram.kind === 'process') {
    const plan = sketchProcess(diagram)[ask.at];
    if (plan) body = <SketchView plan={plan} onDone={done} after={figure.why} />;
  }
  if (!body) return null;
  return (
    <div className={FRAME[frame]}>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-3">
        On a diagram
        <DifficultyBadge difficulty={difficulty} />
      </div>
      <div className="prose-set mb-1 text-heading text-text">{question}</div>
      {/* The figure's name, unless the question already says it. */}
      {!question.includes(title.replace(/[.]$/, '')) ? <p className="mb-4 text-small text-text-3">{title}</p> : <div className="mb-4" />}
      {body}
      {result !== null && onNext && (
        <div className="mt-3">
          <button type="button" onClick={onNext} className="press tap-safe hidden sm:inline-flex">
            Next
          </button>
        </div>
      )}
    </div>
  );
}
