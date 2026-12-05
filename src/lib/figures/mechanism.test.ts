import { describe, expect, it } from 'vitest';
import { applyStep, charge, sameMolecule, type Molecule } from './mechanism';

// SN2: hydroxide attacks bromomethane; bromide leaves.
const start: Molecule = {
  atoms: [
    { id: 'O', el: 'O', lp: 3, x: 0, y: 0 }, { id: 'Ho', el: 'H', lp: 0, x: 0, y: 0 },
    { id: 'C', el: 'C', lp: 0, x: 0, y: 0 }, { id: 'H1', el: 'H', lp: 0, x: 0, y: 0 }, { id: 'H2', el: 'H', lp: 0, x: 0, y: 0 }, { id: 'H3', el: 'H', lp: 0, x: 0, y: 0 },
    { id: 'Br', el: 'Br', lp: 3, x: 0, y: 0 },
  ],
  bonds: [{ a: 'O', b: 'Ho', order: 1 }, { a: 'C', b: 'H1', order: 1 }, { a: 'C', b: 'H2', order: 1 }, { a: 'C', b: 'H3', order: 1 }, { a: 'C', b: 'Br', order: 1 }],
};

describe('curved-arrow engine', () => {
  it('reads formal charges from the electrons', () => {
    expect(charge(start, 'O')).toBe(-1);
    expect(charge(start, 'C')).toBe(0);
  });
  it('accepts the SN2 step and makes methanol and bromide', () => {
    const r = applyStep(start, [{ from: { lp: 'O' }, to: { atom: 'C' } }, { from: { bond: ['C', 'Br'] }, to: { lp: 'Br' } }]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(charge(r.molecule, 'O')).toBe(0);
    expect(charge(r.molecule, 'Br')).toBe(-1);
    // The same two arrows drawn in the other order make the same thing.
    const r2 = applyStep(start, [{ from: { bond: ['C', 'Br'] }, to: { lp: 'Br' } }, { from: { lp: 'O' }, to: { atom: 'C' } }]);
    expect(r2.ok && sameMolecule(r.molecule, r2.molecule)).toBe(true);
  });
  it('rejects the attack without the leaving group: carbon would hold five pairs', () => {
    const r = applyStep(start, [{ from: { lp: 'O' }, to: { atom: 'C' } }]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.why).toMatch(/carbon with 5 pairs/);
  });
  it('rejects an arrow from an atom with no lone pair', () => {
    expect(applyStep(start, [{ from: { lp: 'C' }, to: { atom: 'O' } }]).ok).toBe(false);
  });
});
