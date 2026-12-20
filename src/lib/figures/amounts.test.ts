import { describe, expect, it } from 'vitest';
import type { CompareDiagram } from '@/schema/diagram';
import { amountRows, axisOf, meetings, parseAmount, rankOf, ticks, timesOf, together, trends } from './amounts';

const table = (rows: [string, string[]][], axis?: string): CompareDiagram => ({
  kind: 'compare',
  columns: ['A', 'B', 'C', 'D'].map((l, i) => ({ id: `c${i}`, label: l })),
  rows: rows.map(([label, values]) => ({ label, values })),
  ...(axis ? { axis } : {}),
});

describe('parseAmount', () => {
  it('reads numbers, ranges, units and a bracketed note', () => {
    expect(parseAmount('737 K')).toEqual({ lo: 737, hi: 737, unit: 'K' });
    expect(parseAmount('13–20 µm')).toEqual({ lo: 13, hi: 20, unit: 'µm' });
    expect(parseAmount('0.39 to 1.52 AU')).toEqual({ lo: 0.39, hi: 1.52, unit: 'AU' });
    expect(parseAmount('650 K (100 K at night)')).toEqual({ lo: 650, hi: 650, unit: 'K', note: '100 K at night' });
    expect(parseAmount('3 × 10⁸ m/s')?.lo).toBeCloseTo(3e8);
    expect(parseAmount('1,378 W/m²')?.lo).toBe(1378);
    expect(parseAmount('about 4 h')).toMatchObject({ lo: 4, unit: 'h', approx: true });
  });

  it('leaves words as words', () => {
    expect(parseAmount('Yes')).toBeNull();
    expect(parseAmount('n log n')).toBeNull();
    expect(parseAmount('2 of them, both small and rocky')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });
});

describe('amountRows', () => {
  it('takes rows that are amounts in one unit, and a log scale when they span a hundredfold', () => {
    const d = table([
      ['Speed', ['80–120 m/s', '35–75 m/s', '5–30 m/s', '0.5–2 m/s']],
      ['Coat', ['Thick', 'Thick', 'Thin', 'None']],
      ['Mixed', ['1 m', '2 s', '3 m', '4 m']],
    ]);
    const rows = amountRows(d);
    expect(rows.map((r) => r.label)).toEqual(['Speed']);
    expect(rows[0].log).toBe(true);
    expect(rankOf(rows[0])).toEqual([3, 2, 1, 0]);
  });

  it('will not rank two values too close to call', () => {
    const [row] = amountRows(table([['Mass', ['10 g', '10.2 g', '30 g', '40 g']]]));
    expect(rankOf(row)).toBeNull();
  });
});

describe('trends', () => {
  it('finds nothing without an axis, so no pattern is claimed the lecture did not draw', () => {
    expect(trends(table([['T', ['1 K', '2 K', '3 K', '4 K']]]))).toEqual([]);
  });

  it('reads a row against the order the columns run in, and names the one out of line', () => {
    const d = table([['Temperature', ['650 K', '737 K', '293 K', '210 K']]], 'Distance from the star');
    expect(axisOf(d)).toEqual({ label: 'Distance from the star' });
    const [t] = trends(d);
    expect(t.dir).toBe('falls');
    expect(t.odd).toEqual({ col: 1, before: 0 });
  });

  it('reads a row against another row and finds a clean power law', () => {
    const d = table([
      ['Distance', ['1 AU', '5.2 AU', '9.54 AU', '30.06 AU']],
      ['Travel time', ['8 min', '42 min', '76 min', '240 min']],
    ], 'Distance');
    const [t] = trends(d);
    expect(t.y.label).toBe('Travel time');
    expect(t.dir).toBe('rises');
    expect(t.law?.power).toBe(1);
    expect(t.law?.per).toBeCloseTo(8, 0);
  });

  it('claims no law when the points scatter from it', () => {
    const d = table([
      ['Diameter', ['13–20 µm', '6–12 µm', '1–5 µm', '0.2–1.5 µm']],
      ['Speed', ['80–120 m/s', '35–75 m/s', '5–30 m/s', '0.5–2 m/s']],
    ], 'Diameter');
    const [t] = trends(d);
    expect(t.dir).toBe('rises');
    expect(t.law).toBeUndefined();
  });

  it('skips a row with more than one thing out of line', () => {
    const d = table([['T', ['5 K', '1 K', '6 K', '2 K']]], 'Order');
    expect(trends(d)).toEqual([]);
  });
});

describe('ticks', () => {
  it('puts powers of ten on a log scale and round steps on a linear one', () => {
    expect(ticks(0.5, 120, true)).toEqual([0.1, 1, 10, 100, 1000]);
    expect(ticks(200, 740, false)).toEqual([200, 400, 600, 800]);
  });
});

describe('together', () => {
  const vessels = table(
    [
      ['Mean pressure', ['95 mmHg', '55 mmHg', '25 mmHg', '10 mmHg']],
      ['Total area', ['4 cm²', '40 cm²', '2500 cm²', '80 cm²']],
      ['Wall', ['Elastic', 'Muscular', 'One cell', 'Thin']],
    ],
    'Order from the heart',
  );

  it('stacks every amount row along the order the lecture named', () => {
    const t = together(vessels)!;
    expect(t.along).toEqual([0, 1, 2, 3]);
    expect(t.rows.map((r) => r.label)).toEqual(['Mean pressure', 'Total area']);
  });

  it('runs along an amount axis in its own order, leaving the axis out', () => {
    const t = together(
      table(
        [
          ['Distance', ['5 AU', '1 AU', '10 AU', '2 AU']],
          ['Mass', ['3 kg', '1 kg', '4 kg', '2 kg']],
          ['Size', ['30 km', '10 km', '40 km', '20 km']],
        ],
        'Distance',
      ),
    )!;
    expect(t.along).toEqual([1, 3, 0, 2]);
    expect(t.rows.map((r) => r.label)).toEqual(['Mass', 'Size']);
  });

  it('is not offered without an order, or with one row of amounts', () => {
    expect(together({ ...vessels, axis: undefined })).toBeNull();
    expect(together({ ...vessels, rows: vessels.rows.slice(1) })).toBeNull();
  });
});

describe('meetings', () => {
  const vessels = table(
    [
      ['Mean pressure', ['95 mmHg', '55 mmHg', '25 mmHg', '10 mmHg']],
      ['Total area', ['4 cm²', '40 cm²', '2500 cm²', '80 cm²']],
      ['Velocity', ['21 cm/s', '2.1 cm/s', '0.033 cm/s', '1 cm/s']],
    ],
    'Order from the heart',
  );

  it('says where one amount is greatest and another least, partway along first', () => {
    const t = together(vessels)!;
    expect(meetings(vessels, t.rows)).toEqual(['C: total area is greatest, velocity least.', 'A: mean pressure is greatest, total area least.']);
  });

  it('says how many times the first thing it is, only at ten times or more', () => {
    const area = together(vessels)!.rows[1];
    expect(timesOf(area, 2, 0)).toBe(625);
    expect(timesOf(area, 1, 0)).toBe(10);
    expect(timesOf(area, 3, 1)).toBeNull();
  });
});
