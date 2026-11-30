import { describe, expect, it } from 'vitest';
import { launchHash } from './crashGuard';

const now = 1_000_000;
describe('launchHash', () => {
  it('opens the library when the last launch on the same page crashed moments ago', () => {
    expect(launchHash({ hash: '#/class/PSYC', at: now - 3000, safe: false }, '#/class/PSYC', now)).toBe('#/');
  });
  it('opens the page asked for when the last launch reached safe', () => {
    expect(launchHash({ hash: '#/class/PSYC', at: now - 3000, safe: true }, '#/class/PSYC', now)).toBe('#/class/PSYC');
  });
  it('opens the page asked for when the crash was on another page or long ago', () => {
    expect(launchHash({ hash: '#/study/x', at: now - 3000, safe: false }, '#/class/PSYC', now)).toBe('#/class/PSYC');
    expect(launchHash({ hash: '#/class/PSYC', at: now - 10 * 60_000, safe: false }, '#/class/PSYC', now)).toBe('#/class/PSYC');
  });
  it('never redirects the library itself or a first launch', () => {
    expect(launchHash({ hash: '#/', at: now - 1000, safe: false }, '#/', now)).toBe('#/');
    expect(launchHash(null, '#/class/PSYC', now)).toBe('#/class/PSYC');
  });
});
