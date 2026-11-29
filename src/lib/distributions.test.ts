import { describe, expect, it } from 'vitest';
import { normalCdf, normalPdf, tCdf, tPdf } from './distributions';

describe('distributions', () => {
  it('matches the normal table', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 4);
    expect(normalCdf(-1.645)).toBeCloseTo(0.05, 4);
    expect(normalCdf(2.33)).toBeCloseTo(0.9901, 4);
    expect(normalPdf(0)).toBeCloseTo(0.398942, 5);
  });
  it('matches the t table', () => {
    expect(tCdf(0, 5)).toBeCloseTo(0.5, 6);
    expect(1 - tCdf(2.015, 5)).toBeCloseTo(0.05, 3);
    expect(1 - tCdf(2.262, 9)).toBeCloseTo(0.025, 3);
    expect(1 - tCdf(1.311, 29)).toBeCloseTo(0.1, 3);
    expect(tCdf(-2.262, 9)).toBeCloseTo(0.025, 3);
    expect(tPdf(0, 1)).toBeCloseTo(1 / Math.PI, 5);
  });
  it('approaches the normal as degrees of freedom grow', () => {
    expect(tCdf(1.96, 1000)).toBeCloseTo(normalCdf(1.96), 3);
  });
});

describe('normalQuantile', () => {
  it('inverts the table', async () => {
    const { normalQuantile } = await import('./distributions');
    expect(normalQuantile(0.95)).toBeCloseTo(1.645, 3);
    expect(normalQuantile(0.975)).toBeCloseTo(1.96, 3);
    expect(normalQuantile(0.5)).toBeCloseTo(0, 6);
  });
});
