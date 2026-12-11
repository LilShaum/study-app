import type { GraphicItem, McqItem } from '@/schema/course';
import { normalizeDiagram, type Diagram } from '@/schema/diagram';
import { supportedAccount } from './results';
import { canFill, canRebuild, fillRows, narrowTarget, rebuildBlanks, sketchProcess, sketchResults } from './modes';
import { asDecisionTree } from '@/lib/lecture/diagram';

/**
 * Questions asked ON a figure, made by the app from the figure itself
 * (docs/proposals/interactive.md §7, slice 2). Until now a figure was met
 * once, as reading, and never again; a figure to know is what an exam
 * draws, so it comes back as a question in Learn's Apply, Review, Practice
 * and the test like any card, with the figure in front of the student.
 *
 * Each is an ordinary multiple-choice question (so every mode, the
 * schedule, "I don't know" and "not sure" already work on it) with a
 * `figure` that says what to draw and how. Made only from what the lecture
 * stated: a what-if's consequence, a phase's name, a model's prediction, a
 * comparison's cell. Nothing here is invented, so a figure the generator
 * gave nothing to ask about gets no question.
 */

export type FigureAsk =
  /** A model's prediction: the figure waits at its start, then plays the case. */
  | { kind: 'predict' }
  /** A system's what-if: what follows when this part fails. */
  | { kind: 'whatif'; index: number }
  /** A process stopped at a moment, its phases unnamed: which phase is it? */
  | { kind: 'phase'; at: number }
  /** A comparison with the rows that tell its things apart emptied, to fill back in (lib/figures/modes). */
  | { kind: 'fill'; rows: number[] }
  /** A comparison's thing named from a few of its values (lib/figures/modes narrowClues). */
  | { kind: 'narrow'; col: number; clues: number[] }
  /** A mechanism: the student pushes the arrows, step by step, and the engine marks them. */
  | { kind: 'arrows' }
  /** A study's results: predict the pattern before the data appear. */
  | { kind: 'pattern' }
  /** A study's results, data shown: which of the lecture's accounts do they support? */
  | { kind: 'account' }
  /** A pathway with its parts' names lifted off, to put back (lib/figures/modes). */
  | { kind: 'rebuild'; blanks: string[] }
  /** A graph over time or a study's bars, hidden, to sketch before the real ones are drawn (lib/figures/modes). */
  | { kind: 'sketch'; at: number }
  /** A question the generator wrote about a figure (`on_figure`): the figure shown as it is. */
  | { kind: 'shown' };

export type FigureMcq = McqItem & {
  /** The figure the question is asked on; never in a file, made each session. */
  figure: { graphicId: string; title: string; diagram: Diagram; why?: string; ask: FigureAsk; /** The study a results chart reports, from the figure's `study:` tag. */ study?: string };
};

export const isFigureMcq = (item: unknown): item is FigureMcq => !!item && typeof item === 'object' && 'figure' in item && (item as { type?: unknown }).type === 'mcq';

/** The study a figure reports, as its `study:` tag names it. */
export function studyOf(g: { tags?: string[] }): string | undefined {
  const tag = g.tags?.find((t) => /^study:\s*\S/i.test(t));
  return tag?.replace(/^study:\s*/i, '').trim();
}

/** At most this many questions from one figure: it is one figure, not a quiz on it. */
const PER_FIGURE = 3;

/** The id a figure's nth question is scored under. */
const figureQuestionId = (graphicId: string, key: string) => `${graphicId}~fig-${key}`;

function base(g: GraphicItem, diagram: Diagram, ask: FigureAsk, key: string) {
  return {
    id: figureQuestionId(g.id, key),
    type: 'mcq' as const,
    difficulty: 'medium' as const,
    ...(g.tags ? { tags: g.tags } : {}),
    ...(g.source_excerpt ? { source_excerpt: g.source_excerpt } : {}),
    ...(g.source_page ? { source_page: g.source_page } : {}),
    figure: { graphicId: g.id, title: g.title, diagram, ask, ...(g.why ? { why: g.why } : {}), ...(studyOf(g) ? { study: studyOf(g) } : {}) },
  };
}

/** Options with the right one at a fixed place; the card shuffles them at every showing. */
function withAnswer(right: string, wrong: string[]): { options: string[]; correct_index: number } | null {
  const seen = new Set([right.trim().toLowerCase()]);
  const others: string[] = [];
  for (const w of wrong) {
    const k = w.trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    others.push(w);
    if (others.length === 3) break;
  }
  return others.length >= 1 ? { options: [right, ...others], correct_index: 0 } : null;
}

/** Which clue rules out which: "Speed: Fastest rules out A-beta, A-delta and C." */
function narrowWhy(d: Extract<Diagram, { kind: 'compare' }>, { col, clues }: { col: number; clues: number[] }): string {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  let left = d.columns.map((_, i) => i).filter((i) => i !== col);
  const parts: string[] = [];
  for (const r of clues) {
    const row = d.rows[r];
    const out = left.filter((i) => !same(row.values[i] ?? '', row.values[col] ?? ''));
    if (!out.length) continue;
    left = left.filter((i) => !out.includes(i));
    const names = out.map((i) => d.columns[i].label);
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    parts.push(`${row.label}: ${row.values[col]} rules out ${list}.`);
  }
  return `${parts.join(' ')} That leaves ${d.columns[col].label}.`;
}

export function figureQuestions(g: GraphicItem): FigureMcq[] {
  // A figure only there to paint the picture is not asked about.
  if (g.purpose === 'picture' || g.set_aside) return [];
  const diagram = normalizeDiagram(g.diagram);
  if (!diagram) return [];
  const out: FigureMcq[] = [];

  if (diagram.kind === 'model' && diagram.predict) {
    const p = diagram.predict;
    const opts = withAnswer(p.answer, p.options.filter((o) => o !== p.answer));
    if (opts) out.push({ ...base(g, diagram, { kind: 'predict' }, 'predict'), question: p.question, ...opts, ...(p.why ? { explanation: p.why } : {}) });
  }

  if ((diagram.kind === 'flow' || diagram.kind === 'cycle') && diagram.what_ifs.length >= 2) {
    // Each what-if asked with the others' consequences as the wrong options:
    // the lecture's own contrasts (Broca's against Wernicke's) are the misconceptions.
    // Two at most: each shares its options with the others, so a third is
    // answered by elimination, not understanding (fresh-eyes review, 2026-12-04).
    diagram.what_ifs.slice(0, 2).forEach((w, i) => {
      const opts = withAnswer(w.then, diagram.what_ifs.filter((_, j) => j !== i).map((x) => x.then));
      if (!opts) return;
      const ask = w.ask.replace(/^\s*what if\s+/i, 'If ').replace(/\?\s*$/, '');
      out.push({ ...base(g, diagram, { kind: 'whatif', index: i }, `whatif-${i}`), question: `${ask}, what follows?`, ...opts, ...(w.name ? { explanation: `This is ${w.name}.` } : {}) });
    });
  }

  if ((diagram.kind === 'flow' || diagram.kind === 'cycle') && !asDecisionTree(diagram) && canRebuild(diagram)) {
    // Done on the figure, not chosen: the options only let every mode treat it as a question.
    out.push({ ...base(g, diagram, { kind: 'rebuild', blanks: rebuildBlanks(diagram) }, 'rebuild'), question: 'Put the names back in place.', options: ['Right', 'Not right'], correct_index: 0 });
  }

  if (diagram.kind === 'process') {
    const names = [...new Set(diagram.phases.map((p) => p.name))];
    if (names.length >= 3) {
      // The phases the lecture explains, the middle of each, spread across the figure.
      const explained = diagram.phases.filter((p) => p.note);
      const pick = (explained.length >= 2 ? explained : diagram.phases).filter((p, i, all) => all.findIndex((q) => q.name === p.name) === i);
      const step = Math.max(1, Math.floor(pick.length / Math.min(2, pick.length)));
      for (let i = 0; i < pick.length && out.length < 2; i += step) {
        const p = pick[i];
        const opts = withAnswer(p.name, names.filter((n) => n !== p.name));
        if (!opts) continue;
        out.push({
          ...base(g, diagram, { kind: 'phase', at: (p.from + p.to) / 2 }, `phase-${i}`),
          question: 'The figure is stopped at the marked moment. Which phase is it in?',
          ...opts,
          ...(p.note ? { explanation: p.note } : {}),
        });
      }
    }
  }

  if (diagram.kind === 'process') {
    sketchProcess(diagram).forEach((plan, at) =>
      out.push({ ...base(g, diagram, { kind: 'sketch', at }, `sketch-${at}`), question: `Sketch “${plan.name}” over time, then see the real line.`, options: ['Right', 'Not right'], correct_index: 0 }),
    );
  }

  if (diagram.kind === 'compare' && canFill(diagram)) {
    // The table itself is the question: one cell asked at a time, with its
    // row read out in a sentence, was vague and repeated the cards (owner,
    // 2026-12-07). Done on the figure; the options only let every mode treat it as a question.
    out.push({ ...base(g, diagram, { kind: 'fill', rows: fillRows(diagram) }, 'fill'), question: 'Fill in the table.', options: ['Right', 'Not right'], correct_index: 0 });
  }
  const narrow = diagram.kind === 'compare' ? narrowTarget(diagram) : null;
  if (diagram.kind === 'compare' && narrow) {
    // The table read the other way: from what a thing is like to which thing it is.
    const clues = narrow.clues.map((r) => `${diagram.rows[r].label}: ${diagram.rows[r].values[narrow.col]}`).join('; ');
    out.push({
      ...base(g, diagram, { kind: 'narrow', ...narrow }, 'narrow'),
      question: `Which one is it? ${clues}`,
      options: diagram.columns.map((c) => c.label),
      correct_index: narrow.col,
      explanation: narrowWhy(diagram, narrow),
    });
  }

  if (diagram.kind === 'mechanism') {
    // Drawn, not chosen: the options are only there so every mode can treat it as a question.
    out.push({ ...base(g, diagram, { kind: 'arrows' }, 'arrows'), question: `Push the arrows: ${g.title.replace(/[.]$/, '')}.`, options: ['Right', 'Not right'], correct_index: 0 });
  }

  if (diagram.kind === 'results') {
    // Predict, then see: the pattern the student commits to before the bars rise.
    const p = diagram.predict;
    if (p) {
      const opts = withAnswer(p.answer, p.options.filter((o) => o !== p.answer));
      if (opts) out.push({ ...base(g, diagram, { kind: 'pattern' }, 'pattern'), question: p.question, ...opts, ...(p.why ? { explanation: p.why } : {}) });
    } else {
      // No prediction written: the student sets the results themselves, which asks the same and more.
      sketchResults(diagram).forEach((plan, at) => {
        const question = plan.shape === 'line' ? `Sketch “${plan.name}” from ${diagram.conditions[0]} to ${diagram.conditions[diagram.conditions.length - 1]}, then see the real line.` : 'Set the bars as you expect the results, then see the real ones.';
        out.push({ ...base(g, diagram, { kind: 'sketch', at }, `sketch-${at}`), question, options: ['Right', 'Not right'], correct_index: 0 });
      });
    }
    // Reading the data against the models: what the study guide calls a study's implications.
    const fit = supportedAccount(diagram);
    if (fit) {
      const opts = withAnswer(fit.label, diagram.accounts.filter((a) => !a.fits).map((a) => a.label));
      if (opts) {
        out.push({
          ...base(g, diagram, { kind: 'account' }, 'account'),
          difficulty: 'hard',
          question: 'Which account do these results support?',
          ...opts,
          ...(fit.because ? { explanation: fit.because } : {}),
        });
      }
    }
  }

  return out.slice(0, PER_FIGURE);
}

/**
 * A question the generator wrote about a figure, with that figure set above
 * it (`on_figure`). Only a question to choose from, and only a figure the
 * app draws: a slide's own picture is pointed to by its source, not drawn.
 */
export function withItsFigure<T extends { type: string; id: string; on_figure?: string }>(item: T, graphics: Map<string, GraphicItem>): T | FigureMcq {
  if (item.type !== 'mcq' || !item.on_figure || isFigureMcq(item)) return item;
  const g = graphics.get(item.on_figure);
  const diagram = g && normalizeDiagram(g.diagram);
  if (!g || !diagram) return item;
  return { ...(item as unknown as McqItem), figure: { graphicId: g.id, title: g.title, diagram, ask: { kind: 'shown' }, ...(studyOf(g) ? { study: studyOf(g) } : {}) } };
}

/** Every drawn figure in a course, by id, for `withItsFigure`. */
export function graphicsOf(course: { sections: { items: { type: string }[] }[] }): Map<string, GraphicItem> {
  const out = new Map<string, GraphicItem>();
  for (const s of course.sections) for (const i of s.items) if (i.type === 'graphic') out.set((i as GraphicItem).id, i as GraphicItem);
  return out;
}
