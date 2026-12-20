import { asDrawn } from './sides';
import { overTime } from './processLayout';
import type { GraphicItem, McqItem } from '@/schema/course';
import { stallLink, stallQuestion } from './stall';
import { normalizeDiagram, type Diagram } from '@/schema/diagram';
import { supportedAccount } from './results';
import { canFill, canRebuild, fillRows, rebuildBlanks, sketchProcess } from './modes';
import { statedPeriod, wordsAbout } from './reading';
import { canTrace, traceCut, traceQuestion } from './trace';
import { pushQuestion } from './signs';
import { asDecisionTree } from '@/lib/lecture/diagram';
import { lower } from './amounts';
import { askText, sceneAsks, type SceneAsk } from './scene';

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
 * stated: a what-if's consequence, a phase's name, a model's prediction.
 * Nothing here is invented, so a figure the generator
 * gave nothing to ask about gets no question.
 */

export type FigureAsk =
  /** A model's prediction: the figure waits at its start, then plays the case. */
  | { kind: 'predict' }
  /** A system's what-if: what follows when this part fails. */
  | { kind: 'whatif'; index: number }
  /** A process stopped at a moment, its phases unnamed: which phase is it? */
  | { kind: 'phase'; at: number }
  /** A mechanism: the student pushes the arrows, step by step, and the engine marks them. */
  | { kind: 'arrows' }
  /** A study's results: predict the pattern before the data appear. */
  | { kind: 'pattern' }
  /** A study's results, data shown: which of the lecture's accounts do they support? */
  | { kind: 'account' }
  /** A pathway with its parts' names lifted off, to put back (lib/figures/modes). */
  | { kind: 'rebuild'; blanks: string[] }
  /** A comparison with the rows the slides stress emptied, to fill back in (lib/figures/modes). */
  | { kind: 'fill'; rows: number[] }
  /** A graph over time, hidden, to sketch before the real one is drawn (lib/figures/modes). */
  | { kind: 'sketch'; at: number }
  /** A pathway with one part cut: which starts still get through, said, then sent (lib/figures/trace). */
  | { kind: 'trace'; cut: string[] }
  /** A regulation figure pushed at one part: say which way each asked part goes, then watch the change spread (lib/figures/signs). */
  | { kind: 'push'; from: string; dir: 1 | -1; ask: string[]; whatIf?: number }
  /** A chain or ring of steps with one blocked: tap where it gets stuck, then watch it run to the block (lib/figures/stall). */
  | { kind: 'stall'; link: string }
  /** A scene: tap where a thing goes, or block an agent and say which steps still go (lib/figures/scene). */
  | { kind: 'scene'; scene: SceneAsk }
  /** A question the generator wrote about a figure (`on_figure`): the figure shown as it is. */
  | { kind: 'shown' };

export type FigureMcq = McqItem & {
  /** The figure the question is asked on; never in a file, made each session. */
  figure: { graphicId: string; title: string; diagram: Diagram; why?: string; ask: FigureAsk; /** The study a results chart reports, from the figure's `study:` tag. */ study?: string };
};

export const isFigureMcq = (item: unknown): item is FigureMcq => !!item && typeof item === 'object' && 'figure' in item && (item as { type?: unknown }).type === 'mcq';

/** What is done on the figure itself rather than picked from options: drawn, placed, filled, ordered, traced, pushed. */
const FIGURE_TASKS: readonly string[] = ['arrows', 'rebuild', 'fill', 'sketch', 'trace', 'push', 'stall', 'scene'];

/**
 * A task done on a figure, not a multiple-choice question: its own kind
 * wherever cards are chosen by kind, so ticking Multiple choice gets choices only.
 */
export const isFigureTask = (item: unknown): item is FigureMcq => isFigureMcq(item) && FIGURE_TASKS.includes(item.figure.ask.kind);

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

/**
 * Kept per figure: every count of what is scored (lib/progress/scored) asks
 * for these, and the library asks for every lecture's on each visit, so each
 * figure was read and its questions written again hundreds of times
 * (2026-12-15, PC lag). Lectures are never changed in place, so a figure
 * object always has the same questions; a changed figure is a new object.
 */
const QUESTIONS = new WeakMap<GraphicItem, FigureMcq[]>();

export function figureQuestions(g: GraphicItem): FigureMcq[] {
  let kept = QUESTIONS.get(g);
  if (!kept) {
    kept = writeFigureQuestions(g);
    QUESTIONS.set(g, kept);
  }
  return kept;
}

function writeFigureQuestions(g: GraphicItem): FigureMcq[] {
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

  // Which way a change goes is what a regulation figure is drawn to teach, so it comes first.
  const pushed = diagram.kind === 'flow' || diagram.kind === 'cycle' ? pushQuestion(diagram) : null;
  if (pushed && (diagram.kind === 'flow' || diagram.kind === 'cycle')) {
    // The lecture's own what-if when the push is one; otherwise the part, as the slide names it.
    const said = pushed.whatIf != null ? diagram.what_ifs[pushed.whatIf]?.ask.trim() : undefined;
    const start = lower(diagram.parts.find((p) => p.id === pushed.from)?.label ?? pushed.from);
    const question = said ? `${said.replace(/([^?.])$/, '$1?')} Say which way each goes.` : `If ${start} ${pushed.dir > 0 ? 'rises' : 'falls'}, which way does each go?`;
    const ask: FigureAsk = { kind: 'push', from: pushed.from, dir: pushed.dir, ask: pushed.ask, ...(pushed.whatIf != null ? { whatIf: pushed.whatIf } : {}) };
    out.push({ ...base(g, diagram, ask, 'push'), question, options: ['Right', 'Not right'], correct_index: 0 });
  }

  if ((diagram.kind === 'flow' || diagram.kind === 'cycle') && diagram.what_ifs.length >= 2) {
    // Each what-if asked with the others' consequences as the wrong options:
    // the lecture's own contrasts (Broca's against Wernicke's) are the misconceptions.
    // Two at most: each shares its options with the others, so a third is
    // answered by elimination, not understanding (fresh-eyes review, 2026-12-04).
    diagram.what_ifs.slice(0, 2).forEach((w, i) => {
      // A what-if the push already asks, change by change, is not asked again in words.
      if (pushed?.whatIf === i) return;
      const opts = withAnswer(w.then, diagram.what_ifs.filter((_, j) => j !== i).map((x) => x.then));
      if (!opts) return;
      const ask = w.ask.replace(/^\s*what if\s+/i, 'If ').replace(/\?\s*$/, '');
      out.push({ ...base(g, diagram, { kind: 'whatif', index: i }, `whatif-${i}`), question: `${ask}, what follows?`, ...opts, ...(w.name ? { explanation: `This is ${w.name}.` } : {}) });
    });
  }

  // A pathway that crosses the midline is cut on its two sides (lib/figures/sides).
  const traced = diagram.kind === 'flow' ? asDrawn(diagram) : null;
  if (traced && canTrace(traced)) {
    // The cut that splits the starts: the lesion an exam asks about. Done on the figure, said then sent;
    // the options only let every mode treat it as a question.
    const t = traceCut(traced)!;
    out.push({ ...base(g, diagram, { kind: 'trace', cut: t.cut }, 'trace'), question: traceQuestion(traced, t.cut), options: ['Right', 'Not right'], correct_index: 0 });
  }

  if ((diagram.kind === 'flow' || diagram.kind === 'cycle') && !asDecisionTree(diagram) && canRebuild(diagram)) {
    // Done on the figure, not chosen: the options only let every mode treat it as a question.
    out.push({ ...base(g, diagram, { kind: 'rebuild', blanks: rebuildBlanks(diagram) }, 'rebuild'), question: 'Put the names back in place.', options: ['Right', 'Not right'], correct_index: 0 });
  }

  if (diagram.kind === 'compare' && canFill(diagram)) {
    // Only the rows the slides stress (each with a `why`): a table read once is not a grid to learn back (owner, 2026-12-12).
    out.push({ ...base(g, diagram, { kind: 'fill', rows: fillRows(diagram) }, 'fill'), question: 'Fill in the table.', options: ['Right', 'Not right'], correct_index: 0 });
  }

  if (diagram.kind === 'flow' || diagram.kind === 'cycle') {
    // A plain chain or ring: block the step that moves it on, and say where it sticks.
    const blocked = stallLink(diagram);
    if (blocked) out.push({ ...base(g, diagram, { kind: 'stall', link: blocked.id }, 'stall'), question: stallQuestion(diagram, blocked), options: ['Right', 'Not right'], correct_index: 0 });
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
    // A line its words call a repeating wave is not sketched either, even when
    // the plot shows less than one cycle, where the shape alone cannot tell
    // (lib/figures/modes, on waves). `at` stays the plan's own index.
    const words = [g.caption, g.why].filter(Boolean).join(' ');
    const labels = diagram.traces.map((t) => t.label);
    sketchProcess(diagram).forEach((plan, at) => {
      if (plan.name && statedPeriod(wordsAbout(words, plan.name, labels), diagram.time.unit) != null) return;
      out.push({ ...base(g, diagram, { kind: 'sketch', at }, `sketch-${at}`), question: `Sketch “${plan.name}” ${overTime(diagram.time.unit) ? 'over time' : `against ${diagram.time.unit}`}, then see the real line.`, options: ['Right', 'Not right'], correct_index: 0 });
    });
  }

  // A comparison table gets no questions of its own: asking one cell back is
  // memorising a grid (owner, 2026-12-12). Questions the generator writes on it
  // (`on_figure`) ask what a difference means.

  if (diagram.kind === 'scene') {
    // Tapped on the figure, not chosen: the options only let every mode treat it as a question.
    sceneAsks(diagram).forEach((a, i) => {
      out.push({ ...base(g, diagram, { kind: 'scene', scene: a }, `scene-${a.mode}-${i}`), ...(a.mode === 'block' ? { difficulty: 'hard' as const } : {}), question: askText(diagram, a), options: ['Right', 'Not right'], correct_index: 0 });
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
    }
    // No prediction written: no question. Setting a study's bars or dots by guess was tried and
    // dropped (owner, 2026-12-11: "genuinely sucked"): it scores how close a guessed number lands,
    // which is not what a study is taught for. Its finding and its accounts are what get asked.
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
