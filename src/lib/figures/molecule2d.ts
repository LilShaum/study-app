import type { Molecule } from './mechanism';


/**
 * Where each atom of a mechanism goes, worked out by the app, not written by
 * hand in the file (docs/proposals/mechanisms.md, 2026-12-11). The drawing
 * is the one a chemist makes: rings as regular polygons, rings that share an
 * edge drawn on either side of it, chains as zigzags at 120°, branches
 * spread into the widest gap around their atom, and a crowded branch
 * flipped over its bond. Units are bond lengths, y down.
 *
 * Between steps the drawing holds still: every part of a molecule that a
 * step did not change keeps its place, and only what was joined, cut or
 * moved is placed again, leaning toward where it came from. So a hydroxide
 * that attacks from the left ends up on the left, and the three hydrogens
 * of an SN2 carbon swing through, as the umbrella inverts.
 */

type Pt = { x: number; y: number };
type Pos = Map<string, Pt>;

const TAU = Math.PI * 2;
const norm = (a: number) => ((a % TAU) + TAU) % TAU;
const angDiff = (a: number, b: number) => Math.abs(((a - b + Math.PI * 3) % TAU) - Math.PI);
const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);

function neighbours(m: Molecule) {
  const nb = new Map<string, string[]>(m.atoms.map((a) => [a.id, []]));
  for (const b of m.bonds) {
    nb.get(b.a)?.push(b.b);
    nb.get(b.b)?.push(b.a);
  }
  return nb;
}

/** The separate molecules, each as its atoms' ids, in the order their first atom is written. */
export function pieces(m: Molecule): string[][] {
  const nb = neighbours(m);
  const seen = new Set<string>();
  const out: string[][] = [];
  for (const a of m.atoms) {
    if (seen.has(a.id)) continue;
    const piece: string[] = [];
    const todo = [a.id];
    seen.add(a.id);
    while (todo.length) {
      const x = todo.shift()!;
      piece.push(x);
      for (const o of nb.get(x)!) if (!seen.has(o)) {
        seen.add(o);
        todo.push(o);
      }
    }
    out.push(piece);
  }
  return out;
}

/** The smallest set of smallest rings: the shortest ring through each bond, kept while it adds a new ring. */
export function rings(m: Molecule): string[][] {
  const nb = neighbours(m);
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const candidates: string[][] = [];
  for (const b of m.bonds) {
    // Shortest path from b.a to b.b that does not use the bond itself.
    const prev = new Map<string, string>([[b.a, '']]);
    const todo = [b.a];
    while (todo.length && !prev.has(b.b)) {
      const x = todo.shift()!;
      for (const o of nb.get(x)!) {
        if (prev.has(o) || (x === b.a && o === b.b)) continue;
        prev.set(o, x);
        todo.push(o);
      }
    }
    if (!prev.has(b.b)) continue;
    const ring = [b.b];
    for (let x = prev.get(b.b)!; x; x = prev.get(x)!) ring.push(x);
    if (ring.length >= 3) candidates.push(ring);
  }
  candidates.sort((p, q) => p.length - q.length);
  // Keep rings whose bonds are independent of the ones kept (over GF(2)).
  const edgeIndex = new Map<string, number>(m.bonds.map((b, i) => [key(b.a, b.b), i]));
  const basis: bigint[] = [];
  const kept: string[][] = [];
  const seen = new Set<string>();
  for (const r of candidates) {
    const id = [...r].sort().join(',');
    if (seen.has(id)) continue;
    seen.add(id);
    let v = 0n;
    for (let i = 0; i < r.length; i++) v ^= 1n << BigInt(edgeIndex.get(key(r[i], r[(i + 1) % r.length]))!);
    for (const bv of basis) {
      const top = 1n << BigInt(bv.toString(2).length - 1);
      if (v & top) v ^= bv;
    }
    if (v === 0n) continue;
    basis.push(v);
    basis.sort((p, q) => (p > q ? -1 : 1));
    kept.push(r);
  }
  return kept;
}

/** Turns and mirrors `p` to best match `hint` on the atoms both have (least squares), then moves it onto the hint. */
function align(p: Pos, hint: Pos): Pos {
  const ids = [...p.keys()].filter((id) => hint.has(id));
  if (!ids.length) return p;
  const c = (m: Pos) => ({ x: ids.reduce((s, id) => s + m.get(id)!.x, 0) / ids.length, y: ids.reduce((s, id) => s + m.get(id)!.y, 0) / ids.length });
  const cp = c(p);
  const ch = c(hint);
  let best = { err: Infinity, f: (q: Pt) => q };
  for (const mirror of [1, -1]) {
    let sxx = 0;
    let sxy = 0;
    for (const id of ids) {
      const a = p.get(id)!;
      const b = hint.get(id)!;
      const ax = a.x - cp.x;
      const ay = (a.y - cp.y) * mirror;
      const bx = b.x - ch.x;
      const by = b.y - ch.y;
      sxx += ax * bx + ay * by;
      sxy += ax * by - ay * bx;
    }
    const th = ids.length > 1 ? Math.atan2(sxy, sxx) : 0;
    const f = (q: Pt) => {
      const x = q.x - cp.x;
      const y = (q.y - cp.y) * mirror;
      return { x: ch.x + x * Math.cos(th) - y * Math.sin(th), y: ch.y + x * Math.sin(th) + y * Math.cos(th) };
    };
    const err = ids.reduce((s, id) => s + dist(f(p.get(id)!), hint.get(id)!) ** 2, 0) + (mirror < 0 ? 1e-6 : 0);
    if (err < best.err) best = { err, f };
  }
  return new Map([...p].map(([id, q]) => [id, best.f(q)]));
}

const linear = (m: Molecule, id: string) => {
  const bs = m.bonds.filter((b) => b.a === id || b.b === id);
  return bs.length === 2 && (bs.some((b) => b.order === 3) || bs.every((b) => b.order === 2));
};

/**
 * Lays out one molecule (the atoms `ids`). Atoms in `fixed` keep their place;
 * the rest are placed from them outward. `was` holds where atoms were before
 * (the last step, or the file's hint), so a branch leans the way it came.
 */
export function layoutPiece(m: Molecule, ids: string[], fixed: Pos = new Map(), was: Pos = new Map()): Pos {
  const inPiece = new Set(ids);
  const nb = neighbours(m);
  const P: Pos = new Map([...fixed].filter(([id]) => inPiece.has(id)));
  const sub = { atoms: m.atoms.filter((a) => inPiece.has(a.id)), bonds: m.bonds.filter((b) => inPiece.has(b.a) && inPiece.has(b.b)) };
  const rs = rings(sub);

  // Ring systems: rings that share an atom, laid out as polygons from one seed ring outward.
  const polygon = (ring: string[], centre: Pt, start: number, dir: number) => {
    const r = 1 / (2 * Math.sin(Math.PI / ring.length));
    ring.forEach((id, i) => {
      if (P.has(id)) return;
      const a = start + (dir * TAU * i) / ring.length;
      P.set(id, { x: centre.x + r * Math.cos(a), y: centre.y + r * Math.sin(a) });
    });
  };
  const centroidOf = (list: string[]) => {
    const pts = list.filter((id) => P.has(id)).map((id) => P.get(id)!);
    return pts.length ? { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length } : { x: 0, y: 0 };
  };
  const placeRing = (ring: string[]) => {
    const n = ring.length;
    const placed = ring.map((id) => P.has(id));
    const count = placed.filter(Boolean).length;
    if (count === n) return;
    const sysCentre = centroidOf([...P.keys()]);
    if (count === 0) {
      // A seed ring: flat side down, as rings are drawn.
      polygon(ring, P.size ? { x: sysCentre.x + 3, y: sysCentre.y } : { x: 0, y: 0 }, -Math.PI / 2 + (n % 2 ? 0 : Math.PI / n), 1);
      return;
    }
    // Runs of unplaced atoms between placed ones, walking round the ring.
    const startAt = placed.findIndex((v, i) => v && !placed[(i + 1) % n]);
    for (let s = 0, i = startAt; s < n; s++) {
      const a = (i + s) % n;
      if (!(placed[a] && !placed[(a + 1) % n])) continue;
      const run: string[] = [];
      let j = (a + 1) % n;
      while (!placed[j]) {
        run.push(ring[j]);
        j = (j + 1) % n;
      }
      const A = P.get(ring[a])!;
      const B = P.get(ring[j])!;
      if (count === 1) {
        // Spiro: the ring hangs off one atom, away from the rest.
        const out = Math.atan2(A.y - sysCentre.y, A.x - sysCentre.x) || 0;
        const r = 1 / (2 * Math.sin(Math.PI / n));
        polygon([ring[a], ...run], { x: A.x + r * Math.cos(out), y: A.y + r * Math.sin(out) }, out + Math.PI, 1);
        return;
      }
      const chord = dist(A, B);
      const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      let nx = -(B.y - A.y) / (chord || 1);
      let ny = (B.x - A.x) / (chord || 1);
      if (nx * (mid.x - sysCentre.x) + ny * (mid.y - sysCentre.y) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const r = 1 / (2 * Math.sin(Math.PI / n));
      const middle = ring.filter((_, k) => placed[k] && k !== a && k !== j).map((id) => P.get(id)!);
      if (chord < 2 * r - 1e-6) {
        // On the ring's own circle: of the two circles through A and B, the one the drawn ring atoms lie on
        // (for a fused ring, which has none, the one away from what is drawn), and the run spaced evenly round it.
        const h = Math.sqrt(r * r - (chord / 2) ** 2);
        const cands = [1, -1].map((sg) => ({ x: mid.x + nx * h * sg, y: mid.y + ny * h * sg }));
        const err = (c: Pt) => (middle.length ? middle.reduce((t, q) => t + Math.abs(dist(c, q) - r), 0) : 0);
        const expected = ((run.length + 1) * TAU) / n;
        const others = [...P].filter(([id]) => !ring.includes(id)).map(([, q]) => q).concat(middle);
        // Each circle and each way round it: the arc should be as long as the run needs, keep clear of the
        // ring's drawn atoms, and not land on anything already drawn (a bridged ring would otherwise
        // retrace the ring it shares three atoms with).
        let best = { cost: Infinity, pts: [] as Pt[] };
        for (const c of cands)
          for (const d of [1, -1]) {
            const ta = Math.atan2(A.y - c.y, A.x - c.x);
            const tb = Math.atan2(B.y - c.y, B.x - c.x);
            const span = d > 0 ? norm(tb - ta) : norm(ta - tb);
            const inArc = middle.every((q) => {
              const t = Math.atan2(q.y - c.y, q.x - c.x);
              return d > 0 ? norm(t - ta) > span : norm(ta - t) > span;
            });
            const pts = run.map((_, k) => {
              const t = ta + (d * span * (k + 1)) / (run.length + 1);
              return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) };
            });
            const clash = pts.reduce((t, q) => t + others.reduce((u, o) => u + Math.max(0, 0.8 - dist(q, o)), 0), 0);
            const cost = Math.abs(span - expected) + (inArc ? 0 : 10) + 20 * clash + 2 * err(c);
            if (cost < best.cost) best = { cost, pts };
          }
        run.forEach((id, k) => P.set(id, best.pts[k]));
      } else {
        // Too far apart for the ring's circle: an arc bowing away from what is drawn.
        const k = run.length + 1;
        const bulge = Math.max(0.7, Math.sqrt(Math.max(0, k * k - chord * chord)) / 2);
        run.forEach((id, t) => {
          const u = (t + 1) / k;
          P.set(id, { x: A.x + (B.x - A.x) * u + nx * bulge * Math.sin(Math.PI * u), y: A.y + (B.y - A.y) * u + ny * bulge * Math.sin(Math.PI * u) });
        });
      }
    }
  };
  // A bridged pair of rings (sharing three or more atoms, as norbornane's two five-rings do) is drawn the way
  // a textbook draws it: the outer ring as a polygon and the bridge across it, bowed so it reads as a bridge.
  const bridges: { p: string; q: string; across: string[] }[] = [];
  const outer: string[][] = [];
  for (let i = 0; i < rs.length; i++)
    for (let j = i + 1; j < rs.length; j++) {
      const sh = rs[i].filter((id) => rs[j].includes(id));
      if (sh.length < 3 || bridges.some((b) => [b.p, b.q, ...b.across].some((id) => sh.includes(id)))) continue;
      // The shared atoms form a path along both rings; its two ends are the bridgeheads.
      const ends = sh.filter((id) => {
        const k = rs[i].indexOf(id);
        const n = rs[i].length;
        return !sh.includes(rs[i][(k + 1) % n]) || !sh.includes(rs[i][(k + n - 1) % n]);
      });
      if (ends.length !== 2) continue;
      const [p0, q0] = ends;
      // Walk a ring from one end to the other the way that avoids the shared path.
      const walk = (r: string[], from: string, to: string) => {
        const n = r.length;
        for (const step of [1, n - 1]) {
          const path = [from];
          let k = r.indexOf(from);
          while (r[k] !== to) {
            k = (k + step) % n;
            path.push(r[k]);
          }
          if (path.slice(1, -1).every((id) => !sh.includes(id))) return path;
        }
        return undefined;
      };
      const a = walk(rs[i], p0, q0);
      const b = walk(rs[j], q0, p0);
      if (!a || !b) continue;
      outer.push([...a, ...b.slice(1, -1)]);
      bridges.push({ p: p0, q: q0, across: sh.filter((id) => id !== p0 && id !== q0) });
    }
  const placeBridge = ({ p, q, across }: (typeof bridges)[number]) => {
    const A = P.get(p);
    const B = P.get(q);
    if (!A || !B) return;
    const k = across.length + 1;
    const chord = dist(A, B) || 1;
    const nx = -(B.y - A.y) / chord;
    const ny = (B.x - A.x) / chord;
    const at = (bulge: number, t: number) => ({ x: A.x + (B.x - A.x) * t + nx * bulge * Math.sin(Math.PI * t), y: A.y + (B.y - A.y) * t + ny * bulge * Math.sin(Math.PI * t) });
    // Bow it just enough that its bonds come out about one bond long, and never so little it reads as a straight line.
    let bulge = 0.35;
    for (let lo = 0.35, hi = 3, it = 0; it < 30; it++) {
      bulge = (lo + hi) / 2;
      let len = 0;
      for (let t = 0; t < k; t++) len += dist(at(bulge, t / k), at(bulge, (t + 1) / k));
      if (len < k) lo = bulge;
      else hi = bulge;
    }
    if (chord / k > 1) bulge = 0.35;
    across.forEach((id, t) => {
      if (!P.has(id)) P.set(id, at(bulge, (t + 1) / k));
    });
  };
  if (rs.length) {
    const left = [...outer, ...rs.filter((r) => !bridges.some((b) => b.across.some((id) => r.includes(id))))].sort(
      (p, q) => Number(outer.includes(q)) - Number(outer.includes(p)) || Math.abs(p.length - 6) - Math.abs(q.length - 6),
    );
    // Rings touching what is already placed go first, then a new seed for the next system.
    while (left.length) {
      let i = left.findIndex((r) => r.some((id) => P.has(id)));
      if (i < 0) i = 0;
      const ring = left.splice(i, 1)[0];
      if (P.size && !ring.some((id) => P.has(id)) && [...P.keys()].length) {
        // A second, separate ring system: grow the chain to it first, so it lands where its bonds lead.
        left.push(ring);
        if (!growOnce()) {
          placeRing(ring);
          left.pop();
        }
        continue;
      }
      placeRing(ring);
    }
  }
  bridges.forEach(placeBridge);
  if (!P.size) {
    // No ring and nothing fixed: start from the atom with the most bonds.
    const start = [...ids].sort((a, b) => nb.get(b)!.length - nb.get(a)!.length)[0];
    P.set(start, was.get(start) ? { ...was.get(start)! } : { x: 0, y: 0 });
  }
  while (growOnce());

  // Anything still unplaced (cannot happen in one piece, but never leave an atom out).
  for (const id of ids) if (!P.has(id)) P.set(id, { x: 0, y: 0 });
  untangle();
  return P;

  /** Places the unplaced neighbours of one placed atom; false when nothing is left to place. */
  function growOnce(): boolean {
    for (const id of [...P.keys()]) {
      const U = nb.get(id)!.filter((o) => inPiece.has(o) && !P.has(o));
      if (!U.length) continue;
      const here = P.get(id)!;
      const placedAngles = nb.get(id)!.filter((o) => P.has(o)).map((o) => Math.atan2(P.get(o)!.y - here.y, P.get(o)!.x - here.x));
      // Heavier branches first, so they get the main directions.
      const size = (o: string) => (m.atoms.find((a) => a.id === o)!.el === 'H' ? 0 : 1 + nb.get(o)!.length);
      U.sort((a, b) => size(b) - size(a));
      const wasDir = (o: string) => {
        const w = was.get(o);
        const h = was.get(id) ?? here;
        return w && dist(w, h) > 0.05 ? Math.atan2(w.y - h.y, w.x - h.x) : undefined;
      };
      let slots: number[];
      if (!placedAngles.length) {
        // Free all round: even spread, turned to match where the atoms were.
        const n = U.length;
        let bestOff = n === 1 ? 0 : -Math.PI / 6;
        let bestCost = Infinity;
        for (let k = 0; k < 24; k++) {
          const off = (k * TAU) / 24;
          const cost = assignCost(U.map(wasDir), Array.from({ length: n }, (_, i) => off + ((n === 2 && !linear(m, id) ? TAU / 3 : TAU / n) * i)));
          if (cost < bestCost - 1e-9) {
            bestCost = cost;
            bestOff = off;
          }
        }
        // Two bonds bend at 120 degrees unless the atom is linear; three or more spread evenly.
        const step = n === 2 && !linear(m, id) ? TAU / 3 : TAU / n;
        const at = (off: number) => Array.from({ length: n }, (_, i) => off + step * i);
        slots = at(bestOff);
        if (U.every((o) => wasDir(o) === undefined)) slots = n === 2 && step < Math.PI ? [Math.PI + Math.PI / 6, -Math.PI / 6] : at(n === 1 ? 0 : -Math.PI / 6);
      } else if (placedAngles.length === 1 && U.length === 1) {
        const back = placedAngles[0];
        if (linear(m, id)) slots = [back + Math.PI];
        else {
          // Zigzag: turn the other way from the last bend along the chain; at a fresh start, the side the atom came from or the clearer side.
          const options = [back + Math.PI - Math.PI / 3, back + Math.PI + Math.PI / 3];
          const p = nb.get(id)!.find((o) => P.has(o))!;
          const before = nb.get(p)!.filter((o) => o !== id && P.has(o));
          const w = wasDir(U[0]);
          let pick: number;
          if (w !== undefined) pick = angDiff(options[0], w) <= angDiff(options[1], w) ? 0 : 1;
          else if (before.length === 1) {
            const q = P.get(before[0])!;
            const pp = P.get(p)!;
            const bend = (pp.x - q.x) * (here.y - pp.y) - (pp.y - q.y) * (here.x - pp.x);
            pick = bend > 0 ? 0 : 1;
          } else pick = clearance(here, options[0]) >= clearance(here, options[1]) - 1e-6 ? 0 : 1;
          slots = [options[pick]];
        }
      } else {
        // Into the widest gap between the bonds already drawn.
        const sorted = placedAngles.map(norm).sort((a, b) => a - b);
        let gapStart = sorted[sorted.length - 1];
        let gap = TAU - (sorted[sorted.length - 1] - sorted[0]);
        for (let i = 1; i < sorted.length; i++)
          if (sorted[i] - sorted[i - 1] > gap) {
            gap = sorted[i] - sorted[i - 1];
            gapStart = sorted[i - 1];
          }
        if (sorted.length === 1) {
          gapStart = sorted[0];
          gap = TAU;
        }
        slots = U.map((_, i) => gapStart + (gap * (i + 1)) / (U.length + 1));
      }
      // Give each atom the slot nearest where it was (small counts: try every order).
      const order = bestOrder(U.map(wasDir), slots);
      U.forEach((o, i) => {
        const a = slots[order[i]];
        P.set(o, { x: here.x + Math.cos(a), y: here.y + Math.sin(a) });
      });
      return true;
    }
    return false;
  }

  function clearance(from: Pt, a: number) {
    const p = { x: from.x + Math.cos(a), y: from.y + Math.sin(a) };
    let c = 3;
    for (const q of P.values()) if (q !== from) c = Math.min(c, dist(p, q));
    return c;
  }

  /** Flips crowded branches over their bond until nothing sits on anything else. */
  function untangle() {
    const crowd = () => {
      let s = 0;
      const list = [...P];
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const d = dist(list[i][1], list[j][1]);
          if (d < 0.9 && !nb.get(list[i][0])!.includes(list[j][0])) s += (0.9 - d) ** 2;
        }
      return s;
    };
    const ringBond = (a: string, b: string) => rs.some((r) => r.includes(a) && r.includes(b) && Math.abs(r.indexOf(a) - r.indexOf(b)) % (r.length - 1) <= 1);
    let score = crowd();
    for (let pass = 0; pass < 4 && score > 1e-6; pass++) {
      for (const b of sub.bonds) {
        if (ringBond(b.a, b.b)) continue;
        for (const [root, other] of [[b.a, b.b], [b.b, b.a]]) {
          // The side beyond `other`, cut at the bond.
          const side = new Set([other]);
          const todo = [other];
          while (todo.length) {
            const x = todo.pop()!;
            for (const o of nb.get(x)!)
              if (inPiece.has(o) && !side.has(o) && !(x === other && o === root)) {
                side.add(o);
                todo.push(o);
              }
          }
          if (side.has(root) || side.size > ids.length / 2 + 0.5 || [...side].some((id) => fixed.has(id))) continue;
          const A = P.get(root)!;
          const B = P.get(other)!;
          const dx = B.x - A.x;
          const dy = B.y - A.y;
          const l2 = dx * dx + dy * dy || 1;
          const keep = new Map([...side].map((id) => [id, P.get(id)!]));
          for (const id of side) {
            const q = P.get(id)!;
            const t = ((q.x - A.x) * dx + (q.y - A.y) * dy) / l2;
            const fx = A.x + t * dx;
            const fy = A.y + t * dy;
            P.set(id, { x: 2 * fx - q.x, y: 2 * fy - q.y });
          }
          const s = crowd();
          if (s < score - 1e-6) score = s;
          else for (const [id, q] of keep) P.set(id, q);
        }
      }
    }
  }
}

function assignCost(dirs: (number | undefined)[], slots: number[]) {
  const order = bestOrder(dirs, slots);
  return dirs.reduce<number>((s, d, i) => s + (d === undefined ? 0 : angDiff(d, slots[order[i]])), 0);
}

/** Which slot each atom takes: the order with the least turning from where each was. */
function bestOrder(dirs: (number | undefined)[], slots: number[]): number[] {
  const n = dirs.length;
  const ident = dirs.map((_, i) => i);
  if (n <= 1 || dirs.every((d) => d === undefined)) return ident;
  const cost = (perm: number[]) => dirs.reduce<number>((s, d, i) => s + (d === undefined ? 0 : angDiff(d, slots[perm[i]])), 0);
  if (n <= 5) {
    let best = ident;
    let bestC = cost(ident);
    const permute = (arr: number[], k: number) => {
      if (k === arr.length) {
        const c = cost(arr);
        if (c < bestC - 1e-9) {
          bestC = c;
          best = [...arr];
        }
        return;
      }
      for (let i = k; i < arr.length; i++) {
        [arr[k], arr[i]] = [arr[i], arr[k]];
        permute(arr, k + 1);
        [arr[k], arr[i]] = [arr[i], arr[k]];
      }
    };
    permute([...ident], 0);
    return best;
  }
  return ident;
}

/** Moves molecules apart until each is at least `gap` from every other (the smaller one moves). */
function spread(groups: string[][], P: Pos, gapOf: (i: number, j: number) => number) {
  for (let iter = 0; iter < 40; iter++) {
    let moved = false;
    for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        let best = { d: Infinity, a: '', b: '' };
        for (const a of groups[i]) for (const b of groups[j]) {
          const d = dist(P.get(a)!, P.get(b)!);
          if (d < best.d) best = { d, a, b };
        }
        const gap = gapOf(i, j);
        if (best.d >= gap - 1e-3) continue;
        const [mover, still, from, to] = groups[i].length <= groups[j].length ? [groups[i], groups[j], best.a, best.b] : [groups[j], groups[i], best.b, best.a];
        void still;
        const pa = P.get(from)!;
        const pb = P.get(to)!;
        let ux = pa.x - pb.x;
        let uy = pa.y - pb.y;
        const l = Math.hypot(ux, uy);
        if (l < 1e-6) {
          ux = 1;
          uy = 0;
        } else {
          ux /= l;
          uy /= l;
        }
        const k = gap - best.d + 0.02;
        for (const id of mover) {
          const q = P.get(id)!;
          P.set(id, { x: q.x + ux * k, y: q.y + uy * k });
        }
        moved = true;
      }
    if (!moved) break;
  }
}

const GAP = 1.6; // between separate molecules
const APART = 1.9; // a piece that has just left

const withPos = (m: Molecule, P: Pos): Molecule => ({ atoms: m.atoms.map((a) => ({ ...a, ...P.get(a.id)! })), bonds: m.bonds.map((b) => ({ ...b })) });

/**
 * The first drawing. With the file's places (`hinted`), each molecule is
 * laid out properly and turned to face the way the file drew it. Without
 * them, molecules are set left to right, each turned so the atoms that the
 * first arrows join face each other.
 */
export function layoutStart(m: Molecule, hinted: boolean, firstPairs: [string, string][] = []): Molecule {
  const hint: Pos = new Map(m.atoms.map((a) => [a.id, { x: a.x, y: a.y }]));
  const groups = pieces(m);
  const P: Pos = new Map();
  if (hinted) {
    for (const g of groups) for (const [id, q] of align(layoutPiece(m, g, new Map(), hint), hint)) P.set(id, q);
  } else {
    let right = 0;
    groups.forEach((g, gi) => {
      const raw = layoutPiece(m, g);
      // The atom here that reacts with a molecule already placed, and its partner.
      const pair = firstPairs.find(([a, b]) => (g.includes(a) && P.has(b)) || (g.includes(b) && P.has(a)));
      const mine = pair ? (g.includes(pair[0]) ? pair[0] : pair[1]) : undefined;
      const theirs = pair ? (mine === pair[0] ? pair[1] : pair[0]) : undefined;
      // The first molecule's reacting atom faces right, toward what comes next.
      const outgoing = gi === 0 ? firstPairs.map(([a, b]) => (g.includes(a) && !g.includes(b) ? a : g.includes(b) && !g.includes(a) ? b : '')).find(Boolean) : undefined;
      let best = { score: Infinity, pos: raw };
      for (const mirror of [1, -1])
        for (let k = 0; k < 24; k++) {
          const th = (k * TAU) / 24;
          const pos: Pos = new Map([...raw].map(([id, q]) => [id, { x: q.x * Math.cos(th) - q.y * mirror * Math.sin(th), y: q.x * Math.sin(th) + q.y * mirror * Math.cos(th) }]));
          const xs = [...pos.values()].map((q) => q.x);
          const ys = [...pos.values()].map((q) => q.y);
          const dx = (gi === 0 ? 0 : right + GAP) - Math.min(...xs);
          const dy = -(Math.min(...ys) + Math.max(...ys)) / 2;
          for (const [id, q] of pos) pos.set(id, { x: q.x + dx, y: q.y + dy });
          let score = (Math.max(...ys) - Math.min(...ys)) * 0.05 + k * 1e-4 + (mirror < 0 ? 1e-3 : 0);
          if (mine && theirs) score += dist(pos.get(mine)!, P.get(theirs)!);
          if (outgoing) score -= pos.get(outgoing)!.x * 0.5;
          if (score < best.score) best = { score, pos };
        }
      for (const [id, q] of best.pos) P.set(id, q);
      right = Math.max(...g.map((id) => P.get(id)!.x));
    });
  }
  spread(groups, P, () => GAP);
  return withPos(m, P);
}

/**
 * The drawing after a step. `prev` is the last drawing (with places), `next`
 * the molecule the arrows made (its places copied from `prev`).
 */
export function layoutNext(prev: Molecule, next: Molecule): Molecule {
  const was: Pos = new Map(prev.atoms.map((a) => [a.id, { x: a.x, y: a.y }]));
  const before = pieces(prev);
  const after = pieces(next);
  const nbPrev = neighbours(prev);
  const nbNext = neighbours(next);
  const ringKey = (m: Molecule, ids: Set<string>) => rings(m).filter((r) => r.every((id) => ids.has(id))).map((r) => [...r].sort().join(',')).sort().join(';');
  const P: Pos = new Map();
  for (const g of after) {
    const set = new Set(g);
    // The molecule this one mostly came from: its unchanged part stays put.
    const core = before.map((q) => q.filter((id) => set.has(id))).sort((a, b) => b.length - a.length)[0];
    const coreSet = new Set(core);
    // A ring that opened or closed anywhere in this molecule means a fresh drawing, turned to match.
    const sameRings = ringKey(prev, set) === ringKey(next, set);
    const changed = (id: string) => [...nbPrev.get(id)!].sort().join() !== [...nbNext.get(id)!].sort().join();
    let pos: Pos;
    if (!sameRings) {
      pos = align(layoutPiece(next, g), was);
    } else {
      const fixed: Pos = new Map();
      for (const id of core) {
        // A lone end that moved (a proton passed on) is placed again, and so are the ends around an atom whose bonds changed, so they spread round it evenly.
        if (nbNext.get(id)!.length <= 1 && (changed(id) || nbNext.get(id)!.some((o) => changed(o)))) continue;
        fixed.set(id, was.get(id)!);
      }
      if (!fixed.size) {
        const untouched = g.every((id) => coreSet.has(id) && !changed(id));
        pos = untouched ? new Map(g.map((id) => [id, was.get(id)!])) : align(layoutPiece(next, g, new Map(), was), was);
      } else pos = layoutPiece(next, g, fixed, was);
    }
    for (const [id, q] of pos) P.set(id, q);
  }
  // A molecule that has just come apart from another is set clearly apart.
  const cameFrom = after.map((g) => before.findIndex((q) => q.includes(g[0])));
  spread(after, P, (i, j) => (cameFrom[i] === cameFrom[j] ? APART : GAP));
  return withPos(next, P);
}

