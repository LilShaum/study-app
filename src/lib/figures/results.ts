/**
 * A study's results: one measure across conditions, for one or more groups,
 * read off the slide's bar or line chart (see docs/proposals/figure-modes.md).
 *
 * In a lecture built on experiments (psychology, biology, medicine,
 * economics, education) the most common figure is a results plot, and its
 * lesson is a pattern: this group differs from that one in this condition
 * and not in that one (a dissociation, an interaction), and what that
 * pattern shows. Before this kind such a figure could only be "see slide 14",
 * so a student who missed the class never met the result at all.
 *
 * Values are the slide's, read from its chart, so usually approximate; the
 * pattern and what it means are what the student is asked about, never a
 * bar's exact height. Read leniently: anything malformed is dropped, and a
 * chart left with nothing to draw is `undefined`, so the figure falls back
 * to its `where`.
 */

export type ResultsSeries = { label: string; values: (number | null)[] };
export type ResultsAccount = { label: string; fits: boolean; because?: string };
export type ResultsDiagram = {
  kind: 'results';
  measure: string;
  unit?: string;
  /** What a higher value means, when it is not obvious ("slower", "more errors"). */
  higher?: string;
  conditions: string[];
  series: ResultsSeries[];
  /** Conditions are ordered (days, ages, periods): drawn as lines, not bars. */
  line: boolean;
  /** The slide printed the numbers: shown as they are, not "about". */
  exact: boolean;
  /** Who was tested and how, in a sentence: the groups, conditions and the key manipulation. */
  method?: string;
  finding?: string;
  means?: string;
  /** The models or hypotheses the lecture weighs against this result. */
  accounts: ResultsAccount[];
  predict?: {
    question: string;
    options: string[];
    answer: string;
    why?: string;
  };
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : undefined);
const num = (v: unknown) => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};

const RESULTS_MAX_CONDITIONS = 8;
const RESULTS_MAX_SERIES = 4;

export function normalizeResults(d: Record<string, unknown>): ResultsDiagram | undefined {
  const m = d.measure;
  const measure = str(typeof m === 'object' ? obj(m).label : m, 60);
  if (!measure) return undefined;
  const conditions = arr(d.conditions)
    .map((c) => str(typeof c === 'object' ? obj(c).label : c, 40))
    .filter((c): c is string => !!c)
    .slice(0, RESULTS_MAX_CONDITIONS);
  if (conditions.length === 0) return undefined;

  const series: ResultsSeries[] = [];
  for (const raw of arr(d.series).slice(0, RESULTS_MAX_SERIES)) {
    const r = obj(raw);
    const values = conditions.map((_, i) => num(arr(r.values)[i]) ?? null);
    if (values.every((v) => v == null)) continue;
    series.push({
      label: str(r.label, 40) ?? (series.length === 0 ? measure : `Group ${series.length + 1}`),
      values,
    });
  }
  if (series.length === 0) return undefined;
  // One bar alone shows no pattern.
  if (conditions.length * series.length < 2) return undefined;

  const accounts: ResultsAccount[] = [];
  for (const raw of arr(d.accounts).slice(0, 4)) {
    const r = obj(raw);
    const label = str(r.label, 60);
    if (!label || typeof r.fits !== 'boolean' || accounts.some((a) => a.label === label)) continue;
    const because = str(r.because, 300);
    accounts.push({ label, fits: r.fits, ...(because ? { because } : {}) });
  }

  let predict: ResultsDiagram['predict'];
  const p = obj(d.predict);
  const question = str(p.question, 200);
  const options = [
    ...new Set(
      arr(p.options)
        .map((o) => str(o, 160))
        .filter((o): o is string => !!o),
    ),
  ].slice(0, 4);
  // The right option, written out; an index into the options is read too (a real lecture wrote 0, 2026-12-06).
  const answer = typeof p.answer === 'number' && Number.isInteger(p.answer) ? options[p.answer] : str(p.answer, 160);
  if (question && answer) {
    const all = options.includes(answer) ? options : [answer, ...options].slice(0, 4);
    if (all.length >= 2) {
      const why = str(p.why, 300);
      predict = { question, options: all, answer, ...(why ? { why } : {}) };
    }
  }

  const unit = str(obj(m).unit ?? d.unit, 16);
  const higher = str(obj(m).higher ?? d.higher, 40);
  const finding = str(d.finding, 300);
  const means = str(d.means, 300);
  const method = str(d.method, 300);
  return {
    kind: 'results',
    measure,
    ...(unit ? { unit } : {}),
    ...(higher ? { higher } : {}),
    conditions,
    series,
    line: d.line === true && conditions.length >= 2,
    exact: d.exact === true,
    ...(method ? { method } : {}),
    ...(finding ? { finding } : {}),
    ...(means ? { means } : {}),
    accounts,
    ...(predict ? { predict } : {}),
  };
}

/** The value axis: from zero (or below, for negative data) to a round top above the largest value. */
export function resultsScale(d: ResultsDiagram): {
  min: number;
  max: number;
  ticks: number[];
} {
  const vals = d.series.flatMap((s) => s.values).filter((v): v is number => v != null);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const span = hi - lo || 1;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw) ?? 10 * mag;
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step || step;
  const ticks: number[] = [];
  for (let t = min; t <= max + step / 2; t += step) ticks.push(Math.round(t * 1e6) / 1e6);
  return { min, max, ticks };
}

/** The one account the result supports, when the lecture weighs it against others that it does not. */
export function supportedAccount(d: ResultsDiagram): ResultsAccount | undefined {
  const fit = d.accounts.filter((a) => a.fits);
  return fit.length === 1 && d.accounts.length >= 2 ? fit[0] : undefined;
}
