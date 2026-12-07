/**
 * A checking engine for curved-arrow mechanisms (docs/proposals/
 * figure-pipeline.md, decided 2026-12-05). A molecule is atoms, bonds and
 * lone pairs; an arrow moves one pair of electrons from a lone pair or a
 * bond to an atom or between two atoms. The engine applies arrows and
 * checks the result by chemistry, not by matching text: no atom may hold
 * more electrons than its shell (two for H, eight for C, N, O, F), and
 * formal charges follow from the electrons. So a step the generator wrote
 * wrong is caught on import, and a student's arrows are marked by what they
 * do, whichever correct order they are drawn in.
 */

export type Atom = { id: string; el: string; lp: number; x: number; y: number };
export type Bond = { a: string; b: string; order: number };
export type Molecule = { atoms: Atom[]; bonds: Bond[] };
/**
 * From a lone pair on an atom, or from a bond [p, q]; to an atom (a new bond
 * from the lone pair's atom, or from p) or onto an atom as a lone pair.
 */
export type Arrow = { from: { lp: string } | { bond: [string, string] }; to: { atom: string } | { lp: string } };

const VALENCE: Record<string, number> = { H: 1, C: 4, N: 5, O: 6, F: 7, Cl: 7, Br: 7, I: 7, S: 6, P: 5 };
const SHELL = (el: string) => (el === 'H' ? 2 : 8);

const clone = (m: Molecule): Molecule => ({ atoms: m.atoms.map((a) => ({ ...a })), bonds: m.bonds.map((b) => ({ ...b })) });
const bondOf = (m: Molecule, a: string, b: string) => m.bonds.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
const atom = (m: Molecule, id: string) => m.atoms.find((a) => a.id === id);

const bondOrderSum = (m: Molecule, id: string) => m.bonds.reduce((s, b) => s + (b.a === id || b.b === id ? b.order : 0), 0);
const electrons = (m: Molecule, id: string) => 2 * atom(m, id)!.lp + 2 * bondOrderSum(m, id);
export const charge = (m: Molecule, id: string) => {
  const a = atom(m, id)!;
  return (VALENCE[a.el] ?? 4) - 2 * a.lp - bondOrderSum(m, id);
};

export type StepResult = { ok: true; molecule: Molecule } | { ok: false; why: string };

/** Applies the arrows of one step together (a step's arrows happen at once), then checks every atom. */
export function applyStep(m0: Molecule, arrows: Arrow[]): StepResult {
  const m = clone(m0);
  for (const ar of arrows) {
    // Where the pair starts.
    let startAtom: string;
    if ('lp' in ar.from) {
      const a = atom(m, ar.from.lp);
      if (!a) return { ok: false, why: `There is no atom ${ar.from.lp}.` };
      if (a.lp < 1) return { ok: false, why: `${a.el} has no lone pair to give.` };
      a.lp -= 1;
      startAtom = a.id;
    } else {
      const [p, q] = ar.from.bond;
      const b = bondOf(m, p, q);
      if (!b) return { ok: false, why: 'An arrow starts on a bond that is not there.' };
      b.order -= 1;
      if (b.order === 0) m.bonds.splice(m.bonds.indexOf(b), 1);
      // A pair leaving a bond p–q toward an atom makes the new bond from p, the bond's first-named atom.
      startAtom = p;
    }
    // Where the pair ends.
    if ('lp' in ar.to) {
      const a = atom(m, ar.to.lp);
      if (!a) return { ok: false, why: `There is no atom ${ar.to.lp}.` };
      a.lp += 1;
    } else {
      const target = ar.to.atom;
      if (!atom(m, target)) return { ok: false, why: `There is no atom ${target}.` };
      if (target === startAtom) return { ok: false, why: 'An arrow points back to where it started.' };
      const b = bondOf(m, startAtom, target);
      if (b) b.order += 1;
      else m.bonds.push({ a: startAtom, b: target, order: 1 });
    }
  }
  for (const a of m.atoms) {
    const e = electrons(m, a.id);
    if (e > SHELL(a.el)) return { ok: false, why: `This leaves ${a.el === 'C' ? 'carbon' : a.el} with ${e / 2} pairs of electrons: more than it can hold. Something has to leave as the new bond forms.` };
  }
  return { ok: true, molecule: m };
}

/** Same atoms, same bonds and orders, same lone pairs: the step made what the lecture says it makes. */
export function sameMolecule(x: Molecule, y: Molecule): boolean {
  const key = (m: Molecule) =>
    [...m.bonds.map((b) => [b.a, b.b].sort().join('-') + ':' + b.order), ...m.atoms.map((a) => `${a.id}lp${a.lp}`)].sort().join('|');
  return key(x) === key(y);
}

/* ---- The lecture file's form, read leniently (schema/diagram.ts dispatches here). ---- */

export type MechanismDiagram = {
  kind: 'mechanism';
  /** Every step's molecule, the first as written and each next one made by the engine from the arrows. */
  stages: Molecule[];
  steps: { arrows: Arrow[]; note?: string }[];
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/**
 * Reads `{ kind: "mechanism", atoms, bonds, steps }`. Atoms carry a place
 * on a grid of bond lengths (`at: [x, y]`) and a formal `charge`; lone pairs
 * follow from those, as a chemist counts them. An arrow is written as a
 * chemist says it: from an atom (its lone pair) or a bond ("C-Br", whose
 * first atom forms the new bond when the pair goes to a third atom), to an
 * atom. A pair from a bond to one of its own atoms becomes a lone pair there.
 *
 * Every step is run through the engine on import. A mechanism with a step
 * that breaks chemistry (five bonds to carbon, a lone pair that is not
 * there) is not shown as interactive: it is the generator's mistake, caught
 * before a student can learn it.
 */
export function normalizeMechanism(d: Record<string, unknown>): MechanismDiagram | undefined {
  const atoms: Atom[] = [];
  for (const raw of arr(d.atoms).slice(0, 30)) {
    const a = obj(raw);
    const id = str(a.id, 12);
    const el = str(a.el, 2);
    const at = arr(a.at);
    const x = num(at[0]);
    const y = num(at[1]);
    if (!id || !el || x == null || y == null || !(el in VALENCE) || atoms.some((o) => o.id === id)) continue;
    atoms.push({ id, el, lp: 0, x, y, ...(num(a.charge) ? { charge: num(a.charge) } : {}) } as Atom & { charge?: number });
  }
  const ids = new Set(atoms.map((a) => a.id));
  const bonds: Bond[] = [];
  for (const raw of arr(d.bonds).slice(0, 40)) {
    const b = obj(raw);
    const a1 = str(b.a, 12);
    const b1 = str(b.b, 12);
    const order = num(b.order) ?? 1;
    if (!a1 || !b1 || a1 === b1 || !ids.has(a1) || !ids.has(b1) || ![1, 2, 3].includes(order)) continue;
    if (bonds.some((x) => (x.a === a1 && x.b === b1) || (x.a === b1 && x.b === a1))) continue;
    bonds.push({ a: a1, b: b1, order });
  }
  if (atoms.length < 2) return undefined;
  const start: Molecule = { atoms, bonds };
  // Lone pairs from valence, bonds and charge; a count that is not a whole, non-negative number is a wrong drawing.
  for (const a of atoms) {
    const q = (a as Atom & { charge?: number }).charge ?? 0;
    delete (a as Atom & { charge?: number }).charge;
    const lp = (VALENCE[a.el] - bondOrderSum(start, a.id) - q) / 2;
    if (!Number.isInteger(lp) || lp < 0) return undefined;
    a.lp = lp;
    if (electrons(start, a.id) > SHELL(a.el)) return undefined;
  }

  const readEnd = (v: unknown): { lp: string } | { bond: [string, string] } | null => {
    const s = str(v, 30);
    if (!s) return null;
    const m = s.split(/\s*[-=≡]\s*/);
    if (m.length === 2 && ids.has(m[0]) && ids.has(m[1])) return { bond: [m[0], m[1]] };
    return ids.has(s) ? { lp: s } : null;
  };
  const steps: MechanismDiagram['steps'] = [];
  const stages: Molecule[] = [start];
  for (const raw of arr(d.steps).slice(0, 8)) {
    const s = obj(raw);
    const arrows: Arrow[] = [];
    for (const ra of arr(s.arrows).slice(0, 4)) {
      const a = obj(ra);
      const from = readEnd(a.from);
      const to = str(a.to, 12);
      if (!from || !to || !ids.has(to)) return undefined;
      // From a bond onto one of its own atoms: that atom keeps the pair.
      if ('bond' in from && from.bond.includes(to)) arrows.push({ from: { bond: [from.bond[0] === to ? from.bond[1] : from.bond[0], to] }, to: { lp: to } });
      else arrows.push({ from, to: { atom: to } });
    }
    if (!arrows.length) return undefined;
    const r = applyStep(stages[stages.length - 1], arrows);
    if (!r.ok) return undefined;
    stages.push(settle(stages[stages.length - 1], r.molecule));
    steps.push({ arrows, ...(str(s.note, 300) ? { note: str(s.note, 300) } : {}) });
  }
  return steps.length ? { kind: 'mechanism', stages, steps } : undefined;
}

/**
 * Pieces that moved in a step are drawn where they went. The file places
 * atoms once, so without this a proton taken across the page would stay
 * put and its new bond would be a long line through whatever lies between,
 * and a leaving group would sit where its bond was, reading as still
 * attached. So, for each bond made in the step, the smaller of the two
 * pieces it joined moves (as a whole, unturned) until the bond is one bond
 * length; a single atom also swings to its new partner's clearest side. For
 * each bond broken, the smaller piece moves out along the old bond until it
 * is clearly apart. A move that would land on another atom is not made.
 */
function pieceOf(m: Molecule, id: string): Set<string> {
  const seen = new Set([id]);
  const todo = [id];
  while (todo.length) {
    const x = todo.pop()!;
    for (const b of m.bonds) {
      const o = b.a === x ? b.b : b.b === x ? b.a : null;
      if (o && !seen.has(o)) {
        seen.add(o);
        todo.push(o);
      }
    }
  }
  return seen;
}

function settle(prev: Molecule, next: Molecule): Molecule {
  const m = clone(next);
  const fits = (moved: Set<string>, dx: number, dy: number) =>
    m.atoms.every((o) => moved.has(o.id) || [...moved].every((id) => { const a = atom(m, id)!; return Math.hypot(a.x + dx - o.x, a.y + dy - o.y) >= 0.75; }));
  const move = (moved: Set<string>, dx: number, dy: number) => {
    for (const id of moved) {
      const a = atom(m, id)!;
      a.x += dx;
      a.y += dy;
    }
  };
  // Bonds made: bring the smaller piece in.
  for (const b of m.bonds.filter((b) => !bondOf(prev, b.a, b.b))) {
    const A = atom(m, b.a)!;
    const B = atom(m, b.b)!;
    const len = Math.hypot(A.x - B.x, A.y - B.y);
    if (len <= 1.3) continue;
    const without: Molecule = { atoms: m.atoms, bonds: m.bonds.filter((x) => x !== b) };
    const pa = pieceOf(without, b.a);
    const pb = pieceOf(without, b.b);
    if (pa.has(b.b)) continue; // a ring closing: nothing can move freely
    const [moved, mover, anchor] = pa.size <= pb.size ? [pa, A, B] : [pb, B, A];
    if (moved.size === 1) {
      // A lone atom: one bond length from its partner, on the partner's clearest side, leaning the way it came.
      const came = Math.atan2(mover.y - anchor.y, mover.x - anchor.x);
      let best = { score: -Infinity, x: mover.x, y: mover.y };
      for (let k = 0; k < 24; k++) {
        const ang = (k * Math.PI) / 12;
        const x = anchor.x + Math.cos(ang);
        const y = anchor.y + Math.sin(ang);
        const room = Math.min(...m.atoms.filter((o) => o.id !== mover.id && o.id !== anchor.id).map((o) => Math.hypot(o.x - x, o.y - y)), 3);
        const turn = Math.abs(((ang - came + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const score = Math.min(room, 1.4) - turn * 0.15;
        if (score > best.score) best = { score, x, y };
      }
      mover.x = best.x;
      mover.y = best.y;
      continue;
    }
    const k = (len - 1) / len;
    const dx = (anchor.x - mover.x) * k;
    const dy = (anchor.y - mover.y) * k;
    if (fits(moved, dx, dy)) move(moved, dx, dy);
  }
  // Bonds broken: a piece left touching-close moves out, so it does not read as still bonded.
  for (const b of prev.bonds.filter((b) => !bondOf(m, b.a, b.b))) {
    const pa = pieceOf(m, b.a);
    if (pa.has(b.b)) continue;
    const pb = pieceOf(m, b.b);
    const A = atom(m, b.a)!;
    const B = atom(m, b.b)!;
    const len = Math.hypot(A.x - B.x, A.y - B.y) || 1;
    if (len >= 1.6) continue;
    const [moved, mover, anchor] = pa.size <= pb.size ? [pa, A, B] : [pb, B, A];
    const k = (1.7 - len) / len;
    const dx = (mover.x - anchor.x) * k;
    const dy = (mover.y - anchor.y) * k;
    if (fits(moved, dx, dy)) move(moved, dx, dy);
  }
  return m;
}

/** The same arrows, in any order: what a student drew does what the lecture's step does. */
export const sameStep = (m: Molecule, drawn: Arrow[], expected: Molecule): boolean => {
  const r = applyStep(m, drawn);
  return r.ok && sameMolecule(r.molecule, expected);
};
