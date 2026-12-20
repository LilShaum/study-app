import { describe, it, expect } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import { buildSessionItems } from '../sessions/buildSessionItems';
import { kindOfItem, kindsIn } from '../sessions/practiceChoice';
import { answerPoints } from '../grading/answerPoints';
import { keyIdeaCards } from './keyIdeas';

const mcq = (id: string, idea: string): StudyItem =>
  ({ id, type: 'mcq', idea, question: `Q ${id}?`, options: ['a', 'b', 'c', 'd'], correct_index: 0, explanation: 'x', distractor_rationale: ['', 'x', 'y', 'z'], source_excerpt: 'x', source_page: 'slide 2' }) as StudyItem;

const lecture: Course = {
  schema_version: '1.0',
  metadata: { title: 'Respiration' },
  sections: [
    {
      id: 's1',
      title: 'Ventilation',
      ideas: [
        {
          id: 'unidirectional',
          title: 'Water flows in at one point and out at another',
          weight: 'key',
          slides: 'slides 10–12',
          recap: { name: 'Unidirectional ventilation', points: ['Medium enters at one point and leaves at another', 'Used by most water breathers', 'Allows countercurrent exchange'] },
        },
        { id: 'tidal', title: 'Air goes in and out the same way', weight: 'supporting', recap: { name: 'Tidal', points: ['In and out'] } },
        { id: 'history', title: 'Who first saw it', weight: 'key' },
      ],
      items: [mcq('m1', 'unidirectional'), mcq('m2', 'tidal')],
    },
  ],
} as Course;

describe('the Key ideas deck', () => {
  const [card] = keyIdeaCards(lecture.sections[0]);

  it('makes one card for each key idea with a recap, and none for the others', () => {
    expect(keyIdeaCards(lecture.sections[0]).map((c) => c.id)).toEqual(['unidirectional~key']);
    expect(card.front).toBe('Unidirectional ventilation');
    // Its slide and quote are the first card's on the idea, a real passage.
    expect(card.source_page).toBe('slide 2');
  });

  it('asks it as points to tick, its own kind in Practice', () => {
    expect(answerPoints(card)?.points).toHaveLength(3);
    expect(kindOfItem(card)).toBe('key-ideas');
    expect(kindsIn([lecture])).toContain('key-ideas');
  });

  it('is in Flashcards and Practice, never in Learn or a lecture with no plan', () => {
    expect(buildSessionItems(lecture, 'flashcards').map((i) => i.id)).toContain('unidirectional~key');
    expect(buildSessionItems(lecture, 'learn').map((i) => i.id)).not.toContain('unidirectional~key');
    const practice = { kinds: new Set(['key-ideas'] as const), which: new Set(['new'] as const), order: 'inorder' as const };
    expect(buildSessionItems(lecture, 'practice', { practice } as never).map((i) => i.id)).toEqual(['unidirectional~key']);
    const old = { ...lecture, sections: [{ ...lecture.sections[0], ideas: undefined }] } as Course;
    expect(keyIdeaCards(old.sections[0])).toEqual([]);
  });
});
