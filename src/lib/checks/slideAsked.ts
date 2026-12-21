/**
 * Whether a figure the app does not draw is asked about by the questions from its slide.
 */
import type { Course, StudyItem } from '@/schema/course';
import { normalizeDiagram } from '@/schema/diagram';
import { placesIn } from './sourceCoverage';

/**
 * The slides a place names, as keys two places can be compared by. The words
 * in front of the number are kept when they are not a numbered part ("Set 19
 * notes, slide 5", "Part A, slide 6"), so another file's slide 5 never passes
 * for this one; two spellings of one deck then stay apart, which only leaves
 * a figure reported.
 */
function slidesOf(text: string | undefined): string[] {
  if (!text) return [];
  const front = text.slice(0, Math.max(0, text.search(/\b(?:slides?|pages?|pp?\.)\s*\d/i))).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return placesIn(text).map((p) => `${p.key || front}#${p.unit}#${p.n}`);
}

/**
 * A figure left on its slide has nothing to set above a question
 * (lib/figures/questions, withItsFigure), so a question from the same slide
 * counts for it. Without that, 21 of the 23 such figures reported in five new
 * lectures were asked about already, and Add questions was offered for
 * nothing (2026-12-21). A figure the app draws is never answered here.
 */
export function askedFromSlide(course: Course): (g: Extract<StudyItem, { type: 'graphic' }>) => boolean {
  const asked = new Set<string>();
  for (const s of course.sections)
    for (const i of s.items)
      if (!i.set_aside && (i.type === 'mcq' || i.type === 'multi' || i.type === 'flashcard' || i.type === 'problem')) for (const k of slidesOf(i.source_page)) asked.add(k);
  return (g) => !normalizeDiagram(g.diagram) && [...slidesOf(g.source_page), ...slidesOf(g.where)].some((k) => asked.has(k));
}
