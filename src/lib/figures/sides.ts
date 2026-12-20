import type { DiagramLink, DiagramPart, FlowDiagram } from '@/schema/diagram';
import { lower } from './amounts';
import { starts } from './trace';

/**
 * A pathway drawn on both sides of the body (docs/proposals/figure-gaps.md §1).
 *
 * A lecture draws one pathway once: touch up the dorsal column, pain up the
 * anterolateral tract, a box for where it crosses. The lesson an exam asks
 * is about sides: a cut on one side loses what has already crossed from the
 * other side and what has not yet crossed from this one (Brown-Séquard, the
 * optic chiasm, a motor tract). Where a link says it `crosses` the midline,
 * as the slide does, the app draws the pathway twice, left and right, the
 * crossing link going over to the other side. Nothing is invented: every
 * part and link is the lecture's, only the second side is the app's.
 *
 * Each start keeps its own route: from the left foot the signal runs up the
 * left side until a crossing, then up the right. Pathways already joined by
 * shared parts (lib/figures/pathways, `via`) keep their own links per start.
 */

type Side = 'left' | 'right';
const SIDES: Side[] = ['left', 'right'];
const MAX_PARTS = 24;
const other = (s: Side): Side => (s === 'left' ? 'right' : 'left');
const at = (id: string, s: Side) => `${id}@${s === 'left' ? 'L' : 'R'}`;

/** Whether a flow says it crosses the midline anywhere. */
const crossesSides = (d: FlowDiagram) => d.kind === 'flow' && d.links.some((l) => l.crosses);

const sideLabel = (label: string, s: Side) => `${s === 'left' ? 'Left' : 'Right'} ${lower(label)}`;

/**
 * The pathway on both sides, or null when nothing in it crosses. Part and
 * link ids gain `@L` or `@R`; parts carry their `side` for the layout.
 */
export function withSides(d: FlowDiagram): FlowDiagram | null {
  if (!crossesSides(d)) return null;
  const joined = d.links.some((l) => l.via);
  const carry = d.links.filter((l) => l.kind === 'leads' || l.kind === 'blocks');
  const links = new Map<string, DiagramLink>();
  const used = new Set<string>();

  // Follow each start from each side, switching sides at every crossing.
  for (const s of starts(d))
    for (const first of SIDES) {
      const seen = new Set([at(s, first)]);
      const queue: [string, Side][] = [[s, first]];
      used.add(at(s, first));
      while (queue.length) {
        const [id, side] = queue.shift()!;
        for (const l of carry) {
          if (l.from !== id || (joined && l.via && !l.via.includes(s))) continue;
          const to = l.crosses ? other(side) : side;
          const key = at(l.id, side);
          const made = links.get(key);
          if (made) {
            if (joined && made.via && !made.via.includes(at(s, first))) made.via.push(at(s, first));
          } else {
            links.set(key, {
              id: key,
              from: at(l.from, side),
              to: at(l.to, to),
              ...(l.label ? { label: l.label } : {}),
              kind: l.kind,
              ...(l.effect ? { effect: l.effect } : {}),
              ...(l.crosses ? { crosses: true } : {}),
              ...(joined ? { via: [at(s, first)] } : {}),
            });
          }
          used.add(at(l.from, side));
          used.add(at(l.to, to));
          // A blocking link stops its target; nothing goes on from it.
          if (l.kind === 'leads' && !seen.has(at(l.to, to))) {
            seen.add(at(l.to, to));
            queue.push([l.to, to]);
          }
        }
      }
    }

  // Left side first, then right, each in the lecture's order.
  const parts: DiagramPart[] = SIDES.flatMap((side) =>
    d.parts
      .filter((p) => used.has(at(p.id, side)))
      .map((p) => ({ id: at(p.id, side), label: sideLabel(p.label, side), ...(p.note ? { note: p.note } : {}), side })),
  );
  // Two sides of a big joined figure would not fit a phone: it stays one-sided.
  if (parts.length < 4 || parts.length > MAX_PARTS) return null;
  // A lesion the lecture names is shown on the left; the right is its mirror.
  const known = new Set([...parts.map((p) => p.id), ...links.keys()]);
  const what_ifs = d.what_ifs.flatMap((w) => {
    const breaks = w.breaks.map((b) => at(b, 'left')).filter((b) => known.has(b));
    if (breaks.length !== w.breaks.length) return [];
    const affects = w.affects?.map((a) => at(a, 'left')).filter((a) => known.has(a));
    return [{ ...w, ask: onTheLeft(w.ask), breaks, ...(affects ? { affects } : {}) }];
  });
  return { kind: 'flow', parts, links: [...links.values()], what_ifs };
}

/** "What if the dorsal column is cut?" asked of the left one, so the side the app shows is the side asked about. */
function onTheLeft(ask: string): string {
  const q = ask.trim().replace(/\?$/, '');
  return /\b(left|right)\b/i.test(q) ? ask : `${q}, on the left?`;
}

/** The pathway as it is drawn: on both sides where it crosses, else as written. */
export const asDrawn = (d: FlowDiagram): FlowDiagram => (d.kind === 'flow' ? (withSides(d) ?? d) : d);

/** A part's name as drawn on its side of the midline, where the side heads the column: "Anterolateral tract". */
export function bareLabel(p: DiagramPart): string {
  if (!p.side) return p.label;
  const rest = p.label.replace(/^(Left|Right) /, '');
  return rest[0].toUpperCase() + rest.slice(1);
}
