import { describe, expect, it } from 'vitest';
import { normalizeDiagram, type FlowDiagram } from '@/schema/diagram';
import { canTrace, ends, getsThrough, routeOf, send, starts, traceCut } from './trace';

// A made-up relay with crossed wiring: two signals cross where they enter, two cross later.
const relay = normalizeDiagram({
  kind: 'flow',
  parts: [
    { id: 'a1', label: 'Left switch' },
    { id: 'a2', label: 'Left dial' },
    { id: 'b1', label: 'Right switch' },
    { id: 'b2', label: 'Right dial' },
    { id: 'm1', label: 'Left cable' },
    { id: 'm2', label: 'Right cable' },
    { id: 'e1', label: 'Right lamp' },
    { id: 'e2', label: 'Left lamp' },
  ],
  links: [
    { from: 'a1', to: 'm1' },
    { from: 'm1', to: 'e1', label: 'crosses' },
    { from: 'a2', to: 'm2', label: 'crosses' },
    { from: 'm2', to: 'e1' },
    { from: 'b1', to: 'm2' },
    { from: 'm2', to: 'e2', label: 'crosses' },
    { from: 'b2', to: 'm1', label: 'crosses' },
    { from: 'm1', to: 'e2' },
  ],
}) as FlowDiagram;

describe('sending a signal through a pathway', () => {
  it('finds where signals start and end from the links alone', () => {
    expect(starts(relay)).toEqual(['a1', 'a2', 'b1', 'b2']);
    expect(ends(relay)).toEqual(['e1', 'e2']);
  });

  it('spreads a step at a time and stops at a cut', () => {
    const s = send(relay, 'a1', new Set(['m1']));
    expect(s.reached.has('e1')).toBe(false);
    expect([...s.stoppedAt]).toEqual(['m1']);
    expect(send(relay, 'a1').waves).toEqual([['a1'], ['m1'], ['e1', 'e2']]);
  });

  it('a signal whose route never passes the cut still gets through', () => {
    const cut = new Set(['m1']);
    expect(getsThrough(relay, 'a1', cut)).toBe(false);
    expect(getsThrough(relay, 'a2', cut)).toBe(true);
    expect(routeOf(relay, 'a2', 'e1', cut)).toEqual(['a2', 'm2', 'e1']);
  });

  it('asks about the cut that splits the starts, not one that stops all or none', () => {
    expect(traceCut(relay)).toEqual({ cut: ['m1'], through: ['a2', 'b1'], lost: ['a1', 'b2'] });
    expect(canTrace(relay)).toBe(true);
  });

  it('a chain with one start has nothing to split', () => {
    const chain = normalizeDiagram({ kind: 'flow', parts: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }], links: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }] }) as FlowDiagram;
    expect(canTrace(chain)).toBe(false);
  });

  it('a blocking link carries nothing forward', () => {
    const inhib = normalizeDiagram({
      kind: 'flow',
      parts: [{ id: 'x', label: 'X' }, { id: 'y', label: 'Y' }, { id: 'z', label: 'Z' }],
      links: [{ from: 'x', to: 'y', kind: 'blocks' }, { from: 'y', to: 'z' }],
    }) as FlowDiagram;
    expect(send(inhib, 'x').reached.has('y')).toBe(false);
  });
});

describe('a lesion the lecture names', () => {
  it('is the cut asked about when it splits the starts', () => {
    const named = normalizeDiagram({ ...JSON.parse(JSON.stringify(relay)), what_ifs: [{ ask: 'What if the right cable fails?', breaks: ['m2'], then: 'Made up.' }] }) as FlowDiagram;
    expect(traceCut(named)?.cut).toEqual(['m2']);
  });
});
