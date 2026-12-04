import { describe, expect, it } from 'vitest';
import type { Course, GraphicItem } from '@/schema/course';
import fixture from '../../../scripts/__fixtures__/figures.study.json';
import { figureQuestions } from './questions';
import { scoredEntries } from '../progress/scored';
import { buildSessionItems } from '../sessions/buildSessionItems';
import { testPool } from '../sessions/practiceTest';

const course = fixture as unknown as Course;
const graphics = course.sections.flatMap((s) => s.items) as GraphicItem[];
const byId = (id: string) => graphics.find((g) => g.id === id)!;

describe('questions asked on a figure', () => {
  it('asks a model its prediction, with the answer among the options', () => {
    const [q, ...rest] = figureQuestions(byId('g_mm'));
    expect(rest).toHaveLength(0);
    expect(q.figure.ask.kind).toBe('predict');
    expect(q.options[q.correct_index]).toBe('It stays the same');
    expect(q.options).toHaveLength(3);
  });

  it('asks each what-if of a system with the others as wrong options', () => {
    const qs = figureQuestions(byId('g_money'));
    expect(qs).toHaveLength(2);
    expect(qs[0].question).toBe('If banks stop lending, what follows?');
    for (const q of qs) {
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.figure.ask.kind).toBe('whatif');
    }
    expect(qs[0].options[qs[0].correct_index]).toMatch(/^Spending falls/);
  });

  it('asks which phase a process is in, at a moment inside that phase', () => {
    const qs = figureQuestions(byId('g_ap'));
    expect(qs.length).toBeGreaterThanOrEqual(1);
    for (const q of qs) {
      const ask = q.figure.ask;
      if (ask.kind !== 'phase' || q.figure.diagram.kind !== 'process') throw new Error('not a phase question');
      const phase = q.figure.diagram.phases.find((p) => ask.at >= p.from && ask.at < p.to)!;
      expect(q.options[q.correct_index]).toBe(phase.name);
    }
    // Two phases are too few to ask between.
    expect(figureQuestions(byId('g_rx'))).toHaveLength(0);
  });

  it('asks a comparison only on rows that tell the things apart', () => {
    const qs = figureQuestions(byId('g_sorts'));
    expect(qs.map((q) => q.question)).toEqual(['Extra memory: “n”. Which is it?']);
    expect(qs[0].options[qs[0].correct_index]).toBe('Merge sort');
  });

  it('asks nothing of a figure that is only a picture, or one with nothing stated to ask', () => {
    expect(figureQuestions(byId('g_pic'))).toHaveLength(0);
    expect(figureQuestions(byId('g_ci'))).toHaveLength(0);
  });

  it('is scored, comes back in every mode and on the test', () => {
    const ids = figureQuestions(byId('g_money')).map((q) => q.id);
    const scored = new Set(scoredEntries(graphics).map((e) => e.id));
    for (const id of ids) expect(scored.has(id)).toBe(true);
    const learn = buildSessionItems(course, 'learn', { sectionId: 's5' });
    const at = learn.findIndex((i) => i.id === 'g_money');
    const first = learn.findIndex((i) => i.id === ids[0]);
    // Read first, asked after, never straight after.
    expect(at).toBeGreaterThanOrEqual(0);
    expect(first).toBeGreaterThan(at);
    const quiz = buildSessionItems(course, 'quiz');
    expect(quiz.some((i) => i.id === ids[0])).toBe(true);
    const pool = testPool([{ courseId: 'c', course, covers: 'all' }]);
    expect(pool.some((q) => q.item.id === ids[0])).toBe(true);
  });
});
