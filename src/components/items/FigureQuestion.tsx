import type { ModelDiagram } from '@/schema/diagram';
import type { FigureMcq } from '@/lib/figures/questions';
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
  } else if (ask.kind === 'compare' && revealed && diagram.kind === 'compare') {
    // Answered: only the row asked, across the things compared. The whole
    // table pushed the verdict a screen down (real-lecture check, 2026-12-04);
    // it is on the Diagrams page for anyone who wants all of it.
    const row = diagram.rows[ask.row];
    body = row ? (
      <dl className="border-t border-border text-small">
        <dt className="mark pt-2 text-text-3">{row.label}</dt>
        {diagram.columns.map((c, i) => (
          <dd key={c.id} className="flex gap-3 border-b border-border py-1.5">
            <span className="w-2/5 shrink-0 font-display font-semibold text-text">{c.label}</span>
            <span className="text-text-2">{row.values[i] || '–'}</span>
          </dd>
        ))}
      </dl>
    ) : null;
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
