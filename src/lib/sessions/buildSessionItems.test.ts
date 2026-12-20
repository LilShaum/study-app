import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { buildSessionItems } from './buildSessionItems';
import { scoredEntries } from '../progress/scored';
import type { ExamRule } from '../scheduling/exam';
import { phaseOf, shownOf } from './learnSteps';
import { auditSession } from './sessionAudit';

const course = {
  schema_version: '1.0',
  metadata: { title: 'T' },
  sections: [
    {
      id: 's1',
      title: 'One',
      order: 1,
      items: [
        { id: 'q1', type: 'mcq', question: 'q', options: ['a', 'b'], correct_index: 0 },
        { id: 'f1', type: 'flashcard', front: 'f', back: 'b' },
      ],
    },
    {
      id: 's2',
      title: 'Two',
      order: 2,
      items: [
        { id: 'd1', type: 'definition', term: 't', definition: 'd' },
        { id: 'f2', type: 'flashcard', front: 'f2', back: 'b2' },
      ],
    },
  ],
} as unknown as Course;

describe('buildSessionItems', () => {
  it('filters to MCQs for quiz mode', () => {
    const items = buildSessionItems(course, 'quiz');
    expect(items.map((i) => i.id)).toEqual(['q1']);
  });

  it('filters to flashcards, across sections', () => {
    const items = buildSessionItems(course, 'flashcards');
    expect(items.map((i) => i.id)).toEqual(['f1', 'f2']);
  });

  it('asks for each definition’s term in definitions (Terms) mode', () => {
    const items = buildSessionItems(course, 'definitions');
    expect(items.map((i) => i.id)).toEqual(['d1~recall']);
    expect(items[0]).toMatchObject({ type: 'recall', target: { id: 'd1' } });
  });

  it('gives every recall item the whole course’s definitions, as the original objects', () => {
    const [item] = buildSessionItems(course, 'definitions', { sectionId: 's2' });
    if (item.type !== 'recall') throw new Error('expected recall');
    expect(item.target).toBe(course.sections[1].items[0]);
    expect(item.pool).toHaveLength(1);
  });

  it('keeps every item unfiltered for browse', () => {
    expect(buildSessionItems(course, 'browse')).toHaveLength(4);
  });

  it('keeps every item for mixed, a definition asked rather than shown (shuffled, so compare as a set)', () => {
    const items = buildSessionItems(course, 'mixed');
    expect(items.map((i) => i.id).sort()).toEqual(['d1~recall', 'f1', 'f2', 'q1']);
  });

  it('brings a missed recall question back in Review Missed', () => {
    const items = buildSessionItems(course, 'missed', { missedIds: new Set(['d1~recall']) });
    expect(items.map((i) => i.id)).toEqual(['d1~recall']);
  });

  it('returns only previously-missed items for missed mode', () => {
    const items = buildSessionItems(course, 'missed', { missedIds: new Set(['f2', 'q1']) });
    expect(items.map((i) => i.id).sort()).toEqual(['f2', 'q1']);
  });

  it('returns nothing for missed mode when nothing has been missed', () => {
    expect(buildSessionItems(course, 'missed', { missedIds: new Set() })).toHaveLength(0);
  });

  it('attaches section metadata each item needs for navigation', () => {
    const [first] = buildSessionItems(course, 'browse');
    expect(first._sectionId).toBe('s1');
    expect(first._sectionTitle).toBe('One');
    expect(first._sectionOrder).toBe(1);
  });
});

const mixedCourse = {
  schema_version: '1.0',
  metadata: { title: 'T' },
  sections: [
    {
      id: 'sa',
      title: 'A',
      order: 1,
      items: [
        { id: 'a_mcq', type: 'mcq', question: 'q', options: ['a', 'b'], correct_index: 0 },
        { id: 'a_card', type: 'flashcard', front: 'f', back: 'b' },
        { id: 'a_gfx', type: 'graphic', title: 'g', svg: '<svg viewBox="0 0 1 1"/>' },
        { id: 'a_def', type: 'definition', term: 't', definition: 'd' },
        { id: 'a_eg', type: 'example', title: 'e' },
      ],
    },
    {
      id: 'sb',
      title: 'B',
      order: 2,
      items: [
        { id: 'b_mcq', type: 'mcq', question: 'q', options: ['a', 'b'], correct_index: 0 },
        { id: 'b_def', type: 'definition', term: 't', definition: 'd' },
      ],
    },
  ],
} as unknown as Course;

describe('buildSessionItems — learn mode', () => {
  it('orders a section: read, then recall (flashcard, typed term), then apply (a medium question)', () => {
    // Everything is read first, then asked in the order it was read, so each
    // ask is as far from its reading as the step allows. A flashcard never
    // answered is shown open first, then asked.
    const items = buildSessionItems(mixedCourse, 'learn', { sectionId: 'sa' });
    // The section's first card, the choice of reading first or questions first, comes before it all.
    expect(items.map((i) => i.id)).toEqual(['sa~slides', 'a_def', 'a_eg', 'a_gfx', 'a_card', 'a_def~recall', 'a_mcq']);
  });

  it('never shows a flashcard open before asking it', () => {
    expect(buildSessionItems(mixedCourse, 'learn').some((i) => i.type === 'preview')).toBe(false);
  });

  it('finishes one section before starting the next', () => {
    // The failure this pins: sorting across the whole course would put every
    // definition in front of every question, so you would read the entire
    // course before answering anything.
    const items = buildSessionItems(mixedCourse, 'learn');
    expect(items.map((i) => i.id)).toEqual([
      'sa~slides', 'a_def', 'a_eg', 'a_gfx', 'a_card', 'a_def~recall', 'a_mcq',
      // Nothing easy to recall first: the term is named after the question.
      'sb~slides', 'b_def', 'b_mcq', 'b_def~recall',
    ]);
  });

  it('drops nothing — it reorders, and adds a recall question per definition and a first card per section', () => {
    expect(buildSessionItems(mixedCourse, 'learn')).toHaveLength(11);
  });
});

describe('buildSessionItems — weakest first', () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  // An item last answered `daysAgo` days ago, holding for `stability` days.
  const at = (daysAgo: number, stability: number, got = 1, missed = 0) => ({ got, missed, lastSeen: now - daysAgo * DAY, stability });

  it('ranks by how likely you are to recall it now, faintest first', () => {
    const items = buildSessionItems(mixedCourse, 'weakest', {
      now,
      progress: { a_mcq: at(10, 2), b_mcq: at(1, 30), a_card: at(3, 3), 'a_def~recall': at(1, 5), 'b_def~recall': at(20, 2) },
    });
    expect(items.map((i) => i.id)).toEqual(['b_def~recall', 'a_mcq', 'a_card', 'a_def~recall', 'b_mcq']);
  });

  it('puts a faded item ahead of a fresh one, whatever their records', () => {
    // Right five times, but a month ago on a short memory: mostly forgotten.
    const progress = { a_mcq: at(30, 4, 5, 0), b_mcq: at(0.1, 1, 1, 3) };
    const ids = buildSessionItems(mixedCourse, 'weakest', { now, progress }).map((i) => i.id);
    expect(ids.indexOf('a_mcq')).toBeLessThan(ids.indexOf('b_mcq'));
  });

  it('sorts never-seen items between what you have forgotten and what you know', () => {
    const items = buildSessionItems(mixedCourse, 'weakest', {
      now,
      progress: { a_mcq: at(20, 2), b_mcq: at(0.5, 30) },
    });
    // a_card and both recall questions have no history at all.
    expect(items.map((i) => i.id)).toEqual(['a_mcq', 'a_card', 'a_def~recall', 'b_def~recall', 'b_mcq']);
  });

  it('serves only gradable items, a definition as its recall question', () => {
    const ids = buildSessionItems(mixedCourse, 'weakest').map((i) => i.id);
    expect(ids.sort()).toEqual(['a_card', 'a_def~recall', 'a_mcq', 'b_def~recall', 'b_mcq']);
  });

  it('is not empty on a course with no history yet', () => {
    expect(buildSessionItems(mixedCourse, 'weakest')).toHaveLength(5);
  });

  it('breaks a tie with the item missed more times', () => {
    const items = buildSessionItems(mixedCourse, 'weakest', {
      now,
      progress: { a_mcq: at(2, 2, 1, 1), b_mcq: at(2, 2, 4, 4), a_card: at(0.1, 50) },
    });
    expect(items.map((i) => i.id).slice(0, 2)).toEqual(['b_mcq', 'a_mcq']);
  });
});

describe('buildSessionItems — review', () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  const seen = (daysAgo: number, stability: number) => ({ got: 1, missed: 0, lastSeen: now - daysAgo * DAY, stability });

  it('serves only studied items that have faded, faintest first', () => {
    const items = buildSessionItems(mixedCourse, 'review', {
      now,
      progress: {
        a_mcq: seen(2, 2), // R ≈ 0.37
        a_card: seen(0.1, 5), // fresh
        'b_def~recall': seen(3, 1), // R ≈ 0.05
      },
    });
    expect(items.map((i) => i.id)).toEqual(['b_def~recall', 'a_mcq']);
  });

  it('is empty on a course never studied — new material is Learn’s job', () => {
    expect(buildSessionItems(mixedCourse, 'review', { now, progress: {} })).toHaveLength(0);
  });

  it('brings an item forward for an exam it would be faint at', () => {
    const progress = { a_mcq: seen(0.2, 4) };
    expect(buildSessionItems(mixedCourse, 'review', { now, progress })).toHaveLength(0);
    const exam = { forItem: () => now + 1.3 * DAY } as unknown as ExamRule;
    expect(buildSessionItems(mixedCourse, 'review', { now, progress, exam })).toHaveLength(1);
  });
});

describe('buildSessionItems — terms that were mixed up come back together', () => {
  const terms = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [
      {
        id: 's1',
        title: 'One',
        order: 1,
        items: [
          { id: 'exo', type: 'definition', term: 'Exocytosis', definition: 'out' },
          { id: 'x', type: 'definition', term: 'X', definition: 'x' },
          { id: 'y', type: 'definition', term: 'Y', definition: 'y' },
        ],
      },
      { id: 's2', title: 'Two', order: 2, items: [{ id: 'endo', type: 'definition', term: 'Endocytosis', definition: 'in' }] },
    ],
  } as unknown as Course;
  const DAY = 86_400_000;
  const now = 50 * DAY;

  it('puts a term straight after the one it was mistaken for, in Terms', () => {
    const progress = { 'exo~recall': { got: 0, missed: 1, lastSeen: now, confusedWith: ['endo'] } };
    const ids = buildSessionItems(terms, 'definitions', { progress }).map((i) => i.id);
    expect(ids).toEqual(['exo~recall', 'endo~recall', 'x~recall', 'y~recall']);
  });

  it('brings the partner into Review even when it is not due itself', () => {
    const progress = {
      'exo~recall': { got: 0, missed: 1, lastSeen: now - 3 * DAY, stability: 0.5, confusedWith: ['endo'] },
    };
    const ids = buildSessionItems(terms, 'review', { progress, now }).map((i) => i.id);
    expect(ids).toEqual(['exo~recall', 'endo~recall']);
  });
});

describe('buildSessionItems — a question answered right comes back typed', () => {
  const qc = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [
      {
        id: 's1',
        title: 'One',
        order: 1,
        items: [
          { id: 'pla2', type: 'definition', term: 'Phospholipase A2', definition: 'The lipase that starts eicosanoid synthesis at the membrane.' },
          { id: 'q1', type: 'mcq', question: 'Which tissue moves water from the roots to the leaves?', options: ['Phloem', 'Phospholipase A2', 'Cortex', 'Epidermis'], correct_index: 1, explanation: 'It does.' },
          { id: 'q2', type: 'mcq', question: 'Which of these is an enzyme?', options: ['Phospholipase A2', 'b', 'c', 'd'], correct_index: 0 },
          { id: 'q3', type: 'mcq', question: 'Which enzyme is it?', options: ['Not a term', 'b', 'c', 'd'], correct_index: 0 },
        ],
      },
    ],
  } as unknown as Course;
  const right = { got: 1, missed: 0, lastSeen: 1 };

  it('asks it without its options once it has been answered right', () => {
    const q1 = buildSessionItems(qc, 'weakest', { progress: { q1: right } }).find((i) => i.id === 'q1');
    expect(q1).toMatchObject({ id: 'q1', type: 'recall', question: 'Which tissue moves water from the roots to the leaves?', answer: 'Phospholipase A2' });
  });

  it('keeps it multiple choice until then', () => {
    expect(buildSessionItems(qc, 'weakest', { progress: {} }).find((i) => i.id === 'q1')?.type).toBe('mcq');
  });

  it('stays multiple choice when multiple choice is what was chosen', () => {
    const items = buildSessionItems(qc, 'quiz', { progress: { q1: right, q2: right, q3: right } });
    expect(items.map((i) => i.type)).toEqual(['mcq', 'mcq', 'mcq']);
  });

  it('leaves questions that need their options, or whose answer is not a course term', () => {
    const items = buildSessionItems(qc, 'weakest', { progress: { q1: right, q2: right, q3: right } }).filter((i) => /^q\d$/.test(i.id));
    expect(items.map((i) => i.type)).toEqual(['recall', 'mcq', 'mcq']);
    // Multiple choice chosen as the kind stays multiple choice.
    expect(buildSessionItems(qc, 'weakest', { progress: { q1: right }, kind: 'questions' }).find((i) => i.id === 'q1')?.type).toBe('mcq');
  });
});

describe('buildSessionItems — a review sitting has a size', () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  const items = Array.from({ length: 200 }, (_, i) => ({ id: `q${i}`, type: 'flashcard', front: 'f', back: 'b' }));
  const big = { schema_version: '1.0', metadata: { title: 'T' }, sections: [{ id: 's', title: 'S', order: 1, items }] } as unknown as Course;
  const progress = Object.fromEntries(items.map((it, i) => [it.id, { got: 1, missed: 0, lastSeen: now - (1 + i / 10) * DAY, stability: 1 }]));

  it('fits the minutes a day, most urgent first', () => {
    // Flashcards take 13 s by default: 10 minutes is 46 of them.
    const served = buildSessionItems(big, 'review', { progress, now, minutes: 10 });
    expect(served).toHaveLength(46);
    expect(served[0].id).toBe('q199');
  });

  it('uses the pace measured on this device', () => {
    expect(buildSessionItems(big, 'review', { progress, now, minutes: 10, pace: { flashcard: 30 } })).toHaveLength(20);
  });

  it('serves at least one card however short the sitting', () => {
    expect(buildSessionItems(big, 'review', { progress, now, minutes: 0.01 })).toHaveLength(1);
  });
});

describe('buildSessionItems — today', () => {
  const DAY_MS = 86_400_000;
  const now = new Date(2026, 9, 1, 19).getTime();
  const def = (s: string, n: number) => ({ id: `${s}d${n}`, type: 'definition', term: `Term ${s} ${n}`, definition: `meaning ${n}` });
  const q = (s: string, n: number) => ({
    id: `${s}q${n}`,
    type: 'mcq',
    question: `About Term ${s} ${n}?`,
    options: ['a', 'b', 'c', 'd'],
    correct_index: 0,
    explanation: 'x',
  });
  const course = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: ['a', 'b'].map((s) => ({
      id: s,
      title: s.toUpperCase(),
      items: [...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => def(s, n)), ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => q(s, n))],
    })),
  } as unknown as Course;
  const old = { got: 1, missed: 0, lastSeen: now - 30 * DAY_MS, stability: 2 };

  it('keeps due cards on one idea of the lecture\'s plan apart, so one does not hand the next its answer', () => {
    const on = (id: string, idea: string) => ({ ...q('p', Number(id.slice(1))), id, question: `Question ${id} about the planned material?`, idea });
    const planned = {
      schema_version: '1.0',
      metadata: { title: 'P' },
      sections: [{ id: 'p', title: 'P', ideas: [{ id: 'x', title: 'X' }, { id: 'y', title: 'Y' }], items: [on('x1', 'x'), on('x2', 'x'), on('x3', 'x'), on('y4', 'y'), on('y5', 'y'), on('y6', 'y')] }],
    } as unknown as Course;
    const progress = Object.fromEntries(['x1', 'x2', 'x3', 'y4', 'y5', 'y6'].map((id) => [id, old]));
    const review = buildSessionItems(planned, 'today', { now, progress, minutes: 30 }).filter((i) => i._block === 'review');
    expect(review).toHaveLength(6);
    const ideas = review.map((i) => i.id[0]);
    expect(ideas.some((x, k) => k > 0 && x === ideas[k - 1])).toBe(false);
  });

  it('leaves the held-back cards of an idea got right every time for later, but not its written answers or problems', () => {
    const c = JSON.parse(readFileSync('scripts/__fixtures__/ideas.study.json', 'utf8')) as Course;
    const first = buildSessionItems(c, 'learn', { progress: {} });
    const right = Object.fromEntries(first.filter((i) => phaseOf(i.type) !== 'read').map((i) => [i.id, { got: 1, missed: 0, lastSeen: now - 2 * DAY_MS, lastGot: true, stability: 30 }]));
    const held = buildSessionItems(c, 'learn', { progress: right, now }).filter((i) => i._second && i.type !== 'definition');
    expect(held.length).toBeGreaterThan(0);
    const today = buildSessionItems(c, 'today', { progress: right, now, minutes: 120 });
    const ideaOfId = new Map(c.sections.flatMap((sec) => sec.items.map((i) => [i.id, (i as { idea?: string }).idea])));
    for (const h of held) {
      const asked = today.some((i) => i.id === h.id);
      const keeps = h.type === 'problem' || !ideaOfId.get(h.id);
      if (keeps) continue;
      expect(asked, h.id).toBe(false);
    }
  });

  it('puts a card on what a missed idea builds on just before it (2026-12-20)', () => {
    const c = JSON.parse(readFileSync('scripts/__fixtures__/ideas.study.json', 'utf8')) as Course;
    // q_half_max (Km, which builds on the equation) was got wrong; the equation's cards were studied and are held well.
    const held = { got: 2, missed: 0, lastSeen: now - DAY_MS, lastGot: true, stability: 60 };
    const progress = {
      q_half_max: { got: 0, missed: 1, lastSeen: now - DAY_MS, lastGot: false, stability: 1 },
      q_curve_shape: held,
      q_mm_apply_v0: { ...held, lastSeen: now - 5 * DAY_MS },
    };
    const today = buildSessionItems(c, 'today', { progress, now, minutes: 30 });
    const at = today.findIndex((i) => i.id === 'q_half_max');
    expect(at).toBeGreaterThan(0);
    expect(today[at - 1].id).toBe('q_mm_apply_v0');
    expect(today.filter((i) => i._block === 'review').map((i) => i.id)).toEqual(['q_mm_apply_v0', 'q_half_max']);
    // Got right last time: nothing brought in.
    const fine = buildSessionItems(c, 'today', { progress: { ...progress, q_half_max: { ...progress.q_half_max, got: 1, lastGot: true, lastSeen: now - 40 * DAY_MS } }, now, minutes: 30 });
    expect(fine.filter((i) => i._block === 'review').map((i) => i.id)).toEqual(['q_half_max']);
  });

  it('opens with what is due, then teaches, in whole steps', () => {
    const progress = { aq0: old, aq1: old };
    const items = buildSessionItems(course, 'today', { now, progress, minutes: 30 });
    expect(items.slice(0, 2).map((i) => i._block)).toEqual(['review', 'review']);
    const learn = items.slice(2);
    expect(learn.length).toBeGreaterThan(0);
    // Ends where a step ends.
    const last = learn.at(-1)!;
    expect(learn.filter((i) => i._block === last._block).length).toBe(
      buildSessionItems(course, 'learn', { progress, sectionId: last._sectionId }).filter((i) => i._block === last._block).length,
    );
  });

  it('carries on after the steps already done', () => {
    const done = Object.fromEntries(['a0', 'a1', 'a2', 'a3'].flatMap((k) => [[`${k.replace(/(\d)/, 'd$1')}~recall`, { ...old, lastSeen: now }], [k.replace(/(\d)/, 'q$1'), { ...old, lastSeen: now }]]));
    const items = buildSessionItems(course, 'today', { now, progress: done, minutes: 10 });
    expect(items[0]._step).toBe(1);
    expect(items[0]._sectionId).toBe('a');
  });

  it('fits roughly the minutes asked for', () => {
    const short = buildSessionItems(course, 'today', { now, progress: {}, minutes: 5 });
    const long = buildSessionItems(course, 'today', { now, progress: {}, minutes: 60 });
    expect(long.length).toBeGreaterThan(short.length);
  });
});

describe('buildSessionItems — today, when the next step does not fit', () => {
  const DAY_MS = 86_400_000;
  const now = new Date(2026, 9, 1, 19).getTime();
  const course = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [
      {
        id: 'a',
        title: 'A',
        items: [
          ...[0, 1, 2, 3].map((n) => ({ id: `ad${n}`, type: 'definition', term: `Term A ${n}`, definition: `meaning ${n}` })),
          ...[0, 1, 2, 3].map((n) => ({ id: `aq${n}`, type: 'mcq', question: `About Term A ${n}?`, options: ['a', 'b', 'c', 'd'], correct_index: 0, explanation: 'x' })),
        ],
      },
      { id: 'b', title: 'B', items: [{ id: 'bf0', type: 'flashcard', front: 'f', back: 'b' }] },
    ],
  } as unknown as Course;

  it('stops rather than jumping ahead to a later section', () => {
    // One card due from A, and a sitting too short for A's next step.
    const progress = { aq0: { got: 1, missed: 0, lastSeen: now - 30 * DAY_MS, stability: 2 } };
    const items = buildSessionItems(course, 'today', { now, progress, minutes: 3 });
    expect(items[0]).toMatchObject({ id: 'aq0', _block: 'review' });
    expect(items.filter((i) => i._sectionId === 'b')).toEqual([]);
  });
});

describe('buildSessionItems — today, a mixed-up partner joins the review', () => {
  const DAY_MS = 86_400_000;
  const now = new Date(2026, 9, 1, 19).getTime();
  const course = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [
      {
        id: 'a',
        title: 'A',
        items: [
          { id: 'exo', type: 'definition', term: 'Exocytosis', definition: 'out' },
          { id: 'endo', type: 'definition', term: 'Endocytosis', definition: 'in' },
        ],
      },
    ],
  } as unknown as Course;

  it('is marked as part of the review, like the card it follows', () => {
    const progress = { 'exo~recall': { got: 0, missed: 1, lastSeen: now - 3 * DAY_MS, stability: 0.5, confusedWith: ['endo'] } };
    const items = buildSessionItems(course, 'today', { now, progress, minutes: 30 });
    expect(items.slice(0, 2).map((i) => [i.id, i._block])).toEqual([
      ['exo~recall', 'review'],
      ['endo~recall', 'review'],
    ]);
  });
});

describe('fitMinutes', () => {
  it('keeps a card that fits exactly, despite float rounding', async () => {
    const { fitMinutes } = await import('./buildSessionItems');
    const cards = Array.from({ length: 10 }, () => ({ type: 'x' }));
    // 123 s at 41 s a card: three fit exactly.
    expect(fitMinutes(cards, 123 / 60, { x: 41 })).toHaveLength(3);
  });
});

describe('buildSessionItems — a review sitting has a ceiling', () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  const items = Array.from({ length: 300 }, (_, i) => ({ id: `q${i}`, type: 'flashcard', front: 'f', back: 'b' }));
  const big = { schema_version: '1.0', metadata: { title: 'T' }, sections: [{ id: 's', title: 'S', order: 1, items }] } as unknown as Course;
  const progress = Object.fromEntries(items.map((it) => [it.id, { got: 1, missed: 0, lastSeen: now - 3 * DAY, stability: 1 }]));

  it('holds at most REVIEW_MAX however long the minutes', async () => {
    const { REVIEW_MAX } = await import('./buildSessionItems');
    expect(buildSessionItems(big, 'review', { progress, now, minutes: 90 })).toHaveLength(REVIEW_MAX);
  });

  it('counts everything due when asked with unlimited minutes', () => {
    expect(buildSessionItems(big, 'review', { progress, now, minutes: Infinity })).toHaveLength(300);
  });
});

describe('buildSessionItems — kind', () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  const at = (daysAgo: number) => ({ got: 1, missed: 0, lastSeen: now - daysAgo * DAY, stability: 2 });
  const progress = { a_mcq: at(10), b_mcq: at(10), a_card: at(10), 'a_def~recall': at(10), 'b_def~recall': at(10) };
  const ids = (mode: 'weakest' | 'review' | 'missed', kind?: 'questions' | 'flashcards' | 'terms') =>
    buildSessionItems(mixedCourse, mode, {
      now,
      progress,
      minutes: Infinity,
      kind,
      missedIds: new Set(['a_mcq', 'a_card', 'a_def~recall', 'b_mcq']),
    })
      .map((i) => i.id)
      .sort();

  it('keeps only questions in weakest, review and missed', () => {
    expect(ids('weakest', 'questions')).toEqual(['a_mcq', 'b_mcq']);
    expect(ids('review', 'questions')).toEqual(['a_mcq', 'b_mcq']);
    expect(ids('missed', 'questions')).toEqual(['a_mcq', 'b_mcq']);
  });

  it('keeps only flashcards', () => {
    expect(ids('weakest', 'flashcards')).toEqual(['a_card']);
    expect(ids('review', 'flashcards')).toEqual(['a_card']);
    expect(ids('missed', 'flashcards')).toEqual(['a_card']);
  });

  it('keeps only terms, asked as typed recall', () => {
    expect(ids('weakest', 'terms')).toEqual(['a_def~recall', 'b_def~recall']);
    expect(ids('review', 'terms')).toEqual(['a_def~recall', 'b_def~recall']);
    expect(ids('missed', 'terms')).toEqual(['a_def~recall']);
  });

  it('serves every kind when none is chosen', () => {
    expect(ids('weakest')).toHaveLength(5);
    expect(ids('review')).toHaveLength(5);
  });

  it('ignores the kind in the modes that are already one kind', () => {
    const quiz = buildSessionItems(mixedCourse, 'quiz', { kind: 'flashcards' });
    expect(quiz.map((i) => i.id)).toEqual(['a_mcq', 'b_mcq']);
  });
});

describe('Learn with the student\'s own slides', () => {
  const withRange = {
    ...mixedCourse,
    sections: mixedCourse.sections.map((s) => (s.id === 'sa' ? { ...s, source_range: 'slides 12–18' } : s)),
  } as Course;

  it('opens a section that says where it is in the slides with that, in its first step', () => {
    const items = buildSessionItems(withRange, 'learn', { sectionId: 'sa' });
    expect(items[0]).toMatchObject({ id: 'sa~slides', type: 'slides', range: 'slides 12–18', _step: 0 });
    expect(items[0]._block).toBe(items[1]._block);
  });

  it('opens a section without a range too, with no place named, and comes back once the first step is done', () => {
    const plain = buildSessionItems(withRange, 'learn', { sectionId: 'sb' });
    expect(plain[0]).toMatchObject({ type: 'slides', range: undefined });
    const asks = buildSessionItems(withRange, 'learn', { sectionId: 'sa' }).filter((i) => i.type === 'mcq' || i.type === 'flashcard' || i.type === 'recall');
    const progress = Object.fromEntries(asks.map((i) => [i.id, { got: 1, missed: 0, lastSeen: 1 }]));
    const again = buildSessionItems(withRange, 'learn', { sectionId: 'sa', progress: progress as never });
    // Every step done: Learn is the whole section again, slides card first.
    expect(again[0].type).toBe('slides');
  });

  it('starts Today\'s new material with it too', () => {
    const items = buildSessionItems(withRange, 'today', { minutes: 60 });
    expect(items.find((i) => i._block !== 'review')?.type).toBe('slides');
  });
});

describe('Learn, opening a section with what it builds to', () => {
  const framed = {
    ...mixedCourse,
    sections: mixedCourse.sections.map((s) => (s.id === 'sa' ? { ...s, builds_to: 'To where it all leads.' } : s)),
  } as Course;

  it('opens with it, in the first step, with no place in the slides needed', () => {
    const items = buildSessionItems(framed, 'learn', { sectionId: 'sa' });
    expect(items[0]).toMatchObject({ id: 'sa~slides', type: 'slides', buildsTo: 'To where it all leads.', _step: 0 });
    expect(items[0]).not.toHaveProperty('range', expect.anything());
    expect(items[0]._block).toBe(items[1]._block);
  });

  it('says both on one card when the section has a place in the slides too', () => {
    const both = { ...framed, sections: framed.sections.map((s) => ({ ...s, source_range: 'slides 1–3' })) } as Course;
    const openers = buildSessionItems(both, 'learn', { sectionId: 'sa' }).filter((i) => i.type === 'slides');
    expect(openers).toHaveLength(1);
    expect(openers[0]).toMatchObject({ range: 'slides 1–3', buildsTo: 'To where it all leads.' });
  });

  it('opens a section that does not say with the choice alone (the owner, 2026-11-22)', () => {
    const items = buildSessionItems(framed, 'learn', { sectionId: 'sb' });
    expect(items[0]).toMatchObject({ type: 'slides', buildsTo: undefined, range: undefined });
    expect(items.filter((i) => i.type === 'slides')).toHaveLength(1);
  });

  it('says what the whole lecture builds to once, on its first section', () => {
    const lecture = { ...mixedCourse, metadata: { ...mixedCourse.metadata, builds_to: 'To the whole of it.' } } as Course;
    const openers = buildSessionItems(lecture, 'learn').filter((i) => i.type === 'slides' && i.lectureBuildsTo);
    expect(openers).toHaveLength(1);
    expect(openers[0]).toMatchObject({ _sectionId: mixedCourse.sections[0].id, lectureBuildsTo: 'To the whole of it.' });
  });

  it('opens the new part of Today, and no review', () => {
    const items = buildSessionItems(framed, 'today', { minutes: 60 });
    expect(items.find((i) => i._block !== 'review')?.type).toBe('slides');
    expect(items.filter((i) => i._block === 'review').some((i) => i.type === 'slides')).toBe(false);
  });

  it('stays out of Skip the reading and every practice mode', () => {
    expect(buildSessionItems(framed, 'learn', { sectionId: 'sa', questionsFirst: true }).some((i) => i.type === 'slides')).toBe(false);
    for (const mode of ['review', 'weakest'] as const) {
      expect(buildSessionItems(framed, mode).some((i) => i.type === 'slides')).toBe(false);
    }
  });

  it('does not count naming a term as giving away that term typed', () => {
    const term = (framed.sections.find((s) => s.id === 'sa')!.items.find((i) => i.type === 'definition') as { term: string }).term;
    const giving = { ...framed, sections: framed.sections.map((s) => (s.id === 'sa' ? { ...s, builds_to: `This part builds to ${term}.` } : s)) } as Course;
    const items = buildSessionItems(giving, 'learn', { sectionId: 'sa' });
    expect(auditSession(items).sameFactInStep).toEqual([]);
  });

  it('counts as reading that can print an answer, so the audit can see it', () => {
    const [opener] = buildSessionItems(framed, 'learn', { sectionId: 'sa' });
    expect(shownOf(opener)).toMatchObject({ explains: true, asked: { question: 'To where it all leads.' } });
  });
});

describe('Learn, questions first', () => {
  it('drops the cards that give answers, and keeps what is asked and the worked material', () => {
    const items = buildSessionItems(mixedCourse, 'learn', { sectionId: 'sa', questionsFirst: true });
    expect(items.map((i) => i.id)).toEqual(['a_eg', 'a_gfx', 'a_card', 'a_def~recall', 'a_mcq']);
  });

  it('leaves out the slides card too: there is no reading to ask for', () => {
    const withRange = {
      ...mixedCourse,
      sections: mixedCourse.sections.map((s) => ({ ...s, source_range: 'slides 1–3' })),
    } as Course;
    expect(buildSessionItems(withRange, 'learn', { questionsFirst: true }).some((i) => i.type === 'slides')).toBe(false);
  });

  it('applies to the new material in Today as well', () => {
    const items = buildSessionItems(mixedCourse, 'today', { minutes: 60, questionsFirst: true });
    expect(items.some((i) => i.type === 'definition' || i.type === 'preview')).toBe(false);
    expect(items.some((i) => i.type === 'recall')).toBe(true);
  });
});

describe('set aside', () => {
  const aside = {
    ...mixedCourse,
    sections: mixedCourse.sections.map((s) => ({
      ...s,
      items: s.items.map((i) => (i.id === 'a_mcq' || i.id === 'a_def' ? { ...i, set_aside: { reason: 'not-needed', at: 1 } } : i)),
    })),
  } as Course;

  it('leaves every session but Browse', () => {
    for (const mode of ['learn', 'quiz', 'mixed', 'definitions', 'weakest'] as const) {
      const ids = buildSessionItems(aside, mode).map((i) => i.id);
      expect(ids).not.toContain('a_mcq');
      expect(ids).not.toContain('a_def');
      expect(ids).not.toContain('a_def~recall');
    }
    expect(buildSessionItems(aside, 'browse').map((i) => i.id)).toContain('a_mcq');
  });

  it('leaves every count', () => {
    const ids = aside.sections.flatMap((s) => scoredEntries(s.items).map((e) => e.id));
    expect(ids).not.toContain('a_mcq');
    expect(ids).not.toContain('a_def~recall');
    expect(ids).toContain('a_card');
  });
});

describe('buildSessionItems — an MCQ asked again typed', () => {
  const c = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [
      {
        id: 's',
        title: 'S',
        items: [
          { id: 'd', type: 'definition', term: 'Transpiration pull', definition: 'The upward pull on water created as it evaporates from the leaves.' },
          { id: 'g', type: 'definition', term: 'Gluconeogenesis', definition: 'Making new glucose in the liver from non-carbohydrate sources.' },
          { id: 'q1', type: 'mcq', question: 'Water evaporating from the leaves creates an upward pull on it. What is this called?', options: ['Transpiration pull', 'b', 'c', 'd'], correct_index: 0 },
          { id: 'q2', type: 'mcq', question: 'A liver cell runs glycolysis in reverse to make new glucose. What is this process?', options: ['Gluconeogenesis', 'b', 'c', 'd'], correct_index: 0 },
          { id: 'q3', type: 'mcq', question: 'Which process does glucagon switch on in the liver during a fast?', options: ['Gluconeogenesis', 'b', 'c', 'd'], correct_index: 0 },
        ],
      },
    ],
  } as unknown as Course;
  const progress = { q1: { got: 1, missed: 0, lastSeen: 1 }, q2: { got: 1, missed: 0, lastSeen: 1 }, q3: { got: 1, missed: 0, lastSeen: 1 } };

  it('stays multiple choice when typed it would be the definition again or would spell its answer', () => {
    const items = buildSessionItems(c, 'weakest', { progress });
    expect(items.find((i) => i.id === 'q1')?.type).toBe('mcq');
    expect(items.find((i) => i.id === 'q2')?.type).toBe('mcq');
    expect(items.find((i) => i.id === 'q3')?.type).toBe('recall');
  });
});

describe('buildSessionItems — Today never asks a reviewed card again as new', () => {
  const DAY = 86_400_000;
  const terms = ['Homeostasis', 'Feedback loop', 'Effector', 'Sensor', 'Negative feedback', 'Positive feedback'];
  const c = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [
      {
        id: 's',
        title: 'Regulation',
        items: [
          ...terms.map((t, k) => ({ id: `d${k}`, type: 'definition', term: t, definition: `meaning number ${k} of the thing` })),
          { id: 'q', type: 'mcq', question: 'What does Negative feedback do to a disturbance?', options: ['Opposes it', 'b', 'c', 'd'], correct_index: 0 },
        ],
      },
    ],
  } as unknown as Course;

  it('leaves answered cards to the review part, and serves only what is new', () => {
    const now = 40 * DAY;
    // Every typed term answered days ago (now due); the question never.
    const progress = Object.fromEntries(terms.map((_, k) => [`d${k}~recall`, { got: 1, missed: 0, lastSeen: now - 5 * DAY, stability: 1 }]));
    const items = buildSessionItems(c, 'today', { now, minutes: 30, progress });
    const learn = items.filter((i) => i._block !== 'review');
    expect(items.filter((i) => i._block === 'review').length).toBeGreaterThan(0);
    expect(learn.filter((i) => i.type === 'recall' || i.type === 'definition')).toEqual([]);
    expect(learn.map((i) => i.id)).toContain('q');
  });
});

describe('buildSessionItems — Today plans for the misses that come back', () => {
  const defsOnly = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [{ id: 's', title: 'S', items: Array.from({ length: 60 }, (_, k) => ({ id: `d${k}`, type: 'definition', term: `Term ${k}`, definition: `Meaning ${k} of a thing` })) }],
  } as unknown as Course;

  it('fits less new material when more first tries are missed', () => {
    const count = (again: number) => buildSessionItems(defsOnly, 'today', { minutes: 15, progress: {}, pace: { again } }).length;
    expect(count(0.6)).toBeLessThan(count(0));
  });
});

describe('buildSessionItems — problems', () => {
  const withProblems = {
    schema_version: '1.0',
    metadata: { title: 'P' },
    sections: [
      {
        id: 's1',
        title: 'One',
        items: [
          { id: 'q1', type: 'mcq', question: 'q', options: ['a', 'b'], correct_index: 0 },
          { id: 'p1', type: 'problem', question: 'What is 2 + 2?', answer: 4, steps: ['Add.'] },
          { id: 'ex', type: 'example', title: 'Adding', steps: ['Add.'] },
        ],
      },
      { id: 's2', title: 'Two', items: [{ id: 'p2', type: 'problem', question: 'Prove it.', steps: ['Show it.'] }] },
    ],
  } as unknown as Course;

  it('a problem set: every problem in the lecture’s order', () => {
    expect(buildSessionItems(withProblems, 'problems').map((i) => i.id)).toEqual(['p1', 'p2']);
  });

  it('is scored, and kept to with the Problems kind', () => {
    expect(scoredEntries(withProblems.sections.flatMap((s) => s.items)).map((e) => e.id)).toEqual(['q1', 'p1', 'p2']);
    const DAY = 86_400_000;
    const old = { got: 1, missed: 0, lastSeen: 0, stability: 1 };
    const due = buildSessionItems(withProblems, 'review', { kind: 'problems', progress: { q1: old, p1: old, p2: old }, now: 30 * DAY });
    expect(due.map((i) => i.id).sort()).toEqual(['p1', 'p2']);
  });
});

describe('buildSessionItems — a Practice sitting built by ticks', () => {
  const c = {
    schema_version: '1.0',
    metadata: { title: 'P' },
    sections: [
      {
        id: 's1',
        title: 'One',
        items: [
          { id: 'q1', type: 'mcq', question: 'q1?', options: ['a', 'b'], correct_index: 0 },
          { id: 'q2', type: 'mcq', question: 'q2?', options: ['a', 'b'], correct_index: 0 },
          { id: 'f1', type: 'flashcard', front: 'f', back: 'b' },
          { id: 'w1', type: 'flashcard', front: 'w', back: '(1) One. (2) Two.' },
          { id: 'd1', type: 'definition', term: 'Osmosis', definition: 'water crossing a membrane' },
        ],
      },
      { id: 's2', title: 'Two', items: [{ id: 'p1', type: 'problem', question: '2 + 2?', answer: 4, steps: ['Add.'] }] },
    ],
  } as unknown as Course;
  const DAY = 86_400_000;
  const now = 50 * DAY;
  const progress = {
    q1: { got: 1, missed: 0, lastSeen: now - 30 * DAY, stability: 2 }, // due
    q2: { got: 1, missed: 0, lastSeen: now - DAY, stability: 30 }, // strong
    f1: { got: 0, missed: 1, lastSeen: now - DAY / 24, stability: 1, lastGot: false }, // a mistake, not yet due
  };
  const all = new Set(['questions', 'flashcards', 'written', 'terms', 'problems'] as const);
  const build = (practice: Partial<NonNullable<Parameters<typeof buildSessionItems>[2]>['practice']>, missed = new Set(['f1'])) =>
    buildSessionItems(c, 'practice', {
      progress,
      now,
      missedIds: missed,
      practice: { kinds: all, which: new Set(['due', 'missed', 'new', 'strong'] as const), order: 'inorder', ...practice },
    }).map((i) => i.id);

  it('keeps each kind it is given, a written answer apart from flashcards, a term asked typed', () => {
    expect(build({}).sort()).toEqual(['q1', 'q2', 'f1', 'w1', 'd1~recall', 'p1'].sort());
    expect(build({ kinds: new Set(['written', 'terms']) }).sort()).toEqual(['w1', 'd1~recall'].sort());
  });

  it('in order is the order Learn teaches in, the same for every mode, not the order of the file', () => {
    // Recall before apply in a step, the card to write last, the next section after.
    expect(build({})).toEqual(['f1', 'd1~recall', 'q1', 'q2', 'w1', 'p1']);
  });

  it('keeps the cards ticked by how they are known, any of them', () => {
    expect(build({ which: new Set(['due']) })).toEqual(['q1']);
    expect(build({ which: new Set(['missed', 'strong']) }).sort()).toEqual(['f1', 'q2']);
    expect(build({ which: new Set(['new']) })).toEqual(['d1~recall', 'w1', 'p1']);
  });

  it('keeps only the sections ticked', () => {
    expect(build({ sectionIds: new Set(['s2']) })).toEqual(['p1']);
  });

  it('weakest first puts the most faded first; mixed holds the same cards', () => {
    const weakest = build({ order: 'weakest', which: new Set(['due', 'strong']) });
    expect(weakest).toEqual(['q1', 'q2']);
    expect(build({ order: 'mixed' }).sort()).toEqual(build({}).sort());
  });

  it('with a cap on new cards, puts every card met first, then that many new in the lecture’s order', () => {
    // Without it, weakest first puts the new cards (read as half held) before a strong card.
    expect(build({ order: 'weakest', newCap: 2 })).toEqual(['q1', 'f1', 'q2', 'w1', 'd1~recall']);
    expect(build({ order: 'weakest', newCap: 0 })).toEqual(['q1', 'f1', 'q2']);
    expect(build({ order: 'weakest' }).indexOf('w1')).toBeLessThan(build({ order: 'weakest' }).indexOf('q2'));
  });

  it('opens the deck with a choice of flashcards: only the flashcards it picked, in its order', () => {
    const deck = (practice: Partial<NonNullable<Parameters<typeof buildSessionItems>[2]>['practice']>) =>
      buildSessionItems(c, 'flashcards', {
        progress,
        now,
        missedIds: new Set(['f1']),
        practice: { kinds: new Set(['flashcards'] as const), which: new Set(['due', 'missed', 'new'] as const), order: 'weakest', ...practice },
      }).map((i) => i.id);
    // Only flashcards (a card to write out counts as a written answer, as on Practice), by how they are known.
    expect(deck({})).toEqual(['f1']);
    expect(deck({ which: new Set(['new']) })).toEqual([]);
    expect(deck({ which: new Set(['missed']) })).toEqual(['f1']);
    expect(deck({ newCap: 0 })).toEqual(['f1']);
    // Without a choice it is still every flashcard of the lecture.
    expect(buildSessionItems(c, 'flashcards', { progress, now }).map((i) => i.id).sort()).toEqual(['f1', 'w1']);
  });
});
