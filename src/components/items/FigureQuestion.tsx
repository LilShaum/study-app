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
  const { diagram, ask } = figure;
  // A figure's title is its takeaway ("Two breaths move one parcel of air
  // through a bird"), so above a question it can be the answer: it waits for
  // the answer like everything else here (the owner, 2026-12-16).
  const title = revealed ? figure.title : 'The figure for this question';
  let body: React.ReactNode = null;

  if (ask.kind === 'shown') {
    // A question written about the figure: the figure as the lecture drew it,
    // to read from. The text under it (a process's phase, note and values, a
    // mechanism step's note) can state the answer, so it waits for the answer
    // ("that massive chunk of irrelevant text under the graphs", the owner,
    // 2026-12-14). Answered, it opens up to be explored, its reading with it.
    body = <DrawnDiagram key={String(revealed)} diagram={diagram} title={title} still={!revealed} focus={{ study: figure.study, hideNotes: !revealed }} />;
  } else if (ask.kind === 'predict' && diagram.kind === 'model') {
    const played: ModelDiagram = revealed && diagram.predict
      ? { ...diagram, predict: undefined, inputs: diagram.inputs.map((i) => (i.id in diagram.predict!.set ? { ...i, value: diagram.predict!.set[i.id] } : i)) }
      : { ...diagram, predict: undefined, outcomes: [] };
    // Answered: the case played, with where it started kept beside it, dashed,
    // since the difference between the two is the lesson.
    body = <DrawnDiagram key={String(revealed)} diagram={played} title={title} still={!revealed} focus={revealed ? { keepFrom: Object.fromEntries(diagram.inputs.map((i) => [i.id, i.value])) } : { hideNotes: true }} />;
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
  }
  if (!body) return null;

  return (
    <figure className="mb-4">
      {revealed && (
        <figcaption className="mb-2 text-small text-text-3">
          {title}
          {ask.kind === 'predict' || ask.kind === 'phase' ? ' · try it' : ''}
        </figcaption>
      )}
      {body}
    </figure>
  );
}
