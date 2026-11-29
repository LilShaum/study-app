import { describe, expect, it } from 'vitest';
import { parseFrom, sessionHome } from './sessionHome';

describe('sessionHome', () => {
  it('goes back to the class page when Today or the adaptive quiz was started there', () => {
    expect(sessionHome({ courseId: 'a', classCode: 'STAT 255', from: 'class' })).toEqual({ home: '/class/STAT%20255', homeLabel: 'Back to STAT 255' });
    // A mixed adaptive quiz is also a class Practice-shaped sitting; the class page still wins.
    expect(sessionHome({ courseId: 'a', classCode: 'STAT 255', practiceClass: 'STAT 255', from: 'class' }).home).toBe('/class/STAT%20255');
  });

  it('goes back to the Library when started from its suggestions', () => {
    expect(sessionHome({ courseId: 'a', classCode: 'X', from: 'library' })).toEqual({ home: '/', homeLabel: 'Back to Library' });
    expect(sessionHome({ courseId: 'a', from: 'library' }).home).toBe('/');
  });

  it('keeps the old homes for links that say nothing (bookmarks, old links, the lecture page)', () => {
    expect(sessionHome({ courseId: 'a' })).toEqual({ home: '/study/a', homeLabel: 'Back to lecture' });
    expect(sessionHome({ courseId: 'a', classCode: 'X', practiceClass: 'X' })).toEqual({ home: '/class/X/practice', homeLabel: 'Back to Practice' });
    // from=class with no class to go to falls back rather than linking to /class/undefined.
    expect(sessionHome({ courseId: 'a', from: 'class' }).home).toBe('/study/a');
  });

  it('ignores a from it does not know', () => {
    expect(parseFrom('class')).toBe('class');
    expect(parseFrom('library')).toBe('library');
    expect(parseFrom('//evil.example')).toBeUndefined();
    expect(parseFrom(null)).toBeUndefined();
  });
});
