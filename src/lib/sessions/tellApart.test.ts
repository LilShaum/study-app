import { describe, it, expect } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { answered } from '@/store/progress';
import { buildSessionItems } from './buildSessionItems';
import { tellApartCards, termFamilies } from './tellApart';

const def = (id: string, term: string, definition: string, extra: Partial<StudyItem> = {}): StudyItem =>
  ({ id, type: 'definition', term, definition, source_excerpt: `${term}: ${definition}`, source_page: 'slide 4', ...extra }) as StudyItem;

const lecture: Course = {
  schema_version: '1.0',
  metadata: { title: 'Respiration' },
  sections: [
    {
      id: 's1',
      title: 'Ventilation',
      items: [
        def('d1', 'Nondirectional ventilation', 'The medium flows past the surface in an unpredictable way.'),
        def('d2', 'Tidal ventilation', 'The medium moves in and out through the same opening.'),
        def('d3', 'Unidirectional ventilation', 'The medium enters at one point and leaves at another.'),
        def('d4', 'Spirometer', 'A device that measures the air moved in and out of the lungs.'),
        def('d5', 'Spirograph', 'A trace of lung volume over time.', { related_terms: ['Spirometer'] }), def('d6', 'Pepsin', 'An enzyme that breaks proteins.', { related_terms: ['Spirometer'] }),
      ],
    },
  ],
} as Course;

const NOW = Date.UTC(2026, 11, 20, 12);
const day = 86_400_000;
const seen = (...ids: string[]): Record<string, ItemResult> =>
  Object.fromEntries(ids.map((id) => [`${id}~recall`, answered(undefined, true, NOW - day)]));

describe('telling linked terms apart', () => {
  it('finds families by the last word of the name, and by related terms', () => {
    const fam = termFamilies(lecture).map((g) => g.map((d) => d.id));
    expect(fam).toEqual([['d1', 'd2', 'd3'], ['d4', 'd5']]);
  });

  it('waits until two of a family are met', () => {
    expect(tellApartCards(lecture, seen('d2'), NOW)).toEqual([]);
    const [card] = tellApartCards(lecture, seen('d2', 'd3'), NOW);
    expect(card.type).toBe('mcq');
    expect(card.question).toMatch(/^Which is (Tidal|Unidirectional) ventilation, not (Tidal|Unidirectional) ventilation\?$/);
    expect(card.type === 'mcq' && card.options).toHaveLength(2);
  });

  it('asks only a couple of new ones a sitting, and an answered one again only when due', () => {
    const p = seen('d1', 'd2', 'd3', 'd4', 'd5');
    expect(tellApartCards(lecture, p, NOW, 1)).toHaveLength(1);
    const [card] = tellApartCards(lecture, p, NOW);
    const after = { ...p, [card.id]: answered(undefined, true, NOW) };
    expect(tellApartCards(lecture, after, NOW + 60_000).map((c) => c.id)).not.toContain(card.id);
  });

  it('a first one waits until nothing new is left to learn, and never comes in Learn', () => {
    const apart = (mode: 'review' | 'today' | 'learn', progress: Record<string, ItemResult>, minutes = 60) =>
      buildSessionItems(lecture, mode, { progress, now: NOW, minutes }).filter((i) => i.id.endsWith('~apart'));
    // d1, d4, d5, d6 not yet met: new cards come first, in Today and Review.
    const some = seen('d2', 'd3');
    expect(apart('today', some)).toEqual([]);
    expect(apart('review', some, Infinity)).toEqual([]);
    // Every card started: now there is time for them.
    const all = seen('d1', 'd2', 'd3', 'd4', 'd5', 'd6');
    expect(apart('today', all).length).toBeGreaterThan(0);
    expect(apart('review', all, Infinity).length).toBeGreaterThan(0);
    expect(apart('learn', all)).toEqual([]);
    // One already asked comes back when it is due, even with d4 to d6 still new.
    const id = apart('today', all)[0].id;
    const later = { ...seen('d1', 'd2', 'd3'), [id]: answered(undefined, true, NOW - 60 * day) };
    expect(apart('review', later, Infinity).map((i) => i.id)).toContain(id);
  });

  it('takes only the time left in a Today sitting, never due cards\' time', () => {
    const all = seen('d1', 'd2', 'd3', 'd4', 'd5', 'd6');
    const today = (minutes: number) => buildSessionItems(lecture, 'today', { progress: all, now: NOW, minutes }).map((i) => i.id);
    // Two minutes hold only some of the six due cards: none to tell apart.
    const short = today(2);
    expect(short.length).toBeGreaterThan(0);
    expect(short.some((id) => id.endsWith('~apart'))).toBe(false);
    // Five hold all six, then the tell-apart cards after them.
    const long = today(5);
    const firstApart = long.findIndex((id) => id.endsWith('~apart'));
    expect(firstApart).toBeGreaterThanOrEqual(6);
  });
});
