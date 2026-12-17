import { describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { pathwayQuestions } from './pathways';
import { arrives, send, starts } from './trace';
import type { FlowDiagram } from '@/schema/diagram';

// Made up: two deliveries through one sorting town, drawn on separate slides, as lectures draw pathways.
const flow = (id: string, title: string, parts: [string, string][], chain: string[][]) => ({
  id,
  type: 'graphic',
  title,
  diagram: { kind: 'flow', parts: parts.map(([pid, term]) => ({ id: pid, label: term[0].toUpperCase() + term.slice(1), term })), links: chain.map(([from, to]) => ({ from, to })) },
});

const course = {
  title: 'Made-up post',
  sections: [
    { id: 's1', title: 'Letters', items: [flow('g1', 'Letters', [['a', 'post office'], ['b', 'sorting town'], ['c', 'night train'], ['d', 'letterbox']], [['a', 'b'], ['b', 'c'], ['c', 'd']])] },
    { id: 's2', title: 'Parcels', items: [flow('g2', 'Parcels', [['p', 'post office'], ['q', 'sorting town'], ['r', 'van'], ['s', 'doorstep']], [['p', 'q'], ['q', 'r'], ['r', 's']])] },
    { id: 's3', title: 'Elsewhere', items: [flow('g3', 'Weather', [['x', 'cloud'], ['y', 'rain']], [['x', 'y']])] },
  ],
} as unknown as Course;

describe('pathways joined where they share parts', () => {
  const [q, ...rest] = pathwayQuestions(course);
  const d = q.item.figure.diagram as FlowDiagram;
  const id = (label: string) => d.parts.find((p) => p.label === label)!.id;

  it('joins the two that share structures, after the later one, and leaves the unrelated one alone', () => {
    expect(rest).toEqual([]);
    expect(q.sectionId).toBe('s2');
    expect(q.item.figure.title).toBe('Letters and parcels');
    // One sorting town, not two.
    expect(d.parts.filter((p) => p.label === 'Sorting town')).toHaveLength(1);
  });

  it('names each pathway as its own start where their first part is shared', () => {
    expect(starts(d).map((s) => d.parts.find((p) => p.id === s)!.label)).toEqual(['Letters', 'Parcels']);
  });

  it('keeps each signal on its own links past a shared part', () => {
    const letters = starts(d)[0];
    expect(send(d, letters).reached.has(id('Doorstep'))).toBe(false);
    expect(send(d, letters).reached.has(id('Letterbox'))).toBe(true);
  });

  it('a cut at a shared structure stops both, a cut past it only one', () => {
    const [letters, parcels] = starts(d);
    expect(arrives(d, letters, new Set([id('Sorting town')]))).toBe(false);
    expect(arrives(d, parcels, new Set([id('Sorting town')]))).toBe(false);
    expect(arrives(d, letters, new Set([id('Van')]))).toBe(true);
    expect(arrives(d, parcels, new Set([id('Van')]))).toBe(false);
    expect(q.item.question).toMatch(/^Cut the (night train|van)\. Which still get through\?$/);
  });
});
