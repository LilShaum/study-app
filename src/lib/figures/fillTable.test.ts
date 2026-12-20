import { describe, expect, it } from 'vitest';
import { normalizeDiagram, type CompareDiagram } from '@/schema/diagram';
import type { GraphicItem } from '@/schema/course';
import { canFill, cellId, fillCells, fillRows, markFill, typeable } from './modes';
import { figureQuestions, isFigureTask } from './questions';

const table = (raw: unknown) => normalizeDiagram(raw) as CompareDiagram;

// Made up, from economics rather than the owner's own subjects: two market structures.
const markets = (whys: boolean[]) =>
  table({
    kind: 'compare',
    columns: [{ label: 'Perfect competition' }, { label: 'Monopoly' }],
    rows: [
      { label: 'Number of sellers', values: ['Many', 'One'], ...(whys[0] ? { why: 'One seller is what lets a monopoly set its price.' } : {}) },
      { label: 'Price', values: ['Taken from the market', 'Set by the firm'], ...(whys[1] ? { why: 'With many sellers, nobody can charge more and still sell.' } : {}) },
      { label: 'Goal', values: ['Maximise profit', 'Maximise profit'], why: 'Both want profit; only the means differ.' },
      { label: 'Long-run profit', values: ['Zero', 'Can stay positive'] },
    ],
  });

const graphic = (diagram: unknown, purpose: 'know' | 'picture' = 'know') =>
  ({ id: 'g1', type: 'graphic', title: 'Two market structures', purpose, diagram }) as unknown as GraphicItem;

describe('fill in the table', () => {
  it('empties only the rows the slides stress (a why), never a row read for context', () => {
    const d = markets([true, true]);
    expect(canFill(d)).toBe(true);
    // The shared row (Goal) has a why but nothing to tell apart; long-run profit has none.
    expect(fillRows(d)).toEqual([0, 1]);
  });

  it('asks nothing of a table with no stressed rows: a summary to read, not a grid to learn (owner, 2026-12-12)', () => {
    const d = markets([false, false]);
    expect(canFill(d)).toBe(false);
    expect(figureQuestions(graphic(d))).toEqual([]);
  });

  it('does not ask one row between two things: a coin toss', () => {
    expect(canFill(markets([true, false]))).toBe(false);
  });

  it('is a task done on the figure, not chosen from options, and never for a picture', () => {
    const d = markets([true, true]);
    const [q] = figureQuestions(graphic(d));
    expect(q.figure.ask).toEqual({ kind: 'fill', rows: [0, 1] });
    expect(isFigureTask(q)).toBe(true);
    expect(figureQuestions(graphic(d, 'picture'))).toEqual([]);
  });

  it('marks a swapped pair wrong and the right ones right', () => {
    const d = markets([true, true]);
    const cells = fillCells(d, [0, 1]);
    const swapped = { [cellId(0, 0)]: cellId(0, 1), [cellId(0, 1)]: cellId(0, 0), [cellId(1, 0)]: cellId(1, 0), [cellId(1, 1)]: cellId(1, 1) };
    expect(markFill(d, cells, swapped)).toEqual({ '0:0': false, '0:1': false, '1:0': true, '1:1': true });
  });

  it('types words, places sentences', () => {
    const d = markets([true, true]);
    expect(typeable(d, fillCells(d, [0]))).toBe(true);
    expect(typeable(d, fillCells(d, [0, 1]))).toBe(false);
  });

  it('keeps a row reason through the schema and drops an empty one', () => {
    const d = table({ kind: 'compare', columns: [{ label: 'A' }, { label: 'B' }], rows: [{ label: 'x', values: ['1', '2'], why: '  ' }, { label: 'y', values: ['a', 'b'], why: ' Because. ' }] });
    expect(d.rows[0].why).toBeUndefined();
    expect(d.rows[1].why).toBe('Because.');
  });
});
