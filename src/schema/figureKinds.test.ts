import { describe, expect, it } from 'vitest';
import fixture from '../../scripts/__fixtures__/figures.study.json';
import { normalizeDiagram } from './diagram';

const graphics: { id: string; diagram: unknown }[] = (fixture.sections as { items: { id: string; diagram: unknown }[] }[]).flatMap((s) => s.items);

describe('interactive figure kinds', () => {
  it('reads every figure in the test lecture', () => {
    for (const g of graphics) expect(normalizeDiagram(g.diagram), g.id).toBeDefined();
  });

  it('drops the parts of a model that do not read, and keeps the rest', () => {
    const d = normalizeDiagram({
      kind: 'model',
      inputs: [{ id: 'n', label: 'n', min: 1, max: 10, value: 3 }, { id: 'pi', label: 'reserved', min: 0, max: 1 }, { id: 'x', label: 'no range', min: 5, max: 5 }],
      readouts: [{ text: 'Twice n is {2*n}' }, { text: 'Bad {2*q}' }, { text: 'Broken {2*}' }],
      outcomes: [{ when: 'n > 5', text: 'Big' }, { when: 'm > 5', text: 'Unknown name' }],
      plot: { x: { name: 't', from: 0, to: 'n' }, series: [{ y: 'n*t' }, { y: 'window.alert(1)' }] },
    });
    expect(d?.kind).toBe('model');
    if (d?.kind !== 'model') return;
    expect(d.inputs.map((i) => i.id)).toEqual(['n']);
    expect(d.readouts.map((r) => r.text)).toEqual(['Twice n is {2*n}']);
    expect(d.outcomes.map((o) => o.text)).toEqual(['Big']);
    expect(d.plot?.series).toHaveLength(1);
  });

  it('gives up on a model with nothing to show', () => {
    expect(normalizeDiagram({ kind: 'model', inputs: [{ id: 'n', label: 'n', min: 0, max: 1 }] })).toBeUndefined();
    expect(normalizeDiagram({ kind: 'model', readouts: ['{1}'] })).toBeUndefined();
  });

  it('keeps a prediction only when its answer is one of its options and it moves an input', () => {
    const base = { kind: 'model', inputs: [{ id: 'n', label: 'n', min: 1, max: 10, value: 3 }], readouts: ['{n}'] };
    const good = normalizeDiagram({ ...base, predict: { question: 'Q?', options: ['Up', 'Down'], answer: 'Up', set: { n: 50 } } });
    expect(good?.kind === 'model' && good.predict?.set).toEqual({ n: 10 });
    expect(normalizeDiagram({ ...base, predict: { question: 'Q?', options: ['Up', 'Down'], answer: 'Sideways', set: { n: 5 } } })).not.toHaveProperty('predict');
    expect(normalizeDiagram({ ...base, predict: { question: 'Q?', options: ['Up', 'Down'], answer: 'Up', set: { zz: 5 } } })).not.toHaveProperty('predict');
  });

  it('reads a process, sorting points and adding the normal case to its variants', () => {
    const d = normalizeDiagram({
      kind: 'process',
      time: { from: 0, to: 10, unit: 's' },
      traces: [{ label: 'V', points: [[5, 1], [0, 0], [10, 0], [20, 9]] }, { label: 'one point', points: [[1, 1]] }],
      phases: [{ name: 'A', from: 0, to: 5 }, { name: 'bad', from: 5, to: 5 }],
      variants: [{ id: 'blocked', label: 'Blocked', traces: { t0: [[0, 0], [10, 0]] } }],
    });
    expect(d?.kind).toBe('process');
    if (d?.kind !== 'process') return;
    expect(d.traces).toHaveLength(1);
    expect(d.traces[0].points).toEqual([[0, 0], [5, 1], [10, 0]]);
    expect(d.phases.map((p) => p.name)).toEqual(['A']);
    expect(d.variants.map((v) => v.label)).toEqual(['Normal', 'Blocked']);
  });

  it('keeps a long unit whole: drops its note in brackets, never cuts a word or leaves a bracket open', () => {
    const units = (unit: string) => {
      const d = normalizeDiagram({ kind: 'process', time: { from: 0, to: 4, unit: 's' }, traces: [{ label: 'P', unit, points: [[0, 0], [4, 1]] }] });
      return d?.kind === 'process' ? d.traces[0].unit : undefined;
    };
    expect(units('mm Hg (relative to atmospheric)')).toBe('mm Hg');
    expect(units('ml')).toBe('ml');
    expect(units('millilitres of oxygen per litre')).toBe('millilitres of');
    expect(units('beats (per minute at rest, adult)')).toBe('beats');
  });

  it('gives up on a process without a time axis or a trace', () => {
    expect(normalizeDiagram({ kind: 'process', time: { from: 5, to: 1 }, traces: [{ label: 'V', points: [[1, 1], [2, 2]] }] })).toBeUndefined();
    expect(normalizeDiagram({ kind: 'process', time: { from: 0, to: 1 }, traces: [] })).toBeUndefined();
  });
});
