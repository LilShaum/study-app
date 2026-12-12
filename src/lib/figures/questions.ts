import type { GraphicItem, McqItem } from '@/schema/course';
import { stallLink, stallQuestion } from './stall';
import { normalizeDiagram, type Diagram } from '@/schema/diagram';
import { supportedAccount } from './results';
import { canFill, canRebuild, fillRows, narrowTarget, rebuildBlanks, sketchProcess } from './modes';
import { statedPeriod, wordsAbout } from './reading';
import { canTrace, traceCut, traceQuestion } from './trace';
import { pushQuestion } from './signs';
import { asDecisionTree } from '@/lib/lecture/diagram';
import { amountRows, axisOf, fmt, lower, rankOf, showAmount, trends, type Trend } from './amounts';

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
  /** A graph over time, hidden, to sketch before the real one is drawn (lib/figures/modes). */
  | { kind: 'sketch'; at: number }
  /** A pathway with one part cut: which starts still get through, said, then sent (lib/figures/trace). */
  | { kind: 'trace'; cut: string[] }
  /** A regulation figure pushed at one part: say which way each asked part goes, then watch the change spread (lib/figures/signs). */
  | { kind: 'push'; from: string; dir: 1 | -1; ask: string[]; whatIf?: number }
  /** A chain or ring of steps with one blocked: tap where it gets stuck, then watch it run to the block (lib/figures/stall). */
  | { kind: 'stall'; link: string }
  /** A table's things put in order of one amount, then seen on its scale (lib/figures/amounts). */
  | { kind: 'order'; row: number; rank: number[] }
  /** Which way an amount goes along the table's axis, and how fast when it is a clean law. */
  | { kind: 'trend'; row: number }
  /** The one thing out of line with an amount's pattern along the axis. */
  | { kind: 'odd'; row: number }
  /** A question the generator wrote about a figure (`on_figure`): the figure shown as it is. */
  | { kind: 'shown' };

export type FigureMcq = McqItem & {
  /** The figure the question is asked on; never in a file, made each session. */
  figure: { graphicId: string; title: string; diagram: Diagram; why?: string; ask: FigureAsk; /** The study a results chart reports, from the figure's `study:` tag. */ study?: string };
};

export const isFigureMcq = (item: unknown): item is FigureMcq => !!item && typeof item === 'object' && 'figure' in item && (item as { type?: unknown }).type === 'mcq';

/** What is done on the figure itself rather than picked from options: drawn, placed, filled, ordered, traced, pushed. */
const FIGURE_TASKS: readonly string[] = ['arrows', 'rebuild', 'sketch', 'fill', 'order', 'trace', 'push', 'stall'];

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


/** How an amount goes as the axis increases, in words a student would choose between. */
function trendOptions(t: Trend): { right: string; wrong: string[]; why: string } {
  const x = lower(t.axis.label);
  const y = lower(t.y.label);
  const twice = `twice the ${x}`;
  const first = t.along[0];
  const last = t.along[t.along.length - 1];
  const span = `${showAmount(t.y.values[first])} at the lowest ${x} to ${showAmount(t.y.values[last])} at the highest`;
  if (t.law) {
    const laws: Record<string, string> = {
      '1': `It grows in step: ${twice}, twice the ${y}`,
      '2': `It grows with the square: ${twice}, four times the ${y}`,
      '-1': `It falls in step: ${twice}, half the ${y}`,
      '-2': `It falls with the square: ${twice}, a quarter of the ${y}`,
    };
    const rises = t.law.power > 0;
    const right = laws[String(t.law.power)];
    const wrong = [rises ? laws[t.law.power === 1 ? '2' : '1'] : laws[t.law.power === -1 ? '-2' : '-1'], rises ? 'It grows, but more slowly than in step' : 'It falls, but more slowly than in step', rises ? 'It falls' : 'It grows'];
    const unit = t.y.unit && t.axis.row?.unit ? ` (about ${fmt(Number((t.law.per ?? 0).toPrecision(2)))} ${t.y.unit} for each ${t.axis.row.unit})` : '';
    const why = t.law.power === 1 ? `Divide each ${y} by its ${x} and you get the same number every time${unit}, so the two grow in step.` : `It goes from ${span}, and every step fits ${right.split(': ')[1]}.`;
    return { right, wrong, why };
  }
  const right = t.dir === 'rises' ? 'It rises' : 'It falls';
  return { right, wrong: [t.dir === 'rises' ? 'It falls' : 'It rises', 'It stays about the same', t.dir === 'rises' ? 'It falls, then rises' : 'It rises, then falls'], why: `It goes from ${span}, ${t.dir === 'rises' ? 'higher' : 'lower'} at every step.` };
}

/** The amount questions on a table (lib/figures/amounts): out of line, which way, in order. */
function amountQuestions(g: GraphicItem, d: Extract<Diagram, { kind: 'compare' }>): FigureMcq[] {
  const out: FigureMcq[] = [];
  const pattern = trends(d);
  const odd = pattern.find((t) => t.odd);
  if (odd?.odd) {
    const { col, before } = odd.odd;
    const x = lower(odd.axis.label);
    const y = odd.y.label;
    const more = odd.dir === 'falls' ? 'higher' : 'lower';
    const options = odd.along.slice(1).map((c) => d.columns[c].label);
    out.push({
      ...base(g, d, { kind: 'odd', row: odd.y.row }, `odd-${odd.y.row}`),
      difficulty: 'hard',
      question: `${y} ${odd.dir} as ${x} increases, except for one. Which one is ${more} than the one before it?`,
      options,
      correct_index: options.indexOf(d.columns[col].label),
      explanation: `${d.columns[col].label} (${showAmount(odd.y.values[col])}) is ${more} than ${d.columns[before].label} (${showAmount(odd.y.values[before])}), though it comes after it in ${x}. Every other step ${odd.dir === 'falls' ? 'falls' : 'rises'}.`,
    });
  }
  const steady = pattern.find((t) => !t.odd);
  if (steady) {
    const o = trendOptions(steady);
    const opts = withAnswer(o.right, o.wrong);
    if (opts) out.push({ ...base(g, d, { kind: 'trend', row: steady.y.row }, `trend-${steady.y.row}`), question: `As ${lower(steady.axis.label)} increases, what does ${lower(steady.y.label)} do?`, ...opts, explanation: o.why });
  }
  if (d.columns.length >= 3) {
    const axisRow = axisOf(d)?.row?.row;
    const spread = (a: ReturnType<typeof amountRows>[number]) => Math.max(...a.values.map((v) => v.hi)) / Math.max(1e-12, Math.min(...a.values.map((v) => v.lo)));
    const rows = amountRows(d).filter((a) => rankOf(a));
    const pick = [...(rows.some((a) => a.row !== axisRow) ? rows.filter((a) => a.row !== axisRow) : rows)].sort((a, b) => spread(b) - spread(a))[0];
    if (pick) {
      // Done on the figure; the options only let every mode treat it as a question.
      out.push({ ...base(g, d, { kind: 'order', row: pick.row, rank: rankOf(pick)! }, `order-${pick.row}`), question: `Put them in order of ${lower(pick.label)}, lowest first.`, options: ['Right', 'Not right'], correct_index: 0 });
    }
  }
  return out;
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

  if (diagram.kind === 'flow' && canTrace(diagram)) {
    // The cut that splits the starts: the lesion an exam asks about. Done on the figure, said then sent;
    // the options only let every mode treat it as a question.
    const t = traceCut(diagram)!;
    out.push({ ...base(g, diagram, { kind: 'trace', cut: t.cut }, 'trace'), question: traceQuestion(diagram, t.cut), options: ['Right', 'Not right'], correct_index: 0 });
  }

  if ((diagram.kind === 'flow' || diagram.kind === 'cycle') && !asDecisionTree(diagram) && canRebuild(diagram)) {
    // Done on the figure, not chosen: the options only let every mode treat it as a question.
    out.push({ ...base(g, diagram, { kind: 'rebuild', blanks: rebuildBlanks(diagram) }, 'rebuild'), question: 'Put the names back in place.', options: ['Right', 'Not right'], correct_index: 0 });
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
      out.push({ ...base(g, diagram, { kind: 'sketch', at }, `sketch-${at}`), question: `Sketch “${plan.name}” over time, then see the real line.`, options: ['Right', 'Not right'], correct_index: 0 });
    });
  }

  // A table's amounts come first: what they show (a pattern, its exception, how far apart they are) is
  // what a table of numbers is drawn for, and words-only tables still get filling in and which-one-is-it.
  if (diagram.kind === 'compare') out.push(...amountQuestions(g, diagram));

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
