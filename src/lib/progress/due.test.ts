import { describe, expect, it } from 'vitest';
import { accuracyOf } from './due';

describe('accuracyOf', () => {
  it('is null before anything is answered', () => {
    expect(accuracyOf(0, 0)).toBeNull();
  });
  it('rounds to a whole percent', () => {
    expect(accuracyOf(1, 2)).toBe(33);
    expect(accuracyOf(2, 1)).toBe(67);
    expect(accuracyOf(3, 0)).toBe(100);
    expect(accuracyOf(0, 4)).toBe(0);
  });
});
