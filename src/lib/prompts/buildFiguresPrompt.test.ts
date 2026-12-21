import { describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { buildFiguresPrompt, FIGURE_PASS_GRAPHIC_SPEC, SCENE_SPEC, WHICH_FIGURES_SPEC } from './buildFiguresPrompt';
import { GRAPHIC_SPEC } from './generatorSpec';

const course = {
  metadata: { title: 'Gas exchange', course_code: 'BIO 1' },
  sections: [
    {
      id: 's1',
      title: 'Birds',
      source_range: 'slides 20-28',
      items: [
        { id: 'd1', type: 'definition', term: 'parabronchi', definition: 'the bird lung tubes', difficulty: 'easy', tags: [] },
        { id: 'g1', type: 'graphic', title: 'Air through a bird', where: 'slide 26', purpose: 'know', diagram: { kind: 'cycle', parts: [] }, difficulty: 'medium', tags: [] },
      ],
    },
    { id: 's2', title: 'Fish', items: [{ id: 'q1', type: 'flashcard', front: 'Gills?', back: 'Yes', difficulty: 'easy', tags: [] }] },
  ],
} as unknown as Course;

describe('the figure pass prompt', () => {
  it('quotes its own rules, which exist', () => {
    expect(WHICH_FIGURES_SPEC).toContain('three to six figures');
    expect(SCENE_SPEC).toContain('"kind": "scene"');
    expect(SCENE_SPEC).toContain('"via"?');
  });

  it('lists each section with the figures it has, by id, so a redraw keeps its place', () => {
    const p = buildFiguresPrompt(course);
    expect(p).toContain('### Section "s1" — Birds  (slides 20-28)');
    expect(p).toContain('- g1: "Air through a bird" (cycle, slide 26, know)');
    expect(p).toContain('Its terms: parabronchi');
    expect(p).toContain('Figures it has: (none)');
    expect(p).toContain('"corrections"');
  });

  // The first real run answered difficulty with numbers and cited bare page
  // numbers: the reply was refused on upload (12-18).
  it('says every field a figure carries, in the form the app reads', () => {
    const p = buildFiguresPrompt(course);
    expect(p).toContain('`"easy"`, `"medium"` or `"hard"`, never a number');
    expect(p).toContain('`"Part 2, slide 14"`');
    expect(p).toMatch(/Never the PDF page/);
    expect(p).toMatch(/`source_excerpt`: the slide's own words/);
  });

  it('asks for no figures without the slides, and gives new ones ids that cannot collide', () => {
    const p = buildFiguresPrompt(course);
    expect(p).toMatch(/write no figures/);
    expect(p).toContain('starts with "fig1_"');
    // The generator's own graphic rules ride along, so every other kind is described once.
    expect(p).toContain('"kind": "flow"');
  });

  it('never asks for questions on a figure and then forbids them', () => {
    const p = buildFiguresPrompt(course);
    // The generator's graphic rules ask for questions on each `know` figure; this reply writes none.
    expect(GRAPHIC_SPEC).toContain('still needs questions');
    expect(p).not.toContain('still needs questions');
    expect(p).not.toContain('even where these rules ask');
    expect(p).toMatch(/Write no questions in\s+this reply/);
    // Only that sentence goes: the rest of the graphic rules stay.
    expect(FIGURE_PASS_GRAPHIC_SPEC.length).toBeLessThan(GRAPHIC_SPEC.length);
    expect(GRAPHIC_SPEC.length - FIGURE_PASS_GRAPHIC_SPEC.length).toBeLessThan(200);
    expect(p).toContain('`phases`.');
  });
});
