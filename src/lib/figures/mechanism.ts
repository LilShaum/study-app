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

import { layoutNext, layoutStart, rings } from './molecule2d';

/** `h` counts hydrogens the drawing leaves out (skeletal style): they hold electrons but never take part in a step. */
export type Atom = { id: string; el: string; lp: number; x: number; y: number; h?: number };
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
const electrons = (m: Molecule, id: string) => 2 * atom(m, id)!.lp + 2 * (bondOrderSum(m, id) + (atom(m, id)!.h ?? 0));
export const charge = (m: Molecule, id: string) => {
  const a = atom(m, id)!;
  return (VALENCE[a.el] ?? 4) - 2 * a.lp - bondOrderSum(m, id) - (a.h ?? 0);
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
    [...m.bonds.map((b) => [b.a, b.b].sort().join('-') + ':' + b.order), ...m.atoms.map((a) => `${a.id}lp${a.lp}h${a.h ?? 0}`)].sort().join('|');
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
 * Hydrogens a skeletal drawing leaves out, as a chemist reads them off:
 * carbon makes four bonds (three when charged, as a carbocation or a
 * carbanion); nitrogen and phosphorus three, oxygen and sulfur two, a
 * halogen one, each plus its charge (ammonium four, alkoxide one).
 */
function hiddenHydrogens(el: string, bonds: number, q: number): number {
  const usual = el === 'C' ? 4 - Math.abs(q) : el === 'N' || el === 'P' ? 3 + q : el === 'O' || el === 'S' ? 2 + q : el === 'H' ? bonds : 1 + q;
  return Math.max(0, usual - bonds);
}

/**
 * Reads `{ kind: "mechanism", atoms, bonds, steps }`. The app lays the
 * molecules out (lib/figures/molecule2d.ts); an atom's `at: [x, y]`, where
 * every atom has one, only says which way the file faced it. Hydrogens that
 * take part in a step are atoms; the rest are left out and counted, as in a
 * skeletal drawing. Lone pairs follow from the charges, as a chemist counts
 * them. An arrow is written as a chemist says it: from an atom (its lone
 * pair) or a bond ("C-Br", whose first atom forms the new bond when the pair
 * goes to a third atom), to an atom. A pair from a bond to one of its own
 * atoms becomes a lone pair there.
 *
 * Every step is run through the engine on import. A mechanism with a step
 * that breaks chemistry (five bonds to carbon, a lone pair that is not
 * there) is not shown as interactive: it is the generator's mistake, caught
 * before a student can learn it.
 */
export function normalizeMechanism(d: Record<string, unknown>): MechanismDiagram | undefined {
  const atoms: Atom[] = [];
  const charges = new Map<string, number>();
  let hinted = true;
  for (const raw of arr(d.atoms).slice(0, 30)) {
    const a = obj(raw);
    const id = str(a.id, 12);
    const el = str(a.el, 2);
    if (!id || !el || !(el in VALENCE) || atoms.some((o) => o.id === id)) continue;
    const at = arr(a.at);
    const x = num(at[0]);
    const y = num(at[1]);
    if (x == null || y == null) hinted = false;
    atoms.push({ id, el, lp: 0, x: x ?? 0, y: y ?? 0 });
    charges.set(id, num(a.charge) ?? 0);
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
  let start: Molecule = { atoms, bonds };
  // Hidden hydrogens and lone pairs from valence, bonds and charge; a count that is not a whole, non-negative number is a wrong drawing.
  for (const a of atoms) {
    const q = charges.get(a.id)!;
    const h = hiddenHydrogens(a.el, bondOrderSum(start, a.id), q);
    if (h) a.h = h;
    const lp = (VALENCE[a.el] - bondOrderSum(start, a.id) - h - q) / 2;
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
    steps.push({ arrows, ...(str(s.note, 300) ? { note: str(s.note, 300) } : {}) });
  }
  if (!steps.length) return undefined;
  // The atoms the first step joins, so separate molecules are set facing each other.
  const pairs: [string, string][] = steps[0].arrows.flatMap((ar) => ('atom' in ar.to ? [['lp' in ar.from ? ar.from.lp : ar.from.bond[0], ar.to.atom] as [string, string]] : []));
  if (!hinted) {
    // A first step that closes a ring (a Diels–Alder, a ring closing on itself): the molecules start bent the way
    // the ring will close, so the arrows read as one turn round it rather than across a straight chain.
    const first = applyStep(start, steps[0].arrows);
    if (first.ok && rings(first.molecule).length > rings(start).length) {
      const shaped = new Map(layoutStart(first.molecule, false).atoms.map((a) => [a.id, a]));
      start = { ...start, atoms: start.atoms.map((a) => ({ ...a, x: shaped.get(a.id)!.x, y: shaped.get(a.id)!.y })) };
      hinted = true;
    }
  }
  start = layoutStart(start, hinted, pairs);
  const stages: Molecule[] = [start];
  for (const step of steps) {
    const r = applyStep(stages[stages.length - 1], step.arrows);
    if (!r.ok) return undefined;
    stages.push(layoutNext(stages[stages.length - 1], r.molecule));
  }
  return { kind: 'mechanism', stages, steps };
}

/** The same arrows, in any order: what a student drew does what the lecture's step does. */
export const sameStep = (m: Molecule, drawn: Arrow[], expected: Molecule): boolean => {
  const r = applyStep(m, drawn);
  return r.ok && sameMolecule(r.molecule, expected);
};
