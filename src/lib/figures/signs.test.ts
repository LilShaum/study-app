import { describe, expect, it } from 'vitest';
import { normalizeDiagram, type FlowDiagram } from '@/schema/diagram';
import { canPush, loopThrough, push, pushQuestion, signOf } from './signs';

const flow = (raw: object) => normalizeDiagram({ kind: 'flow', ...raw }) as FlowDiagram;

// A made-up kettle: the heater warms the water, warm water trips the switch, the switch cuts the heater.
const kettle = flow({
  parts: [
    { id: 'heat', label: 'Heater' },
    { id: 'water', label: 'Water temperature' },
    { id: 'switch', label: 'Cut-out switch' },
    { id: 'light', label: 'Glow of the dial' },
  ],
  links: [
    { from: 'heat', to: 'water', effect: 'raises', label: 'warms' },
    { from: 'water', to: 'switch', effect: 'raises', label: 'trips' },
    { from: 'switch', to: 'heat', kind: 'blocks', label: 'cuts' },
    { from: 'heat', to: 'light' },
  ],
});

// A made-up shop: a pump fills a tank, a valve drains it, a float closes the pump.
const shop = flow({
  parts: [
    { id: 'pump', label: 'Pump' },
    { id: 'drain', label: 'Drain valve' },
    { id: 'tank', label: 'Water in the tank' },
    { id: 'float', label: 'Float' },
    { id: 'lamp', label: 'Full lamp' },
    { id: 'hose', label: 'Garden hose pressure' },
  ],
  links: [
    { from: 'pump', to: 'tank', effect: 'raises', label: 'fills' },
    { from: 'drain', to: 'tank', kind: 'blocks', label: 'empties' },
    { from: 'tank', to: 'float', effect: 'raises', label: 'lifts' },
    { from: 'float', to: 'lamp', effect: 'raises', label: 'lights' },
    { from: 'tank', to: 'hose', effect: 'raises', label: 'feeds' },
  ],
  what_ifs: [{ ask: 'What if the pump fails?', breaks: ['pump'], then: 'The tank empties and the lamp goes out.' }],
});

describe('signs along links', () => {
  it('reads a sign from the effect, or from a block, and nothing from a bare arrow', () => {
    const by = (from: string, to: string) => kettle.links.find((l) => l.from === from && l.to === to)!;
    expect(signOf(by('heat', 'water'))).toBe(1);
    expect(signOf(by('switch', 'heat'))).toBe(-1);
    expect(signOf(by('heat', 'light'))).toBe(0);
  });

  it('multiplies signs along a route and stops claiming past a bare arrow', () => {
    const p = push(kettle, 'heat', 1);
    expect(p.way.get('water')).toBe(1);
    expect(p.way.get('switch')).toBe(1);
    expect(p.way.get('light')).toBe('unsaid');
    expect(p.route.has('light')).toBe(false);
  });

  it('finds a loop that pushes back against a change', () => {
    const p = push(kettle, 'heat', 1);
    expect(p.back?.way).toBe(-1);
    expect(loopThrough(kettle, 'heat')).toEqual({ parts: ['heat', 'water', 'switch'], corrects: true });
    expect(loopThrough(kettle, 'light')).toBeNull();
  });

  it('tells a loop that runs away from one that corrects', () => {
    // Two parts that each hold the other back: pushing one up pushes it further up.
    const latch = flow({
      parts: [
        { id: 'a', label: 'Left latch' },
        { id: 'b', label: 'Right latch' },
      ],
      links: [
        { from: 'a', to: 'b', kind: 'blocks' },
        { from: 'b', to: 'a', kind: 'blocks' },
      ],
    });
    expect(loopThrough(latch, 'a')).toEqual({ parts: ['a', 'b'], corrects: false });
    expect(push(latch, 'a', 1).back?.way).toBe(1);
  });

  it('says a part is pulled both ways when its routes disagree, and never asks about it', () => {
    const tug = flow({
      parts: [
        { id: 's', label: 'Crank' },
        { id: 'x', label: 'Left gear' },
        { id: 'y', label: 'Right gear' },
        { id: 't', label: 'Rope' },
        { id: 'u', label: 'Bell' },
      ],
      links: [
        { from: 's', to: 'x', effect: 'raises' },
        { from: 's', to: 'y', effect: 'raises' },
        { from: 'x', to: 't', effect: 'raises' },
        { from: 'y', to: 't', effect: 'lowers' },
        { from: 't', to: 'u', effect: 'raises' },
      ],
    });
    const p = push(tug, 's', 1);
    expect(p.way.get('t')).toBe('both');
    expect(p.way.get('u')).toBe('both');
    expect(p.routes.get('t')).toBe(2);
    expect(pushQuestion(tug)).toBeNull();
  });

  it('spreads outward a step at a time, in the figure’s order', () => {
    expect(push(shop, 'pump', -1).waves).toEqual([['pump'], ['tank'], ['float', 'hose'], ['lamp']]);
  });

  it('asks about the lecture’s own what-if, and only where a route flips', () => {
    // The pump failing only lowers things: no flip, so nothing is asked from it.
    expect(push(shop, 'pump', -1).way.get('lamp')).toBe(-1);
    // Opening the drain is the push with a flip: it lowers the tank, the float and the lamp.
    expect(pushQuestion(shop)).toEqual({ from: 'drain', dir: 1, ask: ['float', 'lamp', 'hose'] });
  });

  it('asks a loop round from its first part, where it turns and how it comes back', () => {
    expect(pushQuestion(kettle)).toEqual({ from: 'heat', dir: 1, ask: ['switch', 'heat'] });
  });

  it('does not offer a push where every link raises', () => {
    const plain = flow({
      parts: [
        { id: 'a', label: 'Tap' },
        { id: 'b', label: 'Bucket' },
        { id: 'c', label: 'Spill' },
      ],
      links: [
        { from: 'a', to: 'b', effect: 'raises' },
        { from: 'b', to: 'c', effect: 'raises' },
      ],
    });
    expect(canPush(plain)).toBe(false);
    expect(pushQuestion(plain)).toBeNull();
  });
});
