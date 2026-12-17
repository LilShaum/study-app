import { describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { classGlossaryOf, lectureGlossaryOf } from './glossary';

const def = (id: string, term: string, definition: string) => ({ id, type: 'definition', term, definition });
const mcq = (id: string, question: string) => ({ id, type: 'mcq', question, options: ['a', 'b'], correct_index: 0 });
const lecture = (title: string, code: string | undefined, items: unknown[], inventory?: { terms: string[] }) =>
  ({
    schema_version: '1.0',
    metadata: { title, ...(code ? { course_code: code } : {}), ...(inventory ? { inventory } : {}) },
    sections: [{ id: 's1', title: 'One', items }],
  }) as unknown as Course;

const review = lecture('BIOL 365 Midterm 1 Review', 'BIOL 365', [
  def('d1', 'Tidal volume', 'Air moved in one ordinary breath.'),
  def('d2', 'Hematocrit', 'The share of blood that is red cells.'),
  def('d3', 'Countercurrent exchange', 'Flows in opposite directions keep a gradient along the whole length.'),
]);

describe('lectureGlossaryOf', () => {
  it('gives a lecture with no definitions the meanings its class defines for the terms it uses', () => {
    const must = lecture('BIOL 365 Must-dos', 'BIOL 365', [mcq('q1', 'Why does tidal volume rise in exercise?')], { terms: ['Hematocrit'] });
    const entries = lectureGlossaryOf({ review, must }, 'must');
    expect(entries.map((e) => e.item.term)).toEqual(['Hematocrit', 'Tidal volume']);
    expect(entries.every((e) => e.from?.id === 'review' && e.from.name === 'Midterm 1 Review')).toBe(true);
  });

  it('keeps its own meaning over a classmate’s for the same term, and leaves out terms it never uses', () => {
    const own = lecture('BIOL 365 Respiration', 'BIOL 365', [def('x1', 'Tidal volume', 'Our own meaning.'), mcq('q1', 'unrelated')]);
    const entries = lectureGlossaryOf({ review, own }, 'own');
    expect(entries).toHaveLength(1);
    expect(entries[0].item.definition).toBe('Our own meaning.');
    expect(entries[0].from).toBeUndefined();
  });

  it('is only its own terms when it is in no class', () => {
    const loose = lecture('Loose notes', undefined, [mcq('q1', 'What is hematocrit?')]);
    expect(lectureGlossaryOf({ review, loose }, 'loose')).toEqual([]);
  });
});

describe('classGlossaryOf', () => {
  it('lists every term the class defines once', () => {
    const other = lecture('BIOL 365 Circulation', 'BIOL 365', [def('c1', 'hematocrit', 'Again.'), def('c2', 'Stroke volume', 'Blood out per beat.')]);
    const terms = classGlossaryOf({ review, other }, 'BIOL 365').map((e) => e.item.term);
    expect(terms).toEqual(['Countercurrent exchange', 'Hematocrit', 'Stroke volume', 'Tidal volume']);
  });
});
