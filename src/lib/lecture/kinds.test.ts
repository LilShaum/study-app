import { describe, expect, it } from 'vitest';
import { isAsked, isChoice, isChoiceOrFlashcard, isScoredCard } from './kinds';

const TYPES = ['mcq', 'multi', 'flashcard', 'problem', 'recall', 'definition', 'example', 'explain', 'graphic'];
const members = (f: (i: { type: string }) => boolean) => TYPES.filter((type) => f({ type }));

describe('item kind predicates', () => {
  it('isChoice is mcq and multi', () => {
    expect(members(isChoice)).toEqual(['mcq', 'multi']);
  });
  it('isAsked is mcq, multi, flashcard and problem', () => {
    expect(members(isAsked)).toEqual(['mcq', 'multi', 'flashcard', 'problem']);
  });
  it('isScoredCard is isAsked plus recall', () => {
    expect(members(isScoredCard)).toEqual(['mcq', 'multi', 'flashcard', 'problem', 'recall']);
  });
  it('isChoiceOrFlashcard leaves problems out', () => {
    expect(members(isChoiceOrFlashcard)).toEqual(['mcq', 'multi', 'flashcard']);
  });
});
