import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { FigureMcq } from '@/lib/figures/questions';
import { FigureQuestion } from './FigureQuestion';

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
});
