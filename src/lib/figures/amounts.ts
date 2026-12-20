import type { CompareDiagram } from '@/schema/diagram';

/**
 * Amounts inside a figure (docs/proposals/figure-foundation.md): a table
 * cell that reads as a number or a range with its unit ("13–20 µm",
 * "737 K", "0.39 to 1.52 AU") is a fact the app can reason about, not only
 * text to show. Read here, so old files that already wrote numbers this way
 * work without being made again, and a row that does not read cleanly stays
 * a row of words.
 *
 * Everything below uses only what the figure states. A pattern is looked
 * for only against the table's `axis`, the thing the generator said the
 * other rows are read against, never because a few numbers happen to line
 * up, so the app never claims a relationship the lecture did not draw.
 */

export type Amount = { lo: number; hi: number; unit: string; note?: string; approx?: boolean };

const SUPER: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
const NUM = String.raw`[-−]?\d+(?:,\d{3})*(?:\.\d+)?(?:\s*[×x]\s*10\^?\s*[-−]?\d+|e[-+]?\d+)?`;
const AMOUNT = new RegExp(String.raw`^(?:~|≈|about\s+|around\s+|roughly\s+)?(${NUM})(?:\s*(?:–|—|-|to)\s*(${NUM}))?\s*(.*)$`, 'i');

function toNumber(s: string): number {
  const t = s.replace(/−/g, '-').replace(/,/g, '').replace(/\s+/g, '');
  const sci = t.match(/^(-?[\d.]+)[×x]10\^?(-?\d+)$/i);
  return sci ? Number(sci[1]) * 10 ** Number(sci[2]) : Number(t);
}

/** A cell read as an amount, or null when it is words. */
export function parseAmount(cell: string): Amount | null {
  let s = cell.trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => '^' + [...m].map((c) => SUPER[c]).join(''));
  if (!s) return null;
  // A note in brackets at the end ("650 K (100 K at night)") is kept, not read.
  let note: string | undefined;
  const bracket = s.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  if (bracket && bracket[1]) {
    s = bracket[1];
    note = bracket[2].trim();
  }
  const m = s.match(AMOUNT);
  if (!m) return null;
  const a = toNumber(m[1]);
  const b = m[2] != null ? toNumber(m[2]) : a;
  const unit = m[3].trim();
  // A unit is a short tail of symbols or one or two words; anything longer is a sentence that starts with a number.
  if (!Number.isFinite(a) || !Number.isFinite(b) || unit.length > 14 || /[,.;:!?]$/.test(unit) || unit.split(/\s+/).length > 2) return null;
  return { lo: Math.min(a, b), hi: Math.max(a, b), unit, ...(note ? { note } : {}), ...(/^(~|≈|about|around|roughly)/i.test(cell.trim()) ? { approx: true } : {}) };
}

/** One value to stand for an amount: the middle of a range, on the scale it is drawn on. */
export const middle = (a: Amount, log: boolean) => (a.lo === a.hi ? a.lo : log && a.lo > 0 ? Math.sqrt(a.lo * a.hi) : (a.lo + a.hi) / 2);

export type AmountRow = { row: number; label: string; unit: string; values: Amount[]; /** Drawn on a log scale: the values span a hundredfold or more. */ log: boolean };

/** The rows of a table that are amounts in one unit, every cell filled. */
export function amountRows(d: CompareDiagram): AmountRow[] {
  const out: AmountRow[] = [];
  d.rows.forEach((r, row) => {
    const values = r.values.map(parseAmount);
    if (values.some((v) => !v)) return;
    const vs = values as Amount[];
    const unit = vs.find((v) => v.unit)?.unit ?? '';
    if (vs.some((v) => v.unit && v.unit !== unit)) return;
    const lo = Math.min(...vs.map((v) => v.lo));
    const hi = Math.max(...vs.map((v) => v.hi));
    out.push({ row, label: r.label, unit, values: vs, log: lo > 0 && hi / lo >= 100 });
  });
  return out;
}

/** The order the things go in by this amount, lowest first, or null when two are too close to call. */
export function rankOf(a: AmountRow): number[] | null {
  const mids = a.values.map((v) => middle(v, a.log));
  const order = mids.map((_, i) => i).sort((x, y) => mids[x] - mids[y]);
  for (let k = 1; k < order.length; k++) {
    const p = mids[order[k - 1]];
    const q = mids[order[k]];
    if (q - p <= Math.abs(p) * 0.05) return null;
  }
  return order;
}

/** What the other rows are read against: an amount row the axis names, or the order the columns already run in. */
export type Axis = { label: string; row?: AmountRow };

export function axisOf(d: CompareDiagram): Axis | null {
  const name = d.axis?.trim();
  if (!name) return null;
  const key = name.toLowerCase();
  const row = amountRows(d).find((a) => a.label.trim().toLowerCase() === key || a.label.trim().toLowerCase().startsWith(key));
  return row ? { label: row.label, row } : { label: name };
}

export type Law = { power: 1 | 2 | -1 | -2; per?: number };

export type Trend = {
  /** The amount read against the axis. */
  y: AmountRow;
  axis: Axis;
  dir: 'rises' | 'falls';
  /** The columns in the axis's order, first to last. */
  along: number[];
  /** The one thing out of line, when exactly one pair breaks the pattern: the later of the two. */
  odd?: { col: number; before: number };
  /** A clean power law, when both are amounts and every point sits within 6% of it. */
  law?: Law;
};

/** How each amount row goes along the axis, when it goes one way (with at most one thing out of line). */
export function trends(d: CompareDiagram): Trend[] {
  const axis = axisOf(d);
  if (!axis || d.columns.length < 3) return [];
  const xs = axis.row ? axis.row.values.map((v) => middle(v, axis.row!.log)) : d.columns.map((_, i) => i);
  const along = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
  if (along.some((c, k) => k > 0 && xs[c] === xs[along[k - 1]])) return [];
  const out: Trend[] = [];
  for (const y of amountRows(d)) {
    if (axis.row && y.row === axis.row.row) continue;
    const ys = y.values.map((v) => middle(v, y.log));
    // Pairs that go up along the axis against pairs that go down.
    let up = 0;
    let down = 0;
    const flat: [number, number][] = [];
    const ups: [number, number][] = [];
    const downs: [number, number][] = [];
    for (let i = 0; i < along.length; i++)
      for (let j = i + 1; j < along.length; j++) {
        const a = ys[along[i]];
        const b = ys[along[j]];
        if (b > a) {
          up++;
          ups.push([along[i], along[j]]);
        }
        else if (b < a) {
          down++;
          downs.push([along[i], along[j]]);
        }
        else flat.push([along[i], along[j]]);
      }
    if (flat.length || up === down) continue;
    const dir = up > down ? 'rises' : 'falls';
    const against = dir === 'rises' ? downs : ups;
    if (against.length > 1) continue;
    const t: Trend = { y, axis, dir, along };
    if (against.length === 1) t.odd = { col: against[0][1], before: against[0][0] };
    else if (axis.row && along.length >= 3) {
      const law = fitLaw(xs, ys);
      if (law) t.law = law;
    }
    out.push(t);
  }
  return out;
}

/** y = k·xᵖ for a whole power, when every point is within 6% of it. */
function fitLaw(xs: number[], ys: number[]): Law | null {
  if (xs.some((x) => x <= 0) || ys.some((y) => y <= 0)) return null;
  const lx = xs.map(Math.log10);
  const ly = ys.map(Math.log10);
  const mx = lx.reduce((s, v) => s + v, 0) / lx.length;
  const my = ly.reduce((s, v) => s + v, 0) / ly.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < lx.length; i++) {
    num += (lx[i] - mx) * (ly[i] - my);
    den += (lx[i] - mx) ** 2;
  }
  if (!den) return null;
  const slope = num / den;
  for (const p of [1, 2, -1, -2] as const) {
    if (Math.abs(slope - p) > 0.12) continue;
    // The power taken as whole, the fit must still hold point by point.
    const k = ly.map((v, i) => v - p * lx[i]);
    const mk = k.reduce((s, v) => s + v, 0) / k.length;
    if (k.every((v) => Math.abs(v - mk) <= Math.log10(1.06))) return { power: p, ...(p === 1 ? { per: 10 ** mk } : {}) };
  }
  return null;
}

/** A number as a person would write it: 3 significant figures at most, no trailing zeros. */
export function fmt(n: number): string {
  if (n === 0) return '0';
  const a = Math.abs(n);
  if (a >= 1e6 || a < 0.01) return n.toPrecision(2).replace('e+', '×10^').replace('e', '×10^');
  if (a >= 1000) return String(Math.round(n));
  return String(Number(n.toPrecision(3)));
}

/** An amount written back out, as the slide had it but tidied: "13–20 µm". */
export const showAmount = (a: Amount) => (a.lo === a.hi ? fmt(a.lo) : `${fmt(a.lo)}–${fmt(a.hi)}`) + (a.unit ? ` ${a.unit}` : '');

/** Nice tick marks for a scale from lo to hi. */
export function ticks(lo: number, hi: number, log: boolean): number[] {
  if (log) {
    const out: number[] = [];
    for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) out.push(10 ** e);
    return out;
  }
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  const top = Math.ceil(hi / step - 1e-9) * step;
  for (let v = Math.floor(lo / step) * step; v <= top + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

/** A label inside a sentence: the first letter lowered unless the word is a name or initials ("Diameter" → "diameter", "ATP" stays). */
export const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/**
 * Every amount row at once along the table's order (docs/proposals/figure-gaps.md §3):
 * the vessels from aorta to venae cavae, with pressure, area and speed stacked so
 * one column reads all three. Only where the lecture named what the columns are in
 * order of (an `axis`), there are three things or more, and two rows or more of
 * amounts besides the axis itself: a set of unlike things is not a line to read along.
 */
export function together(d: CompareDiagram): { along: number[]; rows: AmountRow[]; axis: Axis } | null {
  const axis = axisOf(d);
  if (!axis || d.columns.length < 3) return null;
  const rows = amountRows(d).filter((a) => a.row !== axis.row?.row);
  if (rows.length < 2) return null;
  const xs = axis.row ? axis.row.values.map((v) => middle(v, axis.row!.log)) : d.columns.map((_, i) => i);
  const along = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
  return { along, rows, axis };
}

/**
 * Where two amounts meet at their ends on the same thing: the greatest of one
 * where the other is least, or both greatest there. Said in words above the
 * view, because that meeting is what the student is meant to see ("total area
 * is greatest at the capillaries, where velocity is least"). Read from the
 * table's numbers only, and never said why: the why is the lecture's.
 */
export function meetings(d: CompareDiagram, rows: AmountRow[]): string[] {
  const ends = rows.map((r) => {
    const m = r.values.map((v) => middle(v, r.log));
    const hi = Math.max(...m);
    const lo = Math.min(...m);
    // An end counts only when it stands clear of the next value: a tie is no place to point.
    const clear = (x: number) => m.filter((v) => v === x).length === 1;
    return { r, top: clear(hi) ? m.indexOf(hi) : -1, bottom: clear(lo) ? m.indexOf(lo) : -1 };
  });
  const n = d.columns.length;
  // Opposite ends before both at the top, and a meeting partway along before one at the start or end of the list.
  const found: { text: string; rank: number }[] = [];
  for (let a = 0; a < ends.length; a++)
    for (let b = a + 1; b < ends.length; b++) {
      const A = ends[a];
      const B = ends[b];
      // The thing's name as the table writes it, first: no article to guess for a name ("Mercury").
      const say = (i: number, said: string, opposite: boolean) =>
        found.push({ text: `${d.columns[i].label}: ${said}.`, rank: (opposite ? 0 : 2) + (i > 0 && i < n - 1 ? 0 : 1) });
      if (A.top >= 0 && A.top === B.bottom) say(A.top, `${lower(A.r.label)} is greatest, ${lower(B.r.label)} least`, true);
      else if (B.top >= 0 && B.top === A.bottom) say(B.top, `${lower(B.r.label)} is greatest, ${lower(A.r.label)} least`, true);
      else if (A.top >= 0 && A.top === B.top) say(A.top, `${lower(A.r.label)} and ${lower(B.r.label)} are both greatest`, false);
    }
  return found
    .sort((x, y) => x.rank - y.rank)
    .slice(0, 2)
    .map((f) => f.text);
}

/** How many times another thing's amount this one is, when it is ten times or more either way: 625 times the aorta's. */
export function timesOf(row: AmountRow, i: number, base: number): number | null {
  const a = middle(row.values[i], row.log);
  const b = middle(row.values[base], row.log);
  if (i === base || a <= 0 || b <= 0) return null;
  const k = a / b;
  return k >= 10 || k <= 0.1 ? k : null;
}
