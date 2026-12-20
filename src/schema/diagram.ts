import { z } from 'zod';
import { normalizeModel, normalizeProcess, type ModelDiagram, type ProcessDiagram } from './figureKinds';

export type { ModelDiagram, ModelInput, ModelPlot, ProcessDiagram } from './figureKinds';
import { normalizeMechanism, type MechanismDiagram } from '@/lib/figures/mechanism';
export type { MechanismDiagram } from '@/lib/figures/mechanism';
import { normalizeResults, type ResultsDiagram } from '@/lib/figures/results';
import { normalizeScene, type SceneDiagram } from '@/lib/figures/scene';
export type { ResultsDiagram } from '@/lib/figures/results';

/**
 * A diagram the generator describes and the app draws (docs/proposals/diagrams.md).
 *
 * Why not SVG: a language model placing every coordinate blind is the worst
 * way to draw. Labels collided, arrows missed their boxes, and no two
 * diagrams looked alike. Described as parts and links instead, the app lays
 * it out in its own type and both themes, at phone width, and because it
 * knows what each part is it can step through it, show a part's note, and
 * play out a "what if" the lecture teaches (a part damaged, a link cut).
 *
 * Read leniently, like the rest of a course: anything malformed is dropped,
 * and a diagram left with too little to draw becomes `undefined`, so the
 * figure falls back to its `svg` or its `where`.
 */

const text = (max: number) =>
  z.preprocess((v) => (typeof v === 'number' ? String(v) : v), z.string().trim().min(1).transform((s) => s.slice(0, max)));

const optText = (max: number) => z.preprocess((v) => (typeof v === 'string' && v.trim() ? v : undefined), text(max).optional()).catch(undefined);

const idText = z.preprocess((v) => (typeof v === 'number' ? String(v) : v), z.string().trim().min(1).max(80));

const PartSchema = z.looseObject({
  id: idText,
  label: text(80),
  /** What this part is or does, shown when it is tapped or reached in a step-through. */
  note: optText(300),
  /** The lecture's name for this quantity or thing, the same in every figure that shows it ("stroke volume"), so the app can join figures. */
  term: optText(60),
});

const LinkSchema = z.looseObject({
  /** Optional: a link is otherwise named `from>to`, which is what a what-if's `breaks` uses. */
  id: idText.optional().catch(undefined),
  from: idText,
  to: idText,
  label: optText(60),
  /** `blocks` is drawn with a bar for an end, as inhibition is drawn in every textbook. */
  kind: z.enum(['leads', 'blocks']).optional().catch(undefined),
  /** Which way the second part moves when the first one rises, as the slides state it. */
  effect: z.enum(['raises', 'lowers']).optional().catch(undefined),
  /** The pathway crosses the midline on this link, as the slides say: the app draws it on both sides (lib/figures/sides). */
  crosses: z.boolean().optional().catch(undefined),
});

const WhatIfSchema = z.looseObject({
  /** The question as the student taps it: "What if Broca's area is damaged?" */
  ask: text(120),
  /** A name for the case, where the lecture has one: "Broca's aphasia". */
  name: optText(60),
  /** Part ids, or link ids (`from>to`), that fail. */
  breaks: z.array(idText).catch([]),
  /** Parts that stop working as a result; computed from the links when absent. */
  affects: z.array(idText).optional().catch(undefined),
  /** What follows, as the lecture says it. */
  then: text(400),
});

const ColumnSchema = z.looseObject({ id: idText.optional().catch(undefined), label: text(60) });
const RowSchema = z.looseObject({
  label: text(60),
  values: z.array(z.preprocess((v) => (v == null ? '' : String(v)), z.string().max(240))).catch([]),
  why: z.string().optional().catch(undefined),
});

const lenientArray = <T extends z.ZodType>(schema: T, max: number) =>
  z.preprocess(
    (v) => (Array.isArray(v) ? v.filter((x) => schema.safeParse(x).success).slice(0, max) : []),
    z.array(schema),
  );

const RawDiagramSchema = z.looseObject({
  kind: z.enum(['flow', 'cycle', 'compare']),
  parts: lenientArray(PartSchema, 16).optional(),
  links: lenientArray(LinkSchema, 30).optional(),
  what_ifs: lenientArray(WhatIfSchema, 6).optional(),
  // Two to four things; up to eight when they run in an order the table names (its axis), like the vessels from the heart.
  columns: lenientArray(ColumnSchema, 8).optional(),
  rows: lenientArray(RowSchema, 12).optional(),
});

export type DiagramPart = {
  id: string;
  label: string;
  note?: string;
  term?: string;
  /** Never in a file: the side of the body the app drew this copy of the part on (lib/figures/sides). */
  side?: 'left' | 'right';
};
export type DiagramLink = {
  id: string;
  from: string;
  to: string;
  label?: string;
  kind: 'leads' | 'blocks';
  effect?: 'raises' | 'lowers';
  /** The pathway crosses the midline here (lib/figures/sides). */
  crosses?: boolean;
  /**
   * Never in a file: set by the app when it joins pathways that share parts
   * (lib/figures/pathways). The starts whose signal this link carries, so two
   * pathways running through the same structure stay two pathways.
   */
  via?: string[];
};
export type DiagramWhatIf = { ask: string; name?: string; breaks: string[]; affects?: string[]; then: string };

export type FlowDiagram = { kind: 'flow' | 'cycle'; parts: DiagramPart[]; links: DiagramLink[]; what_ifs: DiagramWhatIf[] };
export type CompareDiagram = {
  kind: 'compare';
  columns: { id: string; label: string }[];
  /**
   * `why`, on the rows the slides stress only: why the things differ on that
   * row, the link a teacher would draw (docs/proposals/fill-tables.md). Those
   * rows, and only those, are the ones the student fills back in
   * (lib/figures/modes); a row without one is read, never asked.
   */
  rows: { label: string; values: string[]; why?: string }[];
  /**
   * What the other rows are read against (docs/proposals/figure-foundation.md): a row's label
   * ("Diameter"), or what the columns are already in order of, least first ("Distance from the Sun").
   * Only with it does the app look for a pattern (lib/figures/amounts), so it never claims one the lecture didn't draw.
   */
  axis?: string;
};
/**
 * A distribution with an area shaded under it, whose cutoffs the student
 * drags: the picture behind every z and t table question. Cutoffs are in the
 * variable's own units (x when a mean and SD are given, else z or t).
 */
export type CurveDiagram = {
  kind: 'curve';
  dist: 'normal' | 't';
  mean: number;
  sd: number;
  /** Degrees of freedom, for t. */
  df: number;
  shade: 'left' | 'right' | 'between' | 'outside';
  /** One cutoff for left and right, two (low, high) for between and outside. */
  at: [number, number];
  /** Between or outside, kept the same distance either side of the mean (±zα/2). */
  symmetric: boolean;
  /** The variable's letter: Z, T or X. */
  variable: string;
  /** Draw the standard normal too, dashed, to set a t curve against it. */
  compare_z: boolean;
  /** Let the student switch which area is shaded (a p-value's side follows H₁). */
  choose_side: boolean;
};
/**
 * A hand-built interactive figure in the gallery's spec format
 * (lib/figures/gallery): break a part, push a variable round a loop, scrub a
 * process, slide a model, narrow down, step a cycle. Written by hand for one
 * student's files, not by the generator, so its spec is passed through as
 * written and drawn by the gallery's own engine; only its kind is checked.
 */
export type InteractiveDiagram = { kind: 'interactive'; spec: Record<string, unknown> & { kind: InteractiveKind } };
const INTERACTIVE_KINDS = ['system', 'loop', 'model', 'simulate', 'process', 'cycle', 'narrow', 'linked', 'mechanism', 'spectrum', 'trace'] as const;
export type InteractiveKind = (typeof INTERACTIVE_KINDS)[number];

export type Diagram = FlowDiagram | CompareDiagram | CurveDiagram | ModelDiagram | ProcessDiagram | MechanismDiagram | ResultsDiagram | InteractiveDiagram | SceneDiagram;

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);

function normalizeCurve(d: Record<string, unknown>): CurveDiagram | undefined {
  const dist = d.dist === 't' ? 't' : d.dist === 'normal' || d.dist == null ? 'normal' : undefined;
  if (!dist) return undefined;
  const shade = (['left', 'right', 'between', 'outside'] as const).find((s) => s === d.shade) ?? 'right';
  const df = Math.round(Math.min(1000, Math.max(1, num(d.df) ?? 10)));
  const mean = dist === 'normal' ? (num(d.mean) ?? 0) : 0;
  const sdRaw = dist === 'normal' ? (num(d.sd) ?? 1) : 1;
  const sd = sdRaw > 0 ? sdRaw : 1;
  const raw = Array.isArray(d.at) ? d.at.map(num).filter((v): v is number => v != null) : num(d.at) != null ? [num(d.at)!] : [];
  const clamp = (v: number) => Math.min(mean + 4 * sd, Math.max(mean - 4 * sd, v));
  const two = shade === 'between' || shade === 'outside';
  const symmetric = two && (d.symmetric === true || raw.length < 2);
  let at: [number, number];
  if (two) {
    const hi = raw.length >= 2 ? Math.max(raw[0], raw[1]) : raw.length === 1 ? mean + Math.abs(raw[0] - mean) : mean + 1.96 * sd;
    const lo = raw.length >= 2 ? Math.min(raw[0], raw[1]) : mean - (hi - mean);
    at = [clamp(lo), clamp(hi)];
  } else {
    const v = clamp(raw[0] ?? (shade === 'right' ? mean + 1.645 * sd : mean - 1.645 * sd));
    at = [v, v];
  }
  const variable = typeof d.variable === 'string' && d.variable.trim() ? d.variable.trim().slice(0, 3) : dist === 't' ? 'T' : mean === 0 && sd === 1 ? 'Z' : 'X';
  return { kind: 'curve', dist, mean, sd, df, shade, at, symmetric, variable, compare_z: dist === 't' && d.compare_z === true, choose_side: d.choose_side === true };
}

function normalizeInteractive(d: Record<string, unknown>): InteractiveDiagram | undefined {
  const spec = d.spec;
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return undefined;
  const k = (spec as { kind?: unknown }).kind;
  if (!(INTERACTIVE_KINDS as readonly unknown[]).includes(k)) return undefined;
  return { kind: 'interactive', spec: spec as InteractiveDiagram['spec'] };
}

/** Turns what the generator wrote into something the app can draw, or `undefined`. */
export function normalizeDiagram(raw: unknown): Diagram | undefined {
  const kind = raw && typeof raw === 'object' ? (raw as { kind?: unknown }).kind : undefined;
  if (kind === 'curve') return normalizeCurve(raw as Record<string, unknown>);
  if (kind === 'model') return normalizeModel(raw as Record<string, unknown>);
  if (kind === 'process') return normalizeProcess(raw as Record<string, unknown>);
  if (kind === 'mechanism') return normalizeMechanism(raw as Record<string, unknown>);
  if (kind === 'results') return normalizeResults(raw as Record<string, unknown>);
  if (kind === 'interactive') return normalizeInteractive(raw as Record<string, unknown>);
  if (kind === 'scene') return normalizeScene(raw as Record<string, unknown>);
  const parsed = RawDiagramSchema.safeParse(raw);
  if (!parsed.success) return undefined;
  const d = parsed.data;

  if (d.kind === 'compare') {
    const axis = typeof d.axis === 'string' && d.axis.trim() ? d.axis.trim().slice(0, 80) : undefined;
    const columns = (d.columns ?? []).slice(0, axis ? 8 : 4).map((c, i) => ({ id: c.id ?? `c${i}`, label: c.label }));
    if (columns.length < 2) return undefined;
    const rows = (d.rows ?? [])
      .map((r) => {
        const why = typeof r.why === 'string' ? r.why.trim().slice(0, 300) : '';
        return { label: r.label, values: columns.map((_, i) => (r.values[i] ?? '').trim()), ...(why ? { why } : {}) };
      })
      .filter((r) => r.values.some(Boolean));
    if (rows.length === 0) return undefined;
    return { kind: 'compare', columns, rows, ...(axis ? { axis } : {}) };
  }

  // Parts: unique ids, first one wins.
  const seen = new Set<string>();
  const parts: DiagramPart[] = [];
  for (const p of d.parts ?? []) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    parts.push({ id: p.id, label: p.label, ...(p.note ? { note: p.note } : {}), ...(p.term ? { term: p.term.trim().toLowerCase() } : {}) });
  }
  if (parts.length < 2) return undefined;

  let links: DiagramLink[];
  if (d.kind === 'cycle') {
    // A cycle's order is its parts' order; written links only lend labels and kinds.
    const written = new Map((d.links ?? []).map((l) => [`${l.from}>${l.to}`, l]));
    links = parts.map((p, i) => {
      const next = parts[(i + 1) % parts.length];
      const w = written.get(`${p.id}>${next.id}`);
      return { id: w?.id ?? `${p.id}>${next.id}`, from: p.id, to: next.id, ...(w?.label ? { label: w.label } : {}), kind: w?.kind ?? 'leads', ...(w?.effect ? { effect: w.effect } : {}) };
    });
  } else {
    const linkIds = new Set<string>();
    links = [];
    for (const l of d.links ?? []) {
      if (!seen.has(l.from) || !seen.has(l.to) || l.from === l.to) continue;
      const id = l.id ?? `${l.from}>${l.to}`;
      if (linkIds.has(id)) continue;
      linkIds.add(id);
      links.push({ id, from: l.from, to: l.to, ...(l.label ? { label: l.label } : {}), kind: l.kind ?? 'leads', ...(l.effect ? { effect: l.effect } : {}), ...(l.crosses === true ? { crosses: true } : {}) });
    }
  }

  const known = new Set([...parts.map((p) => p.id), ...links.map((l) => l.id)]);
  const what_ifs: DiagramWhatIf[] = [];
  for (const w of d.what_ifs ?? []) {
    const breaks = w.breaks.filter((id) => known.has(id));
    if (breaks.length === 0) continue;
    const affects = w.affects?.filter((id) => seen.has(id));
    what_ifs.push({ ask: w.ask, ...(w.name ? { name: w.name } : {}), breaks, ...(affects ? { affects } : {}), then: w.then });
  }

  return { kind: d.kind, parts, links, what_ifs };
}

/**
 * The schema field. Kept as written: the app stores the file as the AI
 * wrote it (parseCourse returns the caller's object), so a diagram is read
 * with `normalizeDiagram` where it is drawn, and a bad one never fails the
 * lecture.
 */
export const DiagramField = z.unknown().optional();
