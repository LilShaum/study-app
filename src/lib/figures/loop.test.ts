import { describe, expect, it } from 'vitest';
import { normalizeDiagram, type FlowDiagram } from '@/schema/diagram';
import { loopAt, playLoop } from './loop';

const baro = normalizeDiagram({
  kind: 'flow',
  parts: [
    { id: 'bp', label: 'Blood pressure' },
    { id: 'br', label: 'Baroreceptor firing' },
    { id: 'symp', label: 'Sympathetic output' },
    { id: 'co', label: 'Cardiac output' },
    { id: 'out', label: 'Kidneys' },
  ],
  links: [
    { from: 'bp', to: 'br', effect: 'raises' },
    { from: 'br', to: 'symp', effect: 'lowers' },
    { from: 'symp', to: 'co', effect: 'raises' },
    { from: 'co', to: 'bp', effect: 'raises' },
    { from: 'bp', to: 'out', effect: 'raises' },
  ],
}) as FlowDiagram;

describe('a loop played out', () => {
  it('finds the loop a part sits on, from that part, and that it pushes back', () => {
    const l = loopAt(baro, 'symp')!;
    expect(l.parts).toEqual(['symp', 'co', 'bp', 'br']);
    expect(l.links).toHaveLength(4);
    expect(l.corrects).toBe(true);
    expect(loopAt(baro, 'out')).toBeNull();
  });

  it('comes back after a push, and stays where the push left it once cut', () => {
    const l = loopAt(baro, 'bp')!;
    const intact = playLoop(l, -1);
    expect(Math.min(...intact)).toBe(-1);
    expect(Math.abs(intact[intact.length - 1])).toBeLessThan(0.05);
    const cut = playLoop(l, -1, true);
    expect(cut[cut.length - 1]).toBe(-1);
  });

  it('runs away when the loop pushes the same way round', () => {
    const pos = normalizeDiagram({ ...baro, links: baro.links.map((x) => ({ from: x.from, to: x.to, effect: 'raises' })) }) as FlowDiagram;
    const l = loopAt(pos, 'bp')!;
    expect(l.corrects).toBe(false);
    const run = playLoop(l, 1);
    expect(run[run.length - 1]).toBeGreaterThan(4);
    expect(run.length).toBeLessThan(playLoop(l, 1, true).length);
    expect(run.every((v, i) => i === 0 || v >= run[i - 1])).toBe(true);
  });

  it('is not found where a link round the ring has no sign', () => {
    const unsigned = normalizeDiagram({ ...baro, links: baro.links.map((x, i) => (i === 2 ? { from: x.from, to: x.to } : x)) }) as FlowDiagram;
    expect(loopAt(unsigned, 'bp')).toBeNull();
  });
});
