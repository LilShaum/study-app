import { describe, it, expect } from 'vitest';
import { sketchProcess } from './modes';
import { figureQuestions } from './questions';
import { cycleOf, readingProblems, smoothAt, smoothPath, statedPeriod, turns, wordsAbout, type Pt } from './reading';

// A made-up wave: a buoy's height, one peak at t = 3.7, a cycle every 4.2 hours, a plot that ends at 6.5.
const wave: Pt[] = [];
for (let t = 0; t <= 6.5 + 1e-9; t += 0.25) wave.push([Number(t.toFixed(2)), 50 * Math.cos((2 * Math.PI * (t - 3.7)) / 4.2)]);
const time = { from: 0, to: 6.5, unit: 'hours' };

describe('a smooth curve through a graph’s points', () => {
  it('goes through every point and never past the highest or lowest between two of them', () => {
    const pts: Pt[] = [[0, 0], [1, 10], [2, 10], [3, -5], [4, 0]];
    for (const [x, v] of pts) expect(smoothAt(pts, x)).toBeCloseTo(v, 9);
    for (let x = 0; x <= 4; x += 0.05) {
      const i = Math.min(3, Math.floor(x));
      const [a, b] = [pts[i][1], pts[i + 1][1]];
      expect(smoothAt(pts, x)).toBeGreaterThanOrEqual(Math.min(a, b) - 1e-9);
      expect(smoothAt(pts, x)).toBeLessThanOrEqual(Math.max(a, b) + 1e-9);
    }
    // Flat stays flat: no bump between two equal values.
    expect(smoothAt(pts, 1.5)).toBeCloseTo(10, 9);
  });

  it('draws curves, and a jump at one moment straight', () => {
    expect(smoothPath(wave, (t) => t * 10, (v) => -v)).toMatch(/^M[\d.]+,[-\d.]+C/);
    expect(smoothPath([[0, 0], [1, 0], [1, 5], [2, 5]], (t) => t, (v) => v)).toContain('L1.0,5.0');
  });
});

describe('the turns and the cycle a student would read off the plot', () => {
  it('finds the one peak and the two troughs a wave cut off at its edges shows', () => {
    const t = turns(wave);
    expect(t.map((x) => x.kind)).toEqual(['trough', 'peak', 'trough']);
    expect(t[1].at).toBeCloseTo(3.75, 1);
  });

  it('reads the period from the two troughs, a whole cycle inside the plot', () => {
    const c = cycleOf(wave)!;
    expect(c.kind).toBe('trough');
    expect(c.period).toBeCloseTo(4.2, 0);
    expect(c.from).toBeGreaterThanOrEqual(0);
    expect(c.to).toBeLessThanOrEqual(6.5);
    expect(c.swing).toBeCloseTo(50, -1);
  });

  it('finds no cycle in a line that turns once', () => {
    const spike: Pt[] = [[0, -70], [1, -65], [1.5, 30], [2, -80], [3, -72], [4, -70]];
    expect(cycleOf(spike)).toBeNull();
  });

  it('ignores a wobble in the data', () => {
    const rise: Pt[] = [[0, 0], [1, 10], [2, 9.5], [3, 20], [4, 30]];
    expect(turns(rise)).toEqual([]);
  });
});

describe('what the words say against what the plot shows', () => {
  const c = cycleOf(wave);
  const seen = turns(wave);
  it('catches a sentence measuring peak to next peak on a plot with one peak, and offers the cycle it does show', () => {
    const p = readingProblems('From one peak (near hour 3.7) to where the next would be is about 4 hours.', time, c, seen);
    expect(p).toContainEqual(expect.objectContaining({ kind: 'one-turn', turn: 'peak' }));
    expect(p.find((x) => x.kind === 'one-turn')).toMatchObject({ other: { kind: 'trough' } });
  });

  it('catches a stated period the plot does not repeat at', () => {
    expect(readingProblems('The buoy rises and falls once every 9 hours.', time, c, seen)).toEqual([{ kind: 'period', said: 9, read: c!.period }]);
  });

  it('leaves a right period, and a length about something else, alone', () => {
    expect(readingProblems('It repeats about every 4.2 hours. A day is 24 hours long.', time, c, seen)).toEqual([]);
  });

  it('catches a moment the time axis does not reach', () => {
    expect(readingProblems('The next high water is at hour 7.9.', time, c, seen)).toContainEqual({ kind: 'outside', said: 7.9 });
  });

  it('catches words that say the line repeats on a plot too short to show one whole cycle', () => {
    // The same made-up buoy, but the plot stops at hour 3: less than one 4.2-hour cycle, so no cycle is read.
    const part = wave.filter(([t]) => t <= 3);
    const short = { from: 0, to: 3, unit: 'hours' };
    expect(cycleOf(part)).toBeNull();
    expect(readingProblems('The time for the curve to repeat, about 4.2 hours, is the period.', short, null, turns(part))).toEqual([{ kind: 'unseen', said: 4.2, shown: 3 }]);
    // A period that fits in the plot, or a cycle of something other than the line drawn, is not that problem.
    expect(readingProblems('The curve repeats every 2.5 hours.', short, null, turns(part))).toEqual([]);
    expect(readingProblems('The Moon orbits every 27 days, so the tide repeats each lunar day.', { from: 0, to: 3, unit: 'days' }, null, turns(part))).toEqual([]);
  });

  it('reads a stated period only when the words speak of the line drawn', () => {
    expect(statedPeriod('The wave repeats every 4.2 hours.', 'hours')).toBe(4.2);
    expect(statedPeriod('Mercury orbits every 88 days.', 'days')).toBeNull();
    expect(statedPeriod('The line repeats every 4.2 hours.', 'phase')).toBeNull();
  });

  it('reads nothing when the time axis has no unit it knows', () => {
    expect(readingProblems('About 4 widgets apart.', { from: 0, to: 6, unit: 'phase' }, c, [])).toEqual([]);
  });
});

describe('Sketch it first on a graph', () => {
  const process = (pts: Pt[]) => ({ kind: 'process' as const, time: { from: 0, to: pts[pts.length - 1][0], unit: 'ms', ticks: [] }, traces: [{ id: 'a', label: 'Voltage', unit: 'mV', min: -90, max: 40, points: pts, digits: 0 }], phases: [], variants: [], start: 0 });
  it('is not offered for a wave that repeats: drawing up, down, up tests nothing', () => {
    expect(sketchProcess(process(wave))).toEqual([]);
  });
  it('is not asked on a line its words call a repeating wave, even when the plot shows less than one cycle', () => {
    const part = wave.filter(([t]) => t <= 3);
    const d = { kind: 'process' as const, time: { from: 0, to: 3, unit: 'hours', ticks: [0, 1, 2, 3] }, traces: [{ id: 'h', label: 'Height of the buoy (cm)', min: -60, max: 60, points: part }], phases: [] };
    const g = { id: 'g_buoy', type: 'graphic' as const, title: 'A buoy', why: 'The curve repeats every 4.2 hours.', diagram: d };
    const sketch = (x: typeof g) => figureQuestions(x as never).filter((q) => q.figure?.ask.kind === 'sketch');
    expect(sketch(g)).toEqual([]);
    // The same line with words that state no cycle keeps its sketch: the shape alone cannot tell.
    expect(sketch({ ...g, why: 'The buoy rises, then falls.' })).toHaveLength(1);
  });
  it('puts the handles on the turns, so the peak is the real one, and keeps every point for the line drawn back', () => {
    // A made-up spike: rest, a sharp rise, a peak at t = 2.2, a dip below rest, recovery.
    const spike: Pt[] = [[0, -70], [0.5, -70], [1, -66], [1.5, -40], [2, 25], [2.2, 35], [2.5, 10], [3, -60], [3.5, -82], [4, -78], [5, -72], [6, -70]];
    const [plan] = sketchProcess(process(spike));
    expect(plan.points.map((p) => p.truth)).toContain(35);
    expect(plan.points.map((p) => p.truth)).toContain(-82);
    expect(plan.whole).toEqual(spike);
  });
});

describe('a line with two bumps is not a rhythm (review, 2026-12-11)', () => {
  it('reads no cycle in two bumps of different heights, one beat of a made-up pump', () => {
    const beat: Pt[] = [[0, 6], [0.13, 12], [0.2, 8], [0.27, 6], [0.4, 10], [0.5, 16], [0.6, 9], [0.7, 7]];
    expect(cycleOf(beat)).toBeNull();
  });

  it('reads no cycle in a burst at a press and another at its release, flat between', () => {
    const onOff: Pt[] = [[0, 0], [0.075, 1], [0.3, 0], [1, 0], [1.88, 0], [3, 0], [3.5, 0], [3.63, 1], [3.9, 0], [4, 0]];
    expect(cycleOf(onOff)).toBeNull();
  });

  it('still reads one whole swing of a wave as its cycle', () => {
    expect(cycleOf(wave)).not.toBeNull();
  });

  it('does not take "falls by 100 hours" for a moment past the plot', () => {
    expect(readingProblems('The level falls by 100 hours of rain.', time, cycleOf(wave), turns(wave))).toEqual([]);
  });

  it('reads only the sentences that name a trace, when there are several', () => {
    const text = 'Pump pressure rises fast. From one peak of the tank level to the next is 9 hours.';
    expect(wordsAbout(text, 'Pump pressure', ['Pump pressure', 'Tank level'])).toBe('Pump pressure rises fast.');
    expect(wordsAbout(text, 'Tank level', ['Pump pressure', 'Tank level'])).toContain('next is 9 hours');
    expect(wordsAbout(text, 'Height', ['Height'])).toBe(text);
    // A caption's short name finds its line by the word it shares most.
    const labels = ['Left front pressure', 'Main pipe pressure', 'Front volume'];
    expect(wordsAbout('The front pressure peaks twice.', 'Left front pressure', labels)).toBe('The front pressure peaks twice.');
    expect(wordsAbout('The front pressure peaks twice.', 'Main pipe pressure', labels)).toBe('');
  });
});
