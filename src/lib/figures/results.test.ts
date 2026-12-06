import { describe, expect, it } from 'vitest';
import { normalizeDiagram } from '@/schema/diagram';
import { figureQuestions } from './questions';
import { resultsScale, type ResultsDiagram } from './results';
import type { GraphicItem } from '@/schema/course';

// A made-up study in the shape of a real one: two groups, two tasks, a
// dissociation, and two accounts the lecture weighs against it.
const study = {
  kind: 'results',
  measure: { label: 'Slowing after an error', unit: '%', higher: 'slower' },
  conditions: ['Noticing the error', 'Fixing the error'],
  series: [
    { label: 'Controls', values: [12, 14] },
    { label: 'Patients', values: [11, 2] },
  ],
  method: 'Patients with damage to region X and matched controls made errors on purpose-built trials.',
  finding: 'Patients noticed errors as well as controls but did not slow to fix them.',
  means: 'Region X is needed to act on an error, not to detect it.',
  accounts: [
    {
      label: 'X detects errors',
      fits: false,
      because: 'Detection was intact.',
    },
    {
      label: 'X adjusts behaviour after errors',
      fits: true,
      because: 'Only the adjustment was lost.',
    },
  ],
  predict: {
    question: 'How will patients compare with controls?',
    options: ['Worse at both', 'Worse only at fixing', 'Worse only at noticing'],
    answer: 'Worse only at fixing',
    why: 'Noticing and fixing come apart.',
  },
};

const graphic = (diagram: unknown, extra: Partial<GraphicItem> = {}): GraphicItem =>
  ({
    id: 'g1',
    type: 'graphic',
    title: 'Error study',
    why: 'w',
    purpose: 'know',
    diagram,
    difficulty: 'medium',
    ...extra,
  }) as GraphicItem;

describe('results kind', () => {
  it('reads a study the way the generator writes it', () => {
    const d = normalizeDiagram(study) as ResultsDiagram;
    expect(d.kind).toBe('results');
    expect(d.measure).toBe('Slowing after an error');
    expect(d.unit).toBe('%');
    expect(d.higher).toBe('slower');
    expect(d.series.map((s) => s.values)).toEqual([
      [12, 14],
      [11, 2],
    ]);
    expect(d.accounts).toHaveLength(2);
    expect(d.predict?.options).toContain('Worse only at fixing');
    expect(d.method).toMatch(/region X/);
  });

  it('takes plain strings for measure and conditions, and numbers written as text', () => {
    const d = normalizeDiagram({
      kind: 'results',
      measure: 'Recall',
      conditions: [{ label: 'A' }, 'B'],
      series: [{ values: ['3.5', 7] }],
    }) as ResultsDiagram;
    expect(d.conditions).toEqual(['A', 'B']);
    expect(d.series[0]).toEqual({ label: 'Recall', values: [3.5, 7] });
  });

  it('keeps a missing value as a gap, not a zero', () => {
    const d = normalizeDiagram({
      kind: 'results',
      measure: 'm',
      conditions: ['a', 'b', 'c'],
      series: [{ label: 's', values: [1, 'n/a'] }],
    }) as ResultsDiagram;
    expect(d.series[0].values).toEqual([1, null, null]);
  });

  it('falls back to the slide when there is nothing to draw', () => {
    expect(
      normalizeDiagram({
        kind: 'results',
        conditions: ['a', 'b'],
        series: [{ values: [1, 2] }],
      }),
    ).toBeUndefined();
    expect(
      normalizeDiagram({
        kind: 'results',
        measure: 'm',
        conditions: [],
        series: [{ values: [1] }],
      }),
    ).toBeUndefined();
    expect(
      normalizeDiagram({
        kind: 'results',
        measure: 'm',
        conditions: ['a', 'b'],
        series: [{ values: ['x'] }],
      }),
    ).toBeUndefined();
    // One bar shows no pattern.
    expect(
      normalizeDiagram({
        kind: 'results',
        measure: 'm',
        conditions: ['a'],
        series: [{ values: [4] }],
      }),
    ).toBeUndefined();
  });

  it('drops an account without a verdict, and a prediction whose answer is not among few enough options', () => {
    const d = normalizeDiagram({
      ...study,
      accounts: [{ label: 'A' }, { label: 'B', fits: 'yes' }],
      predict: { question: 'q', answer: 'a' },
    }) as ResultsDiagram;
    expect(d.accounts).toEqual([]);
    expect(d.predict).toBeUndefined();
  });

  it('caps conditions and groups at what fits a phone', () => {
    const d = normalizeDiagram({
      kind: 'results',
      measure: 'm',
      conditions: Array.from({ length: 12 }, (_, i) => `c${i}`),
      series: Array.from({ length: 6 }, (_, i) => ({
        label: `s${i}`,
        values: [i, i + 1],
      })),
    }) as ResultsDiagram;
    expect(d.conditions).toHaveLength(8);
    expect(d.series).toHaveLength(4);
  });

  it('starts the value axis at zero and ends on a round number above the data', () => {
    const s = resultsScale(normalizeDiagram(study) as ResultsDiagram);
    expect(s.min).toBe(0);
    expect(s.max).toBeGreaterThanOrEqual(14);
    expect(s.ticks[0]).toBe(0);
    expect(s.ticks.at(-1)).toBe(s.max);
    const neg = resultsScale(
      normalizeDiagram({
        kind: 'results',
        measure: 'm',
        conditions: ['a', 'b'],
        series: [{ values: [-3, 5] }],
      }) as ResultsDiagram,
    );
    expect(neg.min).toBeLessThan(0);
    expect(neg.ticks).toContain(0);
  });
});

it('reads a prediction whose answer is given as the index of an option', () => {
  const d = normalizeDiagram({ ...study, predict: { ...study.predict, answer: 1 } }) as ResultsDiagram;
  expect(d.predict?.answer).toBe('Worse only at fixing');
  expect(d.predict?.options).not.toContain('1');
  expect((normalizeDiagram({ ...study, predict: { ...study.predict, answer: 9 } }) as ResultsDiagram).predict).toBeUndefined();
});

describe('questions on a results chart', () => {
  it('asks for the pattern first, then which account the data support', () => {
    const qs = figureQuestions(graphic(study));
    expect(qs.map((q) => q.figure.ask.kind)).toEqual(['pattern', 'account']);
    const [pattern, account] = qs;
    expect(pattern.options[pattern.correct_index]).toBe('Worse only at fixing');
    expect(account.options[account.correct_index]).toBe('X adjusts behaviour after errors');
    expect(account.options).toContain('X detects errors');
    expect(account.explanation).toBe('Only the adjustment was lost.');
  });

  it('asks no account question when the lecture does not single one out', () => {
    const both = {
      ...study,
      accounts: study.accounts.map((a) => ({ ...a, fits: true })),
    };
    expect(figureQuestions(graphic(both)).map((q) => q.figure.ask.kind)).toEqual(['pattern']);
    const lone = { ...study, accounts: [study.accounts[1]] };
    expect(figureQuestions(graphic(lone)).map((q) => q.figure.ask.kind)).toEqual(['pattern']);
  });

  it('asks nothing on a chart only there to paint the picture', () => {
    expect(figureQuestions(graphic(study, { purpose: 'picture' }))).toEqual([]);
  });
});
