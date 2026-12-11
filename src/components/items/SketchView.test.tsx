import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SketchView } from './SketchView';
import type { SketchPlan } from '@/lib/figures/modes';

const plan = (xs: number[]): SketchPlan => ({
  shape: 'line',
  lo: 0,
  hi: 1,
  ticks: [0, 0.5, 1],
  axis: 'Rate',
  name: 'Rate',
  points: xs.map((x, i) => ({ x, label: `${x}`, truth: i % 2 })),
  given: 0,
  tol: 0.05,
  pairs: xs.slice(1).map((_, i) => [i, i + 1] as [number, number]),
});

afterEach(cleanup);

const times = (c: HTMLElement) => [...c.querySelectorAll('svg text')].map((t) => t.textContent).filter((t) => /^-?\d/.test(t ?? '') && !['0', '0.5', '1'].includes(t!));

describe('sketch it first, on a phone', () => {
  it('leaves off a time that would print on top of the one before it, and always shows the last', () => {
    const { container } = render(<SketchView plan={plan([-1, 0.18, 3.5, 3.7, 4.3])} onDone={() => {}} />);
    const shown = times(container);
    expect(shown).toContain('-1');
    expect(shown).toContain('4.3');
    expect(shown.includes('3.5') && shown.includes('3.7')).toBe(false);
  });
  it('keeps every time when they are spread out', () => {
    const { container } = render(<SketchView plan={plan([10, 11, 12, 13, 14])} onDone={() => {}} />);
    expect(times(container)).toEqual(['10', '11', '12', '13', '14']);
  });
});
