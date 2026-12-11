import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { normalizeDiagram } from '@/schema/diagram';
import { figureQuestions } from './questions';
import { charge } from './mechanism';
import type { GraphicItem } from '@/schema/course';

const file = JSON.parse(fs.readFileSync('scripts/__fixtures__/mechanisms.study.json', 'utf8'));
const graphics: GraphicItem[] = file.sections.flatMap((s: { items: GraphicItem[] }) => s.items);

describe('mechanisms in a lecture file', () => {
  it('reads each mechanism, works out lone pairs from charges, and runs every step', () => {
    for (const g of graphics) {
      const d = normalizeDiagram(g.diagram);
      expect(d?.kind, g.title).toBe('mechanism');
      if (d?.kind !== 'mechanism') continue;
      expect(d.stages.length).toBe(d.steps.length + 1);
    }
    const co = normalizeDiagram(graphics[2].diagram);
    if (co?.kind !== 'mechanism') throw new Error('not read');
    expect(charge(co.stages[1], 'O')).toBe(-1); // the alkoxide after addition
    expect(charge(co.stages[2], 'Ow')).toBe(-1); // hydroxide given back
    expect(charge(co.stages[2], 'O')).toBe(0);
  });

  it('turns a mechanism the generator got wrong into nothing interactive', () => {
    const d = structuredClone(graphics[0].diagram) as { steps: { arrows: unknown[] }[] };
    d.steps[0].arrows = [{ from: 'O', to: 'C' }]; // no leaving group: carbon with five bonds
    expect(normalizeDiagram(d)).toBeUndefined();
    const lp = structuredClone(graphics[0].diagram) as { steps: { arrows: unknown[] }[] };
    lp.steps[0].arrows = [{ from: 'C', to: 'O' }]; // carbon has no lone pair here
    expect(normalizeDiagram(lp)).toBeUndefined();
  });

  it('rejects a drawing whose charges do not add up', () => {
    const d = structuredClone(graphics[0].diagram) as { atoms: { id: string; charge?: number }[] };
    d.atoms.find((a) => a.id === 'C')!.charge = 1; // a carbon with four bonds cannot also be a cation
    expect(normalizeDiagram(d)).toBeUndefined();
  });

  it('asks each mechanism once, as arrows to push', () => {
    for (const g of graphics) {
      const qs = figureQuestions(g);
      expect(qs.map((q) => q.figure.ask.kind)).toEqual(['arrows']);
    }
  });
});
