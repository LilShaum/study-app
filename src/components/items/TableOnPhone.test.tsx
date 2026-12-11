import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { GraphicItem } from '@/schema/course';
import { figureQuestions } from '@/lib/figures/questions';
import { FigureQuestion } from './FigureQuestion';
import { FillTableView } from './FillTableView';

// A made-up table with a long row above the two the trend question reads, as a lecture's often has.
const diagram = {
  kind: 'compare',
  axis: 'Width',
  columns: ['Reed', 'Rush', 'Sedge', 'Moss'].map((label) => ({ label })),
  rows: [
    { label: 'Where it grows', values: ['Along slow rivers and the edges of ponds', 'Wet meadows', 'Bogs', 'Shaded rock and bark'] },
    { label: 'Width', values: ['20 mm', '8 mm', '3 mm', '1 mm'] },
    { label: 'Height', values: ['3 m', '1 m', '0.5 m', '0.05 m'] },
  ],
};
const g = { id: 'g_t', type: 'graphic', title: 'Made-up plants', diagram, purpose: 'know' } as unknown as GraphicItem;

describe('a table question on a phone', () => {
  it('shows only the axis row and the asked row before the answer, side by side', () => {
    const trend = figureQuestions(g).find((q) => q.figure.ask.kind === 'trend')!;
    const { container } = render(<FigureQuestion figure={trend.figure} revealed={false} />);
    const labels = [...container.querySelectorAll('dt')].map((d) => d.textContent);
    expect(labels).toEqual(['Width', 'Height']);
    // Every value shown is short, so the columns stay side by side instead of a list per row.
    expect(container.querySelector('dd.grid[style]')).not.toBeNull();
  });

  it('opens the values to choose under the row of the cell tapped', () => {
    const d = { ...diagram, axis: undefined } as never;
    render(<FillTableView diagram={d} title="Made-up plants" rows={[0]} onDone={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Empty: Rush, Where it grows' }));
    const picker = screen.getByText('Which goes in Rush?').parentElement!;
    fireEvent.click(within(picker).getByRole('button', { name: 'Wet meadows' }));
    expect(screen.getByRole('button', { name: /^Wet meadows, placed in Rush/ })).toBeTruthy();
    expect(screen.queryByText('Which goes in Rush?')).toBeNull();
  });
});
