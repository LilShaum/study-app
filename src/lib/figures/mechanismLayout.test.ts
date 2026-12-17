import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalizeMechanism, type Molecule, type Arrow } from './mechanism';
import { placeMolecule, type Placed } from './mechanismLayout';

/**
 * Nothing in a mechanism drawing may touch anything else: lone-pair dots,
 * charges, letters, bond lines and the middles of arrows. Checked with its
 * own geometry (not the layout's), on the test lectures and on the same
 * molecules turned to every angle and on molecules written for this test, so
 * the placement is general and not tuned to how the samples happen to sit.
 */

type Pt = { x: number; y: number };
const hw = (el: string) => 5.5 + 4.5 * (el.length - 1);
const HH = 6.5;
const boxGap = (p: Pt, a: { x: number; y: number; el: string }) => Math.hypot(Math.max(0, Math.abs(p.x - a.x) - hw(a.el)), Math.max(0, Math.abs(p.y - a.y) - HH));
function segGap(p: Pt, s: Pt, e: Pt) {
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  const t = Math.max(0, Math.min(1, ((p.x - s.x) * dx + (p.y - s.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - s.x - t * dx, p.y - s.y - t * dy);
}

/** Every pair of things that touch, described. */
function collisions(g: Placed): string[] {
  const out: string[] = [];
  const dots: { p: Pt; who: string }[] = [];
  for (const a of g.atoms) for (const l of a.lp) for (const s of [-2.6, 2.6]) dots.push({ p: { x: l.x - l.uy * s, y: l.y + l.ux * s }, who: `${a.id} pair` });
  const charges = g.atoms.filter((a) => a.chargeAt).map((a) => ({ p: a.chargeAt!, r: Math.abs(a.charge) > 1 ? 6.5 : 4, who: `${a.id} charge` }));
  const lines = g.bonds.flatMap((b) => b.lines.map(([s, e]) => ({ s, e, who: `${b.a}-${b.b}` })));
  // A dot (radius 1.5) must clear every letter, bond line, charge and other pair.
  for (const d of dots) {
    for (const a of g.atoms) if (boxGap(d.p, a) < 1.5 + 0.5) out.push(`${d.who} touches ${a.id}'s letters`);
    for (const l of lines) if (segGap(d.p, l.s, l.e) < 1.5 + 0.7 + 0.8) out.push(`${d.who} touches bond ${l.who}`);
    for (const c of charges) if (Math.hypot(d.p.x - c.p.x, d.p.y - c.p.y) < c.r + 1.5 + 0.5) out.push(`${d.who} touches ${c.who}`);
  }
  for (let i = 0; i < dots.length; i++)
    for (let j = i + 1; j < dots.length; j++)
      if (dots[i].who !== dots[j].who && Math.hypot(dots[i].p.x - dots[j].p.x, dots[i].p.y - dots[j].p.y) < 3.5) out.push(`${dots[i].who} touches ${dots[j].who}`);
  for (const c of charges) {
    for (const a of g.atoms) if (boxGap(c.p, a) < c.r + 0.5) out.push(`${c.who} touches ${a.id}'s letters`);
    for (const l of lines) if (segGap(c.p, l.s, l.e) < c.r + 0.7 + 0.5) out.push(`${c.who} touches bond ${l.who}`);
  }
  // An arrow's middle (its ends start on a pair or bond and point at an atom) clears letters and dots.
  for (const [k, ar] of g.arrows.entries()) {
    for (const p of ar.pts.slice(4, -3)) {
      for (const a of g.atoms) if (boxGap(p, a) < 1) out.push(`arrow ${k} crosses ${a.id}'s letters`);
      for (const d of dots) if (Math.hypot(p.x - d.p.x, p.y - d.p.y) < 2.5) out.push(`arrow ${k} crosses ${d.who}`);
    }
    // Its head stops short of the target's letters and of any dots.
    for (const a of g.atoms) if (boxGap(ar.end, a) < 1.5) out.push(`arrow ${k}'s head touches ${a.id}'s letters`);
    for (const d of dots) if (Math.hypot(ar.end.x - d.p.x, ar.end.y - d.p.y) < 3) out.push(`arrow ${k}'s head touches ${d.who}`);
  }
  return [...new Set(out)];
}

const rotate = (d: Record<string, unknown>, deg: number) => {
  const r = (deg * Math.PI) / 180;
  return { ...d, atoms: (d.atoms as { at: number[] }[]).map((a) => ({ ...a, at: [a.at[0] * Math.cos(r) - a.at[1] * Math.sin(r), a.at[0] * Math.sin(r) + a.at[1] * Math.cos(r)] })) };
};

const fixture = JSON.parse(readFileSync('scripts/__fixtures__/mechanisms.study.json', 'utf8'));
const fromFixture: Record<string, unknown>[] = fixture.sections.flatMap((s: { items: { type: string; diagram: Record<string, unknown> }[] }) => s.items.filter((i) => i.type === 'graphic' && i.diagram?.kind === 'mechanism').map((i) => i.diagram));

// Written for this test, unlike the lecture's: other elements, crowded atoms, bonds at awkward angles.
const extra: Record<string, unknown>[] = [
  { kind: 'mechanism', atoms: [{ id: 'N', el: 'N', at: [0, 0] }, { id: 'H1', el: 'H', at: [-0.7, -0.7] }, { id: 'H2', el: 'H', at: [0.7, -0.7] }, { id: 'H3', el: 'H', at: [0, 1] }, { id: 'Hp', el: 'H', at: [1.8, 0.3] }, { id: 'Cl', el: 'Cl', at: [2.8, 0.3] }], bonds: [{ a: 'N', b: 'H1' }, { a: 'N', b: 'H2' }, { a: 'N', b: 'H3' }, { a: 'Hp', b: 'Cl' }], steps: [{ arrows: [{ from: 'N', to: 'Hp' }, { from: 'Hp-Cl', to: 'Cl' }] }] },
  { kind: 'mechanism', atoms: [{ id: 'C', el: 'C', at: [0, 0] }, { id: 'O1', el: 'O', at: [0.87, -0.5] }, { id: 'O2', el: 'O', at: [0.87, 0.5], charge: -1 }, { id: 'Me', el: 'C', at: [-1, 0] }, { id: 'H', el: 'H', at: [2.2, 1.2] }, { id: 'Br', el: 'Br', at: [3.2, 1.2] }, { id: 'H1', el: 'H', at: [-1.5, -0.87] }, { id: 'H2', el: 'H', at: [-1.5, 0.87] }, { id: 'H3', el: 'H', at: [-2, 0] }], bonds: [{ a: 'C', b: 'O1', order: 2 }, { a: 'C', b: 'O2' }, { a: 'C', b: 'Me' }, { a: 'H', b: 'Br' }, { a: 'Me', b: 'H1' }, { a: 'Me', b: 'H2' }, { a: 'Me', b: 'H3' }], steps: [{ arrows: [{ from: 'O2', to: 'H' }, { from: 'H-Br', to: 'Br' }] }] },
  { kind: 'mechanism', atoms: [{ id: 'I', el: 'I', at: [0, 0], charge: -1 }, { id: 'C', el: 'C', at: [1.6, 0.4] }, { id: 'Ha', el: 'H', at: [1.6, -0.6] }, { id: 'Hb', el: 'H', at: [1.1, 1.3] }, { id: 'Hc', el: 'H', at: [2.1, 1.3] }, { id: 'F', el: 'F', at: [2.6, 0.1] }], bonds: [{ a: 'C', b: 'Ha' }, { a: 'C', b: 'Hb' }, { a: 'C', b: 'Hc' }, { a: 'C', b: 'F' }], steps: [{ arrows: [{ from: 'I', to: 'C' }, { from: 'C-F', to: 'F' }] }] },
  { kind: 'mechanism', atoms: [{ id: 'S', el: 'S', at: [0, 0], charge: -1 }, { id: 'H1', el: 'H', at: [-0.8, 0.6] }, { id: 'C', el: 'C', at: [1, 0] }, { id: 'O', el: 'O', at: [1.5, -0.87] }, { id: 'Cl', el: 'Cl', at: [1.5, 0.87] }, { id: 'R', el: 'H', at: [2, 0] }], bonds: [{ a: 'S', b: 'H1' }, { a: 'C', b: 'O', order: 2 }, { a: 'C', b: 'Cl' }, { a: 'C', b: 'R' }], steps: [{ arrows: [{ from: 'S', to: 'C' }, { from: 'C=O', to: 'O' }] }, { arrows: [{ from: 'O', to: 'C' }, { from: 'C-Cl', to: 'Cl' }] }] },
];

function check(raw: Record<string, unknown>, label: string) {
  const m = normalizeMechanism(raw);
  expect(m, `${label} reads`).toBeTruthy();
  const bad: string[] = [];
  m!.stages.forEach((mol: Molecule, i: number) => {
    const arrows: Arrow[] = m!.steps[i]?.arrows ?? [];
    for (const c of collisions(placeMolecule(mol, arrows, m!.stages[i + 1]))) bad.push(`${label}, stage ${i + 1}: ${c}`);
  });
  return bad;
}

describe('mechanism drawings: nothing touches', () => {
  it('on the test lectures, as written', () => {
    expect(fromFixture.length).toBeGreaterThan(0);
    expect(fromFixture.flatMap((d, i) => check(d, `lecture figure ${i + 1}`))).toEqual([]);
  });
  it('on molecules written for this test', () => {
    expect(extra.flatMap((d, i) => check(d, `extra ${i + 1}`))).toEqual([]);
  });
  it('turned to every angle', () => {
    const bad: string[] = [];
    for (const [i, d] of [...fromFixture, ...extra].entries()) for (let deg = 15; deg < 360; deg += 30) bad.push(...check(rotate(d, deg), `figure ${i + 1} at ${deg}°`));
    expect(bad.slice(0, 20)).toEqual([]);
    // Every 30° from 15°, never on an axis: every figure at 23 angles ran past
    // 5 s on the deploy's runner (2026-12-17). Twelve still turn each bond
    // through every direction it can point in a drawing, at half the work.
  }, 15_000);
  it('the check itself catches a touch', () => {
    const m = normalizeMechanism(fromFixture[0])!;
    const g = placeMolecule(m.stages[0], m.steps[0].arrows);
    const a = g.atoms.find((x) => x.lp.length)!;
    a.lp[0] = { ...a.lp[0], x: a.x + 4, y: a.y };
    expect(collisions(g).length).toBeGreaterThan(0);
  });
});
