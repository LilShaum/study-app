import { describe, expect, it } from 'vitest';
import type { Course, GraphicItem } from '@/schema/course';
import fixture from '../../../scripts/__fixtures__/figures.study.json';
import { figureQuestions } from './questions';
import { scoredEntries } from '../progress/scored';
import { buildSessionItems } from '../sessions/buildSessionItems';
import { testPool } from '../sessions/practiceTest';

const course = fixture as unknown as Course;
const graphics = course.sections.flatMap((s) => s.items) as GraphicItem[];
const byId = (id: string) => graphics.find((g) => g.id === id)!;

describe('questions asked on a figure', () => {
  it('asks a model its prediction, with the answer among the options', () => {
    const [q, ...rest] = figureQuestions(byId('g_mm'));
    expect(rest).toHaveLength(0);
    expect(q.figure.ask.kind).toBe('predict');
    expect(q.options[q.correct_index]).toBe('It stays the same');
    expect(q.options).toHaveLength(3);
  });

  it('asks each what-if of a system with the others as wrong options', () => {
    const qs = figureQuestions(byId('g_money')).filter((q) => q.figure.ask.kind === 'whatif');
    expect(qs).toHaveLength(2);
    expect(qs[0].question).toBe('If banks stop lending, what follows?');
    for (const q of qs) {
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.figure.ask.kind).toBe('whatif');
    }
    expect(qs[0].options[qs[0].correct_index]).toMatch(/^Spending falls/);
  });

  it('asks which phase a process is in, at a moment inside that phase', () => {
    const qs = figureQuestions(byId('g_ap')).filter((q) => q.figure.ask.kind === 'phase');
    expect(qs.length).toBeGreaterThanOrEqual(1);
    for (const q of qs) {
      const ask = q.figure.ask;
      if (ask.kind !== 'phase' || q.figure.diagram.kind !== 'process') throw new Error('not a phase question');
      const phase = q.figure.diagram.phases.find((p) => ask.at >= p.from && ask.at < p.to)!;
      expect(q.options[q.correct_index]).toBe(phase.name);
    }
    // Two phases are too few to ask between.
    expect(figureQuestions(byId('g_rx')).filter((q) => q.figure.ask.kind === 'phase')).toHaveLength(0);
  });

  it('asks a comparison as the table itself, its telling rows emptied', () => {
    const qs = figureQuestions(byId('g_sorts'));
    expect(qs[0].question).toBe('Fill in the table.');
    // The row where all three differ first, then the next in the table's order; two rows of three is six cells.
    expect(qs[0].figure.ask).toEqual({ kind: 'fill', rows: [0, 1] });
  });

  it('asks which one it is only from rows that must be put together, never a row that names each alone', () => {
    // Extra memory differs for all three sorts, a lookup; merge sort is the one with n log n time that is stable.
    const q = figureQuestions(byId('g_sorts')).find((x) => x.figure.ask.kind === 'narrow');
    expect(q?.figure.ask).toMatchObject({ kind: 'narrow', col: 1, clues: [0, 2] });
  });

  it('asks nothing of a figure that is only a picture, or one with nothing stated to ask', () => {
    expect(figureQuestions(byId('g_pic'))).toHaveLength(0);
    expect(figureQuestions(byId('g_ci'))).toHaveLength(0);
  });

  it('is scored, comes back in every mode and on the test', () => {
    const ids = figureQuestions(byId('g_money')).map((q) => q.id);
    const scored = new Set(scoredEntries(graphics).map((e) => e.id));
    for (const id of ids) expect(scored.has(id)).toBe(true);
    const learn = buildSessionItems(course, 'learn', { sectionId: 's5' });
    const at = learn.findIndex((i) => i.id === 'g_money');
    const first = learn.findIndex((i) => i.id === ids[0]);
    // Read first, asked after, never straight after.
    expect(at).toBeGreaterThanOrEqual(0);
    expect(first).toBeGreaterThan(at);
    const quiz = buildSessionItems(course, 'quiz');
    expect(quiz.some((i) => i.id === ids[0])).toBe(true);
    const pool = testPool([{ courseId: 'c', course, covers: 'all' }]);
    expect(pool.some((q) => q.item.id === ids[0])).toBe(true);
  });
});

describe('a question written about a figure', () => {
  it('is shown with that figure, and left alone when the figure is not drawn', async () => {
    const { withItsFigure } = await import('./questions');
    const g = { id: 'g1', type: 'graphic', title: 'A graph', diagram: { kind: 'compare', columns: [{ label: 'A' }, { label: 'B' }], rows: [{ label: 'x', values: ['1', '2'] }] } } as never;
    const graphics = new Map([['g1', g]]);
    const q = { id: 'q', type: 'mcq', question: 'Which?', options: ['a', 'b'], correct_index: 0, on_figure: 'g1' };
    const shown = withItsFigure(q, graphics) as { figure?: { ask: { kind: string }; graphicId: string } };
    expect(shown.figure?.ask.kind).toBe('shown');
    expect(shown.figure?.graphicId).toBe('g1');
    expect(withItsFigure({ ...q, on_figure: 'missing' }, graphics)).toEqual({ ...q, on_figure: 'missing' });
  });
});

describe('a question on a figure set aside by itself (the owner, 2026-12-11)', () => {
  it('leaves every session, count and test, while the figure and its other questions stay', () => {
    const ids = figureQuestions(byId('g_money')).map((q) => q.id);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    const [gone, kept] = ids;
    const aside = {
      ...course,
      sections: course.sections.map((s) => ({
        ...s,
        items: s.items.map((i) => (i.id === 'g_money' ? { ...i, asks_aside: { [gone]: { reason: 'not-needed', at: 1, question: 'Q' } } } : i)),
      })),
    } as Course;
    const quiz = buildSessionItems(aside, 'quiz').map((i) => i.id);
    expect(quiz).not.toContain(gone);
    expect(quiz).toContain(kept);
    const learn = buildSessionItems(aside, 'learn', { sectionId: 's5' }).map((i) => i.id);
    expect(learn).toContain('g_money');
    const scored = scoredEntries(aside.sections.flatMap((s) => s.items)).map((e) => e.id);
    expect(scored).not.toContain(gone);
    expect(scored).toContain(kept);
    expect(testPool([{ courseId: 'c', course: aside, covers: 'all' }]).some((q) => q.item.id === gone)).toBe(false);
  });
});

describe('questions on a table of amounts', () => {
  const g = (diagram: unknown): GraphicItem => ({ id: 'g_amt', type: 'graphic', title: 'Made-up table', diagram, purpose: 'know' }) as unknown as GraphicItem;
  const cols = ['North', 'East', 'South', 'West'].map((label) => ({ label }));

  it('asks which one is out of line along the axis, and says why', () => {
    const qs = figureQuestions(g({ kind: 'compare', axis: 'Distance from the coast', columns: cols, rows: [{ label: 'Rainfall', values: ['900 mm', '1100 mm', '500 mm', '300 mm'] }, { label: 'Soil', values: ['Clay', 'Clay', 'Sand', 'Sand'] }] }));
    const odd = qs.find((q) => q.figure.ask.kind === 'odd')!;
    expect(odd.question).toBe('Rainfall falls as distance from the coast increases, except for one. Which one is higher than the one before it?');
    expect(odd.options).toEqual(['East', 'South', 'West']);
    expect(odd.options[odd.correct_index]).toBe('East');
    expect(odd.explanation).toBe('East (1100 mm) is higher than North (900 mm), though it comes after it in distance from the coast. Every other step falls.');
    expect(qs.some((q) => q.figure.ask.kind === 'order')).toBe(true);
  });

  it('asks how an amount goes with the axis, naming a clean law when the numbers fit one', () => {
    const qs = figureQuestions(g({ kind: 'compare', axis: 'Length', columns: cols, rows: [{ label: 'Length', values: ['1 m', '2 m', '4 m', '8 m'] }, { label: 'Time to cross', values: ['3 s', '6 s', '12 s', '24 s'] }] }));
    const trend = qs.find((q) => q.figure.ask.kind === 'trend')!;
    expect(trend.question).toBe('As length increases, what does time to cross do?');
    expect(trend.options[trend.correct_index]).toBe('It grows in step: twice the length, twice the time to cross');
    expect(trend.explanation).toMatch(/same number every time \(about 3 s for each m\)/);
    const order = qs.find((q) => q.figure.ask.kind === 'order')!;
    expect(order.question).toBe('Put them in order of time to cross, lowest first.');
  });

  it('claims no pattern on a table without an axis', () => {
    const qs = figureQuestions(g({ kind: 'compare', columns: cols, rows: [{ label: 'Rainfall', values: ['900 mm', '1100 mm', '500 mm', '300 mm'] }] }));
    expect(qs.map((q) => q.figure.ask.kind)).not.toContain('odd');
    expect(qs.map((q) => q.figure.ask.kind)).not.toContain('trend');
  });
});

describe('a pathway to cut', () => {
  it('asks which starts still get through the cut that splits them', () => {
    const g = {
      id: 'g_relay', type: 'graphic' as const, title: 'A crossed relay',
      diagram: {
        kind: 'flow',
        parts: [
          { id: 'a1', label: 'Left switch' }, { id: 'a2', label: 'Left dial' }, { id: 'b1', label: 'Right switch' }, { id: 'b2', label: 'Right dial' },
          { id: 'm1', label: 'Left cable' }, { id: 'm2', label: 'Right cable' }, { id: 'e1', label: 'Right lamp' }, { id: 'e2', label: 'Left lamp' },
        ],
        links: [
          { from: 'a1', to: 'm1' }, { from: 'm1', to: 'e1' }, { from: 'a2', to: 'm2' }, { from: 'm2', to: 'e1' },
          { from: 'b1', to: 'm2' }, { from: 'm2', to: 'e2' }, { from: 'b2', to: 'm1' }, { from: 'm1', to: 'e2' },
        ],
      },
    };
    const qs = figureQuestions(g as never);
    const t = qs.find((q) => q.figure.ask.kind === 'trace')!;
    expect(t.figure.ask).toEqual({ kind: 'trace', cut: ['m1'] });
    expect(t.question).toBe('Cut the left cable. Which still get through?');
  });
});
