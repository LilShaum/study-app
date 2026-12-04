import { describe, expect, it } from 'vitest';
import { checkFormula, compile, evaluate, fillText, formatNumber } from './expr';

describe('the figure maths language', () => {
  it('follows the usual order of operations', () => {
    expect(evaluate('1 + 2 * 3', {})).toBe(7);
    expect(evaluate('(1 + 2) * 3', {})).toBe(9);
    expect(evaluate('2 ^ 3 ^ 2', {})).toBe(512);
    expect(evaluate('-x^2', { x: 3 })).toBe(-9);
    expect(evaluate('10 / 4 - 1', {})).toBe(1.5);
    expect(evaluate('1.5e2 + .5', {})).toBe(150.5);
  });

  it('reads names, constants, comparisons and conditionals', () => {
    expect(evaluate('a * b', { a: 2, b: 5 })).toBe(10);
    expect(evaluate('pi', {})).toBeCloseTo(Math.PI);
    expect(evaluate('e', {})).toBeCloseTo(Math.E);
    expect(evaluate('e', { e: 4 })).toBe(4);
    expect(evaluate('x > 2 ? 10 : 20', { x: 3 })).toBe(10);
    expect(evaluate('x > 2 && x < 3', { x: 2.5 })).toBe(1);
    expect(evaluate('!(x == 1) || 0', { x: 1 })).toBe(0);
  });

  it('has the statistics a lecture uses', () => {
    expect(evaluate('normcdf(1.96)', {})).toBeCloseTo(0.975, 3);
    expect(evaluate('normq(0.975)', {})).toBeCloseTo(1.96, 2);
    expect(evaluate('tq(0.975, 10)', {})).toBeCloseTo(2.228, 2);
    expect(evaluate('binom(2, 4, 0.5)', {})).toBeCloseTo(0.375, 6);
    expect(evaluate('pois(0, 2)', {})).toBeCloseTo(Math.exp(-2), 6);
    expect(evaluate('sum(k, 0, 4, binom(k, 4, 0.3))', {})).toBeCloseTo(1, 9);
    expect(evaluate('choose(5, 2)', {})).toBe(10);
  });

  it('keeps a sum counter inside the sum', () => {
    const c = compile('sum(k, 1, n, k)');
    expect([...c.names]).toEqual(['n']);
    expect(c.run({ n: 4 })).toBe(10);
  });

  it('caps a sum so a formula cannot hang the app', () => {
    const t = performance.now();
    expect(evaluate('sum(k, 0, 1e12, 1)', {})).toBe(2001);
    expect(performance.now() - t).toBeLessThan(200);
  });

  it('cannot reach anything but numbers', () => {
    for (const bad of ['alert(1)', 'window', 'constructor.constructor("x")()', '"a"', 'x = 1', 'a[0]', 'a.b', '`x`', 'x; y']) {
      expect(evaluate(bad, { x: 1, a: 1 })).toBeNaN();
    }
    expect(evaluate('window', {})).toBeNaN();
    expect(evaluate('toString', {})).toBeNaN();
    expect(evaluate('__proto__', {})).toBeNaN();
    expect(checkFormula('constructor(1)', new Set())).toMatch(/no function/);
    expect(evaluate('hasOwnProperty(1)', {})).toBeNaN();
  });

  it('says what is wrong with a formula', () => {
    expect(checkFormula('a + b', new Set(['a', 'b']))).toBeNull();
    expect(checkFormula('a + c', new Set(['a']))).toMatch(/unknown name "c"/);
    expect(checkFormula('foo(1)', new Set())).toMatch(/no function/);
    expect(checkFormula('sqrt(1, 2)', new Set())).toMatch(/takes 1/);
    expect(checkFormula('(1 + 2', new Set())).toMatch(/expected/);
    expect(checkFormula('1 +', new Set())).toMatch(/ends too soon/);
    expect(checkFormula('1 2', new Set())).toMatch(/extra/);
    expect(checkFormula('x'.repeat(500), new Set())).toMatch(/too long/);
    expect(checkFormula('('.repeat(60) + '1' + ')'.repeat(60), new Set())).toMatch(/nested/);
    expect(checkFormula(3, new Set())).toBeNull();
  });

  it('fills a text with formulas in braces', () => {
    expect(fillText('Width {2*1.96*s/sqrt(n)|1} units', { s: 10, n: 25 })).toBe('Width 7.8 units');
    expect(fillText('p = {p|3}', { p: 0.04567 })).toBe('p = 0.046');
    expect(fillText('{x}', { x: -2 })).toBe('−2.00');
  });

  it('writes numbers as people do', () => {
    expect(formatNumber(-0.0001, 2)).toBe('0.00');
    expect(formatNumber(-3.5, 1)).toBe('−3.5');
    expect(formatNumber(NaN)).toBe('–');
    expect(formatNumber(0.00001, 2)).toBe('1.00e−5');
  });
});
