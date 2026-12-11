import { describe, expect, it } from 'vitest';
import { normalizeDiagram, type CompareDiagram, type FlowDiagram, type ProcessDiagram } from '@/schema/diagram';
import { canFill, canRebuild, cellId, fillCells, fillRows, markFill, markRebuild, narrowClues, narrowTarget, rebuildBlanks, sketchProcess, markSketch } from './modes';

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
  it('keeps the scale inside the figure\'s own axis: no negative firing rate to drag to', () => {
    const rate = normalizeDiagram({
      kind: 'process',
      time: { from: -1, to: 4.3, unit: 's' },
      traces: [{ id: 'ra', label: 'Firing rate (relative)', min: 0, max: 1, points: [[-1, 0], [0, 1], [0.18, 1], [0.25, 0], [3.5, 0], [3.55, 0.8], [3.7, 0.8], [3.78, 0], [4.3, 0]] }],
    }) as ProcessDiagram;
    const p = sketchProcess(rate)[0];
    expect(p.lo).toBeGreaterThanOrEqual(0);
    expect(p.hi).toBeLessThanOrEqual(1);
    // A line that starts mid-axis still keeps room both ways, so the scale does not tell which way it goes.
    const q = sketchProcess(brain).find((x) => x.name === 'White matter')!;
    expect(q.lo).toBeLessThan(400);
    expect(q.hi).toBeGreaterThan(500);
  });
  it('never puts two handles closer than a finger can tell apart', () => {
    const rate = normalizeDiagram({
      kind: 'process',
      time: { from: -1, to: 4.3, unit: 's' },
      traces: [{ id: 'ra', label: 'Firing rate (relative)', min: 0, max: 1, points: [[-1, 0], [0, 1], [0.18, 1], [0.25, 0], [3.5, 0], [3.55, 0.8], [3.7, 0.8], [3.78, 0], [4.3, 0]] }],
    }) as ProcessDiagram;
    const p = sketchProcess(rate)[0];
    const xs = p.points.map((q) => q.x);
    const gaps = xs.slice(1).map((x, i) => x - xs[i]);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual((4.3 + 1) / 8);
    // Still from the start to the end, with the rise and the fall of the first burst.
    expect(xs[0]).toBe(-1);
    expect(xs[xs.length - 1]).toBe(4.3);
    const vs = p.points.map((q) => q.truth);
    expect(vs.some((v, i) => i > 0 && v > vs[i - 1])).toBe(true);
    expect(vs.some((v, i) => i > 0 && v < vs[i - 1])).toBe(true);
  });
  it('gives a quiet stretch between two bursts a handle of its own', () => {
    const rate = normalizeDiagram({
      kind: 'process',
      time: { from: -1, to: 4.3, unit: 's' },
      traces: [{ id: 'ra', label: 'Firing rate (relative)', min: 0, max: 1, points: [[-1, 0], [0, 1], [0.18, 1], [0.25, 0], [3.5, 0], [3.55, 0.8], [3.7, 0.8], [3.78, 0], [4.3, 0]] }],
    }) as ProcessDiagram;
    const p = sketchProcess(rate)[0];
    const quiet = p.points.filter((q) => q.x > 0.8 && q.x < 3);
    // Without it the line drawn through the two peaks can never fall back to zero.
    expect(quiet.length).toBeGreaterThan(0);
    expect(quiet.every((q) => q.truth === 0)).toBe(true);
    // And the second burst itself, not only where it starts.
    expect(p.points.some((q) => q.x > 3 && q.truth >= 0.5)).toBe(true);
  });
  it('skips a line that never moves', () => {
    const still = normalizeDiagram({ kind: 'process', time: { from: 0, to: 4, unit: 's' }, traces: [{ id: 'a', label: 'A', min: 0, max: 10, points: [[0, 5], [2, 5], [4, 5]] }] }) as ProcessDiagram;
    expect(sketchProcess(still)).toEqual([]);
  });
});

const table = (columns: string[], rows: [string, string[]][]) =>
  normalizeDiagram({ kind: 'compare', columns: columns.map((label) => ({ label })), rows: rows.map(([label, values]) => ({ label, values })) }) as CompareDiagram;

// Fibre classes, a chemistry table and a two-way stats table: not one subject.
const fibres = table(['A-alpha', 'A-beta', 'A-delta', 'C'], [
  ['Myelin', ['Myelinated', 'Myelinated', 'Thin', 'None']],
  ['Speed', ['Fastest', 'Fast', 'Moderate', 'Slowest']],
  ['Found in', ['Body', 'Body', 'Body', 'Body']],
  ['Carries', ['Position', 'Touch', 'Pain', 'Pain']],
]);
const tests = table(['Paired t', 'Two-sample t'], [
  ['Samples', ['One group measured twice', 'Two separate groups']],
  ['Uses', ['The differences', 'Both means']],
  ['Assumes normal', ['Yes', 'Yes']],
]);

describe('fill in the table', () => {
  it('takes a table with two rows that tell its things apart, or one across three things', () => {
    expect(canFill(fibres)).toBe(true);
    expect(canFill(tests)).toBe(true);
    expect(canFill(table(['A', 'B', 'C'], [['x', ['p', 'q', 'r']]]))).toBe(true);
    // A row of amounts is not filled: placing a value is memorising it.
    expect(canFill(table(['A', 'B', 'C'], [['Width', ['1 mm', '2 mm', '3 mm']]]))).toBe(false);
  });
  it('leaves a coin toss alone: one telling row between two things, or nothing that differs', () => {
    expect(canFill(table(['A', 'B'], [['x', ['1', '2']], ['y', ['same', 'same']]]))).toBe(false);
    expect(canFill(table(['A', 'B'], [['x', ['same', 'same']]]))).toBe(false);
  });
  it('never empties a shared row or one with a gap in it', () => {
    const gappy = table(['A', 'B', 'C'], [['x', ['1', '', '3']], ['y', ['a', 'b', 'c']], ['z', ['k', 'k', 'k']]]);
    expect(fillRows(gappy)).toEqual([1]);
  });
  it('empties whole rows, most different first, within eight cells, in the table\'s order', () => {
    // Four things: two rows at most. Speed has four values, myelin three, carries three: speed, then myelin.
    expect(fillRows(fibres)).toEqual([0, 1]);
    expect(fillCells(fibres, [0, 1])).toHaveLength(8);
    expect(fillRows(tests)).toEqual([0, 1]);
  });
  it('marks each cell, and takes either of two cells that say the same', () => {
    const cells = fillCells(fibres, [0, 3]);
    const right = Object.fromEntries(cells.map((c) => [c, c]));
    expect(Object.values(markFill(fibres, cells, right)).every(Boolean)).toBe(true);
    // A-delta and C both carry pain: swapped, both still right. Myelinated for A-alpha and A-beta likewise.
    const swapped = { ...right, [cellId(3, 2)]: cellId(3, 3), [cellId(3, 3)]: cellId(3, 2), [cellId(0, 0)]: cellId(0, 1), [cellId(0, 1)]: cellId(0, 0) };
    expect(Object.values(markFill(fibres, cells, swapped)).every(Boolean)).toBe(true);
    // Touch and position swapped: both wrong, and nothing else.
    const wrong = { ...right, [cellId(3, 0)]: cellId(3, 1), [cellId(3, 1)]: cellId(3, 0) };
    const m = markFill(fibres, cells, wrong);
    expect(cells.filter((c) => !m[c])).toEqual([cellId(3, 0), cellId(3, 1)]);
    // An empty cell is wrong.
    const { [cellId(0, 2)]: _gone, ...missing } = right;
    void _gone;
    expect(markFill(fibres, cells, missing)[cellId(0, 2)]).toBe(false);
  });
});

describe('which one is it', () => {
  const table = (rows: string[][]): CompareDiagram => ({
    kind: 'compare',
    columns: [{ id: 'x', label: 'X' }, { id: 'y', label: 'Y' }, { id: 'z', label: 'Z' }],
    rows: rows.map((values, i) => ({ label: `r${i}`, values })),
  });

  it('gives the fewest clues that leave only the thing asked', () => {
    const d = table([
      ['a', 'a', 'b'],
      ['c', 'd', 'd'],
    ]);
    expect(narrowClues(d, 0)).toEqual([1]);
    expect(narrowClues(d, 2)).toEqual([0]);
    // Y shares one value with each of the others, so it takes both rows.
    expect(narrowClues(d, 1)).toEqual([0, 1]);
  });

  it('asks about the thing that takes most clues, and never one the rows cannot single out', () => {
    expect(narrowTarget(table([['a', 'a', 'b'], ['c', 'd', 'd']]))).toEqual({ col: 1, clues: [0, 1] });
    const twins = table([['a', 'a', 'b'], ['c', 'c', 'd']]);
    expect(narrowClues(twins, 0)).toBeNull();
    // The third is singled out by one clue alone: a lookup, not asked.
    expect(narrowTarget(twins)).toBeNull();
  });

  it('asks nothing between two things, or of a table whose rows are all the same', () => {
    expect(narrowTarget({ kind: 'compare', columns: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], rows: [{ label: 'r', values: ['a', 'b'] }] })).toBeNull();
    expect(narrowTarget(table([['a', 'a', 'a']]))).toBeNull();
  });
});

describe('second review, 2026-12-11', () => {
  const t = (cols: string[], rows: [string, string[]][]) =>
    ({ kind: 'compare', columns: cols.map((label, i) => ({ id: `c${i}`, label })), rows: rows.map(([label, values]) => ({ label, values })) }) as never;
  it('keeps a row of amounts to fill between two things, where no order can be asked', () => {
    const two = t(['Left', 'Right'], [['Peak', ['120 mmHg', '25 mmHg']], ['Wall', ['thick', 'thin']]]);
    expect(fillRows(two)).toEqual([0, 1]);
  });
  it('never takes a row where each thing has its own value as a clue', () => {
    const d = t(['A', 'B', 'C'], [['all different', ['x', 'y', 'z']], ['shared', ['p', 'p', 'q']], ['other', ['m', 'n', 'n']]]);
    expect(narrowClues(d, 1)).toEqual([1, 2]);
    expect(narrowTarget(t(['A', 'B', 'C'], [['all different', ['x', 'y', 'z']]]))).toBeNull();
  });
});
