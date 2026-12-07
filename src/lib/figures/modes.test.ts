import { describe, expect, it } from 'vitest';
import { normalizeDiagram, type FlowDiagram, type ProcessDiagram, type ResultsDiagram } from '@/schema/diagram';
import { canRebuild, markRebuild, rebuildBlanks, sketchProcess, sketchResults, markSketch } from './modes';

const flow = (raw: unknown) => normalizeDiagram(raw) as FlowDiagram;
const chain = (n: number, labels: boolean) =>
  flow({ kind: 'flow', parts: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, label: `Part ${i}` })), links: Array.from({ length: n - 1 }, (_, i) => ({ from: `p${i}`, to: `p${i + 1}`, ...(labels ? { label: `carries ${i}` } : {}) })) });

// A route that splits (a tract crossing or not), from another subject than the hormone chain.
const split = flow({
  kind: 'flow',
  parts: [
    { id: 'm1', label: 'Motor cortex' },
    { id: 'pyr', label: 'Pyramid' },
    { id: 'dec', label: 'Decussation' },
    { id: 'lat', label: 'Lateral tract' },
    { id: 'ven', label: 'Ventral tract' },
    { id: 'lmn', label: 'Lower motor neuron' },
  ],
  links: [
    { from: 'm1', to: 'pyr' },
    { from: 'pyr', to: 'dec' },
    { from: 'dec', to: 'lat', label: 'crosses' },
    { from: 'pyr', to: 'ven', label: 'does not cross' },
    { from: 'lat', to: 'lmn' },
    { from: 'ven', to: 'lmn' },
  ],
});

describe('rebuild it', () => {
  it('takes a route that splits or joins', () => {
    expect(canRebuild(split)).toBe(true);
  });
  it('leaves a straight chain alone, even with its arrows named: that is only an order', () => {
    expect(canRebuild(chain(6, false))).toBe(false);
    expect(canRebuild(chain(6, true))).toBe(false);
  });
  it('keeps the first part as the place to start, and blanks at most five, the split first', () => {
    const long = flow({ ...split, parts: [...split.parts, ...['a', 'b', 'c', 'd'].map((id) => ({ id, label: id }))], links: [...split.links, { from: 'lmn', to: 'a' }, { from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd' }] });
    const b = rebuildBlanks(long);
    expect(b).not.toContain('m1');
    expect(b.length).toBe(5);
    expect(b).toContain('pyr');
    expect(b).toContain('lmn');
  });
  it('marks each place, and takes either name where two places look the same', () => {
    const blanks = ['pyr', 'dec', 'lat', 'ven', 'lmn'];
    const right = Object.fromEntries(blanks.map((b) => [b, b]));
    expect(Object.values(markRebuild(split, blanks, right)).every(Boolean)).toBe(true);
    const swapped = { ...right, lat: 'ven', ven: 'lat' };
    const m = markRebuild(split, blanks, swapped);
    // The arrows say "crosses" and "does not cross", so the two tracts are told apart.
    expect(m.lat).toBe(false);
    expect(m.ven).toBe(false);
    const twin = flow({ kind: 'flow', parts: [{ id: 's', label: 'Start' }, { id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'e', label: 'End' }], links: [{ from: 's', to: 'a' }, { from: 's', to: 'b' }, { from: 'a', to: 'e' }, { from: 'b', to: 'e' }] });
    expect(Object.values(markRebuild(twin, ['a', 'b', 'e'], { a: 'b', b: 'a', e: 'e' })).every(Boolean)).toBe(true);
  });
});

describe('sketch it first', () => {
  const brain = normalizeDiagram({
    kind: 'process',
    time: { from: 7, to: 19, unit: 'years' },
    traces: [
      { id: 'w', label: 'White matter', unit: 'cm³', min: 0, max: 600, points: [[7, 400], [10, 430], [13, 460], [16, 480], [19, 500]] },
      { id: 'g', label: 'Gray matter', unit: 'cm³', min: 0, max: 900, points: [[7, 760], [10, 770], [13, 740], [16, 700], [19, 670]] },
    ],
  }) as ProcessDiagram;
  it('asks each way the lines go, with the others shown once it is drawn', () => {
    const ps = sketchProcess(brain);
    expect(ps.map((p) => p.name).sort()).toEqual(['Gray matter', 'White matter']);
    expect(ps.find((p) => p.name === 'Gray matter')?.context?.map((c) => c.label)).toEqual(['White matter']);
  });
  it('marks the direction of each stretch, not the exact values', () => {
    const p = sketchProcess(brain)[0];
    const shape = p.points.map((x) => x.truth + 3);
    expect(markSketch(p, shape).every(Boolean)).toBe(true);
    const flat = p.points.map(() => p.points[0].truth);
    expect(markSketch(p, flat).some((x) => !x)).toBe(true);
  });
  it('skips a line that never moves', () => {
    const still = normalizeDiagram({ kind: 'process', time: { from: 0, to: 4, unit: 's' }, traces: [{ id: 'a', label: 'A', min: 0, max: 10, points: [[0, 5], [2, 5], [4, 5]] }] }) as ProcessDiagram;
    expect(sketchProcess(still)).toEqual([]);
  });
  it('marks a study on which bar is higher, only where the data differ', () => {
    const r = normalizeDiagram({ kind: 'results', measure: { label: 'Recall', unit: '%' }, conditions: ['Same room', 'Other room'], series: [{ label: 'Divers', values: [80, 50] }] }) as ResultsDiagram;
    const p = sketchResults(r)[0];
    expect(p.pairs.length).toBe(1);
    expect(markSketch(p, [70, 40])).toEqual([true]);
    expect(markSketch(p, [40, 70])).toEqual([false]);
  });
});
