// The figure pass's own rules, quoted by heading like generator.md's.
import FIGURES_SPEC from '../../../prompts/figures.md?raw';
import type { Course, StudyItem } from '@/schema/course';
import { sortedSections } from '../lecture/sortedSections';
import { freshIdPrefix } from './idPrefix';
import { GRAPHIC_SPEC, specSection } from './generatorSpec';
import { teacherNotesBlock } from './teacherNotes';
import { FILE_FALLBACK, handBackFile } from './handBack';

export const WHICH_FIGURES_SPEC = specSection('## Which figures to draw', FIGURES_SPEC);
export const SCENE_SPEC = specSection('## Writing a scene', FIGURES_SPEC);

/**
 * The generator's graphic rules as this reply needs them: without the line
 * that asks for questions on each figure, since this reply writes none (the
 * app asks on what it draws). Left in, the prompt asked and then forbade.
 */
export const FIGURE_PASS_GRAPHIC_SPEC = GRAPHIC_SPEC.replace(/\s*These do not replace the figure's own items:[\s\S]*?`on_figure`\./, '');

/** How a figure the lecture already has is named to the AI: its id, so a redraw keeps it. */
function figureLine(i: Extract<StudyItem, { type: 'graphic' }>): string {
  const kind = i.diagram && typeof i.diagram === 'object' && 'kind' in i.diagram ? String((i.diagram as { kind: unknown }).kind) : i.svg ? 'drawn by hand' : 'not drawn, points to the slide';
  const where = i.where ? `, ${i.where}` : i.source_page ? `, ${i.source_page}` : '';
  return `    - ${i.id}: "${i.title}" (${kind}${where}${i.purpose ? `, ${i.purpose}` : ''})`;
}

/**
 * The figure pass (docs/proposals/figure-scenes.md §4, the owner's pick of
 * 2026-12-17): a short prompt, run after the lecture is made, that draws
 * only the few figures the lecture builds on most, with the AI's whole
 * effort on them, instead of figures squeezed in among two hundred cards and
 * coming out as "see slide N".
 *
 * Pasted into the chat that wrote the lecture, the model still has the
 * slides; a figure needs them, so without them it is told to write none.
 * The reply holds figures only (Add to lecture keeps only `graphic` items):
 * new ones go into their section, a redraw of one the lecture has comes back
 * under `corrections` with the same id, so the lecture never shows the
 * idea twice and keeps the figure where Learn already teaches it.
 */
export function buildFiguresPrompt(course: Course, notes = course.metadata.student_notes): string {
  const sections = sortedSections(course).filter((s) => s.items.some((i) => !i.set_aside));
  const sectionBlocks = sections
    .map((s) => {
      const live = s.items.filter((i) => !i.set_aside);
      const figures = live.filter((i): i is Extract<StudyItem, { type: 'graphic' }> => i.type === 'graphic');
      const terms = live.flatMap((i) => (i.type === 'definition' ? [i.term] : []));
      return [
        `### Section "${s.id}" — ${s.title}${s.source_range ? `  (${s.source_range})` : ''}`,
        ...(s.builds_to ? [`  Builds to: ${s.builds_to}`] : []),
        terms.length ? `  Its terms: ${terms.join(', ')}` : '',
        figures.length ? ['  Figures it has:', ...figures.map(figureLine)].join('\n') : '  Figures it has: (none)',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');

  return `I want the FIGURES of an Arborous lecture I already have drawn properly.
The lecture's cards are done. What it needs now is the few figures its ideas
rest on, drawn so I can step through them and be asked on them, as if the
teacher drew them on the board for me. I may never have been to this
lecture, so these figures are how I see what the slides only list.

**Draw from my slides or notes, which this conversation has.** If it does
not have them, say so and write no figures: a figure needs the slide it
comes from.

${WHICH_FIGURES_SPEC.replace(/^## .*\n+/, '')}

${handBackFile('figures')} in this shape, compact (each item on one line of
its own). ${FILE_FALLBACK}

{
  "sections": [
    { "id": "<one of the section ids below>", "items": [ /* new graphic items */ ] }
  ],
  "corrections": [ /* figures the lecture already has, redrawn, each under its own id */ ]
}

A new figure's \`id\` starts with "${freshIdPrefix(course, 'fig')}" (no id in the
lecture starts that way, so none can collide). Use the lecture's own terms
(listed under each section) for every label and note, never a stand-in.

════════ HOW TO DRAW A MOVING FIGURE ════════

${SCENE_SPEC.replace(/^## .*\n+/, '')}

════════ THE OTHER KINDS, AND THE GRAPHIC ITEM ════════

${FIGURE_PASS_GRAPHIC_SPEC}

Where these rules point to Pass 3 or "Writing the narration": a figure's
\`why\` is one to three sentences on what to look at in the drawing and why
it matters here, in the slides' words, never what the answer is;
\`purpose\` is \`"know"\` for every figure you draw now. Write no questions in
this reply: the app asks on every figure it draws. The other fields:
- \`where\` and \`source_page\`: its slide, with the file when there are
  several: \`"Part 2, slide 14"\`. The slide's printed number, or, unnumbered,
  its place counted from the first slide, top to bottom where a page holds
  several. Never the PDF page.
- \`source_excerpt\`: the slide's own words the figure draws from, quoted.
- \`difficulty\`: the word \`"easy"\`, \`"medium"\` or \`"hard"\`, never a number.
- \`tags\`: a few of its section's terms, listed below, spelled as listed.

${teacherNotesBlock(notes)}════════ THE LECTURE ════════

Title: ${course.metadata.title}${course.metadata.course_code ? `\nCourse code: ${course.metadata.course_code}` : ''}

${sectionBlocks}
`;
}
