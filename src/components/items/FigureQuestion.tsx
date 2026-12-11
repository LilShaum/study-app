import type { ModelDiagram } from '@/schema/diagram';
import type { FigureMcq } from '@/lib/figures/questions';
import { axisOf } from '@/lib/figures/amounts';
import { DrawnDiagram } from './DrawnDiagram';

/**
 * The figure a question is asked on (lib/figures/questions), above its
 * options. Before the answer it shows what the question needs and nothing
 * that gives it away: a model at its start, a system at rest, a process
 * stopped at the moment with its phases unnamed. Once answered it comes
 * alive in the asked case (the what-if tried, the prediction played, the
 * phase named), so the answer is seen happen, not only read.
 */
export function FigureQuestion({ figure, revealed }: { figure: FigureMcq['figure']; revealed: boolean }) {
  const { diagram, ask, title } = figure;
  let body: React.ReactNode = null;

  if (ask.kind === 'shown') {
    // A question written about the figure: the figure as the lecture drew it, to read from.
    body = <DrawnDiagram diagram={diagram} title={title} still focus={{ study: figure.study }} />;
  } else if (ask.kind === 'predict' && diagram.kind === 'model') {
    const played: ModelDiagram = revealed && diagram.predict
      ? { ...diagram, predict: undefined, inputs: diagram.inputs.map((i) => (i.id in diagram.predict!.set ? { ...i, value: diagram.predict!.set[i.id] } : i)) }
      : { ...diagram, predict: undefined, outcomes: [] };
    // Answered: the case played, with where it started kept beside it, dashed,
    // since the difference between the two is the lesson.
    body = <DrawnDiagram key={String(revealed)} diagram={played} title={title} still={!revealed} focus={revealed ? { keepFrom: Object.fromEntries(diagram.inputs.map((i) => [i.id, i.value])) } : undefined} />;
  } else if (ask.kind === 'whatif') {
    // Answered: the case drawn on the figure, still. A live figure would list
    // the figure's other what-ifs with their answers, which are the next
    // questions (fresh-eyes review, 2026-12-04).
    body = <DrawnDiagram key={String(revealed)} diagram={diagram} title={title} still focus={revealed ? { whatIf: ask.index } : undefined} />;
  } else if (ask.kind === 'phase') {
    body = <DrawnDiagram key={String(revealed)} diagram={diagram} title={title} still={!revealed} focus={{ at: ask.at, hidePhases: !revealed }} />;
  } else if (ask.kind === 'pattern' && diagram.kind === 'results') {
    // Before: the axes, conditions and method, no data. After: the data rise in, with what they mean.
    body = <DrawnDiagram key={String(revealed)} diagram={revealed ? diagram : { ...diagram, finding: undefined, means: undefined, accounts: [] }} title={title} still={false} focus={revealed ? { grow: true, study: figure.study } : { hideData: true, study: figure.study }} />;
  } else if (ask.kind === 'account' && diagram.kind === 'results') {
    // The data are the evidence, so they are shown; what they mean, and which account fits, wait for the answer.
    body = <DrawnDiagram key={String(revealed)} diagram={revealed ? diagram : { ...diagram, means: undefined, accounts: [] }} title={title} still={false} focus={{ study: figure.study }} />;
  } else if (ask.kind === 'trend' || ask.kind === 'odd') {
    // Before: the table, whose numbers hold the answer for whoever reads them. After: the pattern drawn,
    // the one out of line ringed, so what the numbers said is seen.
    // Only the two rows the question reads: on a phone a long table stacks, and the rest of it
    // put the axis and the asked row screens apart (phone check, 2026-12-11).
    const axisRow = diagram.kind === 'compare' ? axisOf(diagram)?.row?.row : undefined;
    const rows = axisRow == null ? [ask.row] : [axisRow, ask.row];
    body = <DrawnDiagram key={String(revealed)} diagram={diagram} title={title} still focus={revealed ? { lens: { view: 'trend', row: ask.row } } : { rows }} />;
  } else if (ask.kind === 'narrow' && revealed) {
    // Before: the clues are the question, and the table would answer it. After: the table, the answer's
    // column and the rows that pinned it marked, so the student sees which clue ruled out which.
    body = <DrawnDiagram diagram={diagram} title={title} still focus={{ mark: { col: ask.col, rows: ask.clues } }} />;
  }
  if (!body) return null;

  return (
    <figure className="mb-4">
      <figcaption className="mb-2 text-small text-text-3">
        {title}
        {revealed && (ask.kind === 'predict' || ask.kind === 'phase') ? ' · try it' : ''}
      </figcaption>
      {body}
    </figure>
  );
}
