import { describe, expect, it } from 'vitest';
import { normalizeDiagram, type FlowDiagram } from '@/schema/diagram';
import { withSides } from './sides';
import { arrives, canTrace, starts, traceCut } from './trace';
import { flowRows } from '@/lib/lecture/diagram';

const flow = (raw: unknown) => normalizeDiagram(raw) as FlowDiagram;

// Touch crosses in the medulla, pain where it enters the cord: the Brown-Séquard pattern.
const feet = flow({
  kind: 'flow',
  parts: [
    { id: 'touch', label: 'Touch receptor' },
    { id: 'pain', label: 'Pain receptor' },
    { id: 'dc', label: 'Dorsal column' },
    { id: 'alt', label: 'Anterolateral tract' },
    { id: 'med', label: 'Medulla' },
    { id: 'thal', label: 'Thalamus' },
    { id: 'cx', label: 'Somatosensory cortex' },
  ],
  links: [
    { from: 'touch', to: 'dc' },
    { from: 'dc', to: 'med' },
    { from: 'med', to: 'thal', crosses: true },
    { from: 'pain', to: 'alt', crosses: true },
    { from: 'alt', to: 'thal' },
    { from: 'thal', to: 'cx' },
  ],
});

describe('withSides', () => {
  it('leaves a pathway that never crosses as it is', () => {
    const plain = flow({ kind: 'flow', parts: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], links: [{ from: 'a', to: 'b' }] });
    expect(withSides(plain)).toBeNull();
  });

  it('draws both sides, each start crossing where the slide says', () => {
    const d = withSides(feet)!;
    expect(starts(d).sort()).toEqual(['pain@L', 'pain@R', 'touch@L', 'touch@R']);
    expect(d.parts.find((p) => p.id === 'alt@L')).toMatchObject({ label: 'Left anterolateral tract', side: 'left' });
    // Pain from the left goes over at once and up the right tract.
    expect(d.links.find((l) => l.from === 'pain@L')?.to).toBe('alt@R');
    // Touch from the left stays left until the medulla.
    expect(d.links.find((l) => l.from === 'touch@L')?.to).toBe('dc@L');
    expect(d.links.find((l) => l.from === 'med@L')?.to).toBe('thal@R');
  });

  it('gives Brown-Séquard from a cut on one side, with nobody writing it down', () => {
    const d = withSides(feet)!;
    const cut = new Set(['dc@L', 'alt@L']);
    expect(arrives(d, 'touch@L', cut)).toBe(false); // same side: not crossed yet
    expect(arrives(d, 'pain@R', cut)).toBe(false); // other side: already crossed
    expect(arrives(d, 'touch@R', cut)).toBe(true);
    expect(arrives(d, 'pain@L', cut)).toBe(true);
    expect(canTrace(d)).toBe(true);
    const asked = traceCut(d)!;
    expect(asked.lost.length).toBeGreaterThan(0);
    expect(asked.through.length).toBeGreaterThan(0);
  });

  it('keeps a named lesion, asked of the left side', () => {
    const d = withSides({ ...feet, what_ifs: [{ ask: 'What if the dorsal column is cut?', breaks: ['dc'], then: 'Touch is lost.' }] })!;
    expect(d.what_ifs[0]).toMatchObject({ ask: 'What if the dorsal column is cut, on the left?', breaks: ['dc@L'] });
  });

  it('keeps each joined pathway on its own links', () => {
    const joined: FlowDiagram = {
      ...feet,
      links: feet.links.map((l) => ({ ...l, via: l.from === 'pain' || l.from === 'alt' ? ['pain'] : l.from === 'thal' ? ['touch', 'pain'] : ['touch'] })),
    };
    const d = withSides(joined)!;
    expect(d.links.find((l) => l.from === 'thal@L')?.via?.sort()).toEqual(['pain@R', 'touch@R']);
  });

  it('lays each side out in its own half, however the lines cross', () => {
    const { rows } = flowRows(withSides(feet)!);
    for (const row of rows) {
      const sides = row.map((id) => (id.endsWith('@L') ? 'L' : 'R'));
      expect(sides.join('')).toMatch(/^L*R*$/);
    }
  });
});
