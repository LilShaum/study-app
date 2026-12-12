/**
 * Reading a graph the way a student reads it off the slide: its curve drawn
 * smooth, its turns (the peaks and troughs), and, for a wave that repeats,
 * how long one cycle takes and how far it swings.
 *
 * Why the app does this itself (docs/proposals/figure-foundation.md §16,
 * step 1): a lecture file holds a graph as points, and joining them with
 * straight lines turned a smooth wave into a zigzag (the owner, 2026-12-11,
 * on a planet's pull on its star: "so janky and not accurate to the actual
 * graph's smoothness"). And a caption written apart from the points can
 * point at something the plot does not show ("from one peak, near day 3.7,
 * to where the next would be" on a plot that ends at day 6.5), which the
 * app can catch only by reading the plot itself.
 *
 * Nothing here is about one kind of graph: a heartbeat's pressure, a
 * neuron's voltage, a star's wobble and a population cycle are read alike.
 */

export type Pt = [number, number];

/* ------------------------------------------------------------------ */
/* A smooth curve through the points                                   */
/* ------------------------------------------------------------------ */

/**
 * The slopes of a monotone cubic through the points (Fritsch and Carlson):
 * smooth, but never above the highest point or below the lowest between two
 * of them, and flat where the data is flat. A curve that overshoots would
 * show a peak the lecture never drew, which is worse than a corner.
 */
function slopes(p: Pt[]): number[] {
  const n = p.length;
  const d: number[] = [];
  for (let i = 0; i + 1 < n; i++) {
    const dx = p[i + 1][0] - p[i][0];
    d.push(dx > 0 ? (p[i + 1][1] - p[i][1]) / dx : 0);
  }
  const m: number[] = new Array(n).fill(0);
  if (n < 2) return m;
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i + 1 < n; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return m;
}

/** An SVG path through the points, smooth; `X` and `Y` place a point on screen. */
export function smoothPath(p: Pt[], X: (t: number) => number, Y: (v: number) => number): string {
  if (!p.length) return '';
  const m = slopes(p);
  let out = `M${X(p[0][0]).toFixed(1)},${Y(p[0][1]).toFixed(1)}`;
  for (let i = 0; i + 1 < p.length; i++) {
    const [x0, y0] = p[i];
    const [x1, y1] = p[i + 1];
    const h = x1 - x0;
    // Two points at one time are a jump (a valve snapping shut): drawn straight.
    if (!(h > 0)) {
      out += `L${X(x1).toFixed(1)},${Y(y1).toFixed(1)}`;
      continue;
    }
    const c1: Pt = [x0 + h / 3, y0 + (m[i] * h) / 3];
    const c2: Pt = [x1 - h / 3, y1 - (m[i + 1] * h) / 3];
    out += `C${X(c1[0]).toFixed(1)},${Y(c1[1]).toFixed(1)} ${X(c2[0]).toFixed(1)},${Y(c2[1]).toFixed(1)} ${X(x1).toFixed(1)},${Y(y1).toFixed(1)}`;
  }
  return out;
}

/** The value the smooth curve has at time `x`, so a dot and a reading sit on the line drawn. */
export function smoothAt(p: Pt[], x: number): number {
  if (!p.length) return NaN;
  if (x <= p[0][0]) return p[0][1];
  const last = p[p.length - 1];
  if (x >= last[0]) return last[1];
  const m = slopes(p);
  for (let i = 0; i + 1 < p.length; i++) {
    const [x0, y0] = p[i];
    const [x1, y1] = p[i + 1];
    if (x > x1) continue;
    const h = x1 - x0;
    if (!(h > 0)) return y1;
    const s = (x - x0) / h;
    const h00 = 2 * s ** 3 - 3 * s ** 2 + 1;
    const h10 = s ** 3 - 2 * s ** 2 + s;
    const h01 = -2 * s ** 3 + 3 * s ** 2;
    const h11 = s ** 3 - s ** 2;
    return h00 * y0 + h10 * h * m[i] + h01 * y1 + h11 * h * m[i + 1];
  }
  return last[1];
}

/* ------------------------------------------------------------------ */
/* Turns: the peaks and troughs a student would point at               */
/* ------------------------------------------------------------------ */

export type Turn = { kind: 'peak' | 'trough'; at: number; v: number; index: number };

/**
 * The line's real turns: a peak or trough that rises or falls at least
 * `share` of the line's whole range on both sides, so a wobble in the data
 * is not counted as a turn. A flat top counts once, at its middle.
 */
export function turns(p: Pt[], share = 0.25): Turn[] {
  if (p.length < 3) return [];
  const vs = p.map((q) => q[1]);
  const span = Math.max(...vs) - Math.min(...vs);
  if (!(span > 0)) return [];
  const need = share * span;
  // Walk the line keeping the running extreme of the current run; a reversal
  // bigger than `need` confirms it as a turn (a zigzag filter).
  const out: Turn[] = [];
  let dir = 0;
  let ext = 0;
  for (let i = 1; i < p.length; i++) {
    const v = vs[i];
    if (dir === 0) {
      if (Math.abs(v - vs[0]) >= need) {
        // The first move decides; the start itself is a turn only if the line leaves it.
        dir = Math.sign(v - vs[0]);
        ext = i;
        let lo = 0;
        for (let k = 1; k < i; k++) if (dir > 0 ? vs[k] < vs[lo] : vs[k] > vs[lo]) lo = k;
        if (lo > 0) out.push({ kind: dir > 0 ? 'trough' : 'peak', at: p[lo][0], v: vs[lo], index: lo });
      }
      continue;
    }
    if (dir > 0 ? v >= vs[ext] : v <= vs[ext]) {
      ext = i;
    } else if (Math.abs(v - vs[ext]) >= need) {
      out.push({ kind: dir > 0 ? 'peak' : 'trough', at: middleOfTop(p, ext), v: vs[ext], index: ext });
      dir = -dir;
      ext = i;
    }
  }
  // The last run's extreme, near the plot's edge, is a turn if the line has
  // clearly started back from it: half the usual reversal is enough there,
  // since the plot ends before the rest of the way back can show.
  if (dir !== 0 && ext < p.length - 1 && Math.abs(vs[p.length - 1] - vs[ext]) >= need / 2) {
    out.push({ kind: dir > 0 ? 'peak' : 'trough', at: middleOfTop(p, ext), v: vs[ext], index: ext });
  }
  return out;
}

/** Where a flat top (or bottom) is, as one time: its middle. */
function middleOfTop(p: Pt[], i: number): number {
  let a = i;
  let b = i;
  while (a > 0 && p[a - 1][1] === p[i][1]) a--;
  while (b + 1 < p.length && p[b + 1][1] === p[i][1]) b++;
  return (p[a][0] + p[b][0]) / 2;
}

/* ------------------------------------------------------------------ */
/* A wave that repeats                                                 */
/* ------------------------------------------------------------------ */

export type Cycle = {
  /** How long one cycle takes, in the time axis's unit. */
  period: number;
  /** One whole cycle inside the plot, from turn to the same kind of turn. */
  from: number;
  to: number;
  kind: 'peak' | 'trough';
  /** Half the drop from peak to trough: how far the wave swings either side of its middle. */
  swing: number;
  middle: number;
};

/**
 * Whether the line repeats, and how. Three turns of one kind, their gaps
 * within a fifth of each other, is a wave. Two turns of one kind are a wave
 * only when the stretch between them looks like one: the two at the same
 * height, the other kind of turn near halfway, and the line not lying flat
 * there (a sine sits that close to its low point about a fifth of the
 * time). That keeps one heartbeat's two atrial bumps, of different heights,
 * and a receptor that fires at a press and again at its release, flat in
 * between, from being read as a rhythm. A line that turns once (an action
 * potential, a dose response) has no cycle, and that is the honest answer.
 * The cycle given is one the plot shows whole, so a reading aid never points
 * past the plot's edge.
 */
export function cycleOf(p: Pt[]): Cycle | null {
  const t = turns(p);
  const peaks = t.filter((x) => x.kind === 'peak');
  const troughs = t.filter((x) => x.kind === 'trough');
  const gaps = (xs: Turn[]) => xs.slice(1).map((x, i) => x.at - xs[i].at);
  const steady = (g: number[]) => g.length > 0 && g.every((x) => Math.abs(x - g[0]) <= 0.2 * Math.max(...g));
  const vs = p.map((q) => q[1]);
  const range = Math.max(...vs) - Math.min(...vs);
  // One gap only: does the stretch between the two turns look like one swing of a wave?
  const oneSwing = (xs: Turn[], others: Turn[]) => {
    const [a, b] = xs;
    if (range <= 0 || Math.abs(a.v - b.v) > 0.15 * range) return false;
    const mid = others.find((o) => o.at > a.at && o.at < b.at);
    if (!mid || Math.abs(mid.at - (a.at + b.at) / 2) > 0.2 * (b.at - a.at)) return false;
    const N = 40;
    let near = 0;
    for (let k = 0; k <= N; k++) if (Math.abs(smoothAt(p, a.at + ((b.at - a.at) * k) / N) - mid.v) <= 0.1 * range) near++;
    return near / (N + 1) <= 0.35;
  };
  const wave = (xs: Turn[], others: Turn[]) => {
    const g = gaps(xs);
    return steady(g) && (g.length >= 2 || oneSwing(xs, others));
  };
  const pick = [
    { kind: 'peak' as const, xs: peaks, g: gaps(peaks), ok: wave(peaks, troughs) },
    { kind: 'trough' as const, xs: troughs, g: gaps(troughs), ok: wave(troughs, peaks) },
  ].filter((c) => c.ok);
  if (!pick.length) return null;
  // Every gap of both kinds, for the period: more gaps, a steadier reading.
  const all = pick.flatMap((c) => c.g);
  const period = all.reduce((s, x) => s + x, 0) / all.length;
  // A wave read from both kinds of turn must agree on its period.
  if (pick.length === 2 && Math.abs(pick[0].g[0] - pick[1].g[0]) > 0.25 * period) return null;
  const c = pick[0];
  const hi = peaks.length ? peaks.reduce((s, x) => s + x.v, 0) / peaks.length : Math.max(...p.map((q) => q[1]));
  const lo = troughs.length ? troughs.reduce((s, x) => s + x.v, 0) / troughs.length : Math.min(...p.map((q) => q[1]));
  return { period, from: c.xs[0].at, to: c.xs[1].at, kind: c.kind, swing: (hi - lo) / 2, middle: (hi + lo) / 2 };
}

/* ------------------------------------------------------------------ */
/* What the words say against what the plot shows                      */
/* ------------------------------------------------------------------ */

/** Words that put a number on how long a cycle takes. */
const PERIOD_WORDS = /\b(period|orbit\w*|cycle|repeat\w*|every|once\s+each|rotation)\b/i;
/** Words that say a sentence is about the line drawn, not some other body's cycle (Mercury's 88 days). */
const LINE_WORDS = /\b(curve|line|graph|plot|wave|pattern|trace|signal)s?\b/i;

const UNIT_WORDS: Record<string, string[]> = {
  ms: ['ms', 'msec', 'millisecond', 'milliseconds'],
  s: ['s', 'sec', 'secs', 'second', 'seconds'],
  min: ['min', 'mins', 'minute', 'minutes'],
  h: ['h', 'hr', 'hrs', 'hour', 'hours'],
  d: ['d', 'day', 'days'],
  yr: ['y', 'yr', 'yrs', 'year', 'years'],
};

/** The time axis's unit as one of ours, or null when it is not one. */
function unitOf(text: string): string | null {
  const w = text.trim().toLowerCase().replace(/[()[\].]/g, '');
  for (const [u, names] of Object.entries(UNIT_WORDS)) if (names.includes(w)) return u;
  return null;
}

export type ReadingProblem =
  | { kind: 'period'; said: number; read: number }
  | { kind: 'unseen'; said: number; shown: number }
  | { kind: 'outside'; said: number }
  | { kind: 'one-turn'; turn: 'peak' | 'trough'; other: Cycle | null };

const PEAK = /\b(peak|crest|top|maximum|high point)s?\b/i;
const TROUGH = /\b(trough|dip|low point|minimum|bottom)s?\b/i;
/** Sentence ends, but not the point in a number like 3.7. */
const SENTENCE = /(?<!\d)\.|\.(?!\d)|[;\n]/;
const NEXT = /\b(next|another|following|second)\b/i;

/** A label's words that can name it: four letters or more, cut to their first five, parentheses dropped. */
export const stems = (t: string) => (t.toLowerCase().replace(/\([^)]*\)/g, ' ').match(/[a-z]{4,}/g) ?? []).map((w) => w.slice(0, 5));

/**
 * The sentences of a figure's words that speak about one trace. On a plot
 * of one trace, every sentence. On a plot of several, each sentence goes to
 * the trace whose label shares the most of its words ("atrial pressure"
 * goes to "Left atrial pressure", not "Aortic pressure"), to all on a tie,
 * and to none when it names none, since it cannot be told which line it
 * measures (a heartbeat's caption about the atrial bumps is not a claim
 * about the ventricle's pressure).
 */
export function wordsAbout(text: string, label: string, labels: string[]): string {
  if (labels.length <= 1) return text;
  const named = labels.map((l) => new Set(stems(l)));
  const mine = labels.indexOf(label);
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .filter((sentence) => {
      const said = new Set(stems(sentence));
      const scores = named.map((ws) => [...ws].filter((w) => said.has(w)).length);
      const top = Math.max(...scores);
      return top > 0 && scores[mine] === top;
    })
    .join(' ');
}

/**
 * How long the words say the drawn line takes to repeat, in the time axis's
 * unit: a number with that unit, in a clause that speaks of a cycle and of
 * the line itself ("the time for the curve to repeat is about 4.2 days").
 * Null when they say none. A line its words call a repeating wave is one,
 * even when the plot shows less than a whole cycle of it.
 */
export function statedPeriod(text: string, timeUnit: string): number | null {
  const unit = unitOf(timeUnit);
  if (!text || !unit) return null;
  const names = UNIT_WORDS[unit].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  for (const clause of text.split(SENTENCE)) {
    if (!PERIOD_WORDS.test(clause) || !LINE_WORDS.test(clause)) continue;
    const m = clause.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*-?\\s*(?:${names})\\b`, 'i'));
    if (m && Number(m[1]) > 0) return Number(m[1]);
  }
  return null;
}

/**
 * Where the figure's own words and its plot disagree:
 *
 * - **period**: a sentence puts a number on how long a cycle takes, in the
 *   time axis's unit, and the plot's own turns repeat at a time more than a
 *   fifth away from it.
 * - **outside**: a sentence points at a moment ("day 7.7", "at 12 ms") the
 *   plot's time axis does not reach, so the student is sent to look at
 *   something that is not drawn.
 *
 * - **unseen**: the words say the line repeats every so long (see
 *   `statedPeriod`), and the plot is shorter than that, so it cannot show
 *   one whole cycle: the student is sent to read a repeat that is not drawn.
 *
 * - **one-turn**: a sentence measures from one peak to the next (or one
 *   trough to the next) on a plot that shows only one, so the student is
 *   told to read a gap the figure cannot show them. The whole cycle the
 *   plot does show, if any, comes with it (51 Pegasi: one peak drawn, but
 *   two troughs, a whole cycle apart).
 *
 * Only a number with the axis's own unit beside it is read, so a sentence
 * about Mercury's 88 days, on a plot in days that reaches 6.5, is not
 * mistaken for the plot's: that one has no period word on the same clause
 * as a turn of this plot, and is under the 'outside' rule only when it says
 * "day 88", a moment, not "88 days", a length.
 */
export function readingProblems(text: string, time: { from: number; to: number; unit: string }, cycle: Cycle | null, seen: Turn[] = []): ReadingProblem[] {
  if (!text) return [];
  const out: ReadingProblem[] = [];
  for (const clause of text.split(SENTENCE)) {
    if (!NEXT.test(clause)) continue;
    for (const [turn, words] of [['peak', PEAK], ['trough', TROUGH]] as const) {
      if (words.test(clause) && seen.length && seen.filter((x) => x.kind === turn).length < 2) {
        out.push({ kind: 'one-turn', turn, other: cycle });
        break;
      }
    }
  }
  const unit = unitOf(time.unit);
  if (!unit) return out;
  const names = UNIT_WORDS[unit].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  // A length: "about 4 days", "4.2-day". Read only in a clause that talks about a cycle.
  if (cycle) {
    for (const clause of text.split(SENTENCE)) {
      if (!PERIOD_WORDS.test(clause)) continue;
      const m = clause.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*-?\\s*(?:${names})\\b`, 'i'));
      if (!m) continue;
      const said = Number(m[1]);
      if (said > 0 && Math.abs(said - cycle.period) > 0.2 * cycle.period) out.push({ kind: 'period', said, read: cycle.period });
    }
  }
  if (!cycle) {
    const said = statedPeriod(text, time.unit);
    const shown = time.to - time.from;
    if (said != null && said > shown * 1.02) out.push({ kind: 'unseen', said, shown });
  }
  // A moment: "day 7.7", "at 12 ms". The unit before the number, or "at/near" before it.
  // Not "by": "falls by 100 ms" is an amount, and "by 12 ms" reads both ways.
  const moment = new RegExp(`\\b(?:${names})\\s+(\\d+(?:\\.\\d+)?)\\b|\\b(?:at|near)\\s+(\\d+(?:\\.\\d+)?)\\s*(?:${names})\\b`, 'gi');
  const span = time.to - time.from;
  for (const m of text.matchAll(moment)) {
    const said = Number(m[1] ?? m[2]);
    if (said < time.from - 0.02 * span || said > time.to + 0.02 * span) out.push({ kind: 'outside', said });
  }
  return out;
}
