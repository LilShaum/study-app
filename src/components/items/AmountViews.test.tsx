import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CompareDiagram } from '@/schema/diagram';
import { together } from '@/lib/figures/amounts';
import { TogetherView } from './AmountViews';

afterEach(cleanup);

const vessels: CompareDiagram = {
  kind: 'compare',
  axis: 'Order from the heart',
  columns: ['Aorta', 'Arterioles', 'Capillaries', 'Veins', 'Venae cavae'].map((label, i) => ({ id: `c${i}`, label })),
  rows: [
    { label: 'Mean pressure', values: ['95 mmHg', '55 mmHg', '25 mmHg', '10 mmHg', '3 mmHg'] },
    { label: 'Total area', values: ['4 cm²', '40 cm²', '2500 cm²', '80 cm²', '8 cm²'] },
    { label: 'Wall', values: ['Elastic', 'Muscular', 'One cell thick', 'Valves', 'Thin'] },
  ],
};

describe('TogetherView', () => {
  it('lists the things in order with a bar for each amount, and reads all a thing has when tapped', () => {
    const t = together(vessels)!;
    render(<TogetherView diagram={vessels} along={t.along} rows={t.rows} axis={t.axis} />);
    expect(screen.getByText('Total area (cm²)')).toBeTruthy();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Aorta', 'Arterioles', 'Capillaries', 'Veins', 'Venae cavae']);
    fireEvent.click(screen.getByRole('button', { name: /Capillaries/ }));
    expect(screen.getByText('One cell thick')).toBeTruthy();
    expect(screen.getByText('2500 cm²')).toBeTruthy();
  });
});
