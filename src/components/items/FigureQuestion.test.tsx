import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { FigureMcq } from '@/lib/figures/questions';
import { FigureQuestion } from './FigureQuestion';
import { normalizeDiagram } from '@/schema/diagram';

afterEach(cleanup);

const figure: FigureMcq['figure'] = {
  graphicId: 'g',
  title: 'Two breaths move one parcel of air through a bird',
  ask: { kind: 'shown' },
  diagram: {
    kind: 'cycle',
    parts: [
      { id: 'a', label: 'Posterior air sacs' },
      { id: 'b', label: 'Lungs' },
      { id: 'c', label: 'Anterior air sacs' },
    ],
    links: [
      { from: 'a', to: 'b' },
      { from: 'b', to: 'c' },
      { from: 'c', to: 'a' },
    ],
  } as unknown as FigureMcq['figure']['diagram'],
};

describe('the figure above a question', () => {
  it('keeps its title, which can state the answer, until the question is answered (the owner, 2026-12-16)', () => {
    const { rerender, container } = render(<FigureQuestion figure={figure} revealed={false} />);
    expect(screen.queryByText(/Two breaths/)).toBeNull();
    expect(container.innerHTML).not.toMatch(/Two breaths/);
    rerender(<FigureQuestion figure={figure} revealed />);
    expect(screen.getByText(/Two breaths move one parcel/)).toBeTruthy();
  });

  it('keeps the reading under a process figure (phase, note, values) until the answer, phase names on the plot kept (the owner, 2026-12-14)', () => {
    const diagram = normalizeDiagram({
      kind: 'process',
      time: { from: 0, to: 4, unit: 's' },
      traces: [{ label: 'Intra-alveolar pressure', unit: 'mm Hg', points: [[0, 0], [2, -1], [4, 0]] }],
      phases: [{ name: 'Inspiration', from: 0, to: 2, note: 'Pressure falls below the air outside, so air flows in' }, { name: 'Expiration', from: 2, to: 4 }],
    });
    const shown = { graphicId: 'p', title: 'One breath', ask: { kind: 'shown' }, diagram } as FigureMcq['figure'];
    const { rerender, container } = render(<FigureQuestion figure={shown} revealed={false} />);
    const visible = () => [...container.querySelectorAll('p, li, text')].filter((el) => !el.closest('[hidden]')).map((el) => el.textContent).join(' | ');
    expect(visible()).not.toMatch(/air flows in/);
    // The values at that moment, listed under the plot (the axis keeps its unit).
    expect([...container.querySelectorAll('li')].filter((el) => !el.closest('[hidden]'))).toHaveLength(0);
    expect(visible()).toMatch(/Inspiration/);
    rerender(<FigureQuestion figure={shown} revealed />);
    expect(visible()).toMatch(/air flows in/);
  });
});
