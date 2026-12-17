import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import { buildSessionItems, recallId, type SessionItem } from './buildSessionItems';
import { explanationFor, withReadingAhead, MIN_GAP, phaseOf, phaseOfItem, PROBLEMS_PER_STEP, STEP_CARDS, STEP_TERMS, TERM_BUDGET } from './learnSteps';

const TERMS = ['Adenylyl cyclase', 'Gs protein', 'Protein kinase A', 'Phosphodiesterase', 'Calmodulin', 'Inositol trisphosphate', 'Diacylglycerol', 'Protein kinase C'];

const def = (n: number): StudyItem =>
  ({ id: `d${n}`, type: 'definition', term: TERMS[n], definition: `meaning of the thing number ${n}` }) as StudyItem;
const mcq = (id: string, question: string): StudyItem =>
  ({ id, type: 'mcq', question, options: [`Choice ${id.toUpperCase()}`, 'x', 'y', 'z'], correct_index: 0, explanation: 'because' }) as StudyItem;
const card = (id: string, front: string): StudyItem => ({ id, type: 'flashcard', front, back: `${id} answer` }) as StudyItem;

function course(items: StudyItem[]): Course {
  return { schema_version: '1.0', metadata: { title: 'T' }, sections: [{ id: 's', title: 'S', items }] } as Course;
}

const defs = TERMS.map((_, n) => def(n));
/** Learn's cards, without each section's first card (the read-first or questions-first choice): these tests are about the order in a step. */
const learn = (items: StudyItem[], progress = {}) => buildSessionItems(course(items), 'learn', { progress }).filter((i) => i.type !== 'slides');
const stepOf = (items: SessionItem[], id: string) => items.find((i) => i.id === id)?._step;
/** Learn over two sittings: the first, then the second look it held back (SessionItem._second). */
const whole = (items: StudyItem[]) => {
  const first = learn(items);
  const answered = Object.fromEntries(first.filter((i) => phaseOf(i.type) !== 'read').map((i) => [i.id, { got: 1, missed: 0, lastSeen: 1 }]));
  return [...first, ...learn(items, answered).filter((i) => i._second)];
};

describe('Learn in steps', () => {
  it(`teaches ${STEP_TERMS} terms a step`, () => {
    const items = learn(defs);
    expect(items[0]._steps).toBe(2);
    expect(items.filter((i) => i.type === 'definition' && i._step === 0)).toHaveLength(4);
  });

  it('reads, then recalls easy to hard, then applies', () => {
    // The owner's order (2026-10-26): an easy question, then the flashcard,
    // then the term named, then the conceptual question.
    // None prints the term, so nothing has to wait to keep it from being read back.
    const easy = { ...mcq('easy', 'Which enzyme turns ATP into cAMP?'), difficulty: 'easy' } as StudyItem;
    const hard = { ...mcq('hard', 'Why does blocking the enzyme stop the signal?'), difficulty: 'hard' } as StudyItem;
    const items = learn([defs[0], hard, card('f', 'What does the enzyme make from ATP?'), easy]);
    const at = (id: string) => items.findIndex((i) => i.id === id);
    expect(items.map((i) => phaseOfItem(i))).toEqual(['read', 'recall', 'recall', 'recall', 'apply']);
    expect(at('easy')).toBeLessThan(at('f'));
    expect(at('f')).toBeLessThan(at(recallId('d0')));
    expect(at(recallId('d0'))).toBeLessThan(at('hard'));
  });

  it('names a term after the questions when nothing easy comes first, never straight after reading it', () => {
    const items = learn([defs[0], defs[1], { ...mcq('q', 'Why does the receptor switch on the enzyme?'), difficulty: 'medium' } as StudyItem]);
    expect(items.map((i) => i.type)).toEqual(['definition', 'definition', 'mcq', 'recall', 'recall']);
    // The step line goes Read, Apply and stays there: it never goes back.
    expect(items.map((i) => i._phase)).toEqual(['read', 'read', 'apply', 'apply', 'apply']);
  });

  it('never names terms straight after reading them, even when no question uses them', () => {
    // Two real statistics lectures, 2026-11-29: a step of definitions no
    // question used, read and then named on the spot. It joins the next step,
    // which asks something, and is named after that step's question.
    const items = learn([...defs.slice(0, 5), { ...mcq('q', 'What does Calmodulin bind?'), difficulty: 'medium' } as StudyItem]);
    const at = (id: string) => items.findIndex((i) => i.id === id);
    expect(items[0]._steps).toBe(1);
    expect(at(recallId('d0'))).toBeGreaterThan(at('q'));
    expect(at(recallId('d0')) - at('d0')).toBeGreaterThanOrEqual(MIN_GAP);
  });

  it('puts a question in the step whose terms it uses', () => {
    const items = learn([...defs, mcq('early', 'What does Gs protein switch on?'), mcq('late', 'What does Calmodulin bind?')]);
    expect(stepOf(items, 'early')).toBe(0);
    expect(stepOf(items, 'late')).toBe(1);
  });

  it('never asks a question before the passage it was written from, even when it names only an earlier term', () => {
    // A real lecture (2026-10-26): a decay-chain question named an earlier
    // term and was asked in step 1, a step before its idea was taught.
    const passage = 'Calcium released from stores binds calmodulin, which then activates kinases downstream';
    const later = defs.map((d, n) => (n === 4 ? ({ ...d, source_excerpt: passage } as StudyItem) : d));
    const q = { ...mcq('q', 'After Gs protein acts, what happens to the calcium released?'), source_excerpt: passage } as StudyItem;
    const others = [mcq('e', 'What does Adenylyl cyclase make?'), mcq('l', 'What does Protein kinase C need?')];
    for (const items of [learn([...later, q, ...others]), learn([...later, q])]) {
      const at = (id: string) => items.findIndex((i) => i.id === id);
      expect(at('q')).toBeGreaterThan(at('d4'));
      expect(stepOf(items, 'q')).toBe(stepOf(items, 'd4'));
    }
    // Its passage an early one: it stays where its term is.
    const early = defs.map((d, n) => (n === 1 ? ({ ...d, source_excerpt: passage } as StudyItem) : d));
    expect(stepOf(learn([...early, q, ...others]), 'q')).toBe(0);
  });

  it('holds a question back until every term it uses has been taught', () => {
    const items = learn([...defs, mcq('both', 'How does Gs protein differ from Diacylglycerol?')]);
    expect(items.findIndex((i) => i.id === 'both')).toBeGreaterThan(items.findIndex((i) => i.id === 'd6'));
    expect(stepOf(items, 'both')).toBe(stepOf(items, 'd6'));
  });

  it('knows a term by its abbreviation', () => {
    const withAbbr = [...defs.slice(0, 7), { ...def(7), term: 'Protein kinase C (PKC)' } as StudyItem];
    const items = learn([...withAbbr, mcq('abbr', 'What activates PKC?')]);
    expect(stepOf(items, 'abbr')).toBe(1);
  });

  it('does not let the section’s own subject pull every question into one step', () => {
    // "Protein" is in three terms and every question; "Protein kinase C" is in
    // step 2. Without the generic rule all four questions would land there.
    const qs = [
      mcq('a', 'Which protein does Gs protein activate?'),
      mcq('b', 'Which protein does Adenylyl cyclase make cAMP for?'),
      mcq('c', 'Which protein is Phosphodiesterase?'),
      mcq('e', 'Which protein is Protein kinase A?'),
      mcq('f', 'Which protein binds Calmodulin?'),
    ];
    const items = learn([...defs.slice(0, 7), { ...def(7), term: 'Protein' } as StudyItem, ...qs]);
    expect(stepOf(items, 'a')).toBe(0);
    expect(stepOf(items, 'b')).toBe(0);
  });

  it('asks for a term a few cards after reading it, not straight after', () => {
    const items = learn(defs.slice(0, 4));
    const lastRead = items.filter((i) => i.type === 'definition').at(-1)!;
    const firstRecall = items.find((i) => i.type === 'recall')!;
    expect(firstRecall.id).not.toBe(recallId(lastRead.id));
    // Every term is asked in the step it was taught in.
    for (const d of defs.slice(0, 4)) expect(stepOf(items, recallId(d.id))).toBe(stepOf(items, d.id));
  });

  it('asks in the order it read, so no term is asked straight after its reading', () => {
    const items = learn(defs.slice(0, 4));
    const read = items.filter((i) => i.type === 'definition').map((i) => i.id);
    const asked = items.filter((i) => i.type === 'recall').map((i) => (i as { target: { id: string } }).target.id);
    expect(asked).toEqual(read);
  });

  it('never re-teaches or re-asks a term already answered: that is Review\'s, on its schedule', () => {
    // The owner, 2026-10-13: 12 of 12 on feedback loops in Review, then
    // "new" material that asked negative feedback again.
    const progress = { [recallId('d0')]: { got: 1, missed: 0, lastSeen: 0 } };
    const items = learn(defs, progress);
    expect(items.some((i) => i.id === 'd0')).toBe(false);
    expect(items.some((i) => i.id === recallId('d0'))).toBe(false);
    // The step's other terms are still taught.
    expect(items.some((i) => i.id === recallId('d1'))).toBe(true);
  });

  it('places an item that names no term by the passage it quotes', () => {
    const passage = 'Diacylglycerol stays in the membrane while its partner diffuses away, recruiting the kinase there.';
    const withExcerpts = defs.map((d, n) => ({ ...d, source_excerpt: n === 6 ? passage : `A passage about thing number ${n} alone.` }) as StudyItem);
    const quoting = { ...card('f', 'What does the alpha subunit do after the exchange?'), source_excerpt: passage } as StudyItem;
    const items = learn([...withExcerpts, quoting]);
    expect(stepOf(items, 'f')).toBe(stepOf(items, 'd6'));
  });

  it('puts what matches no term and no passage in a last step of its own, never an earlier one', () => {
    const qs = Array.from({ length: 6 }, (_, n) => mcq(`u${n}`, `Unrelated question ${n}?`));
    const items = learn([...defs, ...qs]);
    const last = items[0]._steps! - 1;
    expect(last).toBe(2);
    expect(qs.map((q) => stepOf(items, q.id))).toEqual(qs.map(() => last));
    expect(items.filter((i) => i._step === last).every((i) => i.type === 'mcq')).toBe(true);
  });

  it('cuts a section with no terms by count', () => {
    const qs = Array.from({ length: 25 }, (_, n) => mcq(`u${n}`, `Question ${n}?`));
    const items = learn(qs);
    expect(items[0]._steps).toBe(3);
  });

  it('marks each card with the step it sits in', () => {
    const items = learn(defs);
    expect(new Set(items.map((i) => i._block))).toEqual(new Set(['s#0', 's#1']));
  });

  it(`keeps a step to ${STEP_CARDS} cards, with fewer terms a step when there is a lot to ask`, () => {
    // Four questions on each term: 8 terms would be 2 steps of 4 terms and
    // 4 + 4 + 16 = 24 cards each.
    const qs = TERMS.flatMap((t, n) => [0, 1, 2, 3].map((k) => mcq(`q${n}-${k}`, `Question ${k} about ${t}?`)));
    const items = whole([...defs, ...qs]);
    const steps = items[0]._steps!;
    expect(steps).toBeGreaterThan(2);
    for (let s = 0; s < steps; s++) expect(items.filter((i) => i._step === s).length).toBeLessThanOrEqual(STEP_CARDS);
    // Still nothing asked before it is taught.
    for (const [n, t] of TERMS.entries()) {
      const read = stepOf(items, `d${n}`)!;
      for (const k of [0, 1, 2, 3]) expect(stepOf(items, `q${n}-${k}`)!, t).toBeGreaterThanOrEqual(read);
    }
  });

  it('asks the rest of a long step in the next step, after the reading', () => {
    // One term and fifteen questions on it: nothing smaller to cut it into.
    const qs = Array.from({ length: 15 }, (_, k) => mcq(`q${k}`, `Question ${k} about ${TERMS[0]}?`));
    const items = whole([defs[0], ...qs]);
    expect(items[0]._steps).toBeGreaterThanOrEqual(2);
    for (let s = 0; s < items[0]._steps!; s++) expect(items.filter((i) => i._step === s).length).toBeLessThanOrEqual(STEP_CARDS);
    // Later parts only ask: the questions, then the term named.
    expect(items.filter((i) => i._step! > 0).every((i) => i.type === 'mcq' || i.type === 'recall')).toBe(true);
    expect(items.filter((i) => i.type === 'mcq')).toHaveLength(15);
  });

  it('asks a new flashcard without showing it open first', () => {
    // A reading card with the answer, then the same card asked, read as being
    // handed the answer and asked for it (docs/proposals/content-quality.md).
    const items = learn([...defs, card('f1', 'Where is Gs protein?')]);
    expect(items.some((i) => i.type === 'preview')).toBe(false);
    expect(items.some((i) => i.id === 'f1')).toBe(true);
  });

  it('never asks one fact twice in a step: the second waits for the next step', () => {
    const km = (id: string, question: string): StudyItem => ({ id, type: 'flashcard', front: question, back: '10⁻⁶ to 10⁻¹ M' }) as StudyItem;
    const items = whole([
      ...defs.slice(0, 4),
      km('a', 'What range do typical Gs protein Km values fall in?'),
      mcq('b', 'Typical Gs protein Km values fall in which range?'),
    ]);
    expect(stepOf(items, 'a')).toBe(0);
    expect(stepOf(items, 'b')).toBe(1);
  });

  it('never asks a term straight after a card that printed it', () => {
    const items = whole([
      { id: 'cs', type: 'definition', term: 'Leaf gas exchange', definition: 'How a leaf trades gases: each pore is opened and closed by a guard cell beside it.' } as StudyItem,
      { id: 'sc', type: 'definition', term: 'Guard cell', definition: 'The one that opens and shuts a pore.' } as StudyItem,
    ]);
    expect(stepOf(items, recallId('sc'))).toBeGreaterThan(stepOf(items, recallId('cs'))!);
  });

  it('picks up where you stopped: a step whose every question is answered is skipped', () => {
    const items = learn(defs);
    const first = items.filter((i) => i._step === 0 && (i.type === 'recall' || i.type === 'mcq' || i.type === 'flashcard'));
    const progress = Object.fromEntries(first.map((i) => [i.id, { got: 1, missed: 0, lastSeen: 1 }]));
    const again = learn(defs, progress);
    expect(again.every((i) => i._step !== 0)).toBe(true);
    expect(again[0]._step).toBe(1);
  });

  it('is the whole section again once every step is done', () => {
    const items = learn(defs);
    const progress = Object.fromEntries(items.filter((i) => i.type === 'recall').map((i) => [i.id, { got: 1, missed: 1, lastSeen: 1 }]));
    expect(learn(defs, progress).length).toBeGreaterThan(0);
  });

  it(`asks at most ${TERM_BUDGET} cards on one term at its first meeting; the rest open the next sitting`, () => {
    // The owner's feedback loops: every card on a basic idea in one go.
    const qs = Array.from({ length: 5 }, (_, k) => card(`f${k}`, `Angle ${k} on ${TERMS[0]}: ${['why', 'when', 'where', 'how', 'unlike'][k]}?`));
    const items = learn([...defs.slice(0, 4), ...qs]);
    const onTerm = items.filter((i) => i.id === recallId('d0') || i.id.startsWith('f'));
    expect(onTerm.filter((i) => !i._second)).toHaveLength(TERM_BUDGET);
    // Learn leaves the second look out of a sitting that teaches the section.
    expect(items.some((i) => i._second)).toBe(false);
    // Once the rest is answered, it is what Learn opens with.
    const progress = Object.fromEntries(items.filter((i) => phaseOf(i.type) !== 'read').map((i) => [i.id, { got: 1, missed: 0, lastSeen: 1 }]));
    const next = learn([...defs.slice(0, 4), ...qs], progress);
    expect(next.length).toBeGreaterThan(0);
    expect(next.every((i) => i._second)).toBe(true);
  });

  it('keeps every part of a long step to the cap', () => {
    // One term and thirty flashcards on it: 1 + 30 asked + 1 typed.
    const cards = Array.from({ length: 30 }, (_, k) => card(`f${k}`, `Card ${k} about ${TERMS[0]}?`));
    const items = whole([defs[0], ...cards]);
    for (let s = 0; s < items[0]._steps!; s++) expect(items.filter((i) => i._step === s).length).toBeLessThanOrEqual(STEP_CARDS);
    expect(items.filter((i) => i.type === 'flashcard')).toHaveLength(30);
  });
});

describe('Learn on a section with only its second look left', () => {
  // Five cards on one term: three at the first meeting, two held back.
  const qs = Array.from({ length: 5 }, (_, k) => card(`f${k}`, `Angle ${k} on ${TERMS[0]}: ${['why', 'when', 'where', 'how', 'unlike'][k]}?`));
  const two = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [
      { id: 's', title: 'S', order: 1, items: [...defs.slice(0, 4), ...qs] },
      { id: 't', title: 'T', order: 2, items: [{ id: 'e0', type: 'definition', term: 'Xylem', definition: 'Tissue that carries water up from the roots' }, card('g0', 'What carries water up a stem?')] },
    ],
  } as Course;
  const firstMeeting = (at: number) => {
    const asked = buildSessionItems(two, 'learn', { sectionId: 's' }).filter((i) => phaseOf(i.type) !== 'read');
    return Object.fromEntries(asked.map((i) => [i.id, { got: 1, missed: 0, lastSeen: at }]));
  };
  const DAY = 86_400_000;

  it('asks it and carries on into the next section, the next day', () => {
    const now = 10 * DAY;
    const items = buildSessionItems(two, 'learn', { sectionId: 's', progress: firstMeeting(now - DAY), now });
    expect(items.filter((i) => i._second).length).toBeGreaterThan(0);
    expect(items.some((i) => i._sectionId === 't')).toBe(true);
  });

  it('moves straight on when it was just studied: the second look waits a few hours', () => {
    const now = 10 * DAY;
    const items = buildSessionItems(two, 'learn', { sectionId: 's', progress: firstMeeting(now - 10 * 60_000), now });
    expect(items.some((i) => i._second)).toBe(false);
    expect(items.some((i) => i._sectionId === 't')).toBe(true);
  });
});

describe('Learn: worked examples and written answers', () => {
  const example = (id: string, title: string, steps: string[], extra: Record<string, unknown> = {}): StudyItem =>
    ({ id, type: 'example', title, steps, ...extra }) as StudyItem;

  it('asks a card that practises a worked example after the example, not where its term is taught', () => {
    // The card names only the first term, but works the second step's example.
    const ex = example('ex', 'Dating basalt from uranium decay with the logarithm', [
      'Protein kinase C fraction remaining 0.70 of uranium',
      'logarithm ratio divided by halving gives fraction of halflife',
    ]);
    const calc = card('calc', 'Adenylyl cyclase: basalt keeps 0.70 uranium; using the logarithm ratio, give its halflife fraction');
    const items = whole([...defs, ex, calc]);
    expect(stepOf(items, 'calc')).toBeGreaterThanOrEqual(stepOf(items, 'ex')!);
    expect(items.findIndex((i) => i.id === 'calc')).toBeGreaterThan(items.findIndex((i) => i.id === 'ex'));
  });

  it('asks a short answer last in its section, once its parts are taught and asked', () => {
    const sa = card('sa', 'Short answer (3 marks): how does Adenylyl cyclase signal?') as StudyItem & { back: string };
    sa.back = '(1) Gs protein. (2) Adenylyl cyclase. (3) Protein kinase A.';
    const items = learn([...defs, sa, mcq('q1', 'What does Calmodulin bind?')]);
    const last = Math.max(...items.map((i) => i._step ?? 0));
    expect(stepOf(items, 'sa')).toBe(last);
    expect(items.filter((i) => i._step === last).at(-1)?.id).toBe('sa');
  });

  it('asks a long answer laid out as an example as a written question, scored under its id', () => {
    const la = example('la', 'Long answer (6 marks): the cAMP pathway', ['Gs protein activates Adenylyl cyclase.', 'cAMP activates Protein kinase A.'], {
      context: 'Describe each step.',
      takeaway: 'A cascade amplifies the signal.',
    });
    const items = learn([...defs, la]);
    const asked = items.find((i) => i.id === 'la');
    expect(asked?.type).toBe('flashcard');
    expect(asked && 'front' in asked && asked.front).toBe('Long answer (6 marks): the cAMP pathway. Describe each step.');
    expect(asked && 'back' in asked && asked.back).toBe('A cascade amplifies the signal. (1) Gs protein activates Adenylyl cyclase. (2) cAMP activates Protein kinase A.');
    // Browse still shows the model answer as written.
    expect(buildSessionItems(course([...defs, la]), 'browse').find((i) => i.id === 'la')?.type).toBe('example');
  });
});

describe('Learn: a written answer is outlined before it is asked', () => {
  const sa = { id: 'sa', type: 'flashcard', front: 'Short answer (3 marks): how does Adenylyl cyclase signal?', back: '(1) Gs protein. (2) Adenylyl cyclase. (3) Protein kinase A.' } as StudyItem;

  it('opens the section with its points, and asks it in a later step', () => {
    const items = learn([...defs, sa, mcq('q1', 'What does Calmodulin bind?')]);
    const outline = items.findIndex((i) => i.id === 'sa~preview');
    expect(outline).toBe(0);
    expect(stepOf(items, 'sa')).toBeGreaterThan(stepOf(items, 'sa~preview')!);
  });

  it('is not outlined once answered, or with Skip the reading', () => {
    expect(learn([...defs, sa], { sa: { got: 0, missed: 1, lastSeen: 1 } }).some((i) => i.id === 'sa~preview')).toBe(false);
    const cold = buildSessionItems(course([...defs, sa]), 'learn', { questionsFirst: true });
    expect(cold.some((i) => i.type === 'preview')).toBe(false);
    expect(cold.some((i) => i.id === 'sa')).toBe(true);
  });

  it('waits for the next sitting in a section of one step, so it is never read back', () => {
    const items = whole([defs[0], defs[1], sa, mcq('q1', 'What does Gs protein do?')]);
    expect(items.find((i) => i.id === 'sa')?._second).toBe(true);
    const outline = items.findIndex((i) => i.id === 'sa~preview');
    expect(outline).toBeGreaterThanOrEqual(0);
    expect(items[outline]._second).toBeFalsy();
    expect(outline).toBeLessThan(items.findIndex((i) => i.id === 'sa'));
  });

  it('does not outline a one-point written card, such as a calculation', () => {
    const calc = { id: 'calc', type: 'flashcard', front: 'Work out the age.', back: 't = 2.3 × 10⁹ years.', tags: ['assignment-style'] } as StudyItem;
    expect(learn([...defs, calc]).some((i) => i.id === 'calc~preview')).toBe(false);
  });
});

describe('Learn: writing comes after multiple choice', () => {
  const one = { id: 'w1', type: 'flashcard', front: 'Short answer: what does Calmodulin bind?', back: 'Calcium.', tags: ['short-answer'] } as StudyItem;
  const three = { id: 'w3', type: 'flashcard', front: 'Short answer (3 marks): how does Adenylyl cyclase signal?', back: '(1) Gs protein. (2) Adenylyl cyclase. (3) Protein kinase A.' } as StudyItem;

  it('asks a one-point written card after the multiple choice too', () => {
    const items = learn([...defs, one, mcq('q1', 'What does Calmodulin bind?'), mcq('q2', 'What does Gs protein do?')]);
    const at = (id: string) => items.findIndex((i) => i.id === id);
    expect(at('w1')).toBeGreaterThan(at('q1'));
    expect(at('w1')).toBeGreaterThan(at('q2'));
  });

  it('ends the next sitting’s second look with its written question, never opens it with one', () => {
    const items = whole([defs[0], defs[1], three, mcq('q1', 'What does Gs protein do?'), mcq('q2', 'What does Gs protein make?'), mcq('q3', 'Where is Gs protein?'), mcq('q4', 'Why Gs protein?')]);
    const second = items.filter((i) => i._second);
    expect(second.length).toBeGreaterThan(1);
    expect(second.at(-1)?.id).toBe('w3');
  });
});

describe('Learn: a few written questions at a time', () => {
  it('asks at most two in a section’s first sitting, the rest in the next', () => {
    const said = [
      '',
      '(1) Hormone binding activates it, because the receptor changes shape. (2) Activation produces cyclic AMP, which spreads the signal.',
      '(1) GTP swaps for GDP when the receptor fires, so the alpha subunit frees itself. (2) That subunit then switches on the enzyme nearby.',
      '(1) Cyclic AMP releases the catalytic subunits by binding the regulatory pair. (2) Freed subunits phosphorylate target proteins across the cytoplasm.',
      '(1) Breaking cyclic AMP down ends the message, which keeps signals brief. (2) Caffeine blocks this step, so effects last longer.',
    ];
    const w = (n: number) => ({ id: `w${n}`, type: 'flashcard', front: `Explain ${TERMS[n]}?`, back: said[n] }) as StudyItem;
    const items = whole([...defs, mcq('q1', 'What does Calmodulin bind?'), w(1), w(2), w(3), w(4)]);
    const first = items.filter((i) => !i._second && /^w\d$/.test(i.id));
    const second = items.filter((i) => i._second && /^w\d$/.test(i.id));
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(2);
  });
});

describe('Learn: an explanation is read before the questions on it', () => {
  const explain = (id: string, title: string, text: string): StudyItem => ({ id, type: 'explain', title, text }) as StudyItem;
  const why = explain(
    'why',
    'Why Protein kinase C needs two signals',
    'Diacylglycerol holds Protein kinase C at the membrane while calcium switches it on, so the enzyme fires only when both arrive together.',
  );

  it('comes before the cards it teaches, wherever it sits in the section', () => {
    // Listed last, and the question names only a first-step term.
    const q = mcq('q', 'Adenylyl cyclase aside, why does the enzyme at the membrane fire only when calcium and both signals arrive together?');
    const items = whole([...defs, q, why]);
    expect(stepOf(items, 'q')).toBeGreaterThanOrEqual(stepOf(items, 'why')!);
    expect(items.findIndex((i) => i.id === 'q')).toBeGreaterThan(items.findIndex((i) => i.id === 'why'));
  });

  it('is read before the multiple choice in its own step', () => {
    const items = learn([defs[0], mcq('q1', 'What does Adenylyl cyclase make?'), explain('e', 'What Adenylyl cyclase does', 'It turns ATP into cAMP, the second messenger.')]);
    expect(items.findIndex((i) => i.id === 'e')).toBeLessThan(items.findIndex((i) => i.id === 'q1'));
  });

  it('is left out with Skip the reading and in Review', () => {
    const cold = buildSessionItems(course([...defs, why, mcq('q1', 'What does Calmodulin bind?')]), 'learn', { questionsFirst: true });
    expect(cold.some((i) => i.type === 'explain')).toBe(false);
    const review = buildSessionItems(course([...defs, why, mcq('q1', 'What does Calmodulin bind?')]), 'review', { progress: { q1: { got: 0, missed: 1, lastSeen: 1 } } });
    expect(review.some((i) => i.type === 'explain')).toBe(false);
  });
});

describe('Learn: explanations, placed and spaced', () => {
  const explain = (id: string, title: string, text: string): StudyItem => ({ id, type: 'explain', title, text }) as StudyItem;
  const at = (items: SessionItem[], id: string) => items.findIndex((i) => i.id === id);

  it('keeps a card whose answer it prints at least a few cards away, as a definition would', () => {
    const e = explain('e', 'What Adenylyl cyclase does', 'Adenylyl cyclase turns ATP into cyclic AMP inside the cell, which carries the signal on.');
    const q = { id: 'q', type: 'mcq', question: 'What does Adenylyl cyclase make from ATP?', options: ['cyclic AMP inside the cell', 'calcium', 'glucose', 'insulin'], correct_index: 0, explanation: 'x' } as StudyItem;
    const items = whole([defs[0], defs[1], e, q, mcq('q2', 'What does Gs protein bind?')]);
    expect(items.find((i) => i.id === 'q')?._second || at(items, 'q') - at(items, 'e') - 1 >= MIN_GAP).toBe(true);
  });

  it('naming no term, is read with the first card it teaches, not after the questions', () => {
    const e = explain('e', 'Why one signal becomes many', 'Each enzyme in the chain activates hundreds of the next, so a single hormone molecule ends as thousands of responses.');
    const q = mcq('q', 'Adenylyl cyclase: why does a single hormone molecule end as thousands of responses?');
    // A card that matches nothing, so the section has a last step of its own.
    const loose = card('loose', 'Which way does the flow run overall?');
    const items = learn([...defs, q, loose, e]);
    expect(stepOf(items, 'e')).toBe(0);
    expect(stepOf(items, 'q')).toBe(0);
    expect(at(items, 'e')).toBeLessThan(at(items, 'q'));
  });

  it('teaching no card, is read first', () => {
    const e = explain('e', 'The big picture', 'Signals arrive outside, are relayed across, and are amplified within.');
    const items = learn([...defs, card('loose', 'Which way does the flow run overall?'), e]);
    expect(stepOf(items, 'e')).toBe(0);
  });

  it('does not change which terms place the cards', () => {
    // Three of eight cards name Calmodulin with a first-step term.
    const cards = [
      mcq('c1', 'How do Adenylyl cyclase and Calmodulin differ?'),
      mcq('c2', 'When do Adenylyl cyclase and Calmodulin act together?'),
      mcq('c3', 'What links Adenylyl cyclase to Calmodulin?'),
      mcq('o1', 'What does Gs protein bind?'),
      mcq('o2', 'What does Protein kinase A phosphorylate?'),
      mcq('o3', 'What breaks down cAMP besides Phosphodiesterase?'),
      mcq('o4', 'Where is Diacylglycerol made?'),
      mcq('o5', 'What does Protein kinase C need?'),
    ];
    const extra = [1, 2, 3].map((n) => explain(`e${n}`, `Note ${n} on Calmodulin`, `Calmodulin story number ${n}: sentences about lanterns, rivers and mountains.`));
    // The steps may be cut differently (explanations take room in a step),
    // but each card stays with the last term it names.
    for (const items of [learn([...defs, ...cards]), learn([...defs, ...cards, ...extra])]) {
      expect(stepOf(items, 'c1')).toBe(stepOf(items, 'd4'));
      expect(stepOf(items, 'c2')).toBe(stepOf(items, 'd4'));
    }
  });
});

describe('Learn: problems to work out', () => {
  const problem = (id: string, question: string, steps: string[] = ['Work it.', 'Answer.']): StudyItem =>
    ({ id, type: 'problem', question, steps, answer: 1 }) as StudyItem;
  const example = (id: string, title: string, steps: string[]): StudyItem => ({ id, type: 'example', title, steps }) as StudyItem;

  it('works a problem in Apply, after the questions and the terms named', () => {
    const items = learn([defs[0], problem('p', 'Adenylyl cyclase makes 40 cAMP a second: how many in a minute?'), { ...mcq('q', 'Why does blocking Adenylyl cyclase stop the signal?'), difficulty: 'hard' } as StudyItem]);
    const at = (id: string) => items.findIndex((i) => i.id === id);
    expect(items.find((i) => i.id === 'p')?._phase).toBe('apply');
    expect(at('p')).toBeGreaterThan(at('q'));
    expect(at('p')).toBeGreaterThan(at(recallId('d0')));
    expect(at('p')).toBe(items.length - 1);
  });

  it('works a problem after the worked example it practises, wherever its terms are taught', () => {
    const ex = example('ex', 'Dating basalt from uranium decay with the logarithm', [
      'Protein kinase C fraction remaining 0.70 of uranium',
      'logarithm ratio divided by halving gives fraction of halflife',
    ]);
    const p = problem('p', 'Adenylyl cyclase: granite keeps 0.40 uranium; using the logarithm ratio, give its halflife fraction', [
      'fraction remaining 0.40 of uranium',
      'logarithm ratio divided by halving gives fraction of halflife',
    ]);
    const items = whole([...defs, ex, p]);
    expect(items.findIndex((i) => i.id === 'p')).toBeGreaterThan(items.findIndex((i) => i.id === 'ex'));
  });

  it(`works at most ${PROBLEMS_PER_STEP} a step at the first meeting, the one on its example first; the rest open the next sitting`, () => {
    const ex = example('ex', 'Converting cAMP per second to per minute', ['cAMP per second times sixty', 'gives cAMP per minute']);
    const ps = [
      problem('p1', 'Adenylyl cyclase: 5 a second, how many an hour?'),
      problem('p2', 'Adenylyl cyclase: 7 a second, how many a day?'),
      problem('p3', 'Adenylyl cyclase makes cAMP per second: 40 a second times sixty, how many cAMP per minute?', ['cAMP per second times sixty', 'gives cAMP per minute']),
    ];
    const first = learn([defs[0], ex, ...ps]);
    const asked = first.filter((i) => i.type === 'problem' && !i._second).map((i) => i.id);
    expect(asked).toHaveLength(PROBLEMS_PER_STEP);
    expect(asked).toContain('p3');
    const later = whole([defs[0], ex, ...ps]).filter((i) => i._second).map((i) => i.id);
    expect(later).toEqual(expect.arrayContaining(ps.map((p) => p.id).filter((id) => !asked.includes(id))));
  });

  it(`is not held back by the ${TERM_BUDGET} cards a term gets at its first meeting`, () => {
    const qs = [1, 2, 3, 4].map((n) => mcq(`q${n}`, `Question ${n} on what Adenylyl cyclase does?`));
    const items = learn([defs[0], ...qs, problem('p', 'Adenylyl cyclase makes 40 cAMP a second: how many in a minute?')]);
    expect(items.find((i) => i.id === 'p')?._second).toBeFalsy();
  });
});

describe('explanationFor: the idea a question rests on', () => {
  const explain = (id: string, title: string, text: string, source_excerpt?: string) =>
    ({ id, type: 'explain', title, text, ...(source_excerpt ? { source_excerpt } : {}) }) as unknown as SessionItem;
  const q = (question: string, extra = {}) =>
    ({ id: 'q', type: 'mcq', question, options: ['Calcium release stops', 'x', 'y', 'z'], correct_index: 0, ...extra }) as unknown as SessionItem;
  const calcium = explain('e1', 'Why calcium matters', 'Inositol trisphosphate opens channels that release calcium from internal stores, and calcium then switches on kinases.');
  const cyclic = explain('e2', 'Second messengers', 'Adenylyl cyclase makes cyclic AMP, which spreads the signal through the cell.');

  it('picks the explanation most of the question’s words are in', () => {
    const question = q('What happens to calcium release from internal stores when inositol trisphosphate channels are blocked?');
    expect(explanationFor(question, [cyclic, calcium])?.id).toBe('e1');
  });

  it('falls back to one that quotes the same passage', () => {
    const passage = 'The receptor couples to a G protein that activates the enzyme downstream of the hormone signal';
    const quoting = explain('e3', 'Coupling', 'Short text with nothing in common.', passage);
    expect(explanationFor(q('Unrelated wording entirely here?', { source_excerpt: passage }), [cyclic, quoting])?.id).toBe('e3');
  });

  it('gives none rather than a wrong one', () => {
    expect(explanationFor(q('Which ion channel carries sodium in neurons during spikes?'), [cyclic, calcium])).toBeNull();
  });
});

describe('Learn: select all that apply', () => {
  const multi = (id: string, question: string, options: string[], correct: number[], difficulty = 'medium'): StudyItem =>
    ({ id, type: 'multi', question, options, correct, explanation: 'because', difficulty }) as StudyItem;

  it('is Apply at any difficulty, with the medium and hard multiple choice, after reading and recall', () => {
    const easy = { ...mcq('easy', 'Which enzyme turns ATP into cAMP?'), difficulty: 'easy' } as StudyItem;
    const hard = { ...mcq('hard', 'Why does blocking the enzyme stop the signal?'), difficulty: 'hard' } as StudyItem;
    const m = multi('m', 'Which are true of the enzyme that makes the second messenger?', ['It uses ATP', 'It is a kinase', 'It makes cAMP', 'It binds calcium'], [0, 2], 'easy');
    const items = learn([defs[0], m, hard, card('f', 'What does the enzyme make from ATP?'), easy]);
    expect(phaseOf('multi')).toBe('apply');
    expect(phaseOfItem(items.find((i) => i.id === 'm')!)).toBe('apply');
    const at = (id: string) => items.findIndex((i) => i.id === id);
    // Read, then recall easy to hard, then the questions that apply.
    expect(at('easy')).toBeLessThan(at('f'));
    expect(at('f')).toBeLessThan(at(recallId('d0')));
    expect(at(recallId('d0'))).toBeLessThan(at('m'));
    expect(items.find((i) => i.id === 'm')?._phase).toBe('apply');
  });

  it('is placed by the terms its question and its true statements use, not by a false one', () => {
    // A false statement names a later step's term (the neighbour's property):
    // the question still belongs with the term it is about.
    const m = multi('m', 'Which are true of Gs protein?', ['It switches on the enzyme', 'It binds GTP', 'It is switched on by Calmodulin', 'It is a kind of Protein kinase C'], [0, 1]);
    // A question in each step, so each keeps its own (withQuestions).
    const each = [mcq('early', 'What does Adenylyl cyclase make?'), mcq('late', 'What does Diacylglycerol switch on?')];
    const items = learn([...defs, ...each, m]);
    expect(stepOf(items, 'early')).toBe(0);
    expect(stepOf(items, 'late')).toBe(1);
    expect(stepOf(items, 'm')).toBe(0);
    // With a true statement naming the later term, it waits for that term.
    const later = multi('m2', 'Which are true of Gs protein?', ['It switches on the enzyme', 'It works alongside Calmodulin', 'It is a kinase', 'It binds calcium'], [0, 1]);
    expect(stepOf(learn([...defs, ...each, later]), 'm2')).toBe(1);
  });

  it('is asked in a multiple-choice sitting and in Practice under Multiple choice', () => {
    const m = multi('m', 'Which are true of Gs protein?', ['a1', 'a2', 'a3', 'a4'], [0]);
    expect(buildSessionItems(course([defs[0], mcq('q', 'What?'), m, card('f', 'F?')]), 'quiz').map((i) => i.id)).toEqual(['q', 'm']);
  });
});

describe('Learn never skips reading', () => {
  const read = (id: string, second = false) => ({ id, type: 'definition', term: id, definition: id, ...(second ? { _second: true } : {}) }) as unknown as SessionItem;
  const ask = (id: string, second = false) => ({ id, type: 'mcq', question: id, options: ['a', 'b'], correct_index: 0, ...(second ? { _second: true } : {}) }) as unknown as SessionItem;

  it('reads a step left with no question with the next step, just before its questions', () => {
    // A real statistics lecture (2026-12-17): spacing moved every question
    // out of the step that defines "test statistic" and "p-value", and Learn,
    // which serves only steps with something to ask, skipped their reading.
    const out = withReadingAhead([[read('a'), read('b')], [read('c'), ask('q')]]);
    expect(out.map((s) => s.map((i) => i.id))).toEqual([['a', 'b', 'c', 'q']]);
  });

  it('reads it in the next sitting when every question on it waits for then', () => {
    const out = withReadingAhead([[ask('p')], [read('a')], [ask('q', true)]]);
    expect(out.map((s) => s.map((i) => i.id))).toEqual([['p'], ['a', 'q']]);
    expect(out[1].every((i) => i._second)).toBe(true);
  });

  it('shows every definition of a lecture, in the first sitting or the second look', () => {
    for (const name of ['biochem', 'clean', 'explained', 'problems', 'mechanisms', 'figures', 'ideas']) {
      const c = JSON.parse(readFileSync(`scripts/__fixtures__/${name}.study.json`, 'utf8')) as Course;
      const first = buildSessionItems(c, 'learn', { progress: {} });
      const answered = Object.fromEntries(first.filter((i) => phaseOf(i.type) !== 'read').map((i) => [i.id, { got: 1, missed: 0, lastSeen: 1 }]));
      const shown = new Set([...first, ...buildSessionItems(c, 'learn', { progress: answered, now: Date.now() + 864e5 * 2 })].filter((i) => i.type === 'definition').map((i) => i.id));
      const defsOf = c.sections.flatMap((s) => s.items.filter((i) => i.type === 'definition' && !i.set_aside).map((i) => i.id));
      expect(defsOf.filter((id) => !shown.has(id)), name).toEqual([]);
    }
  });
});

describe('Learn by the lecture’s plan of ideas (docs/proposals/item-order.md)', () => {
  // A made-up respiration section: three ideas, each building on the one before.
  const plan = [
    { id: 'ventilation', title: 'Moving air in and out', weight: 'key' },
    { id: 'tidal', title: 'Tidal versus flow-through breathing', weight: 'key', builds_on: ['ventilation'] },
    { id: 'counter', title: 'Countercurrent exchange in gills', weight: 'supporting', builds_on: ['tidal'] },
  ];
  const d = (id: string, term: string, idea: string): StudyItem => ({ id, type: 'definition', term, definition: `what ${term} means`, idea }) as unknown as StudyItem;
  const q = (id: string, question: string, idea?: string, difficulty = 'medium'): StudyItem =>
    ({ ...mcq(id, question), difficulty, ...(idea ? { idea } : {}) }) as unknown as StudyItem;
  const f = (id: string, front: string, idea: string): StudyItem => ({ ...card(id, front), idea }) as unknown as StudyItem;
  const withPlan = (items: StudyItem[], ideas: unknown = plan): Course =>
    ({ schema_version: '1.0', metadata: { title: 'T' }, sections: [{ id: 's', title: 'S', ideas, items }] }) as unknown as Course;
  const learnPlan = (items: StudyItem[], ideas?: unknown) =>
    buildSessionItems(withPlan(items, ideas), 'learn', { progress: {} }).filter((i) => i.type !== 'slides');
  const ideaCards = (idea: string, n: number): StudyItem[] => [
    d(`${idea}-d`, `${idea} term`, idea),
    ...Array.from({ length: n }, (_, k) => q(`${idea}-q${k}`, `A question on the ${idea} idea, number ${k}?`, idea)),
    f(`${idea}-f`, `Recall the ${idea} idea`, idea),
  ];

  it('teaches the ideas in the plan’s order, whatever order the file lists them in', () => {
    const items = learnPlan([...ideaCards('counter', 4), ...ideaCards('tidal', 4), ...ideaCards('ventilation', 4)]);
    const first = (idea: string) => items.findIndex((i) => i.id.startsWith(idea));
    expect(first('ventilation')).toBeLessThan(first('tidal'));
    expect(first('tidal')).toBeLessThan(first('counter'));
    // Each idea a step of its own here: enough to ask in each.
    expect(new Set(items.filter((i) => i.id.startsWith('tidal')).map((i) => i._step)).size).toBe(1);
    expect(stepOf(items, 'ventilation-d')).toBeLessThan(stepOf(items, 'tidal-d')!);
  });

  it('asks a question after the reading of its idea, even when it never says the term', () => {
    // The owner's Respiration lecture (2026-12-14): "breathes in and out
    // through the same opening" is tidal ventilation in other words, so word
    // matching put it a section early. Filed with its idea, it waits for it.
    const paraphrase = q('in-out', 'Why does Ventilation in and out through the same opening never empty the lungs?', 'tidal', 'hard');
    // Enough terms before it that the old way cuts them into two steps.
    const more = ['Operculum', 'Spiracle', 'Alveolus'].map((t) => d(`ventilation-${t}`, t, 'ventilation'));
    const vent = [d('ventilation-d', 'Ventilation', 'ventilation'), ...more, ...ideaCards('ventilation', 4).slice(1)];
    const tidal = [d('tidal-d', 'Tidal ventilation', 'tidal'), ...ideaCards('tidal', 2).slice(1)];
    const items = learnPlan([paraphrase, ...vent, ...tidal]);
    const at = (id: string) => items.findIndex((i) => i.id === id);
    expect(at('tidal-d')).toBeLessThan(at('in-out'));
    expect(stepOf(items, 'in-out')).toBeGreaterThanOrEqual(stepOf(items, 'tidal-d')!);
  });

  it('never splits an idea between steps, and lets small ideas share one', () => {
    const items = learnPlan([d('v', 'Ventilation', 'ventilation'), q('v1', 'Which moves air?', 'ventilation'), d('t', 'Tidal ventilation', 'tidal'), q('t1', 'Which is tidal?', 'tidal'), ...ideaCards('counter', 4)]);
    expect(stepOf(items, 'v1')).toBe(stepOf(items, 't1'));
    expect(new Set(items.filter((i) => i.id.startsWith('counter')).map((i) => i._step)).size).toBe(1);
  });

  it('reads an idea with nothing to ask but its term with the step before, never names it on the spot', () => {
    const items = learnPlan([...ideaCards('ventilation', 4), d('c', 'Countercurrent exchange', 'counter')]);
    expect(stepOf(items, 'c')).toBe(stepOf(items, 'ventilation-q0'));
    const at = (id: string) => items.findIndex((i) => i.id === id);
    // Read with the step's reading, then named a few cards on, as any term.
    expect(at('c')).toBeLessThan(at('ventilation-q0'));
  });

  it('on a whole made-up lecture, reads every idea before any card on it, in the plan’s order', () => {
    const c = JSON.parse(readFileSync('scripts/__fixtures__/ideas.study.json', 'utf8')) as Course;
    const items = buildSessionItems(c, 'learn', { progress: {} });
    const ideaOfId = new Map(c.sections.flatMap((s) => s.items.map((i) => [i.id, (i as { idea?: string }).idea])));
    const ideaAt = (i: SessionItem) => ideaOfId.get(i.type === 'recall' ? i.target.id : i.id);
    const read = new Set<string>();
    const late: string[] = [];
    items.forEach((i) => {
      if (i.type === 'definition') read.add(i.id);
      else if (phaseOf(i.type) !== 'read' && i.type !== 'slides') {
        // Every definition of the card's idea that this sitting shows is read before it.
        const own = items.filter((d) => d.type === 'definition' && ideaAt(d) === ideaAt(i) && ideaAt(i));
        if (own.some((d) => !read.has(d.id))) late.push(i.id);
      }
    });
    expect(late).toEqual([]);
    // Each planned section starts its ideas in the plan's order.
    for (const section of c.sections) {
      const plan = ((section as { ideas?: { id: string }[] }).ideas ?? []).map((e) => e.id);
      if (!plan.length) continue;
      const seen = [...new Set(items.filter((i) => i._sectionId === section.id).map(ideaAt).filter(Boolean))];
      expect(seen, section.id).toEqual(plan.filter((id) => seen.includes(id)));
    }
  });

  it('keeps the word matching for a lecture without a plan, or one whose cards mostly name no idea', () => {
    const plain = [...defs, mcq('early', 'What does Adenylyl cyclase make?'), mcq('late', 'What does Diacylglycerol switch on?')];
    const ids = (list: SessionItem[]) => list.map((i) => `${i.id}@${i._step}`);
    expect(ids(learnPlan(plain, undefined))).toEqual(ids(learn(plain)));
    expect(ids(learnPlan(plain))).toEqual(ids(learn(plain)));
  });
});
