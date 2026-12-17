import { beforeEach, describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { bookmarkResolves, useResumeStore, type Bookmark } from './resume';
import { useSessionStore } from './session';

const course = {
  schema_version: '1.0',
  metadata: { title: 'T' },
  sections: [
    {
      id: 's1',
      title: 'One',
      order: 1,
      items: [
        { id: 'a', type: 'definition', term: 'a', definition: 'd' },
        { id: 'b', type: 'flashcard', front: 'b', back: 'x' },
        { id: 'c', type: 'mcq', question: 'c', options: ['1', '2'], correct_index: 0 },
      ],
    },
  ],
} as unknown as Course;

const bookmark = (extra: Partial<Bookmark> = {}): Bookmark => ({
  mode: 'learn',
  sectionId: null,
  itemId: 'b',
  index: 1,
  total: 3,
  updatedAt: Date.now(),
  ...extra,
});

beforeEach(() => {
  useResumeStore.setState({ byCourse: {} });
});

describe('useResumeStore', () => {
  it('keeps one bookmark per course, the most recent winning', () => {
    useResumeStore.getState().save('c1', bookmark());
    useResumeStore.getState().save('c1', bookmark({ mode: 'quiz', itemId: 'c', index: 2 }));
    expect(useResumeStore.getState().getBookmark('c1')).toMatchObject({ mode: 'quiz', itemId: 'c' });
  });

  it('returns null for a course with no bookmark', () => {
    expect(useResumeStore.getState().getBookmark('nope')).toBeNull();
  });

  it('clears and restores, for delete-with-undo', () => {
    const b = bookmark();
    useResumeStore.getState().save('c1', b);
    useResumeStore.getState().clear('c1');
    expect(useResumeStore.getState().getBookmark('c1')).toBeNull();
    useResumeStore.getState().restore('c1', b);
    expect(useResumeStore.getState().getBookmark('c1')).toEqual(b);
  });

  it('restoring nothing is a no-op rather than storing a null', () => {
    useResumeStore.getState().restore('c1', null);
    expect(useResumeStore.getState().byCourse).toEqual({});
  });
});

describe('session init — resuming', () => {
  it('starts at the bookmarked item', () => {
    // Learn serves the section's first card, a, b, a's typed term, then c.
    useSessionStore.getState().init('c1', course, 'learn', undefined, 'c');
    expect(useSessionStore.getState().index).toBe(4);
    expect(useSessionStore.getState().resumed).toBe(true);
  });

  it('resumes a bookmark on a definition at its recall question, in modes that ask rather than show', () => {
    // Bookmarks saved before typed recall existed point at the definition.
    useSessionStore.getState().init('c1', course, 'weakest', undefined, 'a');
    const { items, index, resumed } = useSessionStore.getState();
    expect(resumed).toBe(true);
    expect(items[index].id).toBe('a~recall');
  });

  it('falls back to the start when the item is gone', () => {
    // The item was edited away, or this mode filters it out.
    useSessionStore.getState().init('c1', course, 'learn', undefined, 'deleted-item');
    expect(useSessionStore.getState().index).toBe(0);
    expect(useSessionStore.getState().resumed).toBe(false);
  });

  it('resolves the id against the mode’s own list, not the course order', () => {
    // 'c' is the third item of the course but the only item quiz serves.
    useSessionStore.getState().init('c1', course, 'quiz', undefined, 'c');
    expect(useSessionStore.getState().index).toBe(0);
  });

  it('starts at the beginning when no bookmark is passed', () => {
    useSessionStore.getState().init('c1', course, 'learn');
    expect(useSessionStore.getState().index).toBe(0);
    expect(useSessionStore.getState().resumed).toBe(false);
  });

  it('tracks the section of the item it resumed at, not the first item', () => {
    useSessionStore.getState().init('c1', course, 'learn', undefined, 'c');
    expect(useSessionStore.getState().activeSectionId).toBe('s1');
  });
});

describe('bookmarkResolves', () => {
  const course = {
    schema_version: '1.0',
    metadata: { title: 'T' },
    sections: [{ id: 's1', title: 'One', items: [{ id: 'd1', type: 'definition', term: 't', definition: 'd' }] }],
  } as unknown as Course;
  const at = (itemId: string, sectionId: string | null = null): Bookmark => ({ mode: 'today', sectionId, itemId, index: 3, total: 9, updatedAt: 0 });

  it('finds an item that is in the course', () => {
    expect(bookmarkResolves(course, at('d1'))).toBe(true);
    expect(bookmarkResolves(course, at('gone'))).toBe(false);
    expect(bookmarkResolves(course, at('d1', 'other'))).toBe(false);
  });

  it('finds a typed-recall card, which is scored under an id the file does not hold', () => {
    expect(bookmarkResolves(course, at('d1~recall'))).toBe(true);
    expect(bookmarkResolves(course, at('d1~recall', 's1'))).toBe(true);
  });
});

describe('resumesOnOpen', () => {
  it('picks Learn up where it was left, Today within the day, Practice only on Continue', async () => {
    const { resumesOnOpen } = await import('./resume');
    const now = new Date(2026, 9, 26, 15).getTime();
    expect(resumesOnOpen('learn', { updatedAt: now - 3 * 86_400_000 }, now)).toBe(true);
    expect(resumesOnOpen('today', { updatedAt: now - 3_600_000 }, now)).toBe(true);
    expect(resumesOnOpen('today', { updatedAt: now - 86_400_000 }, now)).toBe(false);
    for (const mode of ['mixed', 'quiz', 'flashcards', 'definitions', 'weakest', 'review', 'missed'] as const)
      expect(resumesOnOpen(mode, { updatedAt: now }, now)).toBe(false);
  });
});

describe('a reload on the sitting picks it up (shakedown, 2026-11-29)', () => {
  it('resumes any mode after a reload within two hours, and not after', async () => {
    const { resumesOnOpen } = await import('./resume');
    const now = new Date(2026, 10, 29, 20).getTime();
    for (const mode of ['practice', 'quiz', 'adaptive', 'flashcards'] as const) {
      expect(resumesOnOpen(mode, { updatedAt: now - 10 * 60_000 }, now, true)).toBe(true);
      expect(resumesOnOpen(mode, { updatedAt: now - 3 * 3_600_000 }, now, true)).toBe(false);
      expect(resumesOnOpen(mode, { updatedAt: now - 10 * 60_000 }, now, false)).toBe(false);
    }
  });

  it('counts the reload once, for the first sitting opened after it', async () => {
    const { takeReload } = await import('./resume');
    takeReload();
    expect(takeReload()).toBe(false);
  });
});

describe('Learn picks up where it was, not at the earliest gap (the owner, 2026-12-17)', () => {
  const sec = (n: number) => ({
    id: `s${n}`,
    title: `Part ${n}`,
    order: n,
    items: [
      { id: `e${n}`, type: 'explain', title: `Idea ${n}`, text: 'Text.' },
      { id: `q${n}a`, type: 'mcq', question: `First on ${n}?`, options: ['1', '2'], correct_index: 0 },
      { id: `q${n}b`, type: 'mcq', question: `Second on ${n}?`, options: ['1', '2'], correct_index: 0 },
      { id: `q${n}c`, type: 'mcq', question: `Third on ${n}?`, options: ['1', '2'], correct_index: 0 },
    ],
  });
  const three = { schema_version: '1.0', metadata: { title: 'L' }, sections: [sec(1), sec(2), sec(3)] } as unknown as Course;
  const done = { got: 1, missed: 0, lastSeen: Date.now() - 60_000, stability: 2, lastGot: true };

  it('resumes after the card on screen when that card was answered before leaving', async () => {
    const { useProgressStore } = await import('./progress');
    // Part 1 has one question skipped; part 2 is done; in part 3 the first was answered, then the app was closed.
    useProgressStore.setState({ byCourse: { L: { q1a: done, q1c: done, q2a: done, q2b: done, q2c: done, q3a: done } } });
    useSessionStore.getState().init('L', three, 'learn', undefined, 'q3a');
    const { items, index } = useSessionStore.getState();
    expect(items[index].id).toBe('q3b');
    useProgressStore.setState({ byCourse: {} });
  });

  it('keeps Learn’s place when another way of studying saves its own bookmark in between', () => {
    useResumeStore.getState().save('L', bookmark({ itemId: 'q3b', index: 9 }));
    useResumeStore.getState().save('L', bookmark({ mode: 'flashcards', itemId: 'q1a', index: 0 }));
    expect(useResumeStore.getState().getBookmark('L')).toMatchObject({ mode: 'flashcards', learnAt: { itemId: 'q3b', sectionId: null } });
    useResumeStore.getState().save('L', bookmark({ mode: 'quiz', itemId: 'q2a', index: 0 }));
    expect(useResumeStore.getState().getBookmark('L')?.learnAt).toEqual({ itemId: 'q3b', sectionId: null });
  });
});
