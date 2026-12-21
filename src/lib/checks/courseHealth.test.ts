import { describe, it, expect } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import { analyseCourseHealth } from './courseHealth';

const mcq = (id: string, question: string, extra: Record<string, unknown> = {}): StudyItem =>
  ({
    id,
    type: 'mcq',
    question,
    options: ['a', 'b', 'c', 'd'],
    correct_index: 0,
    explanation: 'because',
    distractor_rationale: ['', 'x', 'y', 'z'],
    ...extra,
  }) as StudyItem;

const def = (id: string, term: string): StudyItem =>
  ({ id, type: 'definition', term, definition: 'd' }) as StudyItem;

function course(items: StudyItem[], metadata: Record<string, unknown> = {}): Course {
  return {
    schema_version: '1.0',
    metadata: { title: 'T', ...metadata },
    sections: [{ id: 's1', title: 'S', items }],
  } as Course;
}

const find = (h: ReturnType<typeof analyseCourseHealth>, id: string) =>
  h.findings.find((f) => f.id === id);

describe('analyseCourseHealth — structural problems', () => {
  it('flags duplicate item ids as a problem', () => {
    const h = analyseCourseHealth(course([mcq('q1', 'A?'), mcq('q1', 'B?')]));
    expect(find(h, 'duplicate-ids')).toMatchObject({ severity: 'problem' });
    expect(find(h, 'duplicate-ids')?.items).toEqual(['q1']);
  });

  it('flags an out-of-range correct_index as a problem', () => {
    const h = analyseCourseHealth(course([mcq('q1', 'A?', { correct_index: 9 })]));
    expect(find(h, 'correct-index-out-of-range')).toMatchObject({ severity: 'problem' });
  });

  it('flags a misaligned rationale array as a problem', () => {
    // 3 rationales for 4 options shows the wrong reason under the wrong option.
    const h = analyseCourseHealth(course([mcq('q1', 'A?', { distractor_rationale: ['', 'x', 'y'] })]));
    expect(find(h, 'rationale-misaligned')).toMatchObject({ severity: 'problem' });
  });

  it('flags filler options and missing explanations as warnings', () => {
    const h = analyseCourseHealth(
      course([mcq('q1', 'A?', { options: ['a', 'b', 'c', 'All of the above'], explanation: '' })]),
    );
    expect(find(h, 'filler-options')).toMatchObject({ severity: 'warning' });
    expect(find(h, 'no-explanation')).toMatchObject({ severity: 'warning' });
  });

  it('flags two items of one type asking the same thing', () => {
    const h = analyseCourseHealth(course([mcq('q1', 'What is ATP?'), mcq('q2', 'what  IS atp?!')]));
    expect(find(h, 'duplicate-prompts')?.items).toEqual(['q2']);
  });

  it('does not treat the same prompt in different types as a duplicate', () => {
    const h = analyseCourseHealth(
      course([mcq('q1', 'ATP'), { id: 'f1', type: 'flashcard', front: 'ATP', back: 'x' } as StudyItem]),
    );
    expect(find(h, 'duplicate-prompts')).toBeUndefined();
  });

  it('flags a question that does not have four options', () => {
    const h = analyseCourseHealth(course([mcq('q1', 'A?', { options: ['a', 'b'] })]));
    expect(find(h, 'option-count')).toMatchObject({ severity: 'warning', items: ['q1'] });
  });

  it('does not flag the contract\u2019s four or five options', () => {
    expect(find(analyseCourseHealth(course([mcq('q1', 'A?')])), 'option-count')).toBeUndefined();
    const five = mcq('q2', 'B?', { options: ['a', 'b', 'c', 'd', 'e'], distractor_rationale: ['', 'x', 'y', 'z', 'w'] });
    expect(find(analyseCourseHealth(course([five])), 'option-count')).toBeUndefined();
  });

  it('flags six options, and says four or five', () => {
    const six = mcq('q1', 'A?', { options: ['a', 'b', 'c', 'd', 'e', 'f'], distractor_rationale: ['', 'x', 'y', 'z', 'w', 'v'] });
    expect(find(analyseCourseHealth(course([six])), 'option-count')?.message).toContain('something other than four or five options');
  });

  it('lets "None of the other options" and "All of the other options" stand, but not "of the above" or letter pointers', () => {
    const f = (last: string) => find(analyseCourseHealth(course([mcq('q1', 'A?', { options: ['a', 'b', 'c', last] })])), 'filler-options');
    expect(f('None of the other options')).toBeUndefined();
    expect(f('all of the other options.')).toBeUndefined();
    expect(f('None of the above')).toBeDefined();
    expect(f('A and C')).toBeDefined();
    expect(f('C & D')).toBeDefined();
    expect(f('Both A and B')).toBeDefined();
    expect(f('Aldosterone and cortisol')).toBeUndefined();
    expect(f('A and C')?.message).toContain('or a letter combination as an option');
  });

  it('flags a stale total_items claim', () => {
    const h = analyseCourseHealth(course([mcq('q1', 'A?')], { total_items: 99 }));
    expect(find(h, 'stale-total')?.message).toContain('99');
  });

  it('flags a diagram carrying script', () => {
    const h = analyseCourseHealth(
      course([{ id: 'g1', type: 'graphic', title: 'G', svg: '<svg onload="x()"></svg>' } as StudyItem]),
    );
    expect(find(h, 'unsafe-svg')).toMatchObject({ severity: 'warning' });
  });

  it('flags a described diagram the app cannot draw, and passes one it can', () => {
    const bad = analyseCourseHealth(
      course([{ id: 'g1', type: 'graphic', title: 'G', diagram: { kind: 'flow', parts: [{ id: 'a', label: 'A' }] } } as StudyItem]),
    );
    expect(find(bad, 'diagram-undrawable')).toMatchObject({ severity: 'warning', items: ['g1'] });
    const good = analyseCourseHealth(
      course([{ id: 'g1', type: 'graphic', title: 'G', diagram: { kind: 'flow', parts: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] } } as StudyItem]),
    );
    expect(find(good, 'diagram-undrawable')).toBeUndefined();
  });

  it("flags a graph whose caption measures peak to peak on a plot that shows one peak", () => {
    // A made-up buoy: one peak at hour 3.7, a cycle every 4.2 hours, the plot ending at 6.5.
    const points: [number, number][] = [];
    for (let t = 0; t <= 6.5; t += 0.25) points.push([t, 50 * Math.cos((2 * Math.PI * (t - 3.7)) / 4.2)]);
    const graph = (caption: string) =>
      ({ id: 'g1', type: 'graphic', title: 'Buoy height', caption, diagram: { kind: 'process', time: { from: 0, to: 6.5, unit: 'hours' }, traces: [{ id: 'h', label: 'Height', unit: 'cm', min: -60, max: 60, points }] } }) as StudyItem;
    const bad = analyseCourseHealth(course([graph('From one peak (near hour 3.7) to where the next would be is about 4 hours.')]));
    expect(find(bad, 'graph-words-mismatch')).toMatchObject({ severity: 'warning', items: ['g1'] });
    expect(find(bad, 'graph-words-mismatch')!.message).toContain('trough to trough');
    const good = analyseCourseHealth(course([graph('From one trough to the next is about 4 hours.')]));
    expect(find(good, 'graph-words-mismatch')).toBeUndefined();
  });

  it('flags a figure marked to know that nothing asks about, and passes it once a question uses it', () => {
    const chain = { kind: 'flow', parts: ['Root', 'Stem', 'Leaf', 'Bud'].map((label) => ({ id: label.toLowerCase(), label })), links: [{ from: 'root', to: 'stem' }, { from: 'stem', to: 'leaf' }, { from: 'leaf', to: 'bud' }] };
    const g = { id: 'g1', type: 'graphic', title: 'Made-up chain', purpose: 'know', diagram: chain } as unknown as StudyItem;
    expect(find(analyseCourseHealth(course([g, mcq('q1', 'A?')])), 'figure-unasked')).toMatchObject({ severity: 'warning', items: ['g1'] });
    expect(find(analyseCourseHealth(course([g, mcq('q1', 'A?', { on_figure: 'g1' })])), 'figure-unasked')).toBeUndefined();
    const picture = { ...g, purpose: 'picture' } as unknown as StudyItem;
    expect(find(analyseCourseHealth(course([picture, mcq('q1', 'A?')])), 'figure-unasked')).toBeUndefined();
  });

  it('counts a question from the same slide for a figure left on its slide, never for one the app draws', () => {
    const chain = { kind: 'flow', parts: ['Root', 'Stem', 'Leaf', 'Bud'].map((label) => ({ id: label.toLowerCase(), label })), links: [{ from: 'root', to: 'stem' }, { from: 'stem', to: 'leaf' }, { from: 'leaf', to: 'bud' }] };
    const pointer = { id: 'g1', type: 'graphic', title: 'Made-up kiln', purpose: 'know', where: 'the kiln', source_page: 'Part 1, slide 6' } as unknown as StudyItem;
    const flagged = (g: StudyItem, page?: string) => !!find(analyseCourseHealth(course([g, mcq('q1', 'A?', { source_page: page })])), 'figure-unasked');
    expect(flagged(pointer, 'Part 1, slides 5–6')).toBe(false);
    expect(flagged(pointer, 'Part 2, slide 6')).toBe(true);
    expect(flagged(pointer, 'Part 1, slide 7')).toBe(true);
    expect(flagged(pointer)).toBe(true);
    expect(flagged({ ...pointer, diagram: chain } as unknown as StudyItem, 'Part 1, slide 6')).toBe(true);
    // Another file's slide 6, or page 6, is not this one's.
    const at = (source_page: string) => ({ ...pointer, source_page }) as unknown as StudyItem;
    expect(flagged(at('Set 19 notes, slide 6'), 'Set 20 notes, slide 6')).toBe(true);
    expect(flagged(at('Set 19 notes, slide 6'), 'Set 19 notes, slides 5–6')).toBe(false);
    expect(flagged(at('Part A, slide 6'), 'Part B, slide 6')).toBe(true);
    expect(flagged(at('slide 6'), 'page 6')).toBe(true);
    // The slide named only in `where`, and a question the student set aside.
    expect(flagged({ ...pointer, source_page: undefined, where: 'slide 6, the kiln' } as unknown as StudyItem, 'slide 6')).toBe(false);
    const aside = mcq('q1', 'A?', { source_page: 'Part 1, slide 6', set_aside: { reason: 'wrong', at: 1 } });
    expect(find(analyseCourseHealth(course([pointer, aside])), 'figure-unasked')).toBeDefined();
    // The other finding about figures agrees.
    expect(find(analyseCourseHealth(course([pointer, mcq('q1', 'A?', { source_page: 'Part 1, slide 6' })])), 'untested-figures')).toBeUndefined();
    expect(find(analyseCourseHealth(course([pointer, mcq('q1', 'A?')])), 'untested-figures')).toBeDefined();
  });

  it('reports a clean course as clean', () => {
    const h = analyseCourseHealth(course([mcq('q1', 'A?'), mcq('q2', 'B?')]));
    expect(h.findings).toHaveLength(0);
    expect(h.problems).toBe(0);
  });
});

describe('analyseCourseHealth — coverage against the declared inventory', () => {
  const withInventory = (items: StudyItem[], terms: string[]) =>
    course(items, { inventory: { terms } });

  it('holds the generator to the term list it declared', () => {
    const h = analyseCourseHealth(
      withInventory([def('d1', 'Michaelis constant'), mcq('q1', 'What is the Michaelis constant?')], [
        'Michaelis constant',
        'turnover number',
        'catalytic efficiency',
      ]),
    );
    expect(h.declaredTermCoverage).toMatchObject({ covered: 1, total: 3 });
    expect(h.declaredTermCoverage?.missing).toEqual(['turnover number', 'catalytic efficiency']);
    expect(find(h, 'declared-terms-missing')).toMatchObject({ severity: 'warning' });
  });

  it('does not count a term the notes only mention as missing', () => {
    const h = analyseCourseHealth(
      course([def('d1', 'Michaelis constant')], { inventory: { terms: ['Michaelis constant', 'Purkinje neuron'], mentioned: ['Purkinje neuron'] } }),
    );
    expect(h.declaredTermCoverage).toMatchObject({ covered: 1, total: 1 });
    expect(find(h, 'declared-terms-missing')).toBeUndefined();
  });

  it('names the figures the generator could not read, so the student checks them', () => {
    const h = analyseCourseHealth(course([def('d1', 'Axon')], { inventory: { unclear_figures: ['slide 12: small labels on the vertebra'] } }));
    expect(find(h, 'unclear-figures')?.message).toMatch(/one figure.*slide 12: small labels on the vertebra/);
    expect(find(analyseCourseHealth(course([def('d1', 'Axon')])), 'unclear-figures')).toBeUndefined();
  });

  it('matches a declared term against a longer definition title', () => {
    const h = analyseCourseHealth(withInventory([def('d1', 'Km (Michaelis constant)')], ['Km']));
    expect(h.declaredTermCoverage).toMatchObject({ covered: 1, total: 1 });
  });

  it('matches a declared singular against a plural definition title', () => {
    // Real case: generator declared "isozyme", titled the definition "Isozymes".
    const h = analyseCourseHealth(withInventory([def('d1', 'Isozymes')], ['isozyme']));
    expect(h.declaredTermCoverage?.missing).toEqual([]);
  });

  it('matches through a parenthetical inserted into the definition title', () => {
    // Real case: declared "concerted model", titled "Concerted (MWC) model".
    const h = analyseCourseHealth(withInventory([def('d1', 'Concerted (MWC) model')], ['concerted model']));
    expect(h.declaredTermCoverage?.missing).toEqual([]);
  });

  it('folds subscripts so a term is not reduced to one letter', () => {
    const h = analyseCourseHealth(withInventory([def('d1', 'v\u2080 (initial velocity)')], ['v\u2080']));
    expect(h.declaredTermCoverage?.missing).toEqual([]);
  });

  it('folds accents so a transliterated term still matches', () => {
    // Real case: the transcript said "Némethy", the generator wrote
    // "Nemethy". Stripping the accent instead of folding it split the word
    // into two tokens and reported a covered term as missing.
    const h = analyseCourseHealth(
      withInventory([def('d1', 'Koshland-Nemethy-Filmer')], ['Koshland–Némethy–Filmer']),
    );
    expect(h.declaredTermCoverage?.missing).toEqual([]);
  });

  it('does not count a substring collision as coverage', () => {
    // "Ki" must not be satisfied by a definition of "kinase" — a false pass
    // here would report coverage the course does not have.
    const h = analyseCourseHealth(withInventory([def('d1', 'kinase')], ['Ki']));
    expect(h.declaredTermCoverage?.missing).toEqual(['Ki']);
  });

  it('reports no coverage figure when the generator declared nothing', () => {
    const h = analyseCourseHealth(course([mcq('q1', 'A?')]));
    expect(h.declaredTermCoverage).toBeNull();
    expect(find(h, 'declared-terms-missing')).toBeUndefined();
  });

  it('flags terms that are defined but never tested', () => {
    const h = analyseCourseHealth(course([def('d1', 'osmosis'), def('d2', 'tonicity'), mcq('q1', 'Define osmosis?')]));
    const f = find(h, 'untested-terms');
    expect(f?.message).toContain('tonicity');
    expect(f?.message).not.toContain('osmosis,');
  });

  it('flags a course where almost nothing can be scored', () => {
    const h = analyseCourseHealth(course([def('d1', 'a'), def('d2', 'b'), def('d3', 'c'), mcq('q1', 'Q?')]));
    expect(find(h, 'low-gradable')?.message).toContain('25%');
  });
});

describe('analyseCourseHealth — what a sitting would ask', () => {
  it('lists a definition that spells out its own term', () => {
    const giveaway = { id: 'd1', type: 'definition', term: 'Guard cell', definition: 'The cell that guards a stoma.' } as StudyItem;
    const fine = { id: 'd2', type: 'definition', term: 'Stoma', definition: 'A pore in the leaf surface through which gases pass.' } as StudyItem;
    expect(find(analyseCourseHealth(course([giveaway, fine])), 'gives-away')?.items).toEqual(['d1']);
  });

  it('lists the second of two cards on one fact, not the first', () => {
    const h = analyseCourseHealth(
      course([
        { id: 'f1', type: 'flashcard', front: 'What range do typical Km values fall in?', back: 'Between 10⁻⁶ and 10⁻¹ M.' } as StudyItem,
        mcq('q1', 'Typical Km values for enzymes fall in which range?', { options: ['10⁻⁶ to 10⁻¹ M', 'b', 'c', 'd'] }),
      ]),
    );
    expect(find(h, 'same-fact')?.items).toEqual(['q1']);
  });

  it('leaves written cards out of the same-fact check, on both sides', () => {
    const written = (id: string, front: string) =>
      ({ id, type: 'flashcard', front, back: '(1) Km rises. (2) Vmax is unchanged.' }) as StudyItem;
    const h = analyseCourseHealth(
      course([
        written('w1', 'What does a competitive inhibitor do to apparent Km and Vmax?'),
        written('w2', 'What does a competitive inhibitor do to apparent Km and Vmax?'),
        mcq('q1', 'What does a competitive inhibitor do to apparent Km and Vmax?', { options: ['(1) Km rises. (2) Vmax is unchanged.', 'b', 'c', 'd'] }),
      ]),
    );
    expect(find(h, 'same-fact')).toBeUndefined();
  });

  it('leaves a contrast alone', () => {
    const h = analyseCourseHealth(
      course([
        { id: 'f1', type: 'flashcard', front: 'What does a competitive inhibitor do to apparent Km and apparent Vmax?', back: 'Apparent Km increases; Vmax is unchanged.' } as StudyItem,
        { id: 'f2', type: 'flashcard', front: 'What does a mixed inhibitor do to apparent Km and apparent Vmax?', back: 'Apparent Km may increase or decrease; apparent Vmax decreases.' } as StudyItem,
      ]),
    );
    expect(find(h, 'same-fact')).toBeUndefined();
  });
});

describe('analyseCourseHealth — key terms asked one way', () => {
  it('lists a term from a section title with only one card on it', () => {
    const c = {
      schema_version: '1.0',
      metadata: { title: 'T' },
      sections: [
        {
          id: 's1',
          title: 'Osmosis',
          items: [
            { id: 'd1', type: 'definition', term: 'Osmosis', definition: 'Water moving down its gradient across a membrane.' },
            { id: 'f1', type: 'flashcard', front: 'What drives osmosis?', back: 'A difference in solute concentration.' },
          ],
        },
      ],
    } as Course;
    expect(find(analyseCourseHealth(c), 'thin-key-terms')?.message).toMatch(/Osmosis/);
  });
});

describe('analyseCourseHealth — thin key terms, by any of their names and only where asked', () => {
  const lecture = (items: StudyItem[]) =>
    ({ schema_version: '1.0', metadata: { title: 'T' }, sections: [{ id: 's1', title: 'The rate equation and Km', items }] }) as Course;
  const defKm = { id: 'd1', type: 'definition', term: 'Michaelis constant (Km)', definition: 'The substrate concentration at half the maximum rate.' } as StudyItem;
  const ask = (id: string, question: string, answer: string) =>
    ({ id, type: 'mcq', question, options: [answer, 'b', 'c', 'd'], correct_index: 0, explanation: 'Km appears here too.', distractor_rationale: ['', 'x', 'y', 'z'] }) as StudyItem;

  it('counts a term named in its section title by its short name', () => {
    const c = lecture([defKm, ask('q1', 'What does a low Km tell you about an enzyme?', 'It is half saturated at a low concentration')]);
    expect(find(analyseCourseHealth(c), 'thin-key-terms')?.message).toMatch(/Michaelis constant \(Km\)/);
  });

  it('does not count a question that only mentions the term in an option or explanation', () => {
    const c = lecture([
      defKm,
      ask('q1', 'What does a low Km tell you about an enzyme?', 'It is half saturated at a low concentration'),
      { ...ask('q2', 'Which plot gives a straight line?', 'Lineweaver–Burk'), options: ['Lineweaver–Burk', 'Km against Vmax', 'c', 'd'] } as StudyItem,
    ]);
    expect(find(analyseCourseHealth(c), 'thin-key-terms')?.message).toMatch(/Michaelis constant/);
    const twice = lecture([defKm, ask('q1', 'What does a low Km tell you?', 'High affinity'), ask('q2', 'Two enzymes differ only in Km. Which is faster at low substrate?', 'The one with the lower Km')]);
    expect(find(analyseCourseHealth(twice), 'thin-key-terms')).toBeUndefined();
  });
});

describe('analyseCourseHealth — an MCQ that asks a term back from its definition', () => {
  it('is listed; one on what the definition leaves out is not', () => {
    const items = [
      { id: 'd1', type: 'definition', term: 'Transpiration pull', definition: 'The upward pull on water created as it evaporates from the leaves.' },
      mcq('q1', 'Water evaporating from the leaves creates an upward pull on it. What is this called?', { options: ['Transpiration pull', 'Root pressure', 'Capillarity', 'Guttation'] }),
      mcq('q2', 'Why does transpiration pull fail in a plant whose xylem has an air bubble?', { options: ['The water column breaks', 'b', 'c', 'd'] }),
    ] as StudyItem[];
    expect(find(analyseCourseHealth(course(items)), 'mcq-restates-definition')?.items).toEqual(['q1']);
  });
});

describe('analyseCourseHealth: wrong options with no reason', () => {
  it('lists questions with a wrong option that has no reason, or no reasons at all', () => {
    const h = analyseCourseHealth(
      course([mcq('ok', 'A?'), mcq('gap', 'B?', { distractor_rationale: ['', 'x', ' ', 'z'] }), mcq('none', 'C?', { distractor_rationale: undefined })]),
    );
    expect(find(h, 'rationale-missing')).toMatchObject({ severity: 'warning', items: ['gap', 'none'] });
  });

  it('leaves a misaligned array to its own finding', () => {
    const h = analyseCourseHealth(course([mcq('q', 'A?', { distractor_rationale: ['', 'x'] })]));
    expect(find(h, 'rationale-missing')).toBeUndefined();
  });
});

describe('analyseCourseHealth: questions to write out', () => {
  const written = (id: string, back: string): StudyItem => ({ id, type: 'flashcard', front: `${id}?`, back, tags: ['short-answer'] }) as StudyItem;

  it('flags a list of bare words asked as a written answer, not one that explains', () => {
    const h = analyseCourseHealth(
      course([
        written('list', '(1) Iron. (2) Zinc. (3) Iodine.'),
        written('ok', '(1) Iron carries oxygen in haemoglobin, so too little means tiredness. (2) Zinc is needed by many enzymes, so wounds heal slowly without it.'),
      ]),
    );
    expect(find(h, 'written-list')).toMatchObject({ severity: 'warning', items: ['list'] });
  });

  it('flags a section with more than two, naming the ones past two', () => {
    const long = (id: string) => written(id, `(1) ${id} happens because one thing leads to another. (2) And then it finishes for a stated reason.`);
    const h = analyseCourseHealth(course([long('a'), long('b'), long('c'), long('d')]));
    expect(find(h, 'written-many')?.items).toEqual(['c', 'd']);
    expect(find(analyseCourseHealth(course([long('a'), long('b')])), 'written-many')).toBeUndefined();
  });

  it("leaves a study's write-up out of the count: one per taught study is the exam's own format", () => {
    const long = (id: string) => written(id, `(1) ${id} happens because one thing leads to another. (2) And then it finishes for a stated reason.`);
    const study = (id: string) => ({ ...long(id), tags: [`study:${id} (2001)`] });
    expect(find(analyseCourseHealth(course([long('a'), study('b'), study('c'), study('d')])), 'written-many')).toBeUndefined();
  });
});

describe('analyseCourseHealth — a question that asks two things', () => {
  // The owner's nutrition card, 2026-10-26: the key was right, the question was two.
  const probiotics = mcq('pro', 'Someone takes probiotics for a month, then stops. What happens, and how else could they support healthy gut bacteria?', {
    options: [
      'The probiotics stay for life, so no further intake of anything is ever needed',
      'The probiotics wash out quickly; consuming prebiotics can promote healthy bacteria',
      'The probiotics wash out slowly over years, and the risks of stopping are high',
      'The probiotics stay about a year; taking antacids then helps bacteria grow',
    ],
    correct_index: 1,
    distractor_rationale: ['They wash out of the system quite quickly', '', 'They wash out quickly, and their risks are considered negligible', 'Antacids are not described as promoting gut bacteria'],
  });

  it('flags two questions joined in one stem, and a reason that only cites the notes', () => {
    const h = analyseCourseHealth(course([probiotics]));
    expect(find(h, 'two-questions')?.items).toEqual(['pro']);
    expect(find(h, 'rationale-cites-source')?.items).toEqual(['pro']);
  });

  it('leaves integrated and comparison questions alone (the owner, 2026-12-14)', () => {
    const h = analyseCourseHealth(
      course([
        mcq('follows', "Animal B's cells sit three times farther from its respiratory surface. How long does oxygen take to reach them, and what does B need as a result?", {
          options: ['Nine times as long, so B must add bulk flow', 'Three times as long, so B must add bulk flow', 'Nine times as long, so B needs a thicker surface', 'One third as long'],
          correct_index: 0,
        }),
        mcq('compare', 'Which chemical is the main signal setting breathing rate in a trout, and which in a dog?', {
          options: ['Oxygen in the trout; carbon dioxide in the dog', 'Carbon dioxide in the trout; oxygen in the dog', 'Oxygen in both', 'Carbon dioxide in both'],
          correct_index: 0,
        }),
        mcq('colon', 'A TEM image shows long sarcomeres and many mitochondria. Which fibre type is it, and what does that predict about its function?', {
          options: ['Tonic: sustained, fatigue-resistant contractions', 'Phasic: fast twitches', 'Tonic: fast twitches', 'Phasic: sustained'],
          correct_index: 0,
        }),
      ]),
    );
    expect(find(h, 'two-questions')).toBeUndefined();
  });

  it('leaves one question with a clause, and reasons about the subject, alone', () => {
    const h = analyseCourseHealth(
      course([
        mcq('one', 'When insulin is low and glucagon rises, what does the liver do?'),
        mcq('why', 'Which regulatory mechanism is the slowest, and why?', {
          distractor_rationale: ['', 'Cooperativity changes the shape of the response to [S]; kcat is a separate parameter the slide does not link to it.', 'y', 'z'],
        }),
        mcq('two', 'Which statement about fibre is correct?', { distractor_rationale: ['', 'Fibre is not digested by human enzymes', 'It slows absorption, not speeds it', 'z'] }),
      ]),
    );
    expect(find(h, 'two-questions')).toBeUndefined();
    expect(find(h, 'rationale-cites-source')).toBeUndefined();
  });
});

describe('analyseCourseHealth — problems', () => {
  const problem = (id: string, answer: number, steps: string[]): StudyItem => ({ id, type: 'problem', question: 'Q?', answer, steps }) as StudyItem;

  it('flags a problem whose answer its steps never reach, for Fix', () => {
    const h = analyseCourseHealth(course([problem('ok', 6, ['F = 2 × 3 = 6 N']), problem('bad', 7, ['F = 2 × 3 = 6 N'])]));
    expect(find(h, 'problem-answer-mismatch')).toMatchObject({ severity: 'warning', items: ['bad'] });
  });

  it('counts problems as questions, so a lecture of problems is not called thin', () => {
    const h = analyseCourseHealth(course([problem('a', 6, ['= 6']), problem('b', 4, ['= 4']), problem('c', 2, ['= 2'])]));
    expect(find(h, 'low-gradable')).toBeUndefined();
  });
});

describe('analyseCourseHealth — select all that apply', () => {
  const multi = (id: string, correct: number[], extra: Record<string, unknown> = {}): StudyItem =>
    ({
      id,
      type: 'multi',
      question: `Which are true of ${id}?`,
      options: ['a', 'b', 'c', 'd'],
      correct,
      option_rationale: ['w', 'x', 'y', 'z'],
      explanation: 'because',
      ...extra,
    }) as StudyItem;

  it('flags a key that marks nothing true or names a statement that is not there, as a problem', () => {
    const h = analyseCourseHealth(course([multi('ok', [0, 1]), multi('empty', []), multi('outside', [1, 4])]));
    expect(find(h, 'multi-key-broken')).toMatchObject({ severity: 'problem', items: ['empty', 'outside'] });
  });

  it('flags one whose every statement is true: ticking them all is always right', () => {
    const h = analyseCourseHealth(course([multi('ok', [0, 1]), multi('all', [0, 1, 2, 3])]));
    expect(find(h, 'multi-all-true')).toMatchObject({ severity: 'warning', items: ['all'] });
    expect(find(h, 'multi-key-broken')).toBeUndefined();
  });

  it('flags one with no reason for each statement, unless it is set aside', () => {
    const h = analyseCourseHealth(
      course([
        multi('ok', [0, 1]),
        multi('none', [0, 1], { option_rationale: undefined }),
        multi('short', [0, 1], { option_rationale: ['w', 'x'] }),
        multi('aside', [0, 1], { option_rationale: undefined, set_aside: true }),
      ]),
    );
    expect(find(h, 'multi-reasons')).toMatchObject({ severity: 'warning', items: ['none', 'short'] });
    expect(find(h, 'multi-reasons')?.message).toMatch(/2 select-all questions have no reason for each statement/);
    expect(find(analyseCourseHealth(course([multi('ok', [0, 1])])), 'multi-reasons')).toBeUndefined();
  });

  it('flags a lecture of three or more whose true count never varies, naming every other one for Fix', () => {
    const same = analyseCourseHealth(course([multi('m1', [0, 1]), multi('m2', [1, 3]), multi('m3', [0, 2])]));
    expect(find(same, 'multi-same-count')).toMatchObject({ severity: 'warning', items: ['m2'] });
    expect(find(same, 'multi-same-count')?.message).toMatch(/All 3 select-all questions have 2 true statements/);
    // Varied, or too few to be a pattern: nothing to say.
    expect(find(analyseCourseHealth(course([multi('m1', [0, 1]), multi('m2', [1]), multi('m3', [0, 2])])), 'multi-same-count')).toBeUndefined();
    expect(find(analyseCourseHealth(course([multi('m1', [0, 1]), multi('m2', [1, 3])])), 'multi-same-count')).toBeUndefined();
  });

  it('leaves the single-answer checks to multiple choice, and counts a multi as a question', () => {
    const h = analyseCourseHealth(course([multi('m1', [0, 1]), multi('m2', [2]), multi('m3', [0, 2, 3])]));
    for (const id of ['correct-index-out-of-range', 'rationale-misaligned', 'rationale-missing', 'option-count', 'length-tell', 'duplicate-prompts', 'low-gradable'])
      expect(find(h, id)).toBeUndefined();
    expect(h.problems).toBe(0);
  });
});

describe('a diagram marked as something to know', () => {
  const lecture = (graphic: Record<string, unknown>, question: Record<string, unknown> = {}): Course =>
    ({
      schema_version: '1.0',
      metadata: { title: 'Plants', course_code: 'BIO1' },
      sections: [
        {
          id: 's1',
          title: 'Water',
          items: [
            { id: 'g1', type: 'graphic', title: 'Xylem', purpose: 'know', ...graphic },
            { id: 'q1', type: 'flashcard', front: 'What carries sugar?', back: 'Phloem', ...question },
          ],
        },
      ],
    }) as Course;
  const found = (c: Course) => analyseCourseHealth(c).findings.find((f) => f.id === 'untested-figures');

  it('is reported when nothing asks about it', () => {
    expect(found(lecture({}))?.message).toMatch(/One diagram is marked as something to know.*Xylem/);
  });

  it('is not when a question names it, or shares its tag', () => {
    expect(found(lecture({}, { front: 'What does xylem carry?' }))).toBeUndefined();
    expect(found(lecture({ title: 'The whole of the long route water takes', tags: ['transport'] }, { tags: ['transport'] }))).toBeUndefined();
  });

  it('is not when the app asks on it itself, or a question is set on it', () => {
    const what_if = { kind: 'flow', parts: [{ id: 'r', label: 'Root' }, { id: 'x', label: 'Xylem' }, { id: 'l', label: 'Leaf' }], links: [{ from: 'r', to: 'x', label: 'draws water in' }, { from: 'x', to: 'l', label: 'carries water up' }], what_ifs: [{ ask: 'What if the xylem is blocked?', breaks: ['x'], then: 'The leaf wilts.' }, { ask: 'What if the root dies?', breaks: ['r'], then: 'No water enters.' }] };
    expect(found(lecture({ tags: ['transport'], diagram: what_if }))).toBeUndefined();
    expect(found(lecture({ tags: ['transport'] }, { type: 'mcq', question: 'Which way?', options: ['Up', 'Down'], correct_index: 0, on_figure: 'g1' }))).toBeUndefined();
  });

  it('is judged by its tag when it has one', () => {
    expect(found(lecture({ tags: ['transport'] }, { front: 'What does xylem carry?', tags: ['other'] }))).toBeDefined();
  });

  it('says nothing of a figure there only to paint the picture, or a title too long to look for', () => {
    expect(found(lecture({ purpose: 'picture' }))).toBeUndefined();
    expect(found(lecture({ purpose: undefined }))).toBeUndefined();
    expect(found(lecture({ title: 'The whole of the long route water takes' }))).toBeUndefined();
  });

  it('is left alone in a lecture the student chose to have no questions in', () => {
    const c = lecture({});
    c.metadata.make = ['explain', 'graphic'];
    expect(found(c)).toBeUndefined();
  });
});

describe('analyseCourseHealth — asked before taught', () => {
  const two = (first: StudyItem[], second: StudyItem[]): Course =>
    ({
      schema_version: '1.0',
      metadata: { title: 'T' },
      sections: [
        { id: 's1', title: 'One', items: first },
        { id: 's2', title: 'Two', items: second },
      ],
    }) as Course;
  const filler = (k: number) => Array.from({ length: k }, (_, n) => mcq(`f${n}`, `Plain question ${n}?`));

  it('flags a question that names a term defined only in a later section', () => {
    const h = analyseCourseHealth(
      two([def('d0', 'Buccal pump'), mcq('q1', 'What sets the depth of tidal ventilation in a frog?'), ...filler(8)], [def('d1', 'Tidal ventilation')]),
    );
    expect(find(h, 'asks-ahead')).toMatchObject({ severity: 'warning', items: ['q1'] });
    expect(find(h, 'asks-ahead')?.message).toContain('later section');
  });

  it('passes the same question once the term is defined first', () => {
    const h = analyseCourseHealth(two([def('d1', 'Tidal ventilation'), mcq('q1', 'What sets the depth of tidal ventilation in a frog?'), ...filler(8)], []));
    expect(find(h, 'asks-ahead')).toBeUndefined();
  });

  it('reads a term as a phrase, not a bag of words', () => {
    const h = analyseCourseHealth(two([mcq('q1', 'A cell opens chloride channels. What happens to the cell?'), ...filler(8)], [def('d1', 'Chloride cell')]));
    expect(find(h, 'asks-ahead')).toBeUndefined();
  });

  it('keeps Greek letters apart and short abbreviations to capitals', () => {
    const h = analyseCourseHealth(
      two(
        [mcq('q1', 'What do γ motor neurons innervate?'), mcq('q2', 'Why does the hand take up more of the body map?'), ...filler(8)],
        [def('d1', 'α motor neuron'), def('d2', 'Mean arterial pressure (MAP)')],
      ),
    );
    expect(find(h, 'asks-ahead')).toBeUndefined();
  });

  it('leaves out a term most questions name: it is the lecture\u2019s subject', () => {
    const asks = Array.from({ length: 6 }, (_, n) => mcq(`q${n}`, `How does respiration change in case ${n}?`));
    const h = analyseCourseHealth(two([...asks, ...filler(4)], [def('d1', 'Respiration')]));
    expect(find(h, 'asks-ahead')).toBeUndefined();
  });
});

describe('analyseCourseHealth — asks-ahead names every card', () => {
  it('lists all the cards, not the first twelve, and says where each term is taught', () => {
    const asks = Array.from({ length: 14 }, (_, n) => mcq(`q${n}`, `Case ${n}: what sets the depth of tidal ventilation?`));
    const others = Array.from({ length: 90 }, (_, n) => mcq(`o${n}`, `Plain question ${n}?`));
    const c = {
      schema_version: '1.0',
      metadata: { title: 'T' },
      sections: [
        { id: 's1', title: 'One', items: [...asks, ...others] },
        { id: 's2', title: 'Two', items: [def('d1', 'Tidal ventilation')] },
      ],
    } as Course;
    const f = find(analyseCourseHealth(c), 'asks-ahead');
    expect(f?.items).toHaveLength(14);
    expect(f?.message).toContain('taught in section 2');
  });
});
