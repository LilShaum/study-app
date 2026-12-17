import { describe, expect, it } from 'vitest';
import { parseCourse } from './parseCourse';
import { multiReasons } from '@/lib/grading/multiKey';
import { CourseSchema, type GraphicItem } from './course';

const validCourse = {
  schema_version: '1.0',
  metadata: { title: 'Cell Biology', course_code: 'BIOL200' },
  sections: [
    {
      id: 's1',
      title: 'Membranes',
      items: [
        {
          id: 'q1',
          type: 'mcq',
          question: 'What is it?',
          options: ['a', 'b', 'c', 'd'],
          correct_index: 0,
          explanation: 'because',
        },
      ],
    },
  ],
};

describe('notes_for_student', () => {
  it('keeps a list of strings', () => {
    const r = parseCourse({ ...validCourse, metadata: { title: 'T', notes_for_student: ['One.', 'Two.'] } });
    expect(r.ok && r.course.metadata.notes_for_student).toEqual(['One.', 'Two.']);
  });

  it('drops a malformed value rather than refusing the file', () => {
    const r = parseCourse({ ...validCourse, metadata: { title: 'T', notes_for_student: 'not a list' } });
    expect(r.ok).toBe(true);
    expect(r.ok && r.course.metadata.notes_for_student).toBeUndefined();
  });
});

describe('source_range', () => {
  const withRange = (source_range: string) => ({ ...validCourse, sections: [{ ...validCourse.sections[0], source_range }] });

  it('keeps a range of up to 60 characters', () => {
    const r = parseCourse(withRange('slides 12–18'));
    expect(r.ok && r.course.sections[0].source_range).toBe('slides 12–18');
  });

  it('keeps an over-long range rather than refusing the lecture', () => {
    // A lecture made from several files listed every file and page (STAT 255, 2026-11-29).
    const long = 'Set 19 notes pages 1–4, Set 20 notes pages 1–6, Set 21 notes pages 1–3, Tables page 5';
    const r = parseCourse(withRange(long));
    expect(r.ok).toBe(true);
    expect(r.ok && r.course.sections[0].source_range).toBe(long);
    expect(r.ok && r.course.sections[0].items).toHaveLength(1);
  });
});

describe('parseCourse', () => {
  it('accepts a well-formed course', () => {
    const result = parseCourse(validCourse);
    expect(result.ok).toBe(true);
  });

  it('reports the missing-fields message the vanilla app used', () => {
    const result = parseCourse({ metadata: {}, sections: [] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('missing schema_version');
  });

  it('rejects an unsupported schema_version by name', () => {
    const result = parseCourse({ ...validCourse, schema_version: '2.0' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('"2.0"');
  });

  it('rejects sections that are not an array', () => {
    const result = parseCourse({ ...validCourse, sections: {} });
    expect(result.ok).toBe(false);
  });

  it('rejects a malformed item inside an otherwise valid course', () => {
    const result = parseCourse({
      ...validCourse,
      sections: [{ id: 's1', title: 'S', items: [{ id: 'x', type: 'mcq' }] }],
    });
    expect(result.ok).toBe(false);
  });

  // The import -> edit -> export round-trip must be lossless: parseCourse
  // deliberately returns the caller's own object rather than Zod's parsed
  // copy so unknown/future fields survive. If this breaks, exporting a course
  // silently drops data the generator wrote.
  it('preserves unknown fields rather than stripping them', () => {
    const withExtras = {
      ...validCourse,
      future_top_level: 'keep me',
      metadata: { ...validCourse.metadata, unknown_meta: 42 },
      sections: [
        {
          ...validCourse.sections[0],
          items: [{ ...validCourse.sections[0].items[0], source_excerpt: 'from notes', odd_field: true }],
        },
      ],
    };

    const result = parseCourse(withExtras);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const reparsed = JSON.parse(JSON.stringify(result.course)) as typeof withExtras;
    expect(reparsed.future_top_level).toBe('keep me');
    expect(reparsed.metadata.unknown_meta).toBe(42);
    expect(reparsed.sections[0].items[0].odd_field).toBe(true);
    expect(reparsed.sections[0].items[0].source_excerpt).toBe('from notes');
  });

  it('accepts MCQs with other than four options', () => {
    const twoOption = {
      ...validCourse,
      sections: [
        {
          id: 's1',
          title: 'S',
          items: [
            { id: 'q', type: 'mcq', question: 'q', options: ['yes', 'no'], correct_index: 1, explanation: '' },
          ],
        },
      ],
    };
    expect(parseCourse(twoOption).ok).toBe(true);
  });
});

describe('parseCourse — the generator’s inventory is read forgivingly', () => {
  it('keeps the lecture when a note is too long or the wrong shape, and keeps the cleaned lists', () => {
    const raw = {
      schema_version: '1.0',
      metadata: {
        title: 'T',
        inventory: { terms: ['Stoma', { term: 'Xylem' }], mentioned: 'not a list', unclear_figures: ['x'.repeat(400), { slide: 12 }, 'slide 3: faint labels'] },
      },
      sections: [{ id: 's', title: 'S', items: [{ id: 'f', type: 'flashcard', front: 'Q?', back: 'A.', source_excerpt: 'e' }] }],
    };
    const r = parseCourse(raw);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.course.metadata.inventory?.unclear_figures).toEqual(['x'.repeat(300), 'slide 3: faint labels']);
    expect(r.course.metadata.inventory?.terms).toEqual(['Stoma']);
    expect(r.course.metadata.inventory?.mentioned).toBeUndefined();
  });
});

describe('parseCourse — select all that apply', () => {
  const withItem = (item: Record<string, unknown>) => ({
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [{ id: 's', title: 'S', items: [{ id: 'm', type: 'multi', question: 'Which are true?', options: ['a', 'b', 'c', 'd'], correct: [0, 2], ...item }] }],
  });

  it('reads a multi with its key and its reasons', () => {
    const r = parseCourse(withItem({ option_rationale: ['so', 'not so', 'so', 'not so'], explanation: 'e', difficulty: 'hard' }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const m = r.course.sections[0].items[0];
    expect(m.type).toBe('multi');
    if (m.type !== 'multi') return;
    expect(m.correct).toEqual([0, 2]);
    expect(m.option_rationale).toEqual(['so', 'not so', 'so', 'not so']);
  });

  it('refuses a multi without its statements or its key', () => {
    expect(parseCourse(withItem({ options: ['a', 'b'] })).ok).toBe(false);
    expect(parseCourse(withItem({ correct: undefined })).ok).toBe(false);
    expect(parseCourse(withItem({ correct: 2 })).ok).toBe(false);
    expect(parseCourse(withItem({ correct: [0.5] })).ok).toBe(false);
    expect(parseCourse(withItem({ correct: [-1] })).ok).toBe(false);
  });

  it('keeps the lecture when the key is empty or names a statement that is not there: the card and the check report it', () => {
    expect(parseCourse(withItem({ correct: [] })).ok).toBe(true);
    expect(parseCourse(withItem({ correct: [0, 7] })).ok).toBe(true);
  });

  it('keeps the lecture when the reasons are in the wrong shape, and places none of them', () => {
    for (const option_rationale of ['not a list', ['one', 'too few'], [1, 2, 3, 4]]) {
      const r = parseCourse(withItem({ option_rationale }));
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const m = r.course.sections[0].items[0];
      if (m.type !== 'multi') return;
      const reasons = multiReasons(m);
      expect(reasons === undefined || reasons.every((x) => x === '')).toBe(true);
    }
  });
});

describe('the narration in a lecture file', () => {
  const file = (section: Record<string, unknown>, graphic: Record<string, unknown> = {}) => ({
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [{ id: 's', title: 'S', ...section, items: [{ id: 'g', type: 'graphic', title: 'G', ...graphic }] }],
  });

  it('keeps what a section builds to and what a figure is for', () => {
    const c = CourseSchema.parse(file({ builds_to: 'To the point.' }, { why: 'Look here.', purpose: 'know', where: 'slide 10' }));
    expect(c.sections[0].builds_to).toBe('To the point.');
    const g = c.sections[0].items[0] as GraphicItem;
    expect([g.why, g.purpose, g.where]).toEqual(['Look here.', 'know', 'slide 10']);
  });

  it('cuts an essay at its last whole sentence rather than dropping it or the lecture', () => {
    const c = CourseSchema.parse(file({ builds_to: `First sentence. ${'word '.repeat(200)}` }));
    expect(c.sections[0].builds_to).toBe('First sentence.');
  });

  it('never refuses a lecture over a note in the wrong shape', () => {
    const c = CourseSchema.parse(file({ builds_to: 7 }, { why: ['a'], purpose: 'decoration', where: 'x'.repeat(500) }));
    expect(c.sections[0].builds_to).toBeUndefined();
    const g = c.sections[0].items[0] as GraphicItem;
    expect([g.why, g.purpose]).toEqual([undefined, undefined]);
    // A long place is cut short, never lost: it is how the student finds the figure.
    expect(g.where).toHaveLength(200);
  });

  it('stands without a drawing', () => {
    expect((CourseSchema.parse(file({}, { why: 'Look here.' })).sections[0].items[0] as GraphicItem).svg).toBeUndefined();
  });
});

describe("a lecture's plan of ideas (docs/proposals/prompt-ideas.md)", () => {
  const file = (section: Record<string, unknown>, item: Record<string, unknown> = {}) => ({
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [{ id: 's', title: 'S', ...section, items: [{ id: 'f', type: 'flashcard', front: 'Q?', back: 'A.', ...item }] }],
  });

  it('keeps each idea, in order, and the idea a card is for', () => {
    const ideas = [
      { id: 'ventilation-rate', title: 'How often air is moved in and out', weight: 'background', slides: 'slide 3' },
      { id: 'tidal-ventilation', title: 'Air moves in and out the same way', weight: 'key', builds_on: ['ventilation-rate'] },
    ];
    const c = CourseSchema.parse(file({ ideas }, { idea: 'tidal-ventilation' }));
    expect(c.sections[0].ideas?.map((i) => i.id)).toEqual(['ventilation-rate', 'tidal-ventilation']);
    expect(c.sections[0].ideas?.[1].builds_on).toEqual(['ventilation-rate']);
    expect(c.sections[0].items[0].idea).toBe('tidal-ventilation');
  });

  it('drops a broken idea or field, never the list, the card or the lecture', () => {
    const ideas = [{ id: 'a', title: 'Kept', weight: 'crucial', builds_on: 'b' }, { title: 'No id' }, 'loose text', { id: 'c', title: 'Also kept' }];
    const c = CourseSchema.parse(file({ ideas }, { idea: 42 }));
    expect(c.sections[0].ideas?.map((i) => i.id)).toEqual(['a', 'c']);
    expect([c.sections[0].ideas?.[0].weight, c.sections[0].ideas?.[0].builds_on]).toEqual([undefined, undefined]);
    expect(c.sections[0].items[0].idea).toBeUndefined();
    expect(CourseSchema.parse(file({ ideas: 'not a list' })).sections[0].ideas).toBeUndefined();
  });

  it('reads an older file with no plan exactly as before', () => {
    const c = CourseSchema.parse(file({}));
    expect(c.sections[0].ideas).toBeUndefined();
    expect(c.sections[0].items[0].idea).toBeUndefined();
  });
});
