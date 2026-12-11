import type { CompareDiagram, FlowDiagram, ProcessDiagram, ResultsDiagram } from '@/schema/diagram';
import { niceScale } from './processLayout';

/**
 * A figure's own practice modes, beyond those that need the generator to
 * write something (docs/proposals/figure-modes.md). Each passes one bar:
 * the figure carries what is tested and a sentence does not, it works on
 * what every figure of its kind already has, and the student commits
 * before the answer is drawn against what they did.
 *
 * - **Rebuild it** (pathways, cycles): the parts' names lifted off, put
 *   back in place, the arrows and what travels along them left as clues.
 * - **Sketch it first** (graphs over time, a study's results): one line or
 *   the bars hidden, the student sets them, the real ones drawn over.
 * - **Fill in the table** (comparisons): the rows where the things differ
 *   emptied, their values set out below, put back in their cells.
 */

/* ------------------------------------------------------------------ */
/* Rebuild it                                                          */
/* ------------------------------------------------------------------ */

/** At most this many names lifted off: more is a sorting chore on a phone, not a test of the route. */
const MAX_BLANKS = 5;

const degree = (d: FlowDiagram, id: string) => {
  let inn = 0;
  let out = 0;
  for (const l of d.links) {
    if (l.from === id) out++;
    if (l.to === id) inn++;
  }
  return { inn, out };
};

/**
 * Whether rebuilding this figure tests something a list or a flashcard
 * could not: a route that splits or joins, or one part that stops another.
 * A straight chain, even with what travels named on its arrows, is only an
 * order and a few facts (fresh-eyes review, 2026-12-07), and is left alone.
 */
export function canRebuild(d: FlowDiagram): boolean {
  if (d.parts.length < 4) return false;
  const branches = d.parts.some((p) => {
    const { inn, out } = degree(d, p.id);
    return inn >= 2 || out >= 2;
  });
  return branches || d.links.some((l) => l.kind === 'blocks');
}

/**
 * Which parts lose their names. The first part stays as the place to start
 * from. Where a route splits or joins is what the figure is for, so those
 * parts and their neighbours go first, then the rest spread along.
 */
export function rebuildBlanks(d: FlowDiagram): string[] {
  const ids = d.parts.map((p) => p.id);
  const rest = ids.slice(1);
  if (rest.length <= MAX_BLANKS) return rest;
  const hub = new Set(rest.filter((id) => {
    const { inn, out } = degree(d, id);
    return inn >= 2 || out >= 2;
  }));
  const near = new Set<string>();
  for (const l of d.links) {
    if (hub.has(l.from) && l.to !== ids[0]) near.add(l.to);
    if (hub.has(l.to) && l.from !== ids[0]) near.add(l.from);
  }
  const picked: string[] = [];
  const take = (id: string) => {
    if (picked.length < MAX_BLANKS && !picked.includes(id)) picked.push(id);
  };
  rest.filter((id) => hub.has(id)).forEach(take);
  rest.filter((id) => near.has(id)).forEach(take);
  // Then evenly along the rest, so a long route is not tested only at one end.
  const left = rest.filter((id) => !picked.includes(id));
  const room = MAX_BLANKS - picked.length;
  for (let k = 0; k < room && left.length; k++) take(left[Math.floor(((k + 0.5) * left.length) / room)]);
  // In the figure's own order, so the slots read top to bottom.
  return ids.filter((id) => picked.includes(id));
}

/**
 * What a place in the figure is, as the student can see it: each arrow in
 * and out, what it carries, and the name at its other end when that name
 * is still shown. Two places that look the same take either name.
 */
function signature(d: FlowDiagram, id: string, blanks: Set<string>): string {
  const label = (p: string) => (blanks.has(p) ? '?' : (d.parts.find((x) => x.id === p)?.label ?? '?'));
  const ends = d.links
    .filter((l) => l.from === id || l.to === id)
    .map((l) => (l.from === id ? `>${l.kind}:${l.label ?? ''}:${label(l.to)}` : `<${l.kind}:${l.label ?? ''}:${label(l.from)}`));
  return ends.sort().join('|');
}

/** Per slot, whether the part placed there belongs there. */
export function markRebuild(d: FlowDiagram, blanks: string[], placed: Record<string, string>): Record<string, boolean> {
  const set = new Set(blanks);
  const out: Record<string, boolean> = {};
  for (const slot of blanks) {
    const got = placed[slot];
    out[slot] = got === slot || (!!got && set.has(got) && signature(d, got, set) === signature(d, slot, set));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Sketch it first                                                     */
/* ------------------------------------------------------------------ */

/** A change smaller than this share of the measure's own range counts as level. */
const LEVEL = 0.12;

export type SketchPoint = { x: number; label: string; truth: number };

export type SketchPlan = {
  /** Line: points joined over time; bars: one bar per condition and group. */
  shape: 'line' | 'bars';
  lo: number;
  hi: number;
  ticks: number[];
  /** The scale's name: the measure and its unit. */
  axis: string;
  points: SketchPoint[];
  /** Line: the first point is given, as the place the change starts from. */
  given: number;
  /** A change smaller than this, in the measure's units, counts as level. */
  tol: number;
  /** Which pairs are marked, by index into points: the ones whose order the figure shows. */
  pairs: [number, number][];
  /** Bars: which group each point belongs to, and the groups' names. */
  groups?: { of: number[]; names: string[] };
  /** Line: the other measures on the same scale, drawn once the real line is (before, a similar measure would give it away). */
  context?: { label: string; points: [number, number][] }[];
  /** Line: the hidden measure's name. */
  name?: string;
};

const dir = (a: number, b: number, tol: number) => (Math.abs(b - a) < tol ? 0 : Math.sign(b - a));

/** Up to `n` of a trace's points, ends kept, the rest spread by time. */
function spread(pts: [number, number][], n: number): [number, number][] {
  if (pts.length <= n) return pts;
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) out.push(pts[Math.round((k * (pts.length - 1)) / (n - 1))]);
  return out;
}

type Line = { label: string; unit?: string; points: [number, number][] };

/**
 * A graph over time, a measure hidden to sketch: see `pickLines`. Needs a
 * shape worth drawing: three points or more and a real change somewhere.
 */
export function sketchProcess(d: ProcessDiagram): SketchPlan[] {
  const lines = d.traces.map((t) => ({ label: t.label, unit: t.unit, points: t.points }));
  return pickLines(lines).flatMap((i) => lineSketch(lines, i) ?? []);
}

/**
 * Which lines to hide, at most two: the one whose shape a sentence states
 * worst (a line that turns, rising then falling, before one that only
 * climbs; then the biggest change for its size), and, when the lines go
 * opposite ways, the best of the other way too, since that contrast (gray
 * matter falling while white matter rises) is usually the lesson.
 */
function pickLines(lines: Line[]): number[] {
  const net = (t: Line) => Math.sign(t.points[t.points.length - 1][1] - t.points[0][1]);
  const turns = (t: Line) => {
    const vs = t.points.map((p) => p[1]);
    const tol = LEVEL * (Math.max(...vs) - Math.min(...vs));
    let n = 0;
    let last = 0;
    for (let i = 1; i < vs.length; i++) {
      const d = dir(vs[i - 1], vs[i], tol);
      if (d && last && d !== last) n++;
      if (d) last = d;
    }
    return n;
  };
  const scored = lines
    .map((t, i) => {
      const vs = t.points.map((p) => p[1]);
      const size = (Math.max(...vs) - Math.min(...vs)) / Math.max(Math.abs(Math.max(...vs)), Math.abs(Math.min(...vs)), 1e-9);
      return { i, ok: t.points.length >= 3 && size > 0.05, score: Math.min(turns(t), 2) * 10 + Math.min(size, 1), way: net(t) };
    })
    .filter((x) => x.ok)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return [];
  const first = scored[0];
  const other = scored.find((x) => x.way !== 0 && first.way !== 0 && x.way !== first.way);
  return other ? [first.i, other.i] : [first.i];
}

/** The plan for one line hidden; `tick` names a point on the time axis (a condition, for a study). */
function lineSketch(lines: Line[], pick: number, tick: (x: number) => string = (x) => `${x}`): SketchPlan | null {
  const t = lines[pick];
  const same = lines.filter((o) => o !== t && (o.unit ?? '') === (t.unit ?? ''));
  const pts = spread(t.points, 6);
  // The scale centred on where the line starts, with room either way, so its
  // range does not tell which way the line goes.
  const start = pts[0][1];
  const reach = Math.max(...t.points.map((p) => Math.abs(p[1] - start))) * 1.5;
  const { lo, hi, ticks } = niceScale(start - reach, start + reach);
  const points = pts.map(([x, v]) => ({ x, label: tick(x), truth: v }));
  const own = pts.map((p) => p[1]);
  const tol = LEVEL * (Math.max(...own) - Math.min(...own));
  const pairs: [number, number][] = [];
  for (let i = 0; i + 1 < points.length; i++) pairs.push([i, i + 1]);
  // A line that never really moves is not worth sketching.
  if (!(tol > 0) || !pairs.some(([a, b]) => dir(points[a].truth, points[b].truth, tol) !== 0)) return null;
  return {
    shape: 'line',
    lo,
    hi,
    ticks,
    axis: t.unit ? `${t.label} (${t.unit})` : t.label,
    name: t.label,
    points,
    given: 0,
    tol,
    pairs,
    context: same.map((o) => ({ label: o.label, points: o.points })),
  };
}

/**
 * A study's bars hidden: the student sets them, then the real ones rise
 * beside. Marked on the pairs whose order the data show (a group against
 * the next condition, groups within a condition), never on heights.
 */
export function sketchResults(d: ResultsDiagram): SketchPlan[] {
  // Ordered conditions (ages, days) are a line over them: one group hidden, sketched like a graph over time.
  if (d.line) {
    const lines = d.series.map((s) => ({
      label: d.series.length > 1 ? s.label : d.measure,
      unit: d.unit,
      points: s.values.flatMap((v, ci): [number, number][] => (v == null || !Number.isFinite(v) ? [] : [[ci, v]])),
    }));
    // The scale is the study's measure; the line hidden is one group's.
    return pickLines(lines).flatMap((i) => {
      const plan = lineSketch(lines, i, (x) => d.conditions[x] ?? `${x}`);
      return plan ? [{ ...plan, axis: d.unit ? `${d.measure} (${d.unit})` : d.measure }] : [];
    });
  }
  const points: SketchPoint[] = [];
  const of: number[] = [];
  const at: (number | null)[][] = d.series.map(() => []);
  // Condition by condition, the groups side by side within each, as the slide drew them.
  d.series.forEach((_, si) => (at[si] = []));
  d.conditions.forEach((c, ci) =>
    d.series.forEach((s, si) => {
      const v = s.values[ci];
      if (v == null || !Number.isFinite(v)) {
        at[si][ci] = null;
        return;
      }
      at[si][ci] = points.length;
      points.push({ x: ci, label: c, truth: v });
      of.push(si);
    }),
  );
  // More than a dozen bars is a chore on a phone, not a test of the pattern.
  if (points.length < 2 || points.length > 12) return [];
  const vs = points.map((p) => p.truth);
  const { lo, hi, ticks } = niceScale(Math.min(0, ...vs), Math.max(...vs));
  // Bars are read against their baseline, so a gap counts against the scale's height.
  const tol = 0.06 * (hi - lo);
  const pairs: [number, number][] = [];
  const add = (a: number | null, b: number | null) => {
    if (a == null || b == null) return;
    if (dir(points[a].truth, points[b].truth, tol) !== 0) pairs.push([a, b]);
  };
  at.forEach((row) => row.forEach((p, ci) => ci > 0 && add(row[ci - 1], p)));
  d.conditions.forEach((_, ci) => at.forEach((row, si) => si > 0 && add(at[si - 1][ci], row[ci])));
  if (!pairs.length) return [];
  return [{
    shape: 'bars',
    lo,
    hi,
    ticks,
    axis: d.unit ? `${d.measure} (${d.unit})` : d.measure,
    points,
    given: -1,
    tol,
    pairs,
    groups: { of, names: d.series.map((s) => s.label) },
  }];
}

/**
 * Which marked pairs the sketch got the right way round. A rise or fall
 * must be drawn as one (at least half the size that counts as a change); a
 * stretch that holds level takes anything drawn close to level.
 */
export function markSketch(plan: SketchPlan, guess: number[]): boolean[] {
  return plan.pairs.map(([a, b]) => {
    const want = dir(plan.points[a].truth, plan.points[b].truth, plan.tol);
    const d = guess[b] - guess[a];
    // A stretch that barely moves: drawn level, or drawn moving the way it does.
    if (want === 0) return Math.abs(d) < 2 * plan.tol || Math.sign(d) === Math.sign(plan.points[b].truth - plan.points[a].truth);
    return Math.sign(d) === want && Math.abs(d) >= plan.tol / 2;
  });
}

/** Where each handle starts: a line level at its given start, bars at the floor. */
export function sketchStart(plan: SketchPlan): number[] {
  if (plan.shape === 'line') return plan.points.map(() => plan.points[0].truth);
  return plan.points.map(() => plan.lo + (plan.hi - plan.lo) * 0.5);
}

/* ------------------------------------------------------------------ */
/* Fill in the table                                                   */
/* ------------------------------------------------------------------ */

/**
 * At most this many cells emptied, and this many rows: past that it is a
 * sorting chore on a phone, not a test of what sets the things apart.
 */
const MAX_FILL_CELLS = 8;
const MAX_FILL_ROWS = 3;

const norm = (v: string) => v.trim().toLowerCase();

/** The rows that tell the things apart: every cell filled, not all the same. */
function contrastRows(d: CompareDiagram): number[] {
  return d.rows.flatMap((r, i) => (r.values.every((v) => v.trim()) && new Set(r.values.map(norm)).size > 1 ? [i] : []));
}

/**
 * Whether filling the table tests something one cell at a time could not:
 * which thing has which value, across the rows that set them apart. Two
 * such rows at least, or one across three things or more; a single row
 * between two things is a coin toss.
 */
export function canFill(d: CompareDiagram): boolean {
  if (d.columns.length < 2) return false;
  const rows = contrastRows(d);
  return rows.length >= 2 || (rows.length === 1 && d.columns.length >= 3);
}

/**
 * Which rows are emptied, whole: a row with only some cells gone is solved
 * by the ones left. The rows where most of the things differ go first, since
 * those are the contrast the table is for; then back in the table's order.
 */
export function fillRows(d: CompareDiagram): number[] {
  const n = d.columns.length;
  const room = Math.max(1, Math.min(MAX_FILL_ROWS, Math.floor(MAX_FILL_CELLS / n)));
  const spread = (i: number) => new Set(d.rows[i].values.map(norm)).size;
  const picked = [...contrastRows(d)].sort((a, b) => spread(b) - spread(a) || a - b).slice(0, room);
  return picked.sort((a, b) => a - b);
}

/** A cell's id: its row and column. */
export const cellId = (row: number, col: number) => `${row}:${col}`;

/** The cells to fill, in reading order: row by row, left to right. */
export function fillCells(d: CompareDiagram, rows: number[]): string[] {
  return rows.flatMap((r) => d.columns.map((_, c) => cellId(r, c)));
}

/** A cell's value, by its id. */
export function cellValue(d: CompareDiagram, id: string): string {
  const [r, c] = id.split(':').map(Number);
  return d.rows[r]?.values[c] ?? '';
}

/**
 * Per cell, whether the value put there belongs there. Two cells that hold
 * the same words take either (merge sort and quick sort are both n log n).
 */
export function markFill(d: CompareDiagram, cells: string[], placed: Record<string, string>): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const cell of cells) {
    const got = placed[cell];
    out[cell] = !!got && norm(cellValue(d, got)) === norm(cellValue(d, cell));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Which one is it                                                     */
/* ------------------------------------------------------------------ */

/** At most this many clues: past that it is reading the table back, not telling things apart. */
const MAX_CLUES = 3;

/**
 * Which one is it: a few of one thing's values, and the student names the
 * thing. The other way round from filling the table, and the way a feature
 * list is used in a lab or on an exam (which fibre, which test, which
 * tissue). The clues are the fewest rows that leave only that thing, each
 * picked as the one that rules out most of the others still standing; a
 * thing that needs more than MAX_CLUES, or that no rows tell apart, is not
 * asked.
 */
export function narrowClues(d: CompareDiagram, col: number): number[] | null {
  let left = d.columns.map((_, c) => c).filter((c) => c !== col);
  const clues: number[] = [];
  const usable = contrastRows(d);
  while (left.length) {
    const rules = (r: number) => left.filter((c) => norm(d.rows[r].values[c]) !== norm(d.rows[r].values[col])).length;
    const next = usable.filter((r) => !clues.includes(r)).sort((a, b) => rules(b) - rules(a) || a - b)[0];
    if (next === undefined || rules(next) === 0 || clues.length === MAX_CLUES) return null;
    clues.push(next);
    left = left.filter((c) => norm(d.rows[next].values[c]) === norm(d.rows[next].values[col]));
  }
  return clues.sort((a, b) => a - b);
}

/**
 * The thing to ask about: among three things or more, the one that takes
 * the most clues to single out (a single clue is a lookup), first in the
 * table's order on a tie. Two things are a coin toss, so not asked.
 */
export function narrowTarget(d: CompareDiagram): { col: number; clues: number[] } | null {
  if (d.columns.length < 3) return null;
  let best: { col: number; clues: number[] } | null = null;
  d.columns.forEach((_, col) => {
    const clues = narrowClues(d, col);
    if (clues && (!best || clues.length > best.clues.length)) best = { col, clues };
  });
  return best;
}
