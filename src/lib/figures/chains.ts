import type { Course, GraphicItem, McqItem } from '@/schema/course';
import { normalizeDiagram } from '@/schema/diagram';

/**
 * Questions that join figures (docs/proposals/figure-pipeline.md, decided
 * 2026-12-05). Parts that are the same thing carry the same `term` in every
 * figure, and a link says which way it moves the next part (`effect`). A
 * figure's `joins` names a connection the lecture makes ("sympathetic
 * activity" to "mean arterial pressure"); the app finds the steps through
 * the figures' own links and asks the student which way each one goes.
 * Every wrong option turns one step the wrong way, from there on, so each
 * is a specific mistake.
 *
 * Only connections the lecture lists are asked: in the proof, following
 * arrows freely reached "metabolism up, blood pressure down", every step
 * true and the conclusion one the lecture never makes. A listed connection
 * whose steps are not all drawn with a direction is dropped, not guessed.
 */

export type ChainStep = { from: string; to: string; sign: 1 | -1; figure: string };
export type ChainMcq = McqItem & { chain: { steps: ChainStep[]; figures: string[] } };

type Edge = { from: string; to: string; sign: 1 | -1; graphicId: string };

const MAX_STEPS = 5;

const norm = (t: string) => t.trim().toLowerCase();

/** The shortest run of drawn links from one term to another, preferring fewer figures on a tie. */
function findPath(edges: Edge[], from: string, to: string): Edge[] | null {
  let frontier: Edge[][] = edges.filter((e) => e.from === from).map((e) => [e]);
  for (let depth = 1; depth <= MAX_STEPS && frontier.length; depth++) {
    const done = frontier.filter((p) => p[p.length - 1].to === to);
    if (done.length) return done.sort((a, b) => new Set(a.map((e) => e.graphicId)).size - new Set(b.map((e) => e.graphicId)).size)[0];
    const next: Edge[][] = [];
    for (const p of frontier) {
      const seen = new Set([from, ...p.map((e) => e.to)]);
      for (const e of edges) if (e.from === p[p.length - 1].to && !seen.has(e.to)) next.push([...p, e]);
    }
    frontier = next.slice(0, 2000);
  }
  return null;
}

export function chainQuestions(course: Course): { sectionId: string; item: ChainMcq }[] {
  const labels = new Map<string, string>();
  const titles = new Map<string, string>();
  const edges: Edge[] = [];
  const asks: { g: GraphicItem; sectionId: string; from: string; to: string; says?: string }[] = [];

  for (const section of course.sections) {
    for (const item of section.items) {
      if (item.type !== 'graphic' || item.set_aside) continue;
      const g = item as GraphicItem;
      titles.set(g.id, g.title);
      for (const j of g.joins ?? []) asks.push({ g, sectionId: section.id, from: norm(j.from), to: norm(j.to), ...(j.says ? { says: j.says } : {}) });
      const d = normalizeDiagram(g.diagram);
      if (!d || (d.kind !== 'flow' && d.kind !== 'cycle')) continue;
      const termOf = new Map<string, string>();
      for (const p of d.parts) {
        if (!p.term) continue;
        termOf.set(p.id, p.term);
        // The first figure to name a term gives its label.
        if (!labels.has(p.term)) labels.set(p.term, p.label);
      }
      for (const l of d.links) {
        const a = termOf.get(l.from);
        const b = termOf.get(l.to);
        if (a && b && l.effect) edges.push({ from: a, to: b, sign: l.effect === 'raises' ? 1 : -1, graphicId: g.id });
      }
    }
  }

  const out: { sectionId: string; item: ChainMcq }[] = [];
  const asked = new Set<string>();
  for (const a of asks) {
    const key = `${a.from}>${a.to}`;
    if (asked.has(key)) continue;
    const path = findPath(edges, a.from, a.to);
    // A one-step chain is a single figure's own question; a join is worth asking when it crosses figures.
    if (!path || path.length < 2 || new Set(path.map((e) => e.graphicId)).size < 2) continue;
    asked.add(key);
    const terms = [a.from, ...path.map((e) => e.to)];
    const label = (t: string) => labels.get(t) ?? t;
    const dirs = [1];
    for (const e of path) dirs.push(dirs[dirs.length - 1] * e.sign);
    const say = (ds: number[]) => terms.map((t, i) => `${ds[i] > 0 ? '↑' : '↓'} ${label(t)}`).join(' → ');
    // Wrong options: the chain turned the wrong way at one step, from there on (the three earliest).
    const wrong = path.map((_, i) => dirs.map((d, j) => (j > i ? -d : d))).slice(0, 3);
    const figures = [...new Set(path.map((e) => e.graphicId))];
    out.push({
      sectionId: a.sectionId,
      item: {
        id: `${a.g.id}~join-${key}`.slice(0, 160),
        type: 'mcq',
        difficulty: 'hard',
        question: `${label(a.from)} rises. Which way does each step go, through to ${label(a.to).toLowerCase()}?`,
        options: [say(dirs), ...wrong.map(say)],
        correct_index: 0,
        ...(a.says ? { explanation: a.says } : {}),
        ...(a.g.tags ? { tags: a.g.tags } : {}),
        ...(a.g.source_page ? { source_page: a.g.source_page } : {}),
        chain: { steps: path.map((e) => ({ from: label(e.from), to: label(e.to), sign: e.sign, figure: titles.get(e.graphicId) ?? '' })), figures: figures.map((id) => titles.get(id) ?? '') },
      },
    });
  }
  return out;
}

export const isChainMcq = (item: unknown): item is ChainMcq => !!item && typeof item === 'object' && 'chain' in item && (item as { type?: unknown }).type === 'mcq';
