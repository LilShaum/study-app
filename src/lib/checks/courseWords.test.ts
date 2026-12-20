import { describe, it, expect } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import { echoesSlide, plainWords, standInTerms } from './courseWords';

const lecture = (items: StudyItem[]): Course =>
  ({ schema_version: '1.0', metadata: { title: 'L' }, sections: [{ id: 's1', title: 'One', items }] }) as Course;
const card = (id: string, front: string, back: string, excerpt: string): StudyItem =>
  ({ id, type: 'flashcard', front, back, source_excerpt: excerpt, source_page: 'slide 2' }) as StudyItem;
const def = (id: string, term: string, definition: string, excerpt: string): StudyItem =>
  ({ id, type: 'definition', term, definition, source_excerpt: excerpt, source_page: 'slide 1' }) as StudyItem;
const mcq = (id: string, question: string, options: string[], excerpt: string, correct = 0): StudyItem =>
  ({ id, type: 'mcq', question, options, correct_index: correct, explanation: 'x', source_excerpt: excerpt, source_page: 'slide 3' }) as StudyItem;

describe('plain words', () => {
  it('drops case, possessives, hyphens and plurals', () => {
    expect(plainWords("Bird's one-way Lungs.")).toBe('bird one way lung');
  });
});

describe('stand-in terms', () => {
  it('finds everyday words the cards use where their own slide has the term', () => {
    const c = lecture([
      def('d', 'unidirectional ventilation', 'The medium enters at one point and leaves at another.', 'Unidirectional ventilation: medium enters at one point'),
      ...['flows', 'goes', 'moves', 'passes', 'runs'].map((verb, n) =>
        card(`f${n + 1}`, `Why water ${verb} one way over these gills?`, 'So the gills always meet fresh water.', 'Fish gills use unidirectional flow of water'),
      ),
    ]);
    expect(standInTerms(c)).toEqual([{ term: 'unidirectional', standIn: 'one way', items: ['f1', 'f2', 'f3', 'f4', 'f5'] }]);
  });

  it('follows the definition when the cards quote slides that never name the term', () => {
    const c = lecture([
      def('d', 'unidirectional ventilation', 'Unidirectional ventilation moves water one way over the gills.', 'Unidirectional ventilation: medium enters at one point'),
      card('b1', 'Is unidirectional ventilation one way?', 'Yes, water flows one way.', 'medium enters at one point'),
      card('b2', 'What makes unidirectional ventilation one way?', 'Valves.', 'medium enters at one point'),
      ...Array.from({ length: 10 }, (_, n) => card(`f${n}`, `How does water move one way in shark ${n}?`, 'The buccal pump.', 'Sharks expand the buccal cavity')),
    ]);
    const [s] = standInTerms(c);
    expect(s.standIn).toBe('one way');
    expect(s.term).toBe('unidirectional ventilation');
    expect(s.items).toHaveLength(10);
  });

  it('leaves alone a phrase the slides use, and a long word that is a term of its own', () => {
    const c = lecture([
      def('d', 'oxygen equilibrium curve', 'How saturation rises with partial pressure.', 'Oxygen equilibrium curve'),
      card('b1', 'What does the oxygen equilibrium curve plot against partial pressure?', 'Saturation.', 'Oxygen equilibrium curve'),
      card('b2', 'Where is the oxygen equilibrium curve steep in partial pressure?', 'In the middle.', 'Oxygen equilibrium curve'),
      ...Array.from({ length: 10 }, (_, n) => card(`f${n}`, `What partial pressure in tissue ${n}?`, 'Low.', 'PO2 in tissue')),
      ...[1, 2, 3, 4, 5].map((n) => card(`g${n}`, `Which way does blood go one way ${n}?`, 'Forward.', 'blood flows one way through the heart')),
    ]);
    expect(standInTerms(c)).toEqual([]);
  });
});

describe('the right answer that echoes the slide', () => {
  it('finds a right option that shares three more slide words than any wrong one', () => {
    const slide = 'Dead space air fills the trachea and bronchi and never reaches the alveoli for exchange';
    const c = lecture([
      mcq('m1', 'Why is dead space wasted?', ['It fills the trachea and bronchi and never reaches the alveoli', 'It is too warm', 'It is too humid', 'It holds carbon dioxide'], slide),
      mcq('m2', 'Why is dead space wasted?', ['It fills the trachea and never reaches the alveoli', 'It fills the bronchi but reaches the alveoli late', 'Exchange there is slow', 'It is too humid'], slide),
    ]);
    expect(echoesSlide(c)).toEqual(['m1']);
  });
});
