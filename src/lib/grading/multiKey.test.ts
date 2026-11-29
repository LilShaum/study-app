import { describe, expect, it } from 'vitest';
import { multiReasons, negativeMulti } from './multiKey';

describe('negativeMulti', () => {
  it('reads NOT or EXCEPT in capitals as the negative framing, and ordinary prose as not', () => {
    expect(negativeMulti('Which of these do NOT apply to myelin?')).toBe(true);
    expect(negativeMulti('All of these are true of myelin EXCEPT')).toBe(true);
    expect(negativeMulti('Which are true of a cell that does not divide?')).toBe(false);
    expect(negativeMulti('Which apply, except in the embryo?')).toBe(false);
    expect(negativeMulti(undefined)).toBe(false);
  });
});

describe('multiReasons drops a verdict the file starts a reason with (shakedown, 2026-11-29)', () => {
  it('so the card does not say "True: True:"', () => {
    const r = multiReasons({ options: ['a', 'b', 'c'], option_rationale: ['True: the shortcut formula.', 'false - it is c², not c.', 'Truer bounds hold here.'] });
    expect(r).toEqual(['the shortcut formula.', 'it is c², not c.', 'Truer bounds hold here.']);
  });
});
