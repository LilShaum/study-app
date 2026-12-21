import { checkFormula, formulasIn } from '@/lib/figures/expr';

/**
 * The interactive figure kinds built on the maths language
 * (docs/proposals/interactive.md §7): a `model`, a relationship between
 * quantities the student moves, and a `process`, traces over one time axis
 * the student scrubs. Read leniently like the rest of a course: a part that
 * does not read (a formula naming an input that is not there, a trace with
 * one point) is dropped, and a figure left with nothing to show is
 * `undefined`, so the figure falls back to its `where`.
 */

const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined;
const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : undefined);
/** As much of an axis title as fits across the plot: at 40, "Membrane potential change (% of original)" lost its last bracket. */
const AXIS_WORDS = 50;

/**
 * A unit kept whole: one too long for its place loses its trailing note in
 * brackets ("mm Hg (relative to atmospheric)" is "mm Hg"), then whole words
 * from the end, never half a word or an open bracket. Cut at 16 characters,
 * it read "mm Hg (relative" on the axis and "(mm Hg (relative )" in a task
 * (Respiration, 2026-12-17).
 */
const unitStr = (v: unknown, max: number): string | undefined => {
  const s = str(v, 400);
  if (!s || s.length <= max) return s;
  const bare = s.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (bare && bare.length <= max) return bare;
  let cut = bare.slice(0, max + 1);
  cut = cut.includes(' ') ? cut.slice(0, cut.lastIndexOf(' ')) : cut.slice(0, max);
  if (cut.split('(').length > cut.split(')').length) cut = cut.slice(0, cut.lastIndexOf('('));
  return cut.replace(/[\s,;:(–-]+$/, '') || undefined;
};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
/** A formula: a number, or text the language reads. */
const formula = (v: unknown): string | number | undefined => num(v) ?? str(v, 400);
const NAME = /^[A-Za-z_][A-Za-z_0-9]{0,23}$/;
const RESERVED = new Set(['pi', 'e', 'sum']);

// ---------------------------------------------------------------- model

export type ModelSlider = { id: string; label: string; min: number; max: number; step: number; value: number; unit?: string; digits: number };
export type ModelChoice = { id: string; label: string; options: { label: string; value: number }[]; value: number };
export type ModelInput = ModelSlider | ModelChoice;
export type ModelSeries = { y: string | number; label?: string; dash: boolean; shade?: string; bars: boolean };
export type ModelMark = { x: string | number; y?: string | number; label?: string; when?: string; dash: boolean };
export type ModelPlot = {
  x: { name: string; from: string | number; to: string | number; label: string };
  y: { from?: string | number; to?: string | number; label?: string };
  series: ModelSeries[];
  marks: ModelMark[];
  lines: { y: string | number; label?: string }[];
};
export type ModelScale = { value: string | number; label?: string; log: boolean; min: number; bands: { up_to: number; label: string }[] };
export type ModelPredict = { question: string; options: string[]; answer: string; set: Record<string, number>; why?: string };
export type ModelDiagram = {
  kind: 'model';
  inputs: ModelInput[];
  define: { name: string; is: string | number }[];
  plot?: ModelPlot;
  scale?: ModelScale;
  readouts: { text: string; when?: string; big: boolean }[];
  /** What the slides say follows, shown when its condition holds; the first that holds wins. */
  outcomes: { when: string; text: string }[];
  /** "Keep this curve to compare": freeze one setting as a ghost and change the other. */
  compare: boolean;
  predict?: ModelPredict;
};

function readInput(raw: unknown): ModelInput | undefined {
  const r = obj(raw);
  const id = str(r.id, 24);
  const label = str(r.label, 60);
  if (!id || !NAME.test(id) || RESERVED.has(id) || !label) return undefined;
  const options = arr(r.options)
    .map((o) => ({ label: str(obj(o).label, 40), value: num(obj(o).value) }))
    .filter((o): o is { label: string; value: number } => !!o.label && o.value != null)
    .slice(0, 5);
  if (options.length >= 2) {
    const v = num(r.value);
    return { id, label, options, value: options.some((o) => o.value === v) ? v! : options[0].value };
  }
  const min = num(r.min);
  const max = num(r.max);
  if (min == null || max == null || !(max > min)) return undefined;
  const step = num(r.step);
  const s = step != null && step > 0 && step <= max - min ? step : (max - min) / 100;
  const value = Math.min(max, Math.max(min, num(r.value) ?? min));
  const digits = Math.min(4, Math.max(0, Math.round(num(r.digits) ?? (s >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(s) - 1e-9))))));
  const unit = unitStr(r.unit, 16);
  return { id, label, min, max, step: s, value, digits, ...(unit ? { unit } : {}) };
}

/** Whether every formula in a text's braces reads with these names. */
const textReads = (text: string, known: ReadonlySet<string>) => formulasIn(text).every((f) => checkFormula(f, known) === null);
const ok = (f: string | number | undefined, known: ReadonlySet<string>): f is string | number => f !== undefined && checkFormula(f, known) === null;

export function normalizeModel(d: Record<string, unknown>): ModelDiagram | undefined {
  const inputs: ModelInput[] = [];
  for (const raw of arr(d.inputs ?? d.params)) {
    const input = readInput(raw);
    if (input && !inputs.some((i) => i.id === input.id)) inputs.push(input);
    if (inputs.length === 6) break;
  }
  if (inputs.length === 0) return undefined;
  const known = new Set(inputs.map((i) => i.id));

  // Definitions, in order, each able to use the ones before it.
  const define: ModelDiagram['define'] = [];
  const defs = Array.isArray(d.define)
    ? arr(d.define).map((x) => [str(obj(x).name, 24), formula(obj(x).is)] as const)
    : Object.entries(obj(d.define ?? d.let)).map(([k, v]) => [k, formula(v)] as const);
  for (const [name, is] of defs.slice(0, 12)) {
    if (!name || !NAME.test(name) || RESERVED.has(name) || known.has(name) || !ok(is, known)) continue;
    define.push({ name, is });
    known.add(name);
  }

  let plot: ModelPlot | undefined;
  const p = obj(d.plot);
  const px = obj(p.x);
  const xName = str(px.name ?? px.var, 24);
  if (xName && NAME.test(xName) && !known.has(xName) && !RESERVED.has(xName)) {
    const from = formula(px.from);
    const to = formula(px.to);
    const withX = new Set([...known, xName]);
    if (ok(from, known) && ok(to, known)) {
      const series: ModelSeries[] = [];
      for (const raw of arr(p.series).slice(0, 4)) {
        const r = obj(raw);
        const y = formula(r.y);
        const shade = str(r.shade, 400);
        const label = str(r.label, 40);
        if (!ok(y, withX) || (shade !== undefined && checkFormula(shade, withX) !== null)) continue;
        series.push({ y, dash: r.dash === true, bars: r.style === 'bars' || r.bars === true, ...(label ? { label } : {}), ...(shade ? { shade } : {}) });
      }
      if (series.length > 0) {
        const py = obj(p.y);
        const yFrom = formula(py.from);
        const yTo = formula(py.to);
        const marks = arr(p.marks)
          .map((m) => obj(m))
          .map((m) => ({ x: formula(m.x), y: formula(m.y), label: str(m.label, 60), when: str(m.when, 200), dash: m.dash === true }))
          .filter((m) => ok(m.x, known) && (m.y === undefined || ok(m.y, known)) && (m.when === undefined || ok(m.when, known)) && (!m.label || textReads(m.label, known)))
          .map(({ y, label, when, ...m }) => ({ ...m, x: m.x!, ...(y !== undefined ? { y } : {}), ...(label ? { label } : {}), ...(when ? { when } : {}) }))
          .slice(0, 8);
        const lines = arr(p.lines ?? p.hmarks)
          .map((m) => ({ y: formula(obj(m).y), label: str(obj(m).label, 60) }))
          .filter((m) => ok(m.y, known) && (!m.label || textReads(m.label, known)))
          .map(({ label, y }) => ({ y: y!, ...(label ? { label } : {}) }))
          .slice(0, 4);
        plot = {
          x: { name: xName, from, to, label: str(px.label, AXIS_WORDS) ?? xName },
          y: {
            ...(ok(yFrom, known) ? { from: yFrom } : {}),
            ...(ok(yTo, known) ? { to: yTo } : {}),
            ...(str(py.label, AXIS_WORDS) ? { label: str(py.label, AXIS_WORDS) } : {}),
          },
          series,
          marks,
          lines,
        };
      }
    }
  }

  let scale: ModelScale | undefined;
  const sc = obj(d.scale);
  const scValue = formula(sc.value);
  if (ok(scValue, known)) {
    const bands = arr(sc.bands)
      .map((b) => ({ up_to: num(obj(b).up_to ?? obj(b).max), label: str(obj(b).label, 30) }))
      .filter((b): b is { up_to: number; label: string } => b.up_to != null && !!b.label)
      .slice(0, 6);
    const min = num(sc.min) ?? 0;
    const rising = bands.every((b, i) => b.up_to > (i ? bands[i - 1].up_to : min));
    if (bands.length >= 2 && rising) scale = { value: scValue, log: sc.log === true && min > 0, min, bands, ...(str(sc.label, 40) ? { label: str(sc.label, 40) } : {}) };
  }

  const readouts = arr(d.readouts)
    .map((r) => (typeof r === 'string' ? { text: r } : obj(r)))
    .map((r) => ({ text: str(r.text, 160), when: str(r.when, 200), big: r.big === true }))
    .filter((r): r is { text: string; when: string | undefined; big: boolean } => !!r.text && textReads(r.text, known) && (r.when === undefined || ok(r.when, known)))
    .map(({ when, ...r }) => ({ ...r, ...(when ? { when } : {}) }))
    .slice(0, 6);

  const outcomes = arr(d.outcomes ?? d.states)
    .map((o) => ({ when: str(obj(o).when, 200), text: str(obj(o).text, 300) }))
    .filter((o): o is { when: string; text: string } => ok(o.when, known) && !!o.text && textReads(o.text, known))
    .slice(0, 8);

  let predict: ModelPredict | undefined;
  const pr = obj(d.predict);
  const question = str(pr.question, 200);
  const options = arr(pr.options).map((o) => str(o, 120)).filter((o): o is string => !!o).slice(0, 5);
  // The right option, written out; an index into the options is read too (a real lecture, 2026-12-06).
  const answer = typeof pr.answer === 'number' && Number.isInteger(pr.answer) ? options[pr.answer] : str(pr.answer, 120);
  const set: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(pr.set ?? (pr.param ? { [String(pr.param)]: pr.to } : {})))) {
    const input = inputs.find((i) => i.id === k);
    const n = num(v);
    if (input && n != null) set[k] = 'options' in input ? n : Math.min(input.max, Math.max(input.min, n));
  }
  if (question && answer && options.length >= 2 && options.includes(answer) && Object.keys(set).length > 0) {
    const why = str(pr.why, 300);
    predict = { question, options, answer, set, ...(why ? { why } : {}) };
  }

  if (!plot && !scale && readouts.length === 0 && outcomes.length === 0) return undefined;
  return {
    kind: 'model',
    inputs,
    define,
    ...(plot ? { plot } : {}),
    ...(scale ? { scale } : {}),
    readouts,
    outcomes,
    compare: d.compare === true && !!plot,
    ...(predict ? { predict } : {}),
  };
}

// ---------------------------------------------------------------- process

export type ProcessTrace = { id: string; label: string; unit?: string; min: number; max: number; points: [number, number][]; digits: number };
export type ProcessPhase = { name: string; short?: string; from: number; to: number; note?: string };
export type ProcessVariant = { id: string; label: string; note?: string; traces: Record<string, [number, number][]>; phases?: ProcessPhase[] };
export type ProcessDiagram = {
  kind: 'process';
  time: { from: number; to: number; unit: string; ticks: number[] };
  traces: ProcessTrace[];
  phases: ProcessPhase[];
  variants: ProcessVariant[];
  start: number;
};

function readPoints(v: unknown, from: number, to: number): [number, number][] | undefined {
  const pts = arr(v)
    .map((p) => (Array.isArray(p) ? [num(p[0]), num(p[1])] : [num(obj(p).t), num(obj(p).v)]))
    .filter((p): p is [number, number] => p[0] != null && p[1] != null && p[0] >= from && p[0] <= to)
    .sort((a, b) => a[0] - b[0])
    .slice(0, 200);
  return pts.length >= 2 ? pts : undefined;
}

function readPhases(v: unknown, from: number, to: number): ProcessPhase[] {
  const out: ProcessPhase[] = [];
  for (const raw of arr(v).slice(0, 12)) {
    const r = obj(raw);
    const name = str(r.name, 60);
    const a = num(r.from);
    const b = num(r.to);
    if (!name || a == null || b == null || !(b > a)) continue;
    const short = str(r.short, 16);
    const note = str(r.note, 300);
    out.push({ name, from: Math.max(from, a), to: Math.min(to, b), ...(short ? { short } : {}), ...(note ? { note } : {}) });
  }
  return out.sort((x, y) => x.from - y.from);
}

export function normalizeProcess(d: Record<string, unknown>): ProcessDiagram | undefined {
  const t = obj(d.time);
  const from = num(t.from);
  const to = num(t.to);
  if (from == null || to == null || !(to > from)) return undefined;
  const traces: ProcessTrace[] = [];
  for (const raw of arr(d.traces).slice(0, 4)) {
    const r = obj(raw);
    const id = str(r.id, 24) ?? `t${traces.length}`;
    const label = str(r.label, 40);
    const points = readPoints(r.points, from, to);
    if (!label || !points || traces.some((x) => x.id === id)) continue;
    const values = points.map((p) => p[1]);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    let min = num(r.min) ?? lo;
    let max = num(r.max) ?? hi;
    if (!(max > min)) [min, max] = [lo - 1, hi + 1];
    const unit = unitStr(r.unit, 16);
    traces.push({ id, label, min, max, points, digits: Math.min(3, Math.max(0, Math.round(num(r.digits) ?? 0))), ...(unit ? { unit } : {}) });
  }
  if (traces.length === 0) return undefined;
  const phases = readPhases(d.phases, from, to);
  const variants: ProcessVariant[] = [];
  for (const raw of arr(d.variants).slice(0, 4)) {
    const r = obj(raw);
    const id = str(r.id, 24) ?? `v${variants.length}`;
    const label = str(r.label, 40);
    if (!label || variants.some((v) => v.id === id)) continue;
    const vt: Record<string, [number, number][]> = {};
    for (const [k, pts] of Object.entries(obj(r.traces))) {
      const read = traces.some((x) => x.id === k) ? readPoints(pts, from, to) : undefined;
      if (read) vt[k] = read;
    }
    const vp = readPhases(r.phases, from, to);
    const note = str(r.note, 300);
    variants.push({ id, label, traces: vt, ...(vp.length ? { phases: vp } : {}), ...(note ? { note } : {}) });
  }
  const ticksRaw = arr(t.ticks).map(num).filter((x): x is number => x != null && x >= from && x <= to);
  const ticks = ticksRaw.length >= 2 ? ticksRaw.slice(0, 8) : [from, (from + to) / 2, to];
  const start = Math.min(to, Math.max(from, num(d.start) ?? from));
  // A variant list needs the unchanged case to switch back to.
  const withBase = variants.length > 0 && !variants.some((v) => Object.keys(v.traces).length === 0 && !v.phases) ? [{ id: 'base', label: str(d.base_label, 40) ?? 'Normal', traces: {} }, ...variants] : variants;
  return { kind: 'process', time: { from, to, unit: unitStr(t.unit, 12) ?? '', ticks }, traces, phases, variants: withBase.length >= 2 ? withBase : [], start };
}
