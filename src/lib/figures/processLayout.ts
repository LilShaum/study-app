import type { ProcessTrace } from '@/schema/figureKinds';
import { smoothAt } from './reading';

/**
 * How several measures over one time axis are drawn so a student sees what
 * changes, by how much, and against what (the owner, 2026-12-07, on a strip
 * per measure, each with its own two-number scale: "the most … unclear and
 * uninsightful way to make this graph").
 *
 * What such a figure is for is a comparison: white matter rises while gray
 * matter falls; prefrontal cortex shrinks while visual cortex barely
 * changes; the wrong-answer trace dips where the right-answer one does not.
 * Every measure in its own strip, scaled to fill it, hides exactly that: a
 * 13% change and a 40% one look alike, and levels cannot be compared at all.
 * So:
 *
 * - Measures in the **same unit** share **one scale**, where the student
 *   reads levels and changes directly against each other.
 * - When same-unit measures are of **very different sizes** (one is more
 *   than twice another), a shared scale flattens the small ones, and the
 *   lecture's point is almost always which changes *more*. Then they are
 *   drawn as **change from the start** (% of the first value), all from one
 *   100% line, and the real values stay in the reading below. Not when the
 *   lines come together: then how close their levels get is the point, and
 *   % of the start pulls them apart. Concurrent flow, where blood and medium
 *   level off together, was drawn as blood climbing to 325% while the medium
 *   fell away from it, under words saying they meet (2026-12-21).
 * - Measures in **different units** (pressure and volume, voltage and
 *   current) cannot share a scale, so each keeps its own panel, with a
 *   readable scale of round numbers.
 *
 * Scales are fitted to the data with round ticks, not to the lecture file's
 * own min and max, which were often padded wide enough to flatten the line.
 *
 * A figure with **cases to switch between** (countercurrent and concurrent,
 * an electrode moved) is a comparison across them, so one way of drawing and
 * one scale serves every case: switching moves the lines, never the axis.
 */

export type Panel = {
  mode: 'shared' | 'change' | 'own';
  traces: ProcessTrace[];
  /** In the drawn unit: the measure's own, or % of the first value. */
  lo: number;
  hi: number;
  ticks: number[];
  /** What the scale reads in: "cm³", "% of the value at 20". */
  unitLabel: string;
};

const nice = (span: number, want: number) => {
  const raw = span / Math.max(1, want);
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
};

/** Round ticks covering lo to hi, about `want` of them, and the range widened to them. */
export function niceScale(lo: number, hi: number, want = 4) {
  if (!(hi > lo)) [lo, hi] = [lo - 1, hi + 1];
  const step = nice(hi - lo, want);
  const a = Math.floor(lo / step + 1e-9) * step;
  const b = Math.ceil(hi / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = a; v <= b + step / 2; v += step) ticks.push(Number(v.toPrecision(12)));
  return { lo: a, hi: b, ticks };
}

/** A trace's value at a moment, on the smooth curve the figure draws (lib/figures/reading). */
export const valueAt = (pts: [number, number][], x: number): number => smoothAt(pts, x);

/** A trace's value as the panel draws it. */
export const drawn = (p: Panel, tr: ProcessTrace, v: number, from: number) => (p.mode === 'change' ? (v / valueAt(tr.points, from)) * 100 : v);

/** A trace's usual size. */
const level = (tr: ProcessTrace) => tr.points.reduce((s, p) => s + Math.abs(p[1]), 0) / tr.points.length;

/**
 * Whether the largest and the smallest of these come within a fifth of each
 * other somewhere along the axis: their levels are what is compared. Two
 * small ones side by side under a large one (visual cortex and hippocampus
 * under prefrontal cortex) say nothing of the kind.
 */
function meet(big: ProcessTrace, small: ProcessTrace): boolean {
  const xs = [...big.points, ...small.points].map((p) => p[0]);
  const [a0, b0] = [Math.min(...xs), Math.max(...xs)];
  // Between the points too: lines given by two points each can cross with neither near the crossing.
  const between = Array.from({ length: 61 }, (_, i) => a0 + ((b0 - a0) * i) / 60);
  return [...xs, ...between].some((x) => {
    const [a, b] = [valueAt(big.points, x), valueAt(small.points, x)];
    return Math.max(a, b) <= 1.2 * Math.min(a, b);
  });
}

/**
 * @param cases Every case the figure can show, each its own set of the same
 *   traces. The way of drawing and the scale come from all of them together.
 */
export function panels(traces: ProcessTrace[], from: number, timeUnit: string, cases: ProcessTrace[][] = [traces]): Panel[] {
  // Same unit together, in the order the lecture gave them.
  const groups: ProcessTrace[][] = [];
  for (const tr of traces) {
    // Measures with no unit given are usually alike ([A] and [B], two conductances), so they share too.
    const g = groups.find((x) => x[0].unit === tr.unit);
    if (g) g.push(tr);
    else groups.push([tr]);
  }
  return groups.map((g) => {
    const ids = new Set(g.map((tr) => tr.id));
    const every = cases.map((c) => c.filter((tr) => ids.has(tr.id)));
    const seen = every.flat();
    const all = seen.flatMap((tr) => tr.points.map((p) => p[1]));
    const apart = (c: ProcessTrace[]) => {
      const bySize = [...c].sort((a, b) => level(a) - level(b));
      const [small, big] = [bySize[0], bySize[bySize.length - 1]];
      return level(big) > 2 * level(small) && !meet(big, small);
    };
    const positive = all.every((v) => v > 0) && seen.every((tr) => valueAt(tr.points, from) > 0);
    const mode: Panel['mode'] = g.length === 1 ? 'own' : positive && every.every(apart) ? 'change' : 'shared';
    if (mode === 'change') {
      const pc = seen.flatMap((tr) => tr.points.map((p) => (p[1] / valueAt(tr.points, from)) * 100));
      const s = niceScale(Math.min(100, ...pc), Math.max(100, ...pc), 4);
      const at = Number.isInteger(from) ? String(from) : from.toFixed(1);
      return { mode, traces: g, ...s, unitLabel: `% of its value at ${at}${timeUnit ? ` ${timeUnit}` : ''}` };
    }
    const dlo = Math.min(...all);
    const dhi = Math.max(...all);
    // The file's own range only where it is close to the data's: a padded one flattens the line.
    const fileLo = Math.min(...seen.map((tr) => tr.min));
    const fileHi = Math.max(...seen.map((tr) => tr.max));
    const useFile = fileHi - fileLo <= 1.6 * (dhi - dlo) && fileLo <= dlo && fileHi >= dhi;
    const pad = (dhi - dlo) * 0.06;
    const s = useFile ? niceScale(fileLo, fileHi, 4) : niceScale(dlo - pad, dhi + pad, 4);
    // Zero inside the range is always a tick: a resting −70 read against −90 alone looked like −90.
    const ticks = s.lo < 0 && s.hi > 0 && !s.ticks.includes(0) ? [...s.ticks, 0].sort((a, b) => a - b) : s.ticks;
    return { mode, traces: g, lo: s.lo, hi: s.hi, ticks, unitLabel: g[0].unit ?? '' };
  });
}

/** Places labels at the lines' ends without overlapping: sorted by height, pushed apart, kept inside the panel. */
export function spreadLabels(ys: number[], heights: number[], top: number, bottom: number): number[] {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);
  const out = [...ys];
  let edge = top;
  for (const i of order) {
    out[i] = Math.max(out[i], edge + heights[i] / 2);
    edge = out[i] + heights[i] / 2 + 3;
  }
  // If the stack ran past the bottom, push it back up.
  let over = Math.max(0, edge - 3 - bottom);
  for (const i of [...order].reverse()) {
    if (over <= 0) break;
    out[i] -= over;
    const prev = order[order.indexOf(i) - 1];
    over = prev === undefined ? 0 : Math.max(0, out[prev] + heights[prev] / 2 + 3 - (out[i] - heights[i] / 2));
  }
  return out;
}

/** Splits a label into lines of at most `n` characters at spaces. */
export function wrap(text: string, n: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const w of text.split(' ')) {
    if (line && (line + ' ' + w).length > n) {
      lines.push(line);
      line = w;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/**
 * What the handle moves through. A process is mostly over time, but the same
 * graph serves any one axis the slides draw along (PO₂ along a gill, in the
 * figure step's run, 12-18), where "through time" would be wrong.
 */
export function dragLabel(unit: string | undefined): string {
  return overTime(unit) ? 'Drag through time' : 'Drag along the axis';
}

/**
 * Whether a process's axis is time: no unit, or one that names time
 * ("ms", "days", "age (years)", "billion years ago"). Anything else is an
 * axis the slides draw along: distance along a gill, PO₂ under the oxygen
 * curve, which read "over time" in the sketch task (another thread, 12-20).
 */
export function overTime(unit: string | undefined): boolean {
  if (!unit?.trim()) return true;
  return /\b(time|ms|s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|months?|years?|yrs?|ago|ka|ma|ga|myr|gyr|billion|million)\b/i.test(unit);
}
