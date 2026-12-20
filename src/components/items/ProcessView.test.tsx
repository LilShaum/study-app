import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { normalizeDiagram } from '@/schema/diagram';
import type { ProcessDiagram } from '@/schema/diagram';
import { ProcessView } from './ProcessView';

afterEach(cleanup);

// A made-up dimming: a lamp behind a passing card, three phases.
const dimming = normalizeDiagram({
  kind: 'process',
  time: { from: -3, to: 3, unit: 'seconds' },
  traces: [{ id: 'b', label: 'Brightness', min: 0.9, max: 1, points: [[-3, 1], [-1.2, 1], [-1, 0.95], [0, 0.94], [1, 0.95], [1.2, 1], [3, 1]] }],
  phases: [
    { name: 'Card beside the lamp', short: '1', from: -3, to: -1.2, note: 'The lamp shines at full brightness.' },
    { name: 'Card in front', short: '2', from: -1.2, to: 1.2, note: 'The card blocks part of the light.' },
  ],
}) as ProcessDiagram;

describe('a graph over time under a question', () => {
  it('asked about as a whole, shows no moment: no reading of the start that could be taken for the question', () => {
    const { container } = render(<ProcessView diagram={dimming} title="Lamp" still />);
    expect(screen.queryByText('The lamp shines at full brightness.')).toBeNull();
    expect(container.querySelector('circle')).toBeNull();
  });

  it('asked about one moment, shows that moment', () => {
    const { container } = render(<ProcessView diagram={dimming} title="Lamp" still at={0} />);
    expect(screen.getByText('The card blocks part of the light.')).toBeTruthy();
    expect(container.querySelector('circle')).not.toBeNull();
  });

  it('explored, reads out the moment the student drags to', () => {
    render(<ProcessView diagram={dimming} title="Lamp" still={false} />);
    expect(screen.getByText('The lamp shines at full brightness.')).toBeTruthy();
  });
});
