import { describe, it, expect } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import { ideaPlan } from './ideaPlan';
import { slideWording } from './slideWording';
import { analyseCourseHealth } from './courseHealth';

const mcq = (id: string, idea: string, extra: Partial<StudyItem> = {}): StudyItem =>
  ({
    id,
    type: 'mcq',
    idea,
    question: `Question ${id} about gills and water flow?`,
    options: ['alpha one', 'beta two', 'gamma three', 'delta four'],
    correct_index: 0,
    explanation: 'Because.',
    distractor_rationale: ['a', 'b', 'c', 'd'],
    source_excerpt: 'x',
    source_page: 'slide 3',
    difficulty: 'medium',
    ...extra,
  }) as StudyItem;
const card = (id: string, idea: string, front = `What does ${id} do?`): StudyItem =>
  ({ id, type: 'flashcard', idea, front, back: 'It does it.', source_excerpt: 'x', source_page: 'slide 2' }) as StudyItem;
const def = (id: string, idea: string, term: string): StudyItem =>
  ({ id, type: 'definition', idea, term, definition: 'The thing that happens when something else does.', source_excerpt: 'x', source_page: 'slide 1' }) as StudyItem;

function lecture(sections: Course['sections'], slides = 20): Course {
  return { schema_version: '1.0', metadata: { title: 'L', source_pages: { count: slides, unit: 'slide' } }, sections } as Course;
}

describe('the lecture against its own plan', () => {
  const planned = lecture([
    {
      id: 's1',
      title: 'Exchange',
      ideas: [
        { id: 'gradient', title: 'Gas moves down its partial pressure gradient', weight: 'key' },
        { id: 'history', title: 'Who first measured it', weight: 'scene' },
      ],
      items: [def('d1', 'gradient', 'partial pressure'), card('f1', 'gradient'), mcq('m1', 'gradient'), mcq('m2', 'history')],
    },
    {
      id: 's2',
      title: 'Gills',
      ideas: [
        { id: 'counter-current', title: 'Water and blood flow opposite ways', weight: 'key', builds_on: ['gradient', 'ram-ventilation'] },
        { id: 'ram-ventilation', title: 'Swimming forces water over the gills', weight: 'supporting' },
      ],
      items: [
        mcq('m3', 'counter-current', { difficulty: 'hard', source_page: 'slides 4, 12' }),
        mcq('m4', 'counter-current', { difficulty: 'hard', source_page: 'slide 5' }),
        mcq('m6', 'counter-current', {
          difficulty: 'hard',
          source_page: 'slide 6',
          source_excerpt: 'Blood leaving the lamella meets the freshest water … Model A predicts equal saturation at both ends of the lamella',
        }),
        mcq('m5', 'gradient'),
        card('f2', 'nowhere'),
        card('f3', 'ram-ventilation'),
      ],
    },
  ]);
  const r = ideaPlan(planned);

  it('finds a card filed away from its idea, and one whose idea is not in the plan', () => {
    expect(r.planned).toBe(true);
    expect(r.misfiled).toEqual([{ item: 'm5', idea: 'gradient' }]);
    expect(r.unplanned).toEqual(['f2']);
  });

  it('finds an idea that leans on a later one', () => {
    expect(r.leansAhead).toEqual([{ idea: 'counter-current', on: 'ram-ventilation' }]);
  });

  it('finds a key idea asked from too few sides, and a scene-setting idea that is asked', () => {
    // gradient: a definition, a flashcard and two MCQs (one filed elsewhere): enough.
    // counter-current: three MCQs, all of one kind.
    expect(r.thinKey.map((k) => k.idea)).toEqual(['counter-current']);
    expect(r.sceneAsked).toEqual(['history']);
  });

  it('holds a hard question to two places: two slides, or two passages quoted from one', () => {
    expect(r.hardOnePlace).toEqual(['m4']);
  });

  it('reports them in the lecture check, in plain words', () => {
    const ids = analyseCourseHealth(planned).findings.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['thin-key-ideas', 'hard-one-place', 'asks-ahead', 'plan-order', 'unplanned-cards', 'scene-asked']));
  });

  it('asks nothing of a lecture with no plan but the check any file can take', () => {
    const old = lecture([
      {
        id: 's1',
        title: 'One',
        // Other cards, so the term is not the lecture's whole subject (over 15% of cards).
        items: [
          mcq('m1', '', { idea: undefined, question: 'Which structure uses countercurrent exchange to take up oxygen?', difficulty: 'hard' }),
          ...['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => card(`f${x}`, '', `Card ${x} on breathing rate?`)),
        ],
      },
      { id: 's2', title: 'Two', items: [def('d1', '', 'countercurrent exchange')] },
    ]);
    const o = ideaPlan(old);
    expect(o.planned).toBe(false);
    expect(o.unplanned).toEqual([]);
    expect(o.hardOnePlace).toEqual([]);
    expect(o.termAhead).toMatchObject([{ item: 'm1', term: 'countercurrent exchange', section: 1, taught: 2 }]);
  });

  it('does not count a term the lecture already defined earlier, or a short alias matching an everyday word', () => {
    const c = lecture([
      { id: 's1', title: 'One', items: [def('d0', '', 'osmosis'), card('f1', '', 'How does cortex map the hand, and what drives osmosis?')] },
      { id: 's2', title: 'Two', items: [{ ...def('d1', '', 'mean arterial pressure (MAP)'), also_known_as: ['MAP'] } as StudyItem, def('d2', '', 'osmosis')] },
    ]);
    expect(ideaPlan(c).termAhead).toEqual([]);
  });

  it('does not hold a lecture of one kind of question to two kinds', () => {
    // Three multiple-choice questions on counter-current: enough when only one kind is made.
    expect(ideaPlan(planned, false).thinKey).toEqual([]);
    const twoCards = lecture([
      { id: 's1', title: 'One', ideas: [{ id: 'a', title: 'A', weight: 'key' }], items: [card('f1', 'a'), card('f2', 'a'), card('f3', 'a')] },
    ]);
    expect(ideaPlan(twoCards, false).thinKey).toEqual([]);
    expect(ideaPlan(twoCards, true).thinKey.map((k) => k.idea)).toEqual(['a']);
  });
});

describe('wording that points the student to the wrong place', () => {
  it('finds page numbers in a slide lecture, left and right, and a figure "above" where none is shown', () => {
    const c = lecture([
      {
        id: 's1',
        title: 'One',
        items: [
          card('f1', '', 'What does the graph on page 4 show?'),
          card('f2', '', 'In the left graph, which curve rises first?'),
          { id: 'p1', type: 'problem', question: 'Using the figure above, find the rate.', answer: '4', steps: ['a'], source_excerpt: 'x', source_page: 'slide 3' } as StudyItem,
          card('f4', '', 'What happens on the left side of the heart?'),
        ],
      },
    ]);
    const w = slideWording(c);
    expect(w.pageNumbers).toEqual(['f1']);
    expect(w.leftRight).toEqual(['f2']);
    expect(w.figureAbove).toEqual(['p1']);
  });

  it('lets a textbook lecture cite its pages, and never reads the quoted slide', () => {
    const book = { schema_version: '1.0', metadata: { title: 'B' }, sections: [{ id: 's', title: 'S', items: [{ ...card('f1', '', 'What does page 4 say?'), source_page: 'page 4', source_excerpt: 'the left graph' }] }] } as Course;
    const w = slideWording(book);
    expect(w.pageNumbers).toEqual([]);
    expect(w.leftRight).toEqual([]);
  });
});

describe('key ideas, counted against the sections and the reading', () => {
  const explain = (id: string, idea: string): StudyItem =>
    ({ id, type: 'explain', idea, title: 'Why', text: 'Because.', source_excerpt: 'x', source_page: 'slide 1' }) as StudyItem;
  const section = (n: number, keys: number): Course['sections'][number] => ({
    id: `s${n}`,
    title: `S${n}`,
    ideas: Array.from({ length: keys }, (_, k) => ({ id: `k${n}-${k}`, title: `Key ${n}.${k}`, weight: 'key' as const })),
    items: Array.from({ length: keys }, (_, k) => card(`f${n}-${k}`, `k${n}-${k}`)),
  });

  it('finds a key idea with nothing to read before its questions', () => {
    const c = lecture([{ ...section(1, 2), items: [...section(1, 2).items, explain('e1', 'k1-0')] }]);
    expect(ideaPlan(c).unread.map((u) => u.idea)).toEqual(['k1-1']);
    expect(analyseCourseHealth(c).findings.map((f) => f.id)).toContain('key-unread');
  });

  it('holds key ideas to about one a section', () => {
    const ok = lecture([1, 2, 3, 4].map((n) => section(n, 1)));
    const many = lecture([1, 2, 3, 4].map((n) => section(n, 3)));
    expect(analyseCourseHealth(ok).findings.map((f) => f.id)).not.toContain('too-many-key');
    expect(analyseCourseHealth(many).findings.map((f) => f.id)).toContain('too-many-key');
  });

  it('holds a flashcard to one fact, even when its answer links the two', () => {
    const c = lecture([
      {
        id: 's1',
        title: 'One',
        items: [
          card('f1', '', 'Why do large animals need respiratory pigments, and how much more oxygen do they carry?'),
          card('f2', '', 'What does surfactant do, and why?'),
        ],
      },
    ]);
    const two = analyseCourseHealth(c).findings.find((f) => f.id === 'two-questions');
    expect(two?.items).toEqual(['f1']);
  });
});
