import { describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { keyFiguresOffered, keyFiguresPending, markFiguresDrawn } from './figuresReply';

const lecture = (metadata: Record<string, unknown>) =>
  ({ metadata: { title: 'Bio', ...metadata }, sections: [{ id: 's1', title: 'S', items: [{ id: 'q1', type: 'mcq' }] }] }) as unknown as Course;
const all = ['mcq', 'graphic'];

describe('the key figures', () => {
  it('only a lecture made in New lecture waits for them; an older one is never told it lacks them', () => {
    expect(keyFiguresPending(lecture({}), all)).toBe(false);
    expect(keyFiguresOffered(lecture({}), all)).toBe(true);
    expect(keyFiguresPending(lecture({ figures_waiting: true }), all)).toBe(true);
  });

  it('nothing waits or is offered without figures, or once they are drawn', () => {
    expect(keyFiguresPending(lecture({ figures_waiting: true }), ['mcq'])).toBe(false);
    expect(keyFiguresOffered(lecture({}), ['mcq'])).toBe(false);
    const drawn = markFiguresDrawn(lecture({ figures_waiting: true }), new Date('2026-12-20T12:00:00Z'));
    expect(drawn.metadata.figures_drawn).toBe('2026-12-20');
    expect(drawn.metadata.figures_waiting).toBeUndefined();
    expect(keyFiguresOffered(drawn, all)).toBe(false);
  });
});
