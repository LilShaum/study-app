import { charge, type Arrow, type Molecule } from './mechanism';

/**
 * Where everything in a mechanism drawing goes, so that nothing touches:
 * lone pairs, charges and curved arrows are placed by measuring the space
 * around each atom (its letters, its bonds, its neighbours and what is
 * already placed), not at fixed spots. The file only gives atoms and bonds,
 * so this has to work for any molecule the generator writes, at any angle.
 *
 * Every mark is a small circle for the measuring: a lone pair is the circle
 * around its two dots, a charge the circle around its sign. A candidate spot
 * is scored by its clearance from everything already drawn, capped, plus a
 * small preference for where a chemist would put it (lone pairs square to
 * the page, a charge to the upper right), so the preference decides only
 * between spots that are all clear.
 */

const U = 46; // one bond length, in drawing units
const LABEL_H = 6.5; // half the height of an element's letters
const halfWidth = (el: string) => 5.5 + 4.5 * (el.length - 1);
/** The width of a hidden-hydrogen suffix: "H", or "H" and its small count. */
const hWidth = (h: number) => 10 + (h > 1 ? 6 : 0);
const LP_R = 4.2; // the two dots and their gap

type Pt = { x: number; y: number };
type Box = { x: number; y: number; hw: number; hh: number };
type Seg = { a: Pt; b: Pt; r: number };
type Disc = { x: number; y: number; r: number };

export type LonePair = { x: number; y: number; ux: number; uy: number };
/**
 * How an atom is written, skeletal style: a carbon bonded to another carbon
 * is a bare vertex (no letter); every other atom is its letter, with its
 * hidden hydrogens written beside it ("OH", "NH₃") on the side away from its
 * bonds.
 */
export type Label = { show: boolean; h: number; side: 'r' | 'l' | 'u' | 'd'; /** Where the hydrogens' text sits (its baseline point and anchor). */ hAt?: { x: number; y: number; anchor: 'start' | 'end' | 'middle' } };
export type Placed = {
  atoms: { id: string; el: string; x: number; y: number; charge: number; lp: LonePair[]; chargeAt?: Pt; label: Label }[];
  bonds: { a: string; b: string; lines: [Pt, Pt][] }[];
  arrows: { d: string; pts: Pt[]; end: Pt }[];
  bounds: { x: number; y: number; w: number; h: number };
};

const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);
function segDist(p: Pt, s: Seg) {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / l2));
  return Math.hypot(p.x - (s.a.x + t * dx), p.y - (s.a.y + t * dy)) - s.r;
}
const boxDist = (p: Pt, b: Box) => Math.hypot(Math.max(0, Math.abs(p.x - b.x) - b.hw), Math.max(0, Math.abs(p.y - b.y) - b.hh));
/** How far from the centre of a label its edge is, in the direction (c, s). */
const edge = (hw: number, c: number, s: number, hh = LABEL_H) => Math.min(Math.abs(c) > 1e-6 ? hw / Math.abs(c) : Infinity, Math.abs(s) > 1e-6 ? hh / Math.abs(s) : Infinity);

class Room {
  boxes: (Box & { id: string })[] = [];
  segs: (Seg & { ids: string[] })[] = [];
  discs: Disc[] = [];
  /** Clearance of a disc at p with radius r from everything, ignoring the named atoms' own labels. */
  clearance(p: Pt, r: number, ignore: string[] = []) {
    let m = Infinity;
    for (const b of this.boxes) if (!ignore.includes(b.id)) m = Math.min(m, boxDist(p, b) - r);
    for (const s of this.segs) m = Math.min(m, segDist(p, s) - r);
    for (const d of this.discs) m = Math.min(m, dist(p, d) - d.r - r);
    return m;
  }
}

const ANGLES = Array.from({ length: 48 }, (_, i) => (i * Math.PI * 2) / 48);
const near = (a: number, target: number) => {
  const d = Math.abs(((a - target + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return d < 0.01;
};

/** The best clear spot around an atom for a mark of radius r, at a gap `gap` beyond its letters. */
function spot(room: Room, c: Pt & { id: string }, own: Box, r: number, gap: number, prefer: (a: number) => number) {
  let best = { score: -Infinity, p: c as Pt, a: 0 };
  for (const a of ANGLES) {
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    // Out along the ray until the mark clears its own letters by the gap (a ray leaving through a side needs more than r).
    let rr = edge(own.hw, cs, sn, own.hh);
    while (boxDist({ x: c.x + cs * rr, y: c.y + sn * rr }, own) < gap + r) rr += 0.5;
    // A little further out is allowed where it is crowded, at a cost, so marks stay close to their atom when they can.
    for (const extra of [0, 2.5, 5]) {
      const p = { x: c.x + cs * (rr + extra), y: c.y + sn * (rr + extra) };
      const cl = room.clearance(p, r, []);
      // A mark must plainly belong to its atom: clearly nearer it than any other atom, never in the gap between two.
      const mine = dist(p, c);
      const other = Math.min(...room.boxes.filter((x) => x.id !== c.id).map((x) => dist(p, x)), Infinity);
      const owned = Math.min(0, other - mine * 2) * 0.4;
      const score = Math.min(cl, 7) + owned + prefer(a) - extra * 0.5;
      if (score > best.score) best = { score, p, a };
    }
  }
  return best;
}

/**
 * `next` is the molecule the arrows make: an arrow that leaves a pair on an
 * atom ends at that pair as the next drawing places it, so the head points
 * where the electrons end up.
 */
export function placeMolecule(mol: Molecule, arrows: Arrow[], next?: Molecule): Placed {
  const after = next && arrows.length ? placeMolecule(next, []) : undefined;
  const P = new Map(mol.atoms.map((a) => [a.id, { x: a.x * U, y: a.y * U }]));
  const room = new Room();
  const el = new Map(mol.atoms.map((a) => [a.id, a.el]));
  const nbs = (id: string) => mol.bonds.filter((b) => b.a === id || b.b === id).map((b) => (b.a === id ? b.b : b.a));
  const labels = new Map<string, Label>();
  const boxes = new Map<string, Box>();
  for (const a of mol.atoms) {
    const p = P.get(a.id)!;
    const show = a.el !== 'C' || !nbs(a.id).some((o) => el.get(o) === 'C');
    const h = show ? (a.h ?? 0) : 0;
    // The hydrogens go where no bond leaves: right if it is free, then left, above, below.
    const dirs = nbs(a.id).map((o) => Math.atan2(P.get(o)!.y - p.y, P.get(o)!.x - p.x));
    const room4 = (ang: number) => Math.min(Math.PI, ...dirs.map((d) => Math.abs(((d - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI)));
    const side = (['r', 'l', 'u', 'd'] as const).map((sd, i) => ({ sd, score: room4({ r: 0, l: Math.PI, u: -Math.PI / 2, d: Math.PI / 2 }[sd]) - i * 0.01 })).sort((m, n) => n.score - m.score)[0].sd;
    const hw0 = halfWidth(a.el);
    const hAt = !h
      ? undefined
      : side === 'r'
        ? { x: p.x + hw0 - 0.5, y: p.y + 5, anchor: 'start' as const }
        : side === 'l'
          ? { x: p.x - hw0 + 0.5, y: p.y + 5, anchor: 'end' as const }
          : { x: p.x, y: p.y + 5 + (side === 'u' ? -14 : 14), anchor: 'middle' as const };
    labels.set(a.id, { show, h, side, hAt });
    const hw = halfWidth(a.el);
    const sw = h ? hWidth(h) : 0;
    const box: Box = !show
      ? { x: p.x, y: p.y, hw: 2.5, hh: 2.5 }
      : side === 'r'
        ? { x: p.x + sw / 2, y: p.y, hw: hw + sw / 2, hh: LABEL_H }
        : side === 'l'
          ? { x: p.x - sw / 2, y: p.y, hw: hw + sw / 2, hh: LABEL_H }
          : { x: p.x, y: p.y + (side === 'u' ? -1 : 1) * (sw ? 6.5 : 0), hw: Math.max(hw, sw / 2), hh: LABEL_H + (sw ? 6.5 : 0) };
    boxes.set(a.id, box);
    room.boxes.push({ id: a.id, ...box });
  }
  /** How far a bond stops short of an atom's centre: at its letter's edge, or right at a bare vertex. */
  const clip = (id: string, ux: number, uy: number) => (labels.get(id)!.show ? edge(halfWidth(el.get(id)!), ux, uy) + 2.5 : 0);
  const ownBox = (id: string): Box => (labels.get(id)!.show ? { x: P.get(id)!.x, y: P.get(id)!.y, hw: halfWidth(el.get(id)!), hh: LABEL_H } : boxes.get(id)!);
  // Bonds stop short of the letters, wherever the bond meets them.
  const bonds: Placed['bonds'] = mol.bonds.map((b) => {
    const p = P.get(b.a)!;
    const q = P.get(b.b)!;
    const len = dist(p, q) || 1;
    const ux = (q.x - p.x) / len;
    const uy = (q.y - p.y) / len;
    const ca = clip(b.a, ux, uy);
    const cb = clip(b.b, ux, uy);
    const line = (off: number, ta: number, tb: number): [Pt, Pt] => [
      { x: p.x + ux * (ca + ta) - uy * off, y: p.y + uy * (ca + ta) + ux * off },
      { x: q.x - ux * (cb + tb) - uy * off, y: q.y - uy * (cb + tb) + ux * off },
    ];
    // A double bond at a bare vertex is drawn as a chemist draws it: the bond line, and a second, shorter
    // line on the side its neighbours are (inside a ring), so the vertex stays one clean point.
    const others = [...nbs(b.a).filter((o) => o !== b.b), ...nbs(b.b).filter((o) => o !== b.a)].map((o) => P.get(o)!);
    const lean = Math.sign(others.reduce((t, o) => t + (-uy * (o.x - p.x) + ux * (o.y - p.y)), 0));
    // C=O and the like, where the lettered end has nothing else bonded, stay two even lines, as drawn in books.
    const lone = (id: string) => labels.get(id)!.show && nbs(id).length === 1;
    const bare = (!labels.get(b.a)!.show || !labels.get(b.b)!.show) && !lone(b.a) && !lone(b.b);
    const inset = (id: string) => (labels.get(id)!.show ? 0 : len * 0.16);
    const lines: [Pt, Pt][] =
      b.order === 2 && bare && lean !== 0
        ? [line(0, 0, 0), line(lean * 5, inset(b.a), inset(b.b))]
        : b.order === 3 && bare
          ? [line(0, 0, 0), line(4.5, inset(b.a), inset(b.b)), line(-4.5, inset(b.a), inset(b.b))]
          : Array.from({ length: b.order }, (_, k) => line((k - (b.order - 1) / 2) * 4.5, 0, 0));
    const a0 = { x: p.x + ux * ca, y: p.y + uy * ca };
    const b0 = { x: q.x - ux * cb, y: q.y - uy * cb };
    room.segs.push({ a: a0, b: b0, r: 1 + (b.order - 1) * 2.25, ids: [b.a, b.b] });
    return { a: b.a, b: b.b, lines };
  });

  // Atoms with the most to place go first, so the crowded ones get their pick.
  const order = [...mol.atoms].sort((m, n) => n.lp + (charge(mol, n.id) ? 1 : 0) - (m.lp + (charge(mol, m.id) ? 1 : 0)));
  const placedAtoms = new Map<string, Placed['atoms'][number]>();
  for (const a of order) {
    const p = P.get(a.id)!;
    const c = { ...p, id: a.id };
    const own = ownBox(a.id);
    const q = charge(mol, a.id);
    const lp: LonePair[] = [];
    // Lone pairs square to the page where it is clear (top, bottom, sides), as a chemist draws them.
    for (let k = 0; k < a.lp; k++) {
      const s = spot(room, c, own, LP_R, 1.2, (ang) => (ANGLES.findIndex((x) => x === ang) % 12 === 0 ? 1.5 : 0));
      const ux = Math.cos(s.a);
      const uy = Math.sin(s.a);
      lp.push({ x: s.p.x, y: s.p.y, ux, uy });
      room.discs.push({ x: s.p.x, y: s.p.y, r: LP_R });
    }
    let chargeAt: Pt | undefined;
    if (q !== 0) {
      const r = Math.abs(q) > 1 ? 7 : 4.6;
      const s = spot(room, c, own, r, 1.5, (ang) => (near(ang, -Math.PI / 4) ? 2 : near(ang, Math.PI * 1.75) ? 2 : ANGLES.findIndex((x) => x === ang) % 6 === 0 ? 0.8 : 0));
      chargeAt = s.p;
      room.discs.push({ x: s.p.x, y: s.p.y, r });
    }
    placedAtoms.set(a.id, { id: a.id, el: a.el, x: p.x, y: p.y, charge: q, lp, chargeAt, label: labels.get(a.id)! });
  }

  // Arrows: from the lone pair (or bond) the electrons leave, to where they
  // go, curved to the side with the most room; each arrow then counts as
  // drawn for the next.
  const placedArrows: Placed['arrows'] = [];
  const arrowPts: Pt[][] = [];
  for (const ar of arrows) {
    const targetId = 'atom' in ar.to ? ar.to.atom : ar.to.lp;
    const t = placedAtoms.get(targetId)!;
    // Where it may start: any lone pair on the giving atom (the curve decides which reads best), or the bond's middle.
    let starts: { p: Pt; cost: number }[];
    let toward: Pt; // where the electrons come from, for the head's side
    if ('lp' in ar.from) {
      const src = placedAtoms.get(ar.from.lp)!;
      toward = src;
      starts = src.lp.map((l) => ({ p: { x: l.x + l.ux * 3, y: l.y + l.uy * 3 }, cost: dist(l, t) * 0.01 }));
      if (!starts.length) {
        // A pair already given away (a shown step redrawn): start at the edge facing the target.
        const l = dist(src, t) || 1;
        const e = clip(src.id, (t.x - src.x) / l, (t.y - src.y) / l) + 6;
        starts = [{ p: { x: src.x + ((t.x - src.x) / l) * e, y: src.y + ((t.y - src.y) / l) * e }, cost: 0 }];
      }
    } else {
      const pp = P.get(ar.from.bond[0])!;
      const qq = P.get(ar.from.bond[1])!;
      toward = pp;
      starts = [{ p: { x: (pp.x + qq.x) / 2, y: (pp.y + qq.y) / 2 }, cost: 0 }];
    }
    // Where it may end.
    let ends: { p: Pt; cost: number }[] = [];
    if ('atom' in ar.to) {
      // A new bond: the head stops at the target's edge, on the side the electrons come from.
      const l = dist(toward, t) || 1;
      const ux = (toward.x - t.x) / l;
      const uy = (toward.y - t.y) / l;
      for (const off of [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2]) {
        const cs = ux * Math.cos(off) - uy * Math.sin(off);
        const sn = ux * Math.sin(off) + uy * Math.cos(off);
        const own = ownBox(t.id);
        let rr = labels.get(t.id)!.show ? edge(own.hw, cs, sn) : 0;
        while (boxDist({ x: t.x + cs * rr, y: t.y + sn * rr }, own) < 4) rr += 0.5;
        const p = { x: t.x + cs * rr, y: t.y + sn * rr };
        ends.push({ p, cost: Math.abs(off) * 1.2 - Math.min(room.clearance(p, 2, [targetId]), 6) * 1.5 });
      }
    } else {
      // Onto the atom as a new lone pair: clear spots around it, best about a right angle from where the bond was, so the curve hooks round.
      const s0 = starts[0].p;
      const dirTo = Math.atan2(s0.y - t.y, s0.x - t.x);
      const own = ownBox(t.id);
      for (const a of ANGLES) {
        const cs = Math.cos(a);
        const sn = Math.sin(a);
        let rr = labels.get(t.id)!.show ? edge(own.hw, cs, sn) : 0;
        while (boxDist({ x: t.x + cs * rr, y: t.y + sn * rr }, own) < 6) rr += 0.5;
        const p = { x: t.x + cs * rr, y: t.y + sn * rr };
        const d = Math.abs(((a - dirTo + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        ends.push({ p, cost: Math.abs(d - Math.PI / 2.2) * 2.5 - Math.min(room.clearance(p, 3, []), 5) });
      }
      ends = ends.sort((m, n) => m.cost - n.cost).slice(0, 8);
      // Best of all: just outside the pair this arrow makes, where the next drawing shows it.
      const later = after?.atoms.find((x) => x.id === targetId);
      if (later && later.lp.length) {
        // The next drawing may have moved the atom (a leaving group drawn apart), so pairs are taken relative to it.
        const rel = (l: LonePair) => ({ ...l, x: l.x - later.x + t.x, y: l.y - later.y + t.y });
        const far = (l: LonePair) => Math.min(...t.lp.map((o) => dist(o, l)), Infinity);
        const fresh = later.lp.map(rel).reduce((m, n) => (far(n) > far(m) ? n : m));
        const p = { x: fresh.x + fresh.ux * 5.5, y: fresh.y + fresh.uy * 5.5 };
        if (room.clearance(p, 1.5, [targetId]) > 0.5) ends.unshift({ p, cost: -4 });
      }
    }
    let best = { score: -Infinity, d: '', pts: [] as Pt[], end: t as Pt };
    for (const st of starts)
      for (const en of ends) {
        const start = st.p;
        const end = en.p;
        const chord = dist(start, end) || 1;
        const nx = -(end.y - start.y) / chord;
        const ny = (end.x - start.x) / chord;
        for (const bulge of [0.35, -0.35, 0.55, -0.55, 0.8, -0.8, 1.1, -1.1]) {
          const h = Math.sign(bulge) * Math.max(Math.abs(chord * bulge), 22);
          const ctrl = { x: (start.x + end.x) / 2 + nx * h, y: (start.y + end.y) / 2 + ny * h };
          const pts = Array.from({ length: 25 }, (_, i) => {
            const s = i / 24;
            return { x: (1 - s) ** 2 * start.x + 2 * (1 - s) * s * ctrl.x + s * s * end.x, y: (1 - s) ** 2 * start.y + 2 * (1 - s) * s * ctrl.y + s * s * end.y };
          });
          // Clearance along the middle of the curve (its ends are meant to touch what they start from and point at).
          let cl = Infinity;
          for (const pt of pts.slice(3, -2)) {
            cl = Math.min(cl, room.clearance(pt, 1.5, []));
            for (const other of arrowPts) for (const o of other) cl = Math.min(cl, dist(pt, o) - 4);
          }
          // A curve that bows up reads most naturally; the caps keep taste a tie-break after clearance.
          const score = Math.min(cl, 8) - Math.abs(bulge) * 1.5 + (ctrl.y < Math.min(start.y, end.y) ? 0.6 : 0) - st.cost - en.cost;
          const f = (n: number) => n.toFixed(1);
          if (score > best.score) best = { score, d: `M${f(start.x)},${f(start.y)} Q${f(ctrl.x)},${f(ctrl.y)} ${f(end.x)},${f(end.y)}`, pts, end };
        }
      }
    placedArrows.push({ d: best.d, pts: best.pts, end: best.end });
    arrowPts.push(best.pts);
  }

  // The drawing's extent: every letter, mark and curve, so nothing is cut off or spills onto the text below.
  const xs: number[] = [];
  const ys: number[] = [];
  for (const b of room.boxes) {
    xs.push(b.x - b.hw, b.x + b.hw);
    ys.push(b.y - b.hh, b.y + b.hh);
  }
  for (const d of room.discs) {
    xs.push(d.x - d.r, d.x + d.r);
    ys.push(d.y - d.r, d.y + d.r);
  }
  for (const a of placedArrows)
    for (const p of a.pts) {
      xs.push(p.x);
      ys.push(p.y);
    }
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return {
    atoms: mol.atoms.map((a) => placedAtoms.get(a.id)!),
    bonds,
    arrows: placedArrows,
    bounds: { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 },
  };
}

/** One frame for every stage of a mechanism, so the drawing does not jump as the student steps through. */
export function frame(placed: Placed[], pad = 8) {
  const x0 = Math.min(...placed.map((p) => p.bounds.x)) - pad;
  const y0 = Math.min(...placed.map((p) => p.bounds.y)) - pad;
  const x1 = Math.max(...placed.map((p) => p.bounds.x + p.bounds.w)) + pad;
  const y1 = Math.max(...placed.map((p) => p.bounds.y + p.bounds.h)) + pad;
  return `${x0.toFixed(1)} ${y0.toFixed(1)} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}`;
}
