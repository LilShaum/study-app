import { describe, expect, it } from 'vitest';
import { normalizeDiagram, type FlowDiagram } from '@/schema/diagram';
import { figureQuestions, isFigureTask } from './questions';
import { isSequence, neverReached, stallLink, stallQuestion, stuckRun } from './stall';
import type { GraphicItem } from '@/schema/course';

// A made-up washing machine: a ring whose arrows say what moves each step on.
const wash = normalizeDiagram({
  kind: 'cycle',
  parts: [
    { id: 'fill', label: '1 Filling', note: 'Water runs in until the drum is a third full.' },
    { id: 'wash', label: '2 Washing', note: 'The drum turns both ways with the door locked.' },
    { id: 'drain', label: '3 Draining', note: 'The pump empties the drum.' },
    { id: 'spin', label: '4 Spinning', note: 'The drum turns fast to throw the water out.' },
  ],
  links: [
    { from: 'fill', to: 'wash', label: 'float switch trips' },
    { from: 'wash', to: 'drain', label: 'timer runs out' },
    { from: 'drain', to: 'spin', label: 'pressure sensor reads empty' },
    { from: 'spin', to: 'fill', label: 'next load added' },
  ],
}) as FlowDiagram;

// A made-up relay race: a chain, some arrows only saying it goes on.
const relay = normalizeDiagram({
  kind: 'flow',
  parts: [
    { id: 'a', label: 'First runner' },
    { id: 'b', label: 'Second runner' },
    { id: 'c', label: 'Third runner' },
    { id: 'd', label: 'Anchor' },
  ],
  links: [
    { from: 'a', to: 'b', label: 'goes on' },
    { from: 'b', to: 'c', label: 'baton passed in the zone' },
    { from: 'c', to: 'd', label: 'goes on' },
  ],
}) as FlowDiagram;

describe('blocking one step of a sequence', () => {
  it('blocks a step whose cause does not repeat the steps it joins, nearest the middle', () => {
    const l = stallLink(wash)!;
    // "timer runs out" and "pressure sensor reads empty" qualify; "next load added" is far from the middle; the timer is nearest it.
    expect([l.from, l.to]).toEqual(['wash', 'drain']);
    expect(stallQuestion(wash, l)).toBe('Suppose the step “timer runs out” is blocked. Where does the cycle get stuck?');
  });

  it('in a ring, runs every step but the one that never comes, ending where it sticks', () => {
    const l = stallLink(wash)!;
    expect(stuckRun(wash, l)).toEqual(['spin', 'fill', 'wash']);
    expect(neverReached(wash, l)).toEqual(['drain']);
  });

  it('in a chain, never picks an arrow that only says it goes on, and leaves everything after the block dark', () => {
    const l = stallLink(relay)!;
    expect(l.label).toBe('baton passed in the zone');
    expect(stuckRun(relay, l)).toEqual(['a', 'b']);
    expect(neverReached(relay, l)).toEqual(['c', 'd']);
    expect(stallQuestion(relay, l)).toMatch(/Where does it get stuck\?$/);
  });

  it('leaves a condition alone: "if large enough" is not something that happens', () => {
    const cond = normalizeDiagram({ ...JSON.parse(JSON.stringify(relay)), links: relay.links.map(({ from, to }, i) => ({ from, to, label: i === 1 ? 'if fast enough' : 'goes on' })) }) as FlowDiagram;
    expect(stallLink(cond)).toBeNull();
  });

  it('leaves a cause that names a step it joins, and a label used twice, alone', () => {
    const giveaway = normalizeDiagram({
      ...JSON.parse(JSON.stringify(relay)),
      links: [
        { from: 'a', to: 'b', label: 'second runner takes it' },
        { from: 'b', to: 'c', label: 'handed over' },
        { from: 'c', to: 'd', label: 'handed over' },
      ],
    }) as FlowDiagram;
    expect(stallLink(giveaway)).toBeNull();
  });

  it('is only for plain chains and rings, not routes that split or regulation figures with signs', () => {
    const split = normalizeDiagram({ ...JSON.parse(JSON.stringify(relay)), links: [...relay.links.map(({ from, to, label }) => ({ from, to, label })), { from: 'a', to: 'c', label: 'short cut taken' }] }) as FlowDiagram;
    expect(isSequence(split)).toBe(false);
    const signed = normalizeDiagram({ ...JSON.parse(JSON.stringify(wash)), links: wash.links.map(({ from, to, label }) => ({ from, to, label, effect: 'raises' })) }) as FlowDiagram;
    expect(stallLink(signed)).toBeNull();
    expect(isSequence(wash)).toBe(true);
    expect(isSequence(relay)).toBe(true);
  });

  it('is a task done on the figure for a sequence that had no question before', () => {
    const g = { id: 'g', type: 'graphic', title: 'Washing machine', diagram: wash } as unknown as GraphicItem;
    const qs = figureQuestions(g);
    const stall = qs.find((q) => q.figure.ask.kind === 'stall');
    expect(stall).toBeTruthy();
    expect(isFigureTask(stall)).toBe(true);
  });
});
