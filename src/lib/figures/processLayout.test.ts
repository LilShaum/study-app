import { describe, expect, it } from 'vitest';
import { dragLabel, niceScale, panels, spreadLabels, wrap } from './processLayout';
import type { ProcessTrace } from '@/schema/figureKinds';

const tr = (id: string, unit: string | undefined, pts: [number, number][], min = 0, max = 1): ProcessTrace => ({ id, label: id, min, max, points: pts, digits: 0, ...(unit ? { unit } : {}) });

describe('how measures over time are drawn', () => {
  it('same unit and similar sizes share one scale fitted to the data, not a padded file range', () => {
    const p = panels([tr('wm', 'cc', [[7, 410], [19, 498]], 350, 510), tr('gm', 'cc', [[7, 758], [19, 727]], 600, 800)], 7, 'years');
    expect(p).toHaveLength(1);
    expect(p[0].mode).toBe('shared');
    expect(p[0].lo).toBeGreaterThanOrEqual(300);
    expect(p[0].hi).toBeLessThanOrEqual(800);
  });
  it('same unit but very different sizes are drawn as change from the start', () => {
    const p = panels([tr('pfc', 'cm³', [[20, 21], [80, 13.5]]), tr('v1', 'cm³', [[20, 6], [80, 5.2]])], 20, 'years of age');
    expect(p[0].mode).toBe('change');
    expect(p[0].ticks).toContain(100);
    expect(p[0].unitLabel).toMatch(/% of its value at 20 years of age/);
  });
  it('lines that come together are never drawn as change from the start: their levels are the point', () => {
    // Concurrent flow: medium falls, blood rises, and they level off together.
    const p = panels([tr('medium', undefined, [[0, 0.95], [10, 0.55]]), tr('blood', undefined, [[0, 0.1], [10, 0.5]])], 0, '');
    expect(p[0].mode).toBe('shared');
  });
  it('sees lines that cross between two far-apart points', () => {
    const p = panels([tr('a', 'mM', [[0, 10], [10, 1]]), tr('b', 'mM', [[0, 0.5], [10, 2]])], 0, 's');
    expect(p[0].mode).toBe('shared');
  });
  it('two small measures that match under a large one leave it as change from the start', () => {
    const p = panels([tr('pfc', 'cm³', [[20, 21], [80, 13.5]]), tr('v1', 'cm³', [[20, 6], [80, 5.2]]), tr('hc', 'cm³', [[20, 6.2], [80, 5]])], 20, 'years of age');
    expect(p[0].mode).toBe('change');
  });
  it('every case of a figure is drawn one way, on one scale, so switching moves the lines and not the axis', () => {
    const base = [tr('medium', undefined, [[0, 1], [10, 0.3]]), tr('blood', undefined, [[0, 0.7], [10, 0.1]])];
    const other = [tr('medium', undefined, [[0, 0.8], [10, 0.6]]), tr('blood', undefined, [[0, 0.1], [10, 0.2]])];
    const [a] = panels(base, 0, '', [base, other]);
    const [b] = panels(other, 0, '', [base, other]);
    expect([a.mode, a.lo, a.hi, a.ticks]).toEqual([b.mode, b.lo, b.hi, b.ticks]);
    expect(a.mode).toBe('shared');
    expect(a.lo).toBeLessThanOrEqual(0.1);
    expect(a.hi).toBeGreaterThanOrEqual(1);
  });
  it('a measure that starts at zero or below is never drawn as a percentage of it', () => {
    const p = panels([tr('a', 'µV', [[0, 0], [1, 10]]), tr('b', 'µV', [[0, 1], [1, 2]])], 0, 'ms');
    expect(p[0].mode).toBe('shared');
  });
  it('different units get a panel each; measures with no unit share one', () => {
    const p = panels([tr('vm', 'mV', [[0, -70], [1, 30]]), tr('na', undefined, [[0, 0], [1, 1]]), tr('k', undefined, [[0, 0], [1, 0.8]])], 0, 'ms');
    expect(p.map((x) => x.traces.map((t) => t.id))).toEqual([['vm'], ['na', 'k']]);
    expect(p[0].ticks).toContain(0);
  });
  it('round ticks', () => {
    expect(niceScale(13.5, 21, 4).ticks).toEqual([12, 14, 16, 18, 20, 22]);
  });
  it('labels at line ends never overlap and stay in the panel', () => {
    const at = spreadLabels([100, 102, 104], [24, 12, 24], 0, 200);
    const order = [0, 1, 2].sort((a, b) => at[a] - at[b]);
    expect(at[order[1]] - 6 - (at[order[0]] + 12)).toBeGreaterThanOrEqual(0);
    expect(wrap('Lateral prefrontal cortex −36%', 14)).toEqual(['Lateral', 'prefrontal', 'cortex −36%']);
  });
});

describe('what the handle moves through', () => {
  it('is time for a time unit, and the axis itself for anything else', () => {
    expect(dragLabel('seconds')).toBe('Drag through time');
    expect(dragLabel('ms')).toBe('Drag through time');
    expect(dragLabel(undefined)).toBe('Drag through time');
    expect(dragLabel('billion')).toBe('Drag through time');
    expect(dragLabel('cm')).toBe('Drag along the axis');
    expect(dragLabel('Po₂ (mm Hg)')).toBe('Drag along the axis');
    expect(dragLabel('age (years)')).toBe('Drag through time');
    expect(dragLabel('time (relative)')).toBe('Drag through time');
    expect(dragLabel(undefined)).toBe('Drag through time');
    expect(dragLabel('distance along the gill')).toBe('Drag along the axis');
  });
});
