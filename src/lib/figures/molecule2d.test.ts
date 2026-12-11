import { describe, expect, it } from 'vitest';
import { normalizeMechanism, type Molecule } from './mechanism';
import { layoutPiece, pieces, rings } from './molecule2d';

/**
 * Textbook molecules and mechanisms of the kinds Orgo 2 teaches, written as
 * a lecture file would write them after 2026-12-11: no places, hydrogens only
 * where they react. Nothing here is from a course.
 */

type A = [id: string, el: string, charge?: number];
type B = [a: string, b: string, order?: number];
const mol = (atoms: A[], bonds: B[]): Molecule => ({
  atoms: atoms.map(([id, el]) => ({ id, el, lp: 0, x: 0, y: 0 })),
  bonds: bonds.map(([a, b, order]) => ({ a, b, order: order ?? 1 })),
});
const file = (atoms: A[], bonds: B[], steps: { arrows: { from: string; to: string }[] }[]) => ({
  kind: 'mechanism',
  atoms: atoms.map(([id, el, charge]) => ({ id, el, ...(charge ? { charge } : {}) })),
  bonds: bonds.map(([a, b, order]) => ({ a, b, ...(order ? { order } : {}) })),
  steps,
});
const d = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);

/** Every bond about one length, nothing sitting on anything it is not bonded to, molecules apart. */
function looksDrawn(m: Molecule) {
  const at = new Map(m.atoms.map((a) => [a.id, a]));
  for (const b of m.bonds) {
    const len = d(at.get(b.a)!, at.get(b.b)!);
    expect(len, `${b.a}-${b.b}`).toBeGreaterThan(0.8);
    expect(len, `${b.a}-${b.b}`).toBeLessThan(1.25);
  }
  const bonded = (x: string, y: string) => m.bonds.some((b) => (b.a === x && b.b === y) || (b.a === y && b.b === x));
  for (const p of m.atoms) for (const q of m.atoms) if (p.id < q.id && !bonded(p.id, q.id)) expect(d(p, q), `${p.id} and ${q.id}`).toBeGreaterThan(0.7);
  const groups = pieces(m);
  for (let i = 0; i < groups.length; i++)
    for (let j = i + 1; j < groups.length; j++)
      for (const x of groups[i]) for (const y of groups[j]) expect(d(at.get(x)!, at.get(y)!), `${x} apart from ${y}`).toBeGreaterThan(1.5);
}
const angleAt = (P: Map<string, { x: number; y: number }>, a: string, b: string, c: string) => {
  const u = { x: P.get(a)!.x - P.get(b)!.x, y: P.get(a)!.y - P.get(b)!.y };
  const v = { x: P.get(c)!.x - P.get(b)!.x, y: P.get(c)!.y - P.get(b)!.y };
  return (Math.acos((u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y))) * 180) / Math.PI;
};

describe('laying out a molecule', () => {
  it('draws a chain as a zigzag at 120 degrees', () => {
    const m = mol([['a', 'C'], ['b', 'C'], ['c', 'C'], ['d', 'C'], ['e', 'O']], [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']]);
    const P = layoutPiece(m, ['a', 'b', 'c', 'd', 'e']);
    expect(angleAt(P, 'a', 'b', 'c')).toBeCloseTo(120, 0);
    expect(angleAt(P, 'b', 'c', 'd')).toBeCloseTo(120, 0);
    // A zigzag, not a curl: the ends are far apart.
    expect(d(P.get('a')!, P.get('e')!)).toBeGreaterThan(3);
  });

  it('draws benzene as a regular hexagon and finds one ring', () => {
    const ids = ['1', '2', '3', '4', '5', '6'];
    const m = mol(ids.map((i) => [i, 'C']), ids.map((i, k) => [i, ids[(k + 1) % 6], k % 2 ? 1 : 2]));
    expect(rings(m)).toHaveLength(1);
    const P = layoutPiece(m, ids);
    for (let k = 0; k < 6; k++) {
      expect(d(P.get(ids[k])!, P.get(ids[(k + 1) % 6])!)).toBeCloseTo(1, 5);
      expect(angleAt(P, ids[k], ids[(k + 1) % 6], ids[(k + 2) % 6])).toBeCloseTo(120, 3);
    }
  });

  it('draws two fused rings sharing an edge (naphthalene) and a ring with a branch pointing out', () => {
    const ring = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
    const bonds: B[] = [['1', '2', 2], ['2', '3'], ['3', '4', 2], ['4', '10'], ['10', '5'], ['5', '6', 2], ['6', '7'], ['7', '8', 2], ['8', '9'], ['9', '1'], ['9', '10', 2]];
    const m = mol(ring.map((i) => [i, 'C']), bonds);
    expect(rings(m)).toHaveLength(2);
    const P = layoutPiece(m, ring);
    looksDrawn({ atoms: m.atoms.map((a) => ({ ...a, ...P.get(a.id)! })), bonds: m.bonds });
    // Cyclohexanone: the oxygen sits outside the ring, on the line from its centre.
    const ids = ['1', '2', '3', '4', '5', '6'];
    const k = mol([...ids.map((i) => [i, 'C'] as A), ['O', 'O']], [...ids.map((i, n) => [i, ids[(n + 1) % 6]] as B), ['1', 'O', 2]]);
    const Q = layoutPiece(k, [...ids, 'O']);
    const c = { x: ids.reduce((s, i) => s + Q.get(i)!.x, 0) / 6, y: ids.reduce((s, i) => s + Q.get(i)!.y, 0) / 6 };
    expect(d(Q.get('O')!, c)).toBeCloseTo(2, 3);
    expect(angleAt(Q, '2', '1', 'O')).toBeCloseTo(120, 3);
  });

  it('draws a bridged ring (norbornane) with nothing on top of anything', () => {
    const m = mol(
      ['1', '2', '3', '4', '5', '6', '7'].map((i) => [i, 'C']),
      [['1', '2'], ['2', '3'], ['3', '4'], ['4', '5'], ['5', '6'], ['6', '1'], ['1', '7'], ['7', '4']],
    );
    const P = layoutPiece(m, ['1', '2', '3', '4', '5', '6', '7']);
    const at = [...P.values()];
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) expect(d(at[i], at[j])).toBeGreaterThan(0.5);
  });
});

describe('mechanisms written without places, hydrogens only where they react', () => {
  it('E2: hydroxide takes the proton beside the C–Br and the double bond forms', () => {
    const m = normalizeMechanism(
      file(
        [['O', 'O', -1], ['Hb', 'H'], ['C1', 'C'], ['C2', 'C'], ['C3', 'C'], ['Br', 'Br']],
        [['Hb', 'C1'], ['C1', 'C2'], ['C2', 'C3'], ['C2', 'Br']],
        [{ arrows: [{ from: 'O', to: 'Hb' }, { from: 'C1-Hb', to: 'C2' }, { from: 'C2-Br', to: 'Br' }] }],
      ),
    );
    expect(m).toBeDefined();
    // Hidden hydrogens counted, as on a skeletal drawing: CH2, CH3, and the OH of hydroxide.
    expect(m!.stages[0].atoms.find((a) => a.id === 'C1')!.h).toBe(2);
    expect(m!.stages[0].atoms.find((a) => a.id === 'O')!.h).toBe(1);
    for (const s of m!.stages) looksDrawn(s);
    // The water, the alkene and the bromide end up as three molecules.
    expect(pieces(m!.stages[1])).toHaveLength(3);
  });

  it('Diels–Alder: a diene and an alkene close into a six-membered ring', () => {
    const m = normalizeMechanism(
      file(
        [['D1', 'C'], ['D2', 'C'], ['D3', 'C'], ['D4', 'C'], ['E1', 'C'], ['E2', 'C']],
        [['D1', 'D2', 2], ['D2', 'D3'], ['D3', 'D4', 2], ['E1', 'E2', 2]],
        [{ arrows: [{ from: 'D1-D2', to: 'E1' }, { from: 'E2-E1', to: 'D4' }, { from: 'D3-D4', to: 'D2' }] }],
      ),
    );
    expect(m).toBeDefined();
    for (const s of m!.stages) looksDrawn(s);
    expect(rings(m!.stages[1])).toHaveLength(1);
    expect(rings(m!.stages[1])[0]).toHaveLength(6);
  });

  it('aromatic substitution: the ring holds still while the electrophile joins and the proton leaves', () => {
    const ring = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];
    const m = normalizeMechanism(
      file(
        [...ring.map((i) => [i, 'C'] as A), ['Hx', 'H'], ['Me', 'C', 1], ['Br', 'Br', -1]],
        [...ring.map((i, k) => [i, ring[(k + 1) % 6], k % 2 ? 1 : 2] as B), ['C1', 'Hx']],
        [
          { arrows: [{ from: 'C1-C2', to: 'Me' }] },
          { arrows: [{ from: 'Br', to: 'Hx' }, { from: 'C1-Hx', to: 'C2' }] },
        ],
      ),
    );
    expect(m).toBeDefined();
    expect(m!.stages[0].atoms.find((a) => a.id === 'Me')!.h).toBe(3); // a methyl cation
    for (const s of m!.stages) looksDrawn(s);
    for (const id of ['C3', 'C4', 'C5', 'C6']) {
      const p0 = m!.stages[0].atoms.find((a) => a.id === id)!;
      const p1 = m!.stages[1].atoms.find((a) => a.id === id)!;
      const p2 = m!.stages[2].atoms.find((a) => a.id === id)!;
      expect(d(p0, p1)).toBeLessThan(1e-6);
      expect(d(p1, p2)).toBeLessThan(1e-6);
    }
  });

  it('SN2 from a file with places: the hydroxide stays on the side it attacked from', () => {
    const m = normalizeMechanism({
      kind: 'mechanism',
      atoms: [
        { id: 'O', el: 'O', at: [1, 1], charge: -1 },
        { id: 'C', el: 'C', at: [3, 1] },
        { id: 'Br', el: 'Br', at: [5, 1] },
      ],
      bonds: [{ a: 'C', b: 'Br' }],
      steps: [{ arrows: [{ from: 'O', to: 'C' }, { from: 'C-Br', to: 'Br' }] }],
    });
    expect(m).toBeDefined();
    for (const s of m!.stages) looksDrawn(s);
    const [s0, s1] = m!.stages;
    const x = (s: Molecule, id: string) => s.atoms.find((a) => a.id === id)!.x;
    expect(x(s0, 'O')).toBeLessThan(x(s0, 'C'));
    expect(x(s0, 'C')).toBeLessThan(x(s0, 'Br'));
    expect(x(s1, 'O')).toBeLessThan(x(s1, 'C'));
    expect(x(s1, 'Br')).toBeGreaterThan(x(s1, 'C'));
  });

  it('hydroxide adds to acetone: the carbon goes from three bonds to four, spread evenly', () => {
    const m = normalizeMechanism(
      file(
        [['Ox', 'O', -1], ['C', 'C'], ['O', 'O'], ['M1', 'C'], ['M2', 'C']],
        [['C', 'O', 2], ['C', 'M1'], ['C', 'M2']],
        [{ arrows: [{ from: 'Ox', to: 'C' }, { from: 'C-O', to: 'O' }] }],
      ),
    );
    expect(m).toBeDefined();
    for (const s of m!.stages) looksDrawn(s);
    const P = new Map(m!.stages[1].atoms.map((a) => [a.id, a]));
    for (const [p, q] of [['O', 'M1'], ['O', 'M2'], ['M1', 'M2'], ['Ox', 'O']]) expect(angleAt(P, p, 'C', q)).toBeGreaterThan(80);
  });
});
