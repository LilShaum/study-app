/**
 * Builds the prompt that asks an AI to make more practice on material the lecture already covers.
 * Aims at the gaps found by courseGaps and works from excerpts, not the original notes.
 */
import type { Course } from '@/schema/course';
import { ideaListBlock } from './ideaList';
import { sortedSections } from '../lecture/sortedSections';
import { itemPrompt } from '@/schema/fragment';
import { freshIdPrefix } from './idPrefix';
import { analyseCourseGaps } from './courseGaps';
import { ITEM_TYPES_SPEC, QUALITY_BAR_SPEC } from './generatorSpec';
import { sectionDensity } from '../checks/sectionDensity';
import { teacherNotesBlock } from './teacherNotes';
import { kindsOf, makeOnlyBlock, type MakeKind } from './makeKinds';
import { FILE_FALLBACK, handBackFile } from './handBack';

/** Keeps a very large course's prompt inside a sane clipboard paste. */
const MAX_EXCERPTS_PER_SECTION = 40;
/**
 * Higher than the excerpt cap on purpose. These are what the model checks
 * for duplicates against, and a stem is short — at 40 a 77-item section hid
 * 37 of its existing questions while the prompt told the model it could see
 * them all.
 */
const MAX_PROMPTS_PER_SECTION = 120;

const promptOf = itemPrompt;

/**
 * Builds the prompt for generating MORE practice on material the course
 * already covers — for when you've memorised the existing questions, or the
 * first pass tested a concept too lightly.
 *
 * The trick that makes this work without the original notes: every item
 * carries a `source_excerpt`, a quote or tight paraphrase of the passage it
 * came from. Collected and grouped by section, those excerpts are a
 * compressed reconstruction of the source — enough grounded material to write
 * genuinely new items from, while still obeying the rule that nothing may be
 * invented.
 *
 * That reconstruction is lossy, and the prompt says so: anything the notes
 * covered but the first pass skipped left no excerpt behind, so it cannot be
 * recovered from the course file alone. Pasting this into the same chat that
 * generated the course fixes that, because the original notes are still in
 * that conversation — so the prompt asks the model to prefer them when they
 * are there, and fall back to the excerpts when they aren't.
 *
 * The gap analysis is what stops this being "generate more of the same":
 * the app knows which defined terms are never tested and which sections have
 * nothing scorable, and names them as priorities.
 */
export function buildPractisePrompt(course: Course, notes = course.metadata.student_notes, kinds: readonly MakeKind[] = kindsOf(course)): string {
  const sections = sortedSections(course);
  const gaps = analyseCourseGaps(course);

  const sectionBlocks = sections
    .filter((s) => s.items.length > 0)
    .map((s) => {
      const excerpts = [
        ...new Set(
          s.items
            .map((i) => String(i.source_excerpt ?? '').trim())
            .filter(Boolean),
        ),
      ].slice(0, MAX_EXCERPTS_PER_SECTION);

      const shown = s.items.slice(0, MAX_PROMPTS_PER_SECTION);
      const covered = shown.map((i) => `    - [${i.type}] ${promptOf(i)}`).join('\n');
      // Say so when the list is cut, rather than let the model believe it
      // has seen everything it must not duplicate.
      const cut =
        s.items.length > shown.length
          ? `\n    (…and ${s.items.length - shown.length} more not listed — avoid the obvious rephrasings of the ones above)`
          : '';

      return [
        `### Section "${s.id}" — ${s.title}  (${s.items.length} items)`,
        '',
        '  Source material this section was built from:',
        excerpts.map((e) => `    • ${e}`).join('\n') || '    (none recorded)',
        '',
        '  Already tested here — do NOT rewrite these, write different ones:',
        (covered || '    (nothing yet)') + cut,
      ].join('\n');
    })
    .join('\n\n');

  const priorities: string[] = [];
  // First, as the course check and the dialog promise: slides that taught
  // more than the lecture asks about.
  const sparse = sectionDensity(course)?.sparse ?? [];
  if (sparse.length) {
    priorities.push(
      `- These sections have few items for the slides they come from, against the rest of the lecture. Read those slides again (from my notes if this chat has them) and write what they teach that no item asks yet, at the weight the spec gives it. Do these first:\n  ${sparse
        .map((s) => `"${s.title}" (${s.items} items for ${s.slides} slides)`)
        .join('; ')}`,
    );
  }
  if (gaps.untestedTerms.length) {
    priorities.push(
      `- These terms are DEFINED in the course, and the app asks for each by name, but no MCQ or flashcard makes the student use one — apply it, predict with it, or tell it apart from a neighbour. Write those items for these first:\n  ${gaps.untestedTerms.join(', ')}`,
    );
  }
  const mcqs = course.sections.flatMap((s) => s.items).filter((i) => i.type === 'mcq' && !i.set_aside);
  const easy = mcqs.filter((m) => m.difficulty === 'easy').length;
  const hard = mcqs.filter((m) => m.difficulty === 'hard').length;
  if (mcqs.length >= 8 && (hard < mcqs.length / 4 || easy > mcqs.length / 4)) {
    priorities.push(
      `- Of the ${mcqs.length} MCQs, ${easy} are easy and only ${hard} are hard. Write this round's MCQs at medium and hard, on what the definitions leave out or bury: the exceptions and qualifiers, the case that separates two neighbours, what follows when a step is blocked or missing, and why. See "MCQs carry the nuance" below.`,
    );
  }
  if (gaps.thinKeyTerms.length) {
    priorities.push(
      `- These are key terms (named in an objective or a section title), and only one MCQ or flashcard asks about each, so each can be learned as that one card. Ask each from the sides it is missing — tell it from its neighbour, use it on a case, predict from it, explain why — never another wording of the card it has:\n  ${gaps.thinKeyTerms.join(', ')}`,
    );
  }
  if (gaps.thinSections.length) {
    priorities.push(
      `- These sections have little or nothing that can be scored:\n  ${gaps.thinSections
        .map((s) => `"${s.title}" (${s.gradable} of ${s.total} items are gradable)`)
        .join('; ')}`,
    );
  }
  if (gaps.gradableRatio < 0.5) {
    priorities.push(
      `- Only ${gaps.gradableItems} of ${gaps.totalItems} items (${Math.round(gaps.gradableRatio * 100)}%) are questions, flashcards or problems. Everything else is read but never scored, so weight this round heavily toward those types.`,
    );
  }

  return `I want MORE PRACTICE on an Arborous course I already have. I am not
adding new subject matter — I want new questions on the material already in
this course, because I have worked through the existing ones.

**If this conversation still has my original notes, slides or textbook
material in it, use those as your source — they are complete.** If it does
not, use the source excerpts reproduced below: each item in my course recorded
a quote from the notes it came from, and they are grouped by section here.
Either way, the same rule holds — do not invent anything that is not in that
material.

What I want back:

- NEW items testing the SAME underlying facts in ways the existing items do
  not. Turn recall into application; ask what breaks when a step is removed;
  ask for the case that separates two things the notes contrast; apply a
  formula the course only states.
- Harder than what is already there. The existing items are the floor.
- Mostly \`mcq\` and \`flashcard\`, a \`multi\` where an idea has several
  things true of it that a student could confuse, and \`problem\` wherever
  the course has a method to carry out (a formula, code, a worked example):
  a new case to work, never one already here. The app already quizzes
  every definition by name, so another definition is only another name to
  recall; what I am short of is questions that make me use what the
  definitions say.
- Nothing that duplicates an existing item. The existing prompts are listed
  under each section below so you can check.

${priorities.length ? `Priorities for this round — the app worked these out from the course itself:\n\n${priorities.join('\n')}\n` : ''}
${handBackFile('practice-items')}, in this shape: just the sections you are adding to, each
holding ONLY the new items, compact (no indentation, each item on one line
of its own). Do not return the whole course. ${FILE_FALLBACK}

{
  "sections": [
    { "id": "<one of the section ids below>", "items": [ /* new items */ ] }
  ]
}

Every item needs an \`id\` starting with "${freshIdPrefix(course, 'more')}" (no id in the
course starts that way, so none can collide), a \`type\`, a \`source_excerpt\` quoting its
passage word for word and, when the slides are numbered, a \`source_page\` ("slide 12"). The exact
shape of each type, and the rules for what makes an item good rather than
merely valid, are below — they are the same rules the course was generated
under, and the app checks the result against them. Harder questions are
where the right answer most wants to grow a qualifying clause its
distractors lack, so the section on option shape matters most in this round.

════════ ITEM FORMAT ════════

${ITEM_TYPES_SPEC}

════════ QUALITY RULES ════════

${QUALITY_BAR_SPEC}

${makeOnlyBlock(kinds)}${ideaListBlock(course)}${teacherNotesBlock(notes)}════════ THE COURSE ════════

Title: ${course.metadata.title}${course.metadata.course_code ? `\nCourse code: ${course.metadata.course_code}` : ''}
${gaps.totalItems} items across ${sections.length} sections${
    Object.keys(gaps.byType).length
      ? ` — ${Object.entries(gaps.byType)
          .map(([t, n]) => `${n} ${t}`)
          .join(', ')}`
      : ''
  }

${sectionBlocks}
`;
}
