import { describe, expect, it } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import { sameTerm, twinsOf } from './linkedTerms';

const def = (id: string, term: string, definition: string) => ({ id, type: 'definition', term, definition }) as Extract<StudyItem, { type: 'definition' }>;
const course = (items: StudyItem[]) => ({ schema_version: '1.0', metadata: { title: 'T' }, sections: [{ id: 's', title: 'S', items }] }) as Course;

describe('one term in two lectures', () => {
  const a = def('a1', 'Stoma', 'A pore in the leaf surface, opened and closed by guard cells, through which gases pass.');
  const b = def('b1', 'Stomas', 'A pore in the surface of a leaf through which gases pass, opened and closed by its guard cells.');
  const c = def('c1', 'Stoma', 'In surgery, an opening made in the abdominal wall.');

  it('is the same name and much the same meaning', () => {
    expect(sameTerm(a, b)).toBe(true);
    expect(sameTerm(a, c)).toBe(false);
  });

  it('links the typed term across lectures, both ways', () => {
    const courses = { x: course([a]), y: course([b]), z: course([c]) };
    expect(twinsOf(courses, 'x', 'a1~recall')).toEqual([{ courseId: 'y', id: 'b1~recall' }]);
    expect(twinsOf(courses, 'y', 'b1~recall')).toEqual([{ courseId: 'x', id: 'a1~recall' }]);
    expect(twinsOf(courses, 'z', 'c1~recall')).toEqual([]);
  });
});

describe('one question in two lectures (a lecture and its exam-review file)', () => {
  const mcq = (id: string, question: string, options: string[], correct_index: number) => ({ id, type: 'mcq', question, options, correct_index }) as unknown as StudyItem;
  const q = 'Which enzyme begins the digestion of starch in the mouth?';

  it('links the same stem with the same right answer, whatever the options or file', () => {
    const courses = {
      full: course([mcq('d12', q, ['Pepsin', 'Salivary amylase', 'Lipase', 'Trypsin'], 1)]),
      must: course([mcq('m3', `${q.toUpperCase()}  `, ['Salivary amylase', 'Maltase', 'Lactase', 'Pepsin'], 0)]),
    };
    expect(twinsOf(courses, 'full', 'd12')).toEqual([{ courseId: 'must', id: 'm3' }]);
    expect(twinsOf(courses, 'must', 'm3')).toEqual([{ courseId: 'full', id: 'd12' }]);
  });

  it('never links a stem whose right answer differs, nor two cards in one lecture', () => {
    const courses = {
      a: course([mcq('a1', q, ['Pepsin', 'Salivary amylase'], 1), mcq('a2', q, ['Pepsin', 'Salivary amylase'], 1)]),
      b: course([mcq('b1', q, ['Pepsin', 'Salivary amylase'], 0)]),
    };
    expect(twinsOf(courses, 'a', 'a1')).toEqual([]);
    expect(twinsOf(courses, 'b', 'b1')).toEqual([]);
  });
});
