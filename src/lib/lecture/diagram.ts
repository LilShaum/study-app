import type { DiagramLink, DiagramWhatIf, FlowDiagram } from '@/schema/diagram';

/**
 * The thinking behind a drawn diagram, kept out of the component so it can
 * be tested: which rows a flow is laid out in, and what a "what if" breaks.
 * See docs/proposals/diagrams.md.
 */

/** What a what-if does to the drawing: the parts and links that fail, and the parts that stop working because of them. */
export interface WhatIfEffect {
  brokenParts: Set<string>;
  brokenLinks: Set<string>;
  affected: Set<string>;
}

/**
 * The parts a failure reaches. Written `affects` wins: the lecture knows
 * which functions are lost (a cut link in a speech pathway spares
 * comprehension but not repetition), and a graph walk cannot. Without it,
 * everything downstream along `leads` links is affected; a `blocks` link
 * carries no loss forward, since losing an inhibitor releases its target
 * rather than stopping it.
 */
export function whatIfEffect(diagram: FlowDiagram, whatIf: DiagramWhatIf): WhatIfEffect {
  const partIds = new Set(diagram.parts.map((p) => p.id));
  const brokenParts = new Set(whatIf.breaks.filter((id) => partIds.has(id)));
  const brokenLinks = new Set(whatIf.breaks.filter((id) => !partIds.has(id)));
  // A broken part takes the links out of it with it.
  for (const l of diagram.links) if (brokenParts.has(l.from)) brokenLinks.add(l.id);

  if (whatIf.affects) {
    return { brokenParts, brokenLinks, affected: new Set(whatIf.affects.filter((id) => !brokenParts.has(id))) };
  }

  const affected = new Set<string>();
  const queue: string[] = [];
  const reach = (link: DiagramLink) => {
    if (link.kind !== 'leads' || brokenParts.has(link.to) || affected.has(link.to)) return;
    // A part still fed by a working link from a working part keeps working.
    const fedElsewhere = diagram.links.some(
      (o) => o.to === link.to && o.kind === 'leads' && !brokenLinks.has(o.id) && !brokenParts.has(o.from) && !affected.has(o.from) && o.id !== link.id,
    );
    if (fedElsewhere) return;
    affected.add(link.to);
    queue.push(link.to);
  };
  for (const l of diagram.links) if (brokenLinks.has(l.id)) reach(l);
  while (queue.length) {
    const id = queue.shift()!;
    for (const l of diagram.links) if (l.from === id) reach(l);
  }
  return { brokenParts, brokenLinks, affected };
}

/**
 * Rows for a flow, top to bottom (a phone is tall, not wide): each part sits
 * one row below the deepest part that leads into it, so arrows run down.
 * Links that would run back up (a loop, feedback) are found by a walk in the
 * order the parts were written and left out of the ranking; the drawing
 * routes them up the side. Within a row, parts keep the written order,
 * then are nudged toward the parts that feed them, so lines cross less.
 */
/** A waypoint's id in `slots`: where a link that skips rows passes through a row it does not stop in. */
export const isWaypoint = (id: string) => id.startsWith('~');

export function flowRows(diagram: FlowDiagram): {
  rows: string[][];
  /** The rows as drawn: parts, and the waypoints of links that pass through, so a line runs beside a part, never through it. */
  slots: string[][];
  /** Each row-skipping link's waypoints, top to bottom. */
  waypoints: Map<string, string[]>;
  backLinks: Set<string>;
} {
  const ids = diagram.parts.map((p) => p.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const sideOf = new Map(diagram.parts.map((p) => [p.id, p.side]));
  const sideRank = (id: string) => (sideOf.get(id) === 'left' ? 0 : sideOf.get(id) === 'right' ? 2 : 1);
  const out = new Map<string, DiagramLink[]>(ids.map((id) => [id, []]));
  for (const l of diagram.links) out.get(l.from)?.push(l);

  // Back links: a link to a part still on the walk's path.
  const backLinks = new Set<string>();
  const state = new Map<string, 'on' | 'done'>();
  const walk = (id: string) => {
    state.set(id, 'on');
    for (const l of out.get(id) ?? []) {
      const s = state.get(l.to);
      if (s === 'on') backLinks.add(l.id);
      else if (!s) walk(l.to);
    }
    state.set(id, 'done');
  };
  for (const id of ids) if (!state.has(id)) walk(id);

  const forward = diagram.links.filter((l) => !backLinks.has(l.id));
  const rank = new Map<string, number>(ids.map((id) => [id, 0]));
  // Longest path; the forward links form no loop, so |parts| passes settle it.
  for (let pass = 0; pass < ids.length; pass++) {
    let changed = false;
    for (const l of forward) {
      const r = rank.get(l.from)! + 1;
      if (r > rank.get(l.to)!) {
        rank.set(l.to, r);
        changed = true;
      }
    }
    if (!changed) break;
  }

  settleInputs(ids, forward, rank);

  const rowCount = Math.max(...rank.values()) + 1;
  const rows: string[][] = Array.from({ length: rowCount }, () => []);
  for (const id of ids) rows[rank.get(id)!].push(id);

  // A link that skips rows gets a waypoint in each row between, so it is
  // laid out like a thin part and its line goes round the parts there.
  const slots = rows.map((r) => [...r]);
  const waypoints = new Map<string, string[]>();
  // Each slot's feeders, for the ordering below: a part is fed by the parts
  // (or the last waypoint) of the links into it; a waypoint by the one before.
  const feeds = new Map<string, string[]>();
  const feed = (to: string, from: string) => feeds.set(to, [...(feeds.get(to) ?? []), from]);
  for (const l of forward) {
    const from = rank.get(l.from)!;
    const to = rank.get(l.to)!;
    let prev = l.from;
    if (to - from > 1) {
      const wps: string[] = [];
      for (let r = from + 1; r < to; r++) {
        const w = `~${l.id}~${r}`;
        slots[r].push(w);
        wps.push(w);
        feed(w, prev);
        prev = w;
      }
      waypoints.set(l.id, wps);
    }
    feed(l.to, prev);
  }

  // One sweep down: order each row by the mean position of what feeds it.
  for (let r = 1; r < slots.length; r++) {
    const above = new Map(slots[r - 1].map((id, i) => [id, i]));
    const key = (id: string) => {
      const at = (feeds.get(id) ?? []).filter((f) => above.has(f)).map((f) => above.get(f)!);
      return at.length ? at.reduce((a, b) => a + b, 0) / at.length : Number.POSITIVE_INFINITY;
    };
    const order = (id: string) => index.get(id) ?? ids.length;
    // One part with inputs to two different parts below goes between them, not
    // to the left of both: trypsin stands between the two enzymes it cuts.
    const fresh = slots[r].filter((id) => !feeds.has(id));
    const actsOn = (id: string) => forward.find((l) => l.from === id)?.to;
    const left = slots[r].length - fresh.length === 1 && fresh.length >= 2 && actsOn(fresh[0]) !== actsOn(fresh[1]) ? fresh[0] : null;
    // A pathway drawn on both sides keeps each side in its own half, however its lines cross.
    slots[r] = [...slots[r]].sort((a, b) => sideRank(a) - sideRank(b) || Number(b === left) - Number(a === left) || key(a) - key(b) || order(a) - order(b));
    rows[r] = slots[r].filter((id) => !isWaypoint(id));
  }
  return { rows, slots, waypoints, backLinks };
}

/**
 * Brings each part nothing feeds down to the row just above the first part it
 * acts on. Counted from the top alone, every pump, hormone or outside input
 * lands in the first row, and its line runs down through the whole figure:
 * three pumps' lines knotted together beside the steps of calcium leaving a
 * muscle cell (Midterm 2 review, seen 2026-12-21). Beside what it acts on, a
 * student reads what it does in one glance.
 *
 * The figure's own start, the first of them written, stays on top. A row takes
 * no more than it can hold on a phone, so an input that does not fit stops a
 * row higher.
 */
function settleInputs(ids: string[], forward: DiagramLink[], rank: Map<string, number>) {
  const fed = new Set(forward.map((l) => l.to));
  const width = new Map<number, number>();
  for (const r of rank.values()) width.set(r, (width.get(r) ?? 0) + 1);
  const sources = ids.filter((id) => !fed.has(id));
  // The first one written is where the figure starts.
  for (const id of sources.slice(1)) {
    const to = forward.filter((l) => l.from === id).map((l) => rank.get(l.to)!);
    if (!to.length) continue;
    const want = Math.min(...to) - 1;
    for (let r = want; r > 0; r--) {
      if ((width.get(r) ?? 0) >= ROW_HOLDS) continue;
      width.set(r, (width.get(r) ?? 0) + 1);
      width.set(0, width.get(0)! - 1);
      rank.set(id, r);
      break;
    }
  }
}

/** Parts side by side that still read on a phone. */
const ROW_HOLDS = 3;

/** The point where the line from a box's centre toward (tx, ty) leaves the box. */
export function boxEdgePoint(
  box: { x: number; y: number; w: number; h: number },
  tx: number,
  ty: number,
  pad = 3,
): { x: number; y: number } {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const hw = box.w / 2 + pad;
  const hh = box.h / 2 + pad;
  const scale = 1 / Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh);
  return { x: cx + dx * scale, y: cy + dy * scale };
}

/** A flow that branches like a key: one start, each part reached by one way only, and at least one choice. */
export interface DecisionTree {
  root: string;
  /** Each part's branches, in the order written: the answer on the link and where it goes. */
  branches: Map<string, { answer: string; to: string }[]>;
  /** Questions with answers ("Fluent?" yes / no), rather than a whole divided into parts. */
  decision: boolean;
}

/**
 * Reads a flow as a decision tree when it is one (a key to the aphasias, a
 * diagnostic path): a single part with nothing leading in, every other part
 * reached by exactly one link, no way back, and some part with two or more
 * ways out. A tree drawn as rows spreads sideways faster than a
 * phone is wide (eight ends in three questions), so it is set down the page
 * instead; returns undefined for anything else.
 */
export function asDecisionTree(diagram: FlowDiagram): DecisionTree | undefined {
  if (diagram.kind !== 'flow' || diagram.what_ifs.length > 0) return undefined;
  const ids = diagram.parts.map((p) => p.id);
  const incoming = new Map(ids.map((id) => [id, 0]));
  const branches = new Map<string, { answer: string; to: string }[]>(ids.map((id) => [id, []]));
  for (const l of diagram.links) {
    if (l.kind !== 'leads') return undefined;
    incoming.set(l.to, (incoming.get(l.to) ?? 0) + 1);
    branches.get(l.from)!.push({ answer: l.label ?? '', to: l.to });
  }
  const roots = ids.filter((id) => incoming.get(id) === 0);
  if (roots.length !== 1 || ids.some((id) => (incoming.get(id) ?? 0) > 1)) return undefined;
  const choices = [...branches.values()].filter((b) => b.length >= 2);
  // Every part that goes on branches: a pathway that runs a while and then
  // forks (a tract that crosses, 90% one way) is a flow, drawn as one.
  if (choices.length === 0 || [...branches.values()].some((b) => b.length === 1)) return undefined;
  // A key asks: every choice's ways out carry different answers. A hierarchy
  // ("divides into") repeats one label or none, and is read as an outline.
  const decision = choices.every((b) => b.every((x) => x.answer) && new Set(b.map((x) => x.answer.toLowerCase())).size === b.length);
  // Every part reachable from the start (one incoming each and one root rules out loops only if all are reached).
  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const b of branches.get(id)!) walk(b.to);
  };
  walk(roots[0]);
  if (seen.size !== ids.length) return undefined;
  return { root: roots[0], branches, decision };
}

/** A cycle of this many parts or fewer is drawn as a ring; a longer one as a column that returns to its start. */
const RING_MAX = 7;

/**
 * Every part reaches every other along the links: a web where each part
 * feeds the others (emotion, cognition and physiology, each pushing the
 * other two), or a feedback loop. Laid out as rows, such a web sends most of
 * its links back up the page, where they share one rail and their labels
 * pile up in the middle (the owner's screenshot, 2026-12-06); round a ring
 * every link runs between neighbours or across, and none has to go back.
 */
function everyPartReachesEvery(d: FlowDiagram): boolean {
  const ids = d.parts.map((p) => p.id);
  if (ids.length < 2) return false;
  const reach = (from: string, dir: 'out' | 'in') => {
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length) {
      const id = queue.shift()!;
      for (const l of d.links) {
        const [a, b] = dir === 'out' ? [l.from, l.to] : [l.to, l.from];
        if (a === id && !seen.has(b)) {
          seen.add(b);
          queue.push(b);
        }
      }
    }
    return seen.size;
  };
  return reach(ids[0], 'out') === ids.length && reach(ids[0], 'in') === ids.length;
}

/** Drawn as a ring: a cycle short enough, or a small flow whose parts all feed back into each other. */
export const drawsAsRing = (d: FlowDiagram) =>
  d.parts.length <= RING_MAX && (d.kind === 'cycle' || (d.parts.length >= 3 && everyPartReachesEvery(d)));

/* ------------------------------------------------------------------ */
/* Where the lines and their labels go                                 */
/* ------------------------------------------------------------------ */

export type Pt = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };

/** Where a ring's parts sit in a drawing this wide: their centres, the width each may take, and the drawing's height. */
export function ringPositions(n: number, width: number, roomOutside = false) {
  const w = Math.max(width, 260);
  // With an odd count the last two parts sit side by side at the bottom, as
  // far apart as 2·rx·sin(π/n): narrow the parts until that leaves room for
  // the arrow between them (40px), or five steps on a phone touch and the
  // arrow between them points the wrong way (a cycle on a 390px phone).
  const k = n % 2 && n >= 5 ? 2 * Math.sin(Math.PI / n) : 0;
  const slot = Math.max(84, Math.min(176, w * 0.36, k ? (k * (w / 2) - 40) / (1 + k / 2) : Infinity));
  // Parts linked both ways have a line on the outer side of the ring too,
  // and its label needs room between the ring and the drawing's edge.
  const margin = roomOutside ? Math.min(20, w * 0.05) : 0;
  const rx = w / 2 - slot / 2 - margin;
  // A phone is narrow but scrolls down, so a ring with lines both ways is
  // drawn taller than it is wide, to give twice the labels room between its
  // parts (170 keeps 3 to 5 parts clear at 340px; diagram.test.ts).
  const ry = roomOutside ? 170 : Math.min(rx, 150);
  const raw = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return { x: w / 2 + rx * Math.sin(t), y: -ry * Math.cos(t) };
  });
  // As tall as its parts and lines reach, not the whole ellipse: a triangle
  // leaves the bottom third of it empty. A line between neighbours bows out
  // past them (linkShape), by up to a tenth of its length at its middle.
  const reach = [
    ...raw.map((p) => p.y),
    ...raw.map((p, i) => {
      const q = raw[(i + 1) % n];
      const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      return m.y + Math.sign(m.y) * len * 0.1;
    }),
  ];
  const pad = 50 + margin;
  const top = Math.min(...reach);
  const height = Math.max(...reach) - top + pad * 2;
  const points = raw.map((p) => ({ x: p.x, y: p.y - top + pad }));
  return { points, slot, height };
}

const unit = (x: number, y: number): Pt => {
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
};

/** One link's line: its path, where its arrow lands and points, its middle, which side its label prefers, and points along it. */
export interface LinkShape {
  d: string;
  end: Pt;
  dir: Pt;
  mid: Pt;
  /** Along the line at its middle, for setting a label beside it. */
  tangent: Pt;
  /** The side its label tries first. */
  side: Pt;
  /** Points along the line, close enough together that nothing the size of a word slips between them. */
  line: Pt[];
}

function quadPoints(s: Pt, c: Pt, e: Pt, n = 40): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return { x: u * u * s.x + 2 * u * t * c.x + t * t * e.x, y: u * u * s.y + 2 * u * t * c.y + t * t * e.y };
  });
}

function polyPoints(pts: Pt[], step = 4): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/**
 * The line of one link between two measured boxes.
 * - `rail`: a link back up the page, up the right-hand side at this x.
 * - `center`: round a ring, bowed away from the centre; when the two parts
 *   are linked both ways, each of the pair bows to its own side, so the two
 *   lines never lie on top of each other.
 * - `via`: down through the rows it skips.
 */
export function linkShape(
  a: Rect,
  b: Rect,
  opts: { rail?: number | null; center?: Pt | null; via?: Pt[]; twoWay?: boolean },
): LinkShape {
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const via = opts.via ?? [];
  if (opts.rail != null) {
    const s = { x: a.x + a.w + 3, y: ac.y };
    const end = { x: b.x + b.w + 3, y: bc.y };
    const r = opts.rail;
    return {
      d: `M${s.x},${s.y} H${r} V${end.y} H${end.x}`,
      end,
      dir: { x: -1, y: 0 },
      mid: { x: r, y: (s.y + end.y) / 2 },
      tangent: { x: 0, y: 1 },
      side: { x: -1, y: 0 },
      line: polyPoints([s, { x: r, y: s.y }, { x: r, y: end.y }, end]),
    };
  }
  if (opts.center) {
    const center = opts.center;
    const m = { x: (ac.x + bc.x) / 2, y: (ac.y + bc.y) / 2 };
    let out = unit(m.x - center.x, m.y - center.y);
    if (opts.twoWay) {
      // To the left of the way it travels: the reverse link goes left of its own way, the other side.
      const t = unit(bc.x - ac.x, bc.y - ac.y);
      out = { x: t.y, y: -t.x };
    }
    const bow = Math.hypot(bc.x - ac.x, bc.y - ac.y) * (opts.twoWay ? 0.11 : 0.18);
    const c = { x: m.x + out.x * bow, y: m.y + out.y * bow };
    const s = boxEdgePoint(a, c.x, c.y);
    const end = boxEdgePoint(b, c.x, c.y);
    const mid = { x: 0.25 * s.x + 0.5 * c.x + 0.25 * end.x, y: 0.25 * s.y + 0.5 * c.y + 0.25 * end.y };
    return {
      d: `M${s.x},${s.y} Q${c.x},${c.y} ${end.x},${end.y}`,
      end,
      dir: unit(end.x - c.x, end.y - c.y),
      mid,
      tangent: unit(end.x - s.x, end.y - s.y),
      // A single link's label sits inside the ring, where there is room; one
      // of a two-way pair sits on its own outer side, away from its partner.
      side: opts.twoWay ? out : unit(center.x - mid.x, center.y - mid.y),
      line: quadPoints(s, c, end),
    };
  }
  if (via.length) {
    const first = via[0];
    const last = via[via.length - 1];
    const s = boxEdgePoint(a, first.x, first.y);
    const end = boxEdgePoint(b, last.x, last.y);
    const pts = [s, ...via, end];
    return {
      d: `M${s.x},${s.y} ` + via.map((p) => `L${p.x},${p.y}`).join(' ') + ` L${end.x},${end.y}`,
      end,
      dir: unit(end.x - last.x, end.y - last.y),
      mid: { x: (s.x + first.x) / 2, y: (s.y + first.y) / 2 },
      tangent: unit(first.x - s.x, first.y - s.y),
      side: { x: 1, y: 0 },
      line: polyPoints(pts),
    };
  }
  const s = boxEdgePoint(a, bc.x, bc.y);
  const end = boxEdgePoint(b, ac.x, ac.y);
  return {
    d: `M${s.x},${s.y} L${end.x},${end.y}`,
    end,
    dir: unit(end.x - s.x, end.y - s.y),
    mid: { x: (s.x + end.x) / 2, y: (s.y + end.y) / 2 },
    tangent: unit(end.x - s.x, end.y - s.y),
    side: { x: 1, y: 0 },
    line: polyPoints([s, end]),
  };
}

/** Whether a line passes through any of these parts (a pixel inside their edge counts). */
export function crossesParts(line: Pt[], parts: Rect[]): boolean {
  return parts.some((r) => line.some((p) => p.x > r.x + 1 && p.x < r.x + r.w - 1 && p.y > r.y + 1 && p.y < r.y + r.h - 1));
}

/**
 * A link that would cut through a part goes down the gaps instead: out of
 * the bottom of its part, straight down to the bottom of its row, across the
 * gap to the next row, straight through that row beside its parts (where a
 * waypoint kept room), and into the top of its part. Every slanted stretch
 * lies in a gap between rows, where no part is, so the line can never run
 * through a word (the breathing-control figure ran one through "Carotid and
 * aortic", 2026-12-17). `rows` is each row's top and bottom; `via`, the
 * waypoints it passes, with their rows.
 */
export function laneShape(
  a: Rect,
  b: Rect,
  rows: { from: { top: number; bottom: number }; to: { top: number; bottom: number } },
  via: { x: number; top: number; bottom: number }[],
): LinkShape {
  const clampX = (x: number, r: Rect) => Math.min(Math.max(x, r.x + 6), r.x + r.w - 6);
  const firstX = via.length ? via[0].x : b.x + b.w / 2;
  const sx = clampX(firstX, a);
  const raw: Pt[] = [
    { x: sx, y: a.y + a.h + 3 },
    { x: sx, y: rows.from.bottom + 3 },
  ];
  for (const w of via) raw.push({ x: w.x, y: w.top - 3 }, { x: w.x, y: w.bottom + 3 });
  const tx = clampX(raw[raw.length - 1].x, b);
  raw.push({ x: tx, y: rows.to.top - 3 }, { x: tx, y: b.y - 3 });
  return polyShape(raw);
}

/** A line through these points, in order: its arrow on the last stretch, its label by the longest. */
export function polyShape(raw: Pt[], side: Pt = { x: 1, y: 0 }): LinkShape {
  // A part as tall as its row needs no stub: drop points that land on the one before.
  const pts = raw.filter((p, i) => i === 0 || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 1);
  const end = pts[pts.length - 1];
  const before = pts[pts.length - 2] ?? pts[0];
  const len = (j: number) => Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
  let k = 1;
  for (let i = 1; i < pts.length; i++) if (len(i) > len(k)) k = i;
  const p = pts[k - 1];
  const q = pts[k];
  return {
    d: `M${pts[0].x},${pts[0].y} ` + pts.slice(1).map((pt) => `L${pt.x},${pt.y}`).join(' '),
    end,
    dir: unit(end.x - before.x, end.y - before.y),
    mid: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
    tangent: unit(q.x - p.x, q.y - p.y),
    side,
    line: polyPoints(pts),
  };
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const covers = (r: Rect, p: Pt) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
/** How far a line passes from a label's box, at its nearest. */
export const lineGap = (r: Rect, line: Pt[]) =>
  Math.min(...line.map((p) => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h))));
/** Pixels a label must sit nearer its own line than any other, so which line it names is never a guess. */
const NEARER = 4;

/**
 * A label's lines: kept whole when short, otherwise broken at the space
 * nearest its middle, so a long label is half as wide and fits beside its
 * line inside a phone-width drawing.
 */
export function labelLines(text: string, maxChars = 16): string[] {
  const t = text.trim();
  if (t.length <= maxChars) return [t];
  const spaces = [...t.matchAll(/ /g)].map((m) => m.index!);
  if (!spaces.length) return [t];
  const at = spaces.reduce((a, b) => (Math.abs(b - t.length / 2) < Math.abs(a - t.length / 2) ? b : a));
  return [t.slice(0, at), t.slice(at + 1)];
}

/**
 * A label past the drawing's edge is cut off mid-word ("sses, medial"), which
 * reads worse than a label lying across another line, so it costs more.
 */
const OUTSIDE = 3000;

/** Room kept clear round a label's words, so a line never grazes a letter. */
const LABEL_PAD = 3;

/**
 * Where each link's label goes, as the box its words take (padding
 * included). A label sits beside its own line at the line's middle, on the
 * side the line prefers, moved out just far enough that its box clears the
 * line; then, if it would land on a part, another label, any line or past
 * the drawing's edge, it moves further out, then tries the other side, then
 * slides along its line. Labels are placed in the order given, each keeping
 * clear of those before it. Where no place is clear, the words are
 * tried broken onto shorter lines. Where still none is, the label is set
 * on its own line, which breaks for it (`onLine`): two lines bowed close
 * together leave no room beside them that a reader would not take for the
 * other line's. Where even that is not clear (a drawing too small for its
 * words), the least bad place is kept: off the lines and parts first.
 */
/** How far a label may sit from its own line before setting it on the line reads better. */
const ADRIFT = 14;

/**
 * A label clear of everything but far from its line reads as another line's
 * ("low flow" in the corner, away from the arrow it names, 2026-12-21). Once
 * every label has its place, one adrift moves onto its own line where that is
 * clear of the parts, the other lines and the other labels.
 */
/** Whether a line with this label on it still reads as an arrow: its head clear, and enough of the rest to follow. */
function showsLine(r: Rect, line: Pt[]): boolean {
  const end = line[line.length - 1];
  let seen = 0;
  for (let i = 1; i < line.length; i++) {
    const step = Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
    if (!covers(r, line[i])) seen += step;
    else if (Math.hypot(end.x - line[i].x, end.y - line[i].y) < 14) return false;
  }
  return seen >= 26;
}

function bringHome(
  placed: Map<string, { rect: Rect; pick: number; onLine?: boolean }>,
  labels: { id: string; shape: LinkShape; sizes: { w: number; h: number }[] }[],
  parts: Rect[],
  bounds: { w: number; h: number },
  allLines: Pt[][],
) {
  for (const { id, shape, sizes } of labels) {
    const was = placed.get(id)!;
    if (was.onLine || lineGap(was.rect, shape.line) <= ADRIFT) continue;
    const { w, h } = { w: sizes[was.pick].w + LABEL_PAD * 2, h: sizes[was.pick].h + LABEL_PAD * 2 };
    for (const f of [0.5, 0.4, 0.6, 0.3, 0.7]) {
      const at = shape.line[Math.round(f * (shape.line.length - 1))];
      placed.set(id, { rect: { x: at.x - w / 2, y: at.y - h / 2, w, h }, pick: was.pick, onLine: true });
      if (showsLine(placed.get(id)!.rect, shape.line) && clearOf(id, placed, labels, parts, bounds, allLines)) break;
      placed.set(id, was);
    }
  }
}

function placeInOrder(
  labels: { id: string; shape: LinkShape; sizes: { w: number; h: number }[] }[],
  parts: Rect[],
  bounds: { w: number; h: number },
  allLines: Pt[][] = labels.map((l) => l.shape.line),
): Map<string, { rect: Rect; pick: number; onLine?: boolean }> {
  const placed = new Map<string, { rect: Rect; pick: number; onLine?: boolean }>();
  for (const { id, shape, sizes } of labels) {
    const best = { r: null as Rect | null, pick: 0, cost: Infinity, onLine: false };
    // Each way of setting the words (whole, then broken shorter), until one fits clear.
    for (const [pick, size] of sizes.entries()) {
      const w = size.w + LABEL_PAD * 2;
      const h = size.h + LABEL_PAD * 2;
      let n = { x: -shape.tangent.y, y: shape.tangent.x };
      if (n.x * shape.side.x + n.y * shape.side.y < 0) n = { x: -n.x, y: -n.y };
      const base = (w / 2) * Math.abs(n.x) + (h / 2) * Math.abs(n.y) + 1;
      // Anchors along the line: its middle first, then either side of it.
      const anchors = [0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78, 0.15, 0.85].map((f) => shape.line[Math.round(f * (shape.line.length - 1))]);
      for (const [ai, at] of anchors.entries()) {
        for (const sign of [1, -1]) {
          for (let extra = 0; extra <= 64; extra += 4) {
            const c = { x: at.x + n.x * sign * (base + extra), y: at.y + n.y * sign * (base + extra) };
            const r = { x: c.x - w / 2, y: c.y - h / 2, w, h };
            let cost = extra + ai * 6 + (sign < 0 ? 10 : 0) + pick * 40;
            if (shape.line.some((p) => covers(r, p))) cost += 10000;
            if (parts.some((p) => overlaps(r, p))) cost += 10000;
            if ([...placed.values()].some((p) => overlaps(r, p.rect))) cost += 10000;
            if (allLines.some((line) => line !== shape.line && line.some((p) => covers(r, p)))) cost += 1000;
            // Two labels side by side between two lines read as either's.
            const own = lineGap(r, shape.line);
            if (allLines.some((line) => line !== shape.line && lineGap(r, line) < own + NEARER)) cost += 1000;
            if (r.x < 0 || r.y < 0 || r.x + r.w > bounds.w || r.y + r.h > bounds.h) cost += OUTSIDE;
            if (cost < best.cost) Object.assign(best, { r, pick, cost, onLine: false });
          }
        }
        if (best.cost < 1000) break;
      }
      if (best.cost < 1000) break;
    }
    if (best.cost >= 1000) {
      // On the line itself, centred on a point of it, clear of everything else.
      for (const [pick, size] of sizes.entries()) {
        const w = size.w + LABEL_PAD * 2;
        const h = size.h + LABEL_PAD * 2;
        for (const [ai, f] of [0.5, 0.4, 0.6, 0.3, 0.7].entries()) {
          const at = shape.line[Math.round(f * (shape.line.length - 1))];
          const r = { x: at.x - w / 2, y: at.y - h / 2, w, h };
          let cost = 500 + ai * 6 + pick * 40;
          if (parts.some((p) => overlaps(r, p)) || [...placed.values()].some((p) => overlaps(r, p.rect))) cost += 10000;
          if (allLines.some((line) => line !== shape.line && line.some((p) => covers(r, p)))) cost += 1000;
          if (r.x < 0 || r.y < 0 || r.x + r.w > bounds.w || r.y + r.h > bounds.h) cost += OUTSIDE;
          if (cost < best.cost) Object.assign(best, { r, pick, cost, onLine: true });
        }
      }
    }
    placed.set(id, { rect: best.r!, pick: best.pick, ...(best.onLine ? { onLine: true } : {}) });
  }
  return placed;
}

/**
 * Labels placed in turn take the room they like best, which can leave a
 * later one nowhere. So when one is left with no clear place, it goes first
 * and the rest are placed again round it, a few times at most, and the order
 * that leaves fewest labels unclear is kept.
 */
export function placeLabels(
  labels: { id: string; shape: LinkShape; sizes: { w: number; h: number }[] }[],
  parts: Rect[],
  bounds: { w: number; h: number },
  allLines: Pt[][] = labels.map((l) => l.shape.line),
): Map<string, { rect: Rect; pick: number; onLine?: boolean }> {
  let order = labels;
  let best = { placed: placeInOrder(order, parts, bounds, allLines), stuck: Infinity };
  for (let tries = 0; tries <= labels.length; tries++) {
    const placed = tries === 0 ? best.placed : placeInOrder(order, parts, bounds, allLines);
    const stuck = order.filter((l) => !clearOf(l.id, placed, order, parts, bounds, allLines));
    if (stuck.length < best.stuck) best = { placed, stuck: stuck.length };
    if (!stuck.length) break;
    order = [...stuck, ...order.filter((l) => !stuck.includes(l))];
  }
  bringHome(best.placed, labels, parts, bounds, allLines);
  // Handed back in the order the labels came in.
  return new Map(labels.map((l) => [l.id, best.placed.get(l.id)!]));
}

/** Whether a placed label is clear: off parts, other labels, other lines and the edge, and plainly nearer its own line. */
function clearOf(
  id: string,
  placed: Map<string, { rect: Rect; onLine?: boolean }>,
  labels: { id: string; shape: LinkShape }[],
  parts: Rect[],
  bounds: { w: number; h: number },
  allLines: Pt[][],
): boolean {
  const { rect: r, onLine } = placed.get(id)!;
  const own = labels.find((l) => l.id === id)!.shape.line;
  if (parts.some((p) => overlaps(r, p))) return false;
  if ([...placed].some(([k, p]) => k !== id && overlaps(r, p.rect))) return false;
  if (!onLine && own.some((p) => covers(r, p))) return false;
  if (allLines.some((line) => line !== own && line.some((p) => covers(r, p)))) return false;
  if (r.x < 0 || r.y < 0 || r.x + r.w > bounds.w || r.y + r.h > bounds.h) return false;
  const gap = lineGap(r, own);
  return !allLines.some((line) => line !== own && lineGap(r, line) < gap + NEARER);
}
