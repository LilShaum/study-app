import type { GraphicItem, McqItem } from '@/schema/course';
import { normalizeDiagram, type Diagram } from '@/schema/diagram';
import { supportedAccount } from './results';
import { canRebuild, rebuildBlanks, sketchProcess, sketchResults } from './modes';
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
  /** A comparison with one cell asked: which of the things has it? */
  | { kind: 'compare'; row: number }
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

  if (diagram.kind === 'compare' && diagram.columns.length >= 2) {
    // A row whose cells all differ tells the things apart; one asked per such row.
    diagram.rows.forEach((r, row) => {
      if (out.length >= 2) return;
      const vals = r.values.map((v) => v.trim().toLowerCase());
      if (vals.some((v) => !v) || new Set(vals).size !== vals.length) return;
      const col = row % diagram.columns.length;
      const opts = withAnswer(diagram.columns[col].label, diagram.columns.filter((_, j) => j !== col).map((c) => c.label));
      if (!opts) return;
      out.push({ ...base(g, diagram, { kind: 'compare', row }, `compare-${row}`), question: `${r.label}: “${r.values[col]}”. Which is it?`, ...opts });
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
/**
 * The questions the app asks on figures that the student set aside one by
 * one (schema: asks_aside), by question id: out of every session and test,
 * the figure and its other questions staying in.
 */
export function asksAside(course: { sections: { items: { type: string }[] }[] }): Set<string> {
  const out = new Set<string>();
  for (const s of course.sections) for (const i of s.items) if (i.type === 'graphic') for (const id of Object.keys((i as GraphicItem).asks_aside ?? {})) out.add(id);
  return out;
}

export function graphicsOf(course: { sections: { items: { type: string }[] }[] }): Map<string, GraphicItem> {
  const out = new Map<string, GraphicItem>();
  for (const s of course.sections) for (const i of s.items) if (i.type === 'graphic') out.set((i as GraphicItem).id, i as GraphicItem);
  return out;
}
