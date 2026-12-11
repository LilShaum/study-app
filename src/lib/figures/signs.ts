import type { DiagramLink, FlowDiagram } from '@/schema/diagram';

/**
 * Pushing one part of a regulation figure and following the change along
 * its links (docs/proposals/figure-foundation.md §17). A link's sign is
 * all it takes: `effect` where the slides gave one, otherwise a `blocks`
 * link lowers its target. A `leads` link with no effect is unknown, and
 * nothing is claimed past it.
 *
 * The change follows every simple route from the pushed part (never
 * through a part twice) and multiplies the signs. A part every route
 * reaches the same way rises or falls; routes that disagree pull it both
 * ways, which is said and never asked about, since signs carry no sizes.
 * A route back to the pushed part is a loop's answer: against the push it
 * corrects itself (negative feedback), with it it runs away (positive).
 */

export type Sign = 1 | -1;
/** Where a push leaves a part: up, down, pulled both ways, or past a link the slides gave no direction for. */
export type Way = Sign | 'both' | 'unsaid';

export type Step = { link: DiagramLink; sign: Sign; /** The part's way after this step. */ way: Sign };
export type Route = Step[];

export interface Pushed {
  from: string;
  dir: Sign;
  /** Every part the change reaches, and which way. The pushed part is only in it when a loop brings the change back. */
  way: Map<string, Way>;
  /** One route to each part with a settled way, the one that teaches most (a flip, then the shortest). */
  route: Map<string, Route>;
  /** How many routes reach each part. */
  routes: Map<string, number>;
  /** The parts reached at each step outward, for drawing the spread; the pushed part first. */
  waves: string[][];
  /** The change coming back round to the pushed part, when a loop does that: its way and the route. */
  back: { way: Way; route?: Route } | null;
}

/** A link's sign, or 0 when the slides gave no direction. */
export function signOf(l: DiagramLink): Sign | 0 {
  if (l.effect) return l.effect === 'raises' ? 1 : -1;
  return l.kind === 'blocks' ? -1 : 0;
}

/** More routes than this from one part is not a figure a student reads; the rest are left out. */
const MAX_ROUTES = 400;

export function push(d: FlowDiagram, from: string, dir: Sign): Pushed {
  const out = new Map<string, DiagramLink[]>();
  for (const l of d.links) out.set(l.from, [...(out.get(l.from) ?? []), l]);
  const found = new Map<string, Route[]>();
  const unsaid = new Set<string>();
  let count = 0;

  // Every simple route, by depth-first search; a route through an unsigned link marks what it reaches unsaid.
  const walk = (at: string, seen: Set<string>, path: Route, way: Sign | 0) => {
    for (const l of out.get(at) ?? []) {
      if (count >= MAX_ROUTES) return;
      const s = signOf(l);
      const next = way === 0 || s === 0 ? 0 : ((way * s) as Sign);
      if (l.to === from) {
        count++;
        if (next === 0) unsaid.add(from);
        else found.set(from, [...(found.get(from) ?? []), [...path, { link: l, sign: s as Sign, way: next }]]);
        continue;
      }
      if (seen.has(l.to)) continue;
      count++;
      if (next === 0) unsaid.add(l.to);
      else found.set(l.to, [...(found.get(l.to) ?? []), [...path, { link: l, sign: s as Sign, way: next }]]);
      seen.add(l.to);
      walk(l.to, seen, next === 0 ? path : [...path, { link: l, sign: s as Sign, way: next }], next);
      seen.delete(l.to);
    }
  };
  walk(from, new Set([from]), [], dir);

  const way = new Map<string, Way>();
  const route = new Map<string, Route>();
  const routes = new Map<string, number>();
  const settle = (id: string): { way: Way; route?: Route } => {
    const rs = found.get(id) ?? [];
    routes.set(id, rs.length + (unsaid.has(id) ? 1 : 0));
    if (unsaid.has(id)) return { way: 'unsaid' };
    const ways = new Set(rs.map((r) => r[r.length - 1].way));
    if (ways.size > 1) return { way: 'both' };
    // The route that teaches most: one that flips, then the shortest.
    const flips = (r: Route) => r.some((s) => s.sign < 0);
    const best = [...rs].sort((a, b) => Number(flips(b)) - Number(flips(a)) || a.length - b.length)[0];
    return { way: rs[0][rs[0].length - 1].way, route: best };
  };
  for (const id of new Set([...found.keys(), ...unsaid])) {
    if (id === from) continue;
    const s = settle(id);
    way.set(id, s.way);
    if (s.route) route.set(id, s.route);
  }
  const back = found.has(from) || unsaid.has(from) ? settle(from) : null;
  if (back) way.set(from, back.way);

  // The spread outward by the fewest steps to each part, in the figure's own order.
  const order = new Map(d.parts.map((p, i) => [p.id, i]));
  const depth = new Map<string, number>([[from, 0]]);
  let front = [from];
  while (front.length) {
    const next: string[] = [];
    for (const id of front)
      for (const l of out.get(id) ?? []) {
        if (depth.has(l.to) || !way.has(l.to)) continue;
        depth.set(l.to, depth.get(id)! + 1);
        next.push(l.to);
      }
    front = next;
  }
  const waves: string[][] = [];
  for (const [id, k] of depth) (waves[k] ??= []).push(id);
  for (const w of waves) w.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));

  return { from, dir, way, route, routes, waves: waves.filter(Boolean), back };
}

/**
 * Whether pushing parts of this figure teaches anything: two signed links in
 * a row somewhere, and at least one that lowers. Where every link raises, a
 * push only ever says "everything goes up", which the arrows already say.
 */
export function canPush(d: FlowDiagram): boolean {
  return (
    d.links.some((l) => signOf(l) < 0) &&
    d.links.some((a) => signOf(a) !== 0 && d.links.some((b) => b.from === a.to && signOf(b) !== 0))
  );
}

/** The loop a part sits on, when every link round it is signed: its parts in order and whether it pushes back. */
export function loopThrough(d: FlowDiagram, id: string): { parts: string[]; corrects: boolean } | null {
  const p = push(d, id, 1);
  if (!p.back || p.back.way === 'both' || p.back.way === 'unsaid' || !p.back.route) return null;
  return { parts: [id, ...p.back.route.slice(0, -1).map((s) => s.link.to)], corrects: p.back.way === -1 };
}

/**
 * A part the slides only ever "block" (a shield, a brake) is not a quantity
 * that rises or falls: it is held back more or less. Saying "the solar wind
 * rises" when a field stops shielding against it would be wrong.
 */
export function heldBack(d: FlowDiagram, id: string): boolean {
  const into = d.links.filter((l) => l.to === id);
  return into.length > 0 && into.every((l) => l.kind === 'blocks' && !l.effect);
}

export type PushAsk = {
  from: string;
  dir: Sign;
  /** The parts whose way the student says, in the figure's order; the pushed part itself means "once it comes back round". */
  ask: string[];
  /** The lecture's own what-if this push is, by index. */
  whatIf?: number;
};

const flipped = (r: Route | undefined) => !!r?.some((s) => s.sign < 0);

/**
 * The push a question asks about, or none when the figure has no push worth
 * asking: a loop round from its first part, or else a push that flips on
 * its way to what the figure ends at (one where everything simply rises
 * teaches nothing). Only parts with one way are asked, two steps or more
 * out, at most three.
 */
export function pushQuestion(d: FlowDiagram): PushAsk | null {
  if (!canPush(d)) return null;
  const order = new Map(d.parts.map((p, i) => [p.id, i]));
  const inOrder = (ids: string[]) => [...new Set(ids)].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  // Only a part with one way, and one that rises or falls: a part the slides only block is held back, which is a different question.
  const single = (p: Pushed, id: string) => (p.way.get(id) === 1 || p.way.get(id) === -1) && !heldBack(d, id);

  // A loop the slide draws: what it does to a change is the whole lesson.
  const loop = d.parts.map((x) => x.id).find((id) => loopThrough(d, id));
  if (loop) {
    const broken = d.what_ifs.findIndex((w) => w.breaks.length === 1 && w.breaks[0] === loop);
    const dir: Sign = broken >= 0 ? -1 : 1;
    const p = push(d, loop, dir);
    const round = loopThrough(d, loop)!.parts.slice(1);
    // Where the change first turns over, and the last part before it comes back.
    const turn = round.find((id) => single(p, id) && p.way.get(id) !== dir);
    const last = round[round.length - 1];
    const ask = [turn, last].filter((id): id is string => !!id && single(p, id));
    return { from: loop, dir, ask: [...inOrder(ask), loop], ...(broken >= 0 ? { whatIf: broken } : {}) };
  }

  const leads = (id: string) => d.links.some((l) => l.from === id);
  const fed = (id: string) => d.links.some((l) => l.to === id);
  const pushes = (id: string) => d.links.some((l) => l.from === id && signOf(l) !== 0);
  const tries: { from: string; dir: Sign; whatIf?: number }[] = [];
  d.what_ifs.forEach((w, i) => {
    if (w.breaks.length === 1 && d.parts.some((x) => x.id === w.breaks[0]) && pushes(w.breaks[0])) tries.push({ from: w.breaks[0], dir: -1, whatIf: i });
  });
  for (const x of d.parts) if (!fed(x.id) && pushes(x.id)) tries.push({ from: x.id, dir: 1 });

  for (const t of tries) {
    const p = push(d, t.from, t.dir);
    const far = (id: string) => (p.route.get(id)?.length ?? 0) >= 2;
    const ends = d.parts.map((x) => x.id).filter((id) => id !== t.from && !leads(id) && single(p, id) && far(id));
    const turns = [...p.route.keys()]
      .filter((id) => !ends.includes(id) && single(p, id) && far(id) && flipped(p.route.get(id)))
      .sort((a, b) => (p.route.get(b)!.length - p.route.get(a)!.length) || (order.get(a) ?? 0) - (order.get(b) ?? 0));
    const ask = [...ends, ...turns].slice(0, 3);
    if (ask.length && ask.some((id) => flipped(p.route.get(id)))) return { from: t.from, dir: t.dir, ask: inOrder(ask), ...(t.whatIf != null ? { whatIf: t.whatIf } : {}) };
  }
  return null;
}
