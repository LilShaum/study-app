import type { CompareDiagram, FlowDiagram, ProcessDiagram } from '@/schema/diagram';
import { amountRows } from './amounts';
import { niceScale } from './processLayout';
import { cycleOf, turns } from './reading';

/**
 * A figure's own practice modes, beyond those that need the generator to
 * write something (docs/proposals/figure-modes.md). Each passes one bar:
 * the figure carries what is tested and a sentence does not, it works on
 * what every figure of its kind already has, and the student commits
 * before the answer is drawn against what they did.
 *
 * - **Rebuild it** (pathways, cycles): the parts' names lifted off, put
 *   back in place, the arrows and what travels along them left as clues.
 * - **Sketch it first** (graphs over time): the line hidden, the student
 *   sets it, the real one drawn over. A study's results are predicted in
 *   words instead (lib/figures/questions).
 * - **Fill in the table** (comparisons): the rows the slides stress (those
 *   with a `why`) emptied and filled back in, by dragging their values in
 *   on first meeting and by typing short ones after
 *   (docs/proposals/fill-tables.md).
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
  /** Line: every point of the real line, drawn smooth once the sketch is checked (not only the handles). */
  whole?: [number, number][];
};

const dir = (a: number, b: number, tol: number) => (Math.abs(b - a) < tol ? 0 : Math.sign(b - a));

/** Up to `n` of a trace's points, ends kept, the rest spread by time. */
function spread(pts: [number, number][], n: number): [number, number][] {
  if (pts.length <= n) return pts;
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) out.push(pts[Math.round((k * (pts.length - 1)) / (n - 1))]);
  return out;
}

type Line = { label: string; unit?: string; points: [number, number][]; min?: number; max?: number };

/**
 * A graph over time, a measure hidden to sketch: see `pickLines`. Needs a
 * shape worth drawing: three points or more and a real change somewhere.
 */
export function sketchProcess(d: ProcessDiagram): SketchPlan[] {
  const lines = d.traces.map((t) => ({ label: t.label, unit: t.unit, points: t.points, min: t.min, max: t.max }));
  return pickLines(lines).flatMap((i) => lineSketch(lines, i) ?? []);
}

/** The line's own points, with more on any straight stretch longer than `step`. */
function alongTheLine(pts: [number, number][], step: number): [number, number][] {
  if (!(step > 0)) return pts;
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [[xa, ya], [xb, yb]] = [pts[i - 1], pts[i]];
    const k = Math.floor((xb - xa) / step);
    for (let j = 1; j < k; j++) {
      // A round time, since a handle's time is printed under it.
      const x = Math.round((xa + ((xb - xa) * j) / k) * 10) / 10;
      if (x > xa && x < xb) out.push([x, ya + ((yb - ya) * (x - xa)) / (xb - xa)]);
    }
    out.push(pts[i]);
  }
  return out;
}

/**
 * Where the handles go: the line's start, its real turns and its end, the
 * moments a sentence about its shape would name ("rises to a peak, falls
 * below where it started, recovers"). Points spread evenly by time missed
 * the turns: a wave sampled that way peaked at 40 where the slide's peaked
 * at 55, and the "real line" drawn back was a zigzag (the owner,
 * 2026-12-11). A line with fewer than two turns is spread as before.
 */
function handlesFor(given: [number, number][], n: number): [number, number][] {
  // Points along each straight stretch too, so a long flat run between two
  // bursts can hold a handle: firing that bursts at 0 s and again at 3.5 s
  // with nothing between had only its two peaks to drag, and the line drawn
  // through them could not drop to zero (the phone check, 2026-12-11).
  const pts = alongTheLine(given, (given[given.length - 1][0] - given[0][0]) / 16);
  const turned = turns(pts).map((t) => t.index);
  if (turned.length < 1) return spread(pts, n);
  const end = pts.length - 1;
  // A finger is about an eighth of a phone-wide plot: two handles closer
  // than that cannot be told apart (3.5 and 3.7 were 14px apart, phone check
  // 2026-12-11). From the start and the end, each next handle goes where the
  // line through the handles so far misses the real line most, so a peak, a
  // trough or a second burst is held before any detail. Choosing among close
  // turns first kept the start of a burst and lost the burst itself.
  const gap = (pts[end][0] - pts[0][0]) / 8;
  const keep: number[] = [0, end];
  // Between points that miss as much, the middle of a wider stretch, so a
  // long climb is still drawn as one. Never nearer a handle than the gap.
  const range = Math.max(...pts.map((q) => q[1])) - Math.min(...pts.map((q) => q[1])) || 1;
  while (keep.length < Math.min(n, 5)) {
    let pick = -1;
    let at = -1;
    let best = -1;
    for (let k = 0; k + 1 < keep.length; k++) {
      const [a, b] = [keep[k], keep[k + 1]];
      const [xa, ya] = pts[a];
      const [xb, yb] = pts[b];
      for (let i = a + 1; i < b; i++) {
        const [x, y] = pts[i];
        if (x - xa < gap || xb - x < gap) continue;
        const miss = Math.abs(y - (ya + ((yb - ya) * (x - xa)) / (xb - xa || 1))) / range;
        // Off the line counts most; between points as far off, the one nearer the middle of a wider stretch.
        const score = miss + 0.01 * ((xb - xa) / (pts[end][0] - pts[0][0] || 1)) * (1 - Math.abs((x - xa) / (xb - xa || 1) - 0.5));
        if (score > best) [best, pick, at] = [score, i, k];
      }
    }
    if (pick < 0) break;
    keep.splice(at + 1, 0, pick);
  }
  return keep.slice(0, n).map((i) => pts[i]);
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
  // A wave that repeats is not sketched: drawing "up, down, up" tests nothing,
  // and what such a figure teaches is what sets how long a cycle takes and
  // how far it swings (the owner, 2026-12-11: "testing you on some arbitrary
  // numbers that arent what matters"). Its reading shows the cycle instead.
  if (cycleOf(t.points)) return null;
  const pts = handlesFor(t.points, 6);
  // The scale centred on where the line starts, with room either way, so its
  // range does not tell which way the line goes.
  const start = pts[0][1];
  const reach = Math.max(...t.points.map((p) => Math.abs(p[1] - start))) * 1.5;
  // ...but never past the figure's own axis: a firing rate drawn from 0 to 1
  // was offered from -2 to 2, a negative rate to drag a point to (the phone
  // check, 2026-12-11). The axis holds the whole line, so nothing is cut.
  const vs = t.points.map((p) => p[1]);
  const floor = t.min != null && t.min <= Math.min(...vs) ? t.min : -Infinity;
  const ceil = t.max != null && t.max >= Math.max(...vs) ? t.max : Infinity;
  const { lo, hi, ticks } = niceScale(Math.max(start - reach, floor), Math.min(start + reach, ceil));
  const points = pts.map(([x, v]) => ({ x, label: tick(Number(x.toPrecision(3))), truth: v }));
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
    whole: t.points,
  };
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

/**
 * The rows worth filling: the ones the slides stress (the generator gave
 * them a `why`), where every cell is filled and the things differ. A table
 * on a slide is most often a summary to read, and filling every row back in
 * is memorising a grid (the owner, 2026-12-12), so a row with no `why` is
 * never emptied. A row of amounts among three things or more is left to the
 * order question, which asks what those numbers mean.
 */
function fillableRows(d: CompareDiagram): number[] {
  const amounts = d.columns.length >= 3 ? new Set(amountRows(d).map((a) => a.row)) : new Set<number>();
  return d.rows.flatMap((r, i) =>
    r.why && r.values.every((v) => v.trim()) && new Set(r.values.map(norm)).size > 1 && !amounts.has(i) ? [i] : [],
  );
}

/**
 * Whether filling tests something a single question could not: which thing
 * has which value, across the rows that set them apart. Two such rows, or one
 * across three things or more; one row between two things is a coin toss.
 */
export function canFill(d: CompareDiagram): boolean {
  // An ordered table of five to eight things is read all together (amounts); its cells are too narrow on a phone to fill.
  if (d.columns.length > 4) return false;
  const rows = fillableRows(d);
  return rows.length >= 2 || (rows.length === 1 && d.columns.length >= 3);
}

/**
 * Which rows are emptied, whole: a row with only some cells gone is solved by
 * the ones left. Where most of the things differ goes first, since that is
 * the contrast the table is for; then back in the table's order.
 */
export function fillRows(d: CompareDiagram): number[] {
  const n = d.columns.length;
  const room = Math.max(1, Math.min(MAX_FILL_ROWS, Math.floor(MAX_FILL_CELLS / n)));
  const spread = (i: number) => new Set(d.rows[i].values.map(norm)).size;
  return [...fillableRows(d)].sort((a, b) => spread(b) - spread(a) || a - b).slice(0, room).sort((a, b) => a - b);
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
 * Whether the cells can be typed rather than placed: each a word or two, the
 * way a term is typed on a written card. A sentence is placed from the ones
 * given, since nobody types a sentence back word for word.
 */
export function typeable(d: CompareDiagram, cells: string[]): boolean {
  return cells.every((c) => {
    const v = cellValue(d, c).trim();
    return v.length <= 28 && v.split(/\s+/).length <= 3;
  });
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
