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
const LP_R = 4.2; // the two dots and their gap

type Pt = { x: number; y: number };
type Box = { x: number; y: number; hw: number; hh: number };
type Seg = { a: Pt; b: Pt; r: number };
type Disc = { x: number; y: number; r: number };

export type LonePair = { x: number; y: number; ux: number; uy: number };
export type Placed = {
  atoms: { id: string; el: string; x: number; y: number; charge: number; lp: LonePair[]; chargeAt?: Pt }[];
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
const edge = (hw: number, c: number, s: number) => Math.min(Math.abs(c) > 1e-6 ? hw / Math.abs(c) : Infinity, Math.abs(s) > 1e-6 ? LABEL_H / Math.abs(s) : Infinity);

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
function spot(room: Room, c: Pt & { id: string; el: string }, r: number, gap: number, prefer: (a: number) => number) {
  const own: Box = { x: c.x, y: c.y, hw: halfWidth(c.el), hh: LABEL_H };
  let best = { score: -Infinity, p: c as Pt, a: 0 };
  for (const a of ANGLES) {
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    // Out along the ray until the mark clears its own letters by the gap (a ray leaving through a side needs more than r).
    let rr = edge(own.hw, cs, sn);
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
  for (const a of mol.atoms) {
    const p = P.get(a.id)!;
    room.boxes.push({ id: a.id, x: p.x, y: p.y, hw: halfWidth(a.el), hh: LABEL_H });
  }
  // Bonds stop short of the letters, wherever the bond meets them.
  const bonds: Placed['bonds'] = mol.bonds.map((b) => {
    const p = P.get(b.a)!;
    const q = P.get(b.b)!;
    const ea = mol.atoms.find((x) => x.id === b.a)!.el;
    const eb = mol.atoms.find((x) => x.id === b.b)!.el;
    const len = dist(p, q) || 1;
    const ux = (q.x - p.x) / len;
    const uy = (q.y - p.y) / len;
    const ca = edge(halfWidth(ea), ux, uy) + 2.5;
    const cb = edge(halfWidth(eb), ux, uy) + 2.5;
    const lines: [Pt, Pt][] = Array.from({ length: b.order }, (_, k) => {
      const off = (k - (b.order - 1) / 2) * 4.5;
      return [
        { x: p.x + ux * ca - uy * off, y: p.y + uy * ca + ux * off },
        { x: q.x - ux * cb - uy * off, y: q.y - uy * cb + ux * off },
      ];
    });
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
    const c = { ...p, id: a.id, el: a.el };
    const q = charge(mol, a.id);
    const lp: LonePair[] = [];
    // Lone pairs square to the page where it is clear (top, bottom, sides), as a chemist draws them.
    for (let k = 0; k < a.lp; k++) {
      const s = spot(room, c, LP_R, 1.2, (ang) => (ANGLES.findIndex((x) => x === ang) % 12 === 0 ? 1.5 : 0));
      const ux = Math.cos(s.a);
      const uy = Math.sin(s.a);
      lp.push({ x: s.p.x, y: s.p.y, ux, uy });
      room.discs.push({ x: s.p.x, y: s.p.y, r: LP_R });
    }
    let chargeAt: Pt | undefined;
    if (q !== 0) {
      const r = Math.abs(q) > 1 ? 7 : 4.6;
      const s = spot(room, c, r, 1.5, (ang) => (near(ang, -Math.PI / 4) ? 2 : near(ang, Math.PI * 1.75) ? 2 : ANGLES.findIndex((x) => x === ang) % 6 === 0 ? 0.8 : 0));
      chargeAt = s.p;
      room.discs.push({ x: s.p.x, y: s.p.y, r });
    }
    placedAtoms.set(a.id, { id: a.id, el: a.el, x: p.x, y: p.y, charge: q, lp, chargeAt });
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
        const e = edge(halfWidth(src.el), (t.x - src.x) / l, (t.y - src.y) / l) + 6;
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
        let rr = edge(halfWidth(t.el), cs, sn);
        const own: Box = { x: t.x, y: t.y, hw: halfWidth(t.el), hh: LABEL_H };
        while (boxDist({ x: t.x + cs * rr, y: t.y + sn * rr }, own) < 4) rr += 0.5;
        const p = { x: t.x + cs * rr, y: t.y + sn * rr };
        ends.push({ p, cost: Math.abs(off) * 1.2 - Math.min(room.clearance(p, 2, [targetId]), 6) * 1.5 });
      }
    } else {
      // Onto the atom as a new lone pair: clear spots around it, best about a right angle from where the bond was, so the curve hooks round.
      const s0 = starts[0].p;
      const dirTo = Math.atan2(s0.y - t.y, s0.x - t.x);
      const own: Box = { x: t.x, y: t.y, hw: halfWidth(t.el), hh: LABEL_H };
      for (const a of ANGLES) {
        const cs = Math.cos(a);
        const sn = Math.sin(a);
        let rr = edge(own.hw, cs, sn);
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
