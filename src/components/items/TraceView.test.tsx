import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { normalizeDiagram, type FlowDiagram } from '@/schema/diagram';
import { TraceView } from './TraceView';

// Motion turned down: the signal spreads at once.
window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;

afterEach(cleanup);

// Hearing and reading both reach Broca's area through Wernicke's; the arcuate fasciculus is an arrow, not a box.
const speech = normalizeDiagram({
  kind: 'flow',
  parts: [
    { id: 'h', label: 'Hearing' },
    { id: 'r', label: 'Reading' },
    { id: 'w', label: "Wernicke's area" },
    { id: 'b', label: "Broca's area" },
    { id: 'm', label: 'Motor cortex' },
  ],
  links: [
    { from: 'h', to: 'w' },
    { from: 'r', to: 'm' },
    { from: 'w', to: 'b', label: 'Arcuate fasciculus' },
    { from: 'b', to: 'm' },
  ],
}) as FlowDiagram;

describe('TraceView', () => {
  it('cuts an arrow as well as a part', async () => {
    render(<TraceView diagram={speech} title="Speech" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Cut Arcuate fasciculus' }));
    expect(screen.getByText(/^Cut: arcuate fasciculus\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.getByText(/stops at the arcuate fasciculus/)).toBeTruthy();
    expect(screen.getByText(/Reading/, { selector: 'li span' })).toBeTruthy();
  });
});
