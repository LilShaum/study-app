import type { DiagramLink, FlowDiagram } from '@/schema/diagram';
import { stems } from './reading';

/**
 * Block one step of a sequence and say where it gets stuck (the build order in
 * docs/proposals/figure-foundation.md §16: "steps of a cycle, always with a
 * block"). A straight chain or a ring has nothing to rebuild or cut that a
 * list could not test; what it teaches is that each step is what moves it on,
 * so one that never happens leaves everything before it stuck where it is.
 * Asked with the steps' causes hidden, so the student has to know which change
 * takes it from one step to the next, then the run plays round to the block.
 * Everything comes from the parts and labelled links the file already has.
 */

/** Words that only say it moves on, not why: a label of nothing else names no cause. */
const MOTION = new Set([
  ...['goes', 'go', 'up', 'down', 'on', 'then', 'next', 'leads', 'to', 'into', 'and', 'the', 'a', 'step'],
  ...['synapses', 'projects', 'passes', 'moves', 'continues', 'becomes', 'initiates', 'causes', 'triggers', 'produces', 'results', 'gives', 'makes', 'forms', 'starts'],
]);

/** A condition ("if large enough") is not something that happens, so it cannot be the step that never does. */
const CONDITION = /^(if|when|once|unless|until|while)\b/i;

const words = (t: string) => t.toLowerCase().match(/[a-z]+/g) ?? [];

/** A chain or a ring: every step has at most one way in and one way out, and they all join up. */
export function isSequence(d: FlowDiagram): boolean {
  if (d.parts.length < 4) return false;
  const ids = new Set(d.parts.map((p) => p.id));
  if (d.links.some((l) => !ids.has(l.from) || !ids.has(l.to) || l.kind === 'blocks' || l.effect)) return false;
  const outs = new Map<string, number>();
  const ins = new Map<string, number>();
  for (const l of d.links) {
    outs.set(l.from, (outs.get(l.from) ?? 0) + 1);
    ins.set(l.to, (ins.get(l.to) ?? 0) + 1);
  }
  if ([...outs.values(), ...ins.values()].some((n) => n > 1)) return false;
  // Joined up: following the links from where it starts reaches every step.
  return d.links.length > 0 && run(d, d.links[0].to, '').length === d.parts.length;
}

/** Every step has a way in: it goes round. */
export const isRing = (d: FlowDiagram) => d.parts.every((p) => d.links.some((l) => l.to === p.id));

const next = (d: FlowDiagram, id: string) => d.links.find((l) => l.from === id);

/** A chain read from its one start to its end. */
function chainFromStart(d: FlowDiagram): string[] {
  const start = d.parts.find((p) => !d.links.some((l) => l.to === p.id));
  if (!start) return [];
  const out = [start.id];
  for (let l = next(d, start.id); l && !out.includes(l.to); l = next(d, l.to)) out.push(l.to);
  return out;
}

/**
 * The steps in the order the run passes them on its way to the block: a ring
 * from where it is given to start round to the step before the block; a chain
 * from its start to the step before the block.
 */
function run(d: FlowDiagram, from: string, stopBefore: string): string[] {
  const out: string[] = [];
  let at: string | undefined = isRing(d) ? from : chainFromStart(d)[0];
  while (at && !out.includes(at)) {
    out.push(at);
    if (at === stopBefore) break;
    at = next(d, at)?.to;
  }
  return out;
}

/**
 * What still happens when this link is blocked, in order, ending at the step
 * it sticks at. A ring starts just past the step that never comes, so that
 * step is the one left dark; a chain starts at its start.
 */
export const stuckRun = (d: FlowDiagram, link: DiagramLink) => run(d, next(d, link.to)?.to ?? link.from, link.from);

/** The steps a block on this link keeps from ever happening: in a ring the one after it, in a chain everything after it. */
export function neverReached(d: FlowDiagram, link: DiagramLink): string[] {
  const reached = new Set(stuckRun(d, link));
  return d.parts.map((p) => p.id).filter((id) => !reached.has(id));
}

/**
 * The link to block: one whose label names a cause (not "goes up" or a label
 * used twice), whose words do not give away either step it joins, nearest the
 * middle of the sequence. Null when none qualifies.
 */
export function stallLink(d: FlowDiagram): DiagramLink | null {
  if (d.kind !== 'flow' && d.kind !== 'cycle') return null;
  if (!isSequence(d)) return null;
  const said = (l: DiagramLink) => (l.label ?? '').trim().toLowerCase();
  const count = new Map<string, number>();
  for (const l of d.links) count.set(said(l), (count.get(said(l)) ?? 0) + 1);
  const label = (id: string) => d.parts.find((p) => p.id === id)?.label ?? '';
  const candidates = d.links.filter((l) => {
    const t = said(l);
    if (!t || count.get(t)! > 1) return false;
    if (words(t).every((w) => MOTION.has(w)) || CONDITION.test(t)) return false;
    const mine = new Set(stems(t));
    if (mine.size === 0) return false;
    // A cause that repeats a word of either step it joins answers itself.
    return ![l.from, l.to].some((id) => stems(label(id)).some((s) => mine.has(s)));
  });
  if (!candidates.length) return null;
  // A ring in the lecture's order of its steps; a chain from its start.
  const order = isRing(d) ? d.parts.map((p) => p.id) : chainFromStart(d);
  const mid = (order.length - 1) / 2;
  return [...candidates].sort((a, b) => Math.abs(order.indexOf(a.from) - mid) - Math.abs(order.indexOf(b.from) - mid))[0];
}

/**
 * The question, in the lecture's own words for the step. The words may name a
 * thing ("bicuspid valve"), an event ("valve closes") or an action
 * ("activates"), so the sentence round them has to fit all three.
 */
export function stallQuestion(d: FlowDiagram, link: DiagramLink): string {
  const ring = isRing(d);
  return `Suppose the step “${link.label!.trim()}” is blocked. Where does ${ring ? 'the cycle' : 'it'} get stuck?`;
}
