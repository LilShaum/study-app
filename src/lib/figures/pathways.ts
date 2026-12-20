import type { Course, GraphicItem } from '@/schema/course';
import { normalizeDiagram, type DiagramLink, type DiagramPart, type FlowDiagram } from '@/schema/diagram';
import { asDecisionTree } from '@/lib/lecture/diagram';
import { lower } from './amounts';
import { asDrawn } from './sides';
import { canTrace, causesChain, starts, traceCut, traceQuestion } from './trace';
import type { FigureMcq } from './questions';

/**
 * Pathways joined where they share parts (docs/proposals/figure-foundation.md §8).
 *
 * A lecture draws its pathways one at a time: touch up the dorsal column on
 * one slide, proprioception on the next, pain on a third. Each alone has one
 * start, so nothing can be cut that spares one signal and stops another, and
 * that comparison is the lesion question an exam asks ("a lesion of the
 * medial lemniscus: which sensations are lost?"). Real generation draws them
 * the same way under any prompt (2026-12-11), so the app joins them itself
 * instead of asking the generator for one more figure.
 *
 * Parts with the same `term` are the same structure, so they become one part
 * and a cut there stops every pathway through it. Each pathway keeps its own
 * links (`via`), so two signals sharing the dorsal column still go their own
 * ways after it. A pathway whose start is shared, or runs through another,
 * gets a start of its own named by its figure, so the student can say which
 * pathway gets through. Nothing is invented: every part and link is one the
 * lecture drew; only the grouping is the app's.
 */

/** Two figures are one system only when they share this many structures: one shared word (the thalamus) is too thin. */
const SHARED = 2;
const MAX_PATHWAYS = 4;
const MAX_PARTS = 22;

const norm = (t: string) => t.trim().toLowerCase();

type Pathway = { g: GraphicItem; d: FlowDiagram; sectionId: string; terms: Set<string> };

/** The flows of a course, in course order, that can take part in a join. */
function pathwaysOf(course: Course): Pathway[] {
  const out: Pathway[] = [];
  for (const section of course.sections)
    for (const item of section.items) {
      if (item.type !== 'graphic' || item.set_aside) continue;
      const g = item as GraphicItem;
      const d = normalizeDiagram(g.diagram);
      if (!d || d.kind !== 'flow' || asDecisionTree(d) || causesChain(d) || !starts(d).length) continue;
      const terms = new Set(d.parts.filter((p) => p.term).map((p) => norm(p.term!)));
      if (terms.size >= SHARED) out.push({ g, d, sectionId: section.id, terms });
    }
  return out;
}

const shared = (a: Pathway, b: Pathway) => [...a.terms].filter((t) => b.terms.has(t)).length;

/** Figures that share structures, grouped (each figure in one group at most), in course order. */
function groups(all: Pathway[]): Pathway[][] {
  const owner = all.map((_, i) => i);
  const root = (i: number): number => (owner[i] === i ? i : (owner[i] = root(owner[i])));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (shared(all[i], all[j]) >= SHARED) owner[root(j)] = root(i);
  const by = new Map<number, Pathway[]>();
  all.forEach((p, i) => by.set(root(i), [...(by.get(root(i)) ?? []), p]));
  return [...by.values()].filter((g) => g.length >= 2).map((g) => g.slice(0, MAX_PATHWAYS));
}

/** The joined figure: one part per structure, each pathway on its own links. Null when it would be too big to read. */
function joinPathways(group: Pathway[]): FlowDiagram | null {
  const parts = new Map<string, DiagramPart>();
  const links = new Map<string, DiagramLink>();
  const idOf = (pw: Pathway, p: DiagramPart) => (p.term ? `t:${norm(p.term)}` : `${pw.g.id}:${p.id}`);
  const inOthers = (pw: Pathway, term?: string) => !!term && group.some((o) => o !== pw && o.terms.has(norm(term)));

  for (const pw of group) {
    const byId = new Map(pw.d.parts.map((p) => [p.id, p]));
    // Where this pathway's signal starts: its own first part, unless another
    // pathway shares that part, when the start is named by the pathway itself.
    const route = new Map<string, string>();
    for (const s of starts(pw.d)) {
      const p = byId.get(s)!;
      if (!inOthers(pw, p.term)) {
        route.set(s, idOf(pw, p));
        continue;
      }
      const id = `in:${pw.g.id}:${s}`;
      const many = starts(pw.d).length > 1;
      parts.set(id, { id, label: many ? `${pw.g.title}: ${p.label}` : pw.g.title });
      route.set(s, id);
      links.set(`${id}>${idOf(pw, p)}`, { id: `${id}>${idOf(pw, p)}`, from: id, to: idOf(pw, p), kind: 'leads', via: [id] });
    }
    const via = [...route.values()];
    for (const p of pw.d.parts) {
      const id = idOf(pw, p);
      const had = parts.get(id);
      // The shortest name a figure gave the structure ("Dorsal root", not "Dorsal root (lower body)").
      if (!had || p.label.length < had.label.length) parts.set(id, { id, label: p.label, ...(p.term ? { term: p.term } : {}), ...(had?.note || p.note ? { note: had?.note ?? p.note } : {}) });
    }
    for (const l of pw.d.links) {
      if (l.kind !== 'leads') continue;
      const from = idOf(pw, byId.get(l.from)!);
      const to = idOf(pw, byId.get(l.to)!);
      if (from === to) continue;
      const key = `${from}>${to}`;
      const had = links.get(key);
      links.set(key, { id: key, from, to, kind: 'leads', ...(had?.label || l.label ? { label: had?.label ?? l.label } : {}), ...(had?.crosses || l.crosses ? { crosses: true } : {}), via: [...new Set([...(had?.via ?? []), ...via])] });
    }
  }
  if (parts.size > MAX_PARTS) return null;
  // Starts first, then structures in the order the pathways meet them, so the layout reads top down.
  const ids = [...parts.keys()];
  const firsts = ids.filter((id) => id.startsWith('in:'));
  return {
    kind: 'flow',
    parts: [...firsts, ...ids.filter((id) => !firsts.includes(id))].map((id) => parts.get(id)!),
    links: [...links.values()],
    what_ifs: [],
  } as unknown as FlowDiagram;
}

const listed = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);

/**
 * One lesion question for each group of pathways that share structures: the
 * cut that stops some and spares others, asked on the joined figure after the
 * section of the last pathway in it, so every pathway has been taught first.
 */
export function pathwayQuestions(course: Course): { sectionId: string; item: FigureMcq }[] {
  const out: { sectionId: string; item: FigureMcq }[] = [];
  for (const group of groups(pathwaysOf(course))) {
    const diagram = joinPathways(group);
    if (!diagram) continue;
    // Joined first, then drawn on both sides where a pathway crosses (lib/figures/sides).
    const drawn = asDrawn(diagram);
    if (!canTrace(drawn)) continue;
    const t = traceCut(drawn)!;
    const last = group[group.length - 1];
    const title = listed(group.map((p, i) => (i ? lower(p.g.title) : p.g.title)));
    out.push({
      sectionId: last.sectionId,
      item: {
        id: `${last.g.id}~pathways`.slice(0, 160),
        type: 'mcq',
        difficulty: 'hard',
        question: traceQuestion(drawn, t.cut),
        options: ['Right', 'Not right'],
        correct_index: 0,
        ...(last.g.tags ? { tags: last.g.tags } : {}),
        figure: { graphicId: `${last.g.id}~pathways`, title, diagram, ask: { kind: 'trace', cut: t.cut } },
      } as FigureMcq,
    });
  }
  return out;
}
