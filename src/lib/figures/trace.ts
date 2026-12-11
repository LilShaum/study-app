import type { FlowDiagram } from '@/schema/diagram';
import { asDecisionTree } from '@/lib/lecture/diagram';

/**
 * Sending something through a pathway, and cutting it (docs/proposals/figure-foundation.md §8).
 *
 * A flow's parts and links are all the app needs: where a signal can start
 * (a part nothing leads into), where it can end (a part that leads nowhere),
 * and whether a cut part stands on every route between them. None of this is
 * written by the generator. Any pathway the lecture draws, a spinal tract, a
 * speech circuit, the heart's conduction, a metabolic chain, gets the same
 * three things: send it, cut it, and say before sending what still gets through.
 *
 * Only `leads` links carry the signal; a `blocks` link stops its target and
 * carries nothing forward.
 */

const carries = (d: FlowDiagram) => d.links.filter((l) => l.kind === 'leads');

/** Where a signal can start: parts that lead somewhere and that nothing leads into. */
export function starts(d: FlowDiagram): string[] {
  const ls = carries(d);
  return d.parts.filter((p) => ls.some((l) => l.from === p.id) && !ls.some((l) => l.to === p.id)).map((p) => p.id);
}

/** Where a signal can end: parts something leads into that lead nowhere. */
export function ends(d: FlowDiagram): string[] {
  const ls = carries(d);
  return d.parts.filter((p) => ls.some((l) => l.to === p.id) && !ls.some((l) => l.from === p.id)).map((p) => p.id);
}

export interface Sent {
  /** Each step of the signal's spread: the parts it reaches at that step, in the written order. */
  waves: string[][];
  /** Every part it reached. */
  reached: Set<string>;
  /** Cut parts it ran into, where it stopped. */
  stoppedAt: Set<string>;
}

/** Sends a signal from `from` (one part or several at once) and follows every working link. */
export function send(d: FlowDiagram, from: string | string[], cut: ReadonlySet<string> = new Set()): Sent {
  const ls = carries(d);
  const order = new Map(d.parts.map((p, i) => [p.id, i]));
  const first = (Array.isArray(from) ? from : [from]).filter((id) => !cut.has(id));
  const reached = new Set(first);
  const stoppedAt = new Set((Array.isArray(from) ? from : [from]).filter((id) => cut.has(id)));
  const waves: string[][] = first.length ? [first] : [];
  let front = first;
  while (front.length) {
    const next: string[] = [];
    for (const id of front)
      for (const l of ls) {
        if (l.from !== id || reached.has(l.to) || next.includes(l.to)) continue;
        if (cut.has(l.to)) stoppedAt.add(l.to);
        else next.push(l.to);
      }
    next.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    next.forEach((id) => reached.add(id));
    if (next.length) waves.push(next);
    front = next;
  }
  return { waves, reached, stoppedAt };
}

/** The ends a start reaches with nothing cut. */
const endsOf = (d: FlowDiagram, s: string, all: string[]) => all.filter((e) => send(d, s).reached.has(e));

/** Whether a start still reaches every end it reached before the cut. */
export function getsThrough(d: FlowDiagram, s: string, cut: ReadonlySet<string>): boolean {
  const all = ends(d);
  const after = send(d, s, cut).reached;
  return endsOf(d, s, all).every((e) => after.has(e));
}

/** A route from one part to another that avoids the cut parts, shortest first, as part ids. */
export function routeOf(d: FlowDiagram, from: string, to: string, cut: ReadonlySet<string> = new Set()): string[] | null {
  const ls = carries(d);
  const prev = new Map<string, string>();
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length) {
    const id = queue.shift()!;
    if (id === to) {
      const path = [to];
      while (path[0] !== from) path.unshift(prev.get(path[0])!);
      return path;
    }
    for (const l of ls)
      if (l.from === id && !seen.has(l.to) && !cut.has(l.to)) {
        seen.add(l.to);
        prev.set(l.to, id);
        queue.push(l.to);
      }
  }
  return null;
}

/** Whether a flow can be sent through and cut: two starts or more, and routes that part ways. */
export function canTrace(d: FlowDiagram): boolean {
  if (d.kind !== 'flow' || asDecisionTree(d)) return false;
  return starts(d).length >= 2 && ends(d).length >= 1 && traceCut(d) != null;
}

/**
 * The cut to ask about: a part on the way (not a start or an end) that stops
 * some starts and spares others, splitting them as evenly as it can. A cut
 * that stops everything, or nothing, is answered without thinking; the one
 * that splits them is the lesion an exam asks about (cut the left half of
 * the cord: which sensations are lost, and on which side). A cut the
 * lecture names in a what-if is asked first, when it splits them.
 */
export function traceCut(d: FlowDiagram): { cut: string[]; through: string[]; lost: string[] } | null {
  const ss = starts(d);
  const es = new Set(ends(d));
  const split = (ids: string[]) => {
    const cut = new Set(ids);
    const through = ss.filter((s) => getsThrough(d, s, cut));
    const lost = ss.filter((s) => !through.includes(s));
    return lost.length && through.length ? { cut: ids, through, lost } : null;
  };
  // A lesion the lecture names comes first: it is the one taught. Parts only; a cut link is a what-if's to show.
  const partIds = new Set(d.parts.map((p) => p.id));
  for (const w of d.what_ifs) {
    if (!w.breaks.length || !w.breaks.every((b) => partIds.has(b) && !ss.includes(b) && !es.has(b))) continue;
    const named = split(w.breaks);
    if (named) return named;
  }
  let best: { cut: string[]; through: string[]; lost: string[] } | null = null;
  for (const p of d.parts) {
    if (ss.includes(p.id) || es.has(p.id)) continue;
    const found = split([p.id]);
    if (!found) continue;
    const score = Math.min(found.through.length, found.lost.length);
    if (!best || score > Math.min(best.through.length, best.lost.length)) best = found;
  }
  return best;
}
