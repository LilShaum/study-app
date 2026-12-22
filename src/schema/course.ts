import { z } from 'zod';
import { DiagramField } from './diagram';

/* ============================================================
   .study.json SCHEMA — must match the vanilla app's format exactly.
   Objects are "loose" (unknown keys pass through) so that importing
   and re-exporting a course is lossless, and so a slightly newer
   generator output isn't rejected outright.
   ============================================================ */

export const SCHEMA_VERSION = '1.0' as const;

export const DifficultySchema = z.enum(['easy', 'medium', 'hard']);
export type Difficulty = z.infer<typeof DifficultySchema>;

const itemBase = {
  id: z.string().min(1),
  difficulty: DifficultySchema.optional(),
  tags: z.array(z.string()).optional(),
  // Short quote/paraphrase of the source notes this item is drawn from.
  // Optional (old files won't have it), but the generator is now required
  // to fill it in — it's the main lever against fabricated content, and
  // lets a student spot-check an item against their own notes.
  source_excerpt: z.string().optional(),
  // Where that passage is in the student's material, unit included: "slide
  // 12", "slides 12–13", "page 4" (docs/proposals/trust.md). Shown beside
  // the passage so a card can be checked against the deck in seconds, and
  // counted by the lecture check to find slides nothing came from. A bare
  // number is kept as written; anything malformed is dropped, never the item.
  source_page: z.preprocess(
    (v) => (typeof v === 'number' ? String(v) : typeof v === 'string' && v.trim() ? v.trim().slice(0, 60) : undefined),
    z.string().optional(),
  ),
  // Set aside by the student while studying: kept in the file, out of every
  // session, plan and count, and put back from the lecture's Set aside list.
  // "wrong" also goes to the Fix prompt. Dropped from shared copies.
  set_aside: z.object({ reason: z.enum(['not-needed', 'wrong']), at: z.number() }).optional(),
  // The figure (a graphic's id) a question is about, drawn above it when
  // asked: "which pattern of change…" means nothing without the graph.
  on_figure: z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 120) : undefined), z.string().optional()),
  // The idea this card is for: the id of one entry in its own section's
  // `ideas`, where the card is filed (docs/proposals/prompt-ideas.md). Written by the
  // generator as it plans, so the app can order, check and gather cards by
  // what they teach rather than by the words they share. Optional: older
  // files and other AIs' files have none, and anything malformed is dropped,
  // never the card.
  idea: z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : undefined), z.string().optional()),
};

export const McqItemSchema = z.looseObject({
  ...itemBase,
  type: z.literal('mcq'),
  question: z.string(),
  options: z.array(z.string()).min(2),
  correct_index: z.number().int().min(0),
  explanation: z.string().optional(),
  // One short reason per wrong option (same order as `options`) for why
  // it's plausible but incorrect — forces real distractors instead of
  // filler like "None of the above".
  distractor_rationale: z.array(z.string()).optional(),
});

/**
 * Select all that apply: several statements about one idea, each true or
 * false of it, so each is a judgement of its own and none can be found by
 * striking out the rest (docs/proposals/multi-select.md). Marked all or
 * nothing: right only when every true statement is picked and no false one.
 *
 * A key that is empty or names a statement that is not there still loads,
 * as an mcq's out-of-range `correct_index` does: refusing the whole lecture
 * over one question would cost the student every other card in it. The card
 * then says the fault is the file's and scores nothing, and the lecture
 * check names it (lib/checks/courseHealth, lib/grading/multiKey).
 */
export const MultiItemSchema = z.looseObject({
  ...itemBase,
  type: z.literal('multi'),
  question: z.string(),
  options: z.array(z.string()).min(3),
  /** The indices, in `options`, of the true statements. */
  correct: z.array(z.number().int().min(0)),
  /** One reason per statement, in the same order: why it is true, or why it is false. */
  option_rationale: z.array(z.string()).optional().catch(undefined),
  explanation: z.string().optional(),
});

export const FlashcardItemSchema = z.looseObject({
  ...itemBase,
  type: z.literal('flashcard'),
  front: z.string(),
  back: z.string(),
  hint: z.string().optional(),
});

export const DefinitionItemSchema = z.looseObject({
  ...itemBase,
  type: z.literal('definition'),
  term: z.string(),
  definition: z.string(),
  example_sentence: z.string().optional(),
  related_terms: z.array(z.string()).optional(),
  also_known_as: z.array(z.string()).optional(),
});

export const ExampleItemSchema = z.looseObject({
  ...itemBase,
  type: z.literal('example'),
  title: z.string(),
  context: z.string().optional(),
  steps: z.array(z.string()).optional(),
  takeaway: z.string().optional(),
});

/**
 * A key idea explained the way a tutor would say it in class: what it is,
 * why, and how it links to what came before. Read in Learn just before the
 * questions on it; never scored (the owner, 2026-10-26: the app must help a
 * student reach understanding "even if the user has never been to lecture").
 */
export const ExplainItemSchema = z.looseObject({
  ...itemBase,
  type: z.literal('explain'),
  title: z.string(),
  text: z.string(),
});

/**
 * A problem to work out, as an exam sets it: a calculation, code to trace or
 * write, a reaction to predict, a proof (the owner, 2026-10-29: a computer
 * science student found the app "mainly good for multiple choice", not for
 * "software development classes or math centered classes"). The student
 * works it, then checks: a number or a short exact answer is checked by the
 * app (lib/grading/problemAnswer), anything else against the worked steps.
 */
export const ProblemItemSchema = z.looseObject({
  ...itemBase,
  type: z.literal('problem'),
  question: z.string(),
  /** Shown exactly as written, in a fixed-width font: the code it asks about, a matrix, a table of data. */
  code: z.string().optional(),
  /**
   * The final answer, when it can be typed and checked: a number (its unit
   * apart) or a short exact text. None for an expression, a structure, a
   * proof or code to write: the student checks their work against the steps.
   */
  answer: z.union([z.number(), z.string()]).optional().catch(undefined),
  unit: z.string().optional(),
  /** Other ways a text answer can be written. */
  accept: z.array(z.string()).optional().catch(undefined),
  /** How far a number may be off, as a share of it (0.01 is 1%, the default). */
  tolerance: z.number().positive().max(1).optional().catch(undefined),
  /** The worked solution, a move and its reason each; the app shows them one at a time as hints. */
  steps: z.array(z.string()).min(1),
  /** The method in a sentence, to use next time. */
  takeaway: z.string().optional(),
  /** Answers a specific mistake leads to, each with what went wrong. */
  mistakes: z
    .array(z.looseObject({ answer: z.union([z.number(), z.string()]), why: z.string() }))
    .optional()
    .catch(undefined),
});

/**
 * A piece of the narration the slides leave out: what a run of slides builds
 * to, or why a figure was put on the screen (docs/proposals/narration.md).
 * Read forgivingly: it frames what is studied and is never scored, so an
 * over-long one is cut at its last whole sentence rather than dropped, and it
 * never rejects the lecture around it.
 */
export const narration = (maxLength: number) =>
  z.preprocess((v) => {
    const text = typeof v === 'string' ? v.trim() : '';
    if (!text) return undefined;
    if (text.length <= maxLength) return text;
    const kept = text.slice(0, maxLength);
    const end = Math.max(kept.lastIndexOf('. '), kept.lastIndexOf('? '), kept.lastIndexOf('! '));
    return end > 0 ? kept.slice(0, end + 1) : kept;
  }, z.string().optional());

export const GraphicItemSchema = z.looseObject({
  ...itemBase,
  type: z.literal('graphic'),
  title: z.string(),
  /**
   * The figure described as parts and links, which the app draws and makes
   * interactive (schema/diagram.ts). Preferred over `svg`.
   */
  diagram: DiagramField,
  /** A hand-drawn figure, for what no diagram kind fits. Absent for a figure in the student's own material that the generator cannot honestly redraw. */
  svg: z.string().optional(),
  alt_text: z.string().optional(),
  caption: z.string().optional(),
  /**
   * Why the figure is on the screen and what to look at in it: the sentences
   * that went with it and are not on the slide (docs/proposals/narration.md).
   */
  why: narration(600),
  /**
   * Whether the figure is there to be known or to paint the picture, which
   * the generator's Pass 1 already decides: `know` for a pathway, cycle or
   * structure the slide's text talks about, or a plot whose pattern is a
   * result the lecture relies on; `picture` for one that makes an idea
   * concrete. A graphic is read, and only asked about through what its
   * diagram states (lib/figures/questions), so `know` is what lets the
   * lecture check notice that nothing in the lecture asks about it.
   */
  purpose: z.enum(['know', 'picture']).optional().catch(undefined),
  /**
   * Questions the app asks on this figure (lib/figures: a sketch, a cut, a
   * join to another figure, all ids `<this id>~…`) that the student set
   * aside while studying, by the question's id: the one question, not the
   * figure, out of study, its words kept to list it on the Set aside page.
   * Never part of Fix, which rewrites the lecture, not the app's questions.
   */
  asks_aside: z
    .record(z.string().max(200), z.object({ reason: z.enum(['not-needed', 'wrong']), at: z.number(), question: z.string().max(300) }))
    .optional()
    .catch(undefined),
  /**
   * Where the figure is in the student's own material, unit included ("slide
   * 10", "page 4", "figure 3.2"), or the title of its slide when the source
   * has no numbers. Trimmed rather than dropped: a long one ("the slide
   * titled X, shown again on Y") still finds the figure, and dropping it
   * would leave the student nowhere to look.
   */
  where: narration(200),
  /**
   * Connections the lecture itself makes from this figure to others, by the
   * shared names of their parts (a part's `term`, schema/diagram.ts): the
   * slides say sympathetic activity raises blood pressure, and the steps are
   * drawn on two figures. The app asks only these, never chains it could
   * find on its own, since a chain of true steps can still reach a
   * conclusion the lecture never makes (lib/figures/chains).
   */
  joins: z
    .preprocess(
      (v) => (Array.isArray(v) ? v.filter((j) => j && typeof j === 'object' && typeof j.from === 'string' && typeof j.to === 'string').slice(0, 4) : undefined),
      z.array(z.looseObject({ from: z.string().max(60), to: z.string().max(60), says: z.string().max(300).optional().catch(undefined) })).optional(),
    )
    .catch(undefined),
});

export const StudyItemSchema = z.discriminatedUnion('type', [
  McqItemSchema,
  MultiItemSchema,
  FlashcardItemSchema,
  DefinitionItemSchema,
  ExampleItemSchema,
  ExplainItemSchema,
  ProblemItemSchema,
  GraphicItemSchema,
]);

/**
 * One idea of a section, as the generator plans it before writing cards
 * (docs/proposals/prompt-ideas.md): its weight says how many cards it earns,
 * `builds_on` names the earlier ideas a student needs first. A "scene" idea
 * frames others and has no cards of its own, so what the generator chose to
 * skip is written down rather than silent.
 */
const IdeaSchema = z.looseObject({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(300),
  weight: z.enum(['key', 'supporting', 'background', 'scene']).optional().catch(undefined),
  slides: z.string().max(60).optional().catch(undefined),
  builds_on: z.array(z.string().trim().min(1).max(80)).optional().catch(undefined),
  // A key idea's card for the Key ideas deck: what the course calls it, and
  // the 2 to 4 points that make it up (the owner, 2026-12-07: "front = item,
  // back = all its key traits together", made whatever kinds are ticked).
  recap: z
    .object({
      name: z.string().trim().min(1).max(120),
      points: z.array(z.string().trim().min(1).max(400)).min(1).max(8),
    })
    .optional()
    .catch(undefined),
});
export type Idea = z.infer<typeof IdeaSchema>;

/** A section's ideas, in teaching order: a malformed entry is dropped, never the list or the section. */
export const IdeasField = z.preprocess(
  (v) => (Array.isArray(v) ? v.filter((e) => IdeaSchema.safeParse(e).success) : undefined),
  z.array(IdeaSchema).optional(),
);

export const SectionSchema = z.looseObject({
  id: z.string().min(1),
  title: z.string(),
  description: z.string().optional(),
  order: z.number().optional(),
  /**
   * Where the section is in the student's source, unit included: "slides
   * 12–18", "pages 4–6". Learn uses it to send the student to read that part
   * first and then asks before it shows (docs/proposals/modes.md). The
   * prompt asks for 60 characters at most; a longer one is kept, never
   * refused: it used to be, and a lecture made from several files, whose
   * ranges listed every file and page, was refused whole (STAT 255,
   * 2026-11-29). A long range is still true; a cut one would not be.
   */
  source_range: z.string().optional(),
  /**
   * What this run of slides builds to, as a teacher opens it: the point the
   * section is heading for, and how it follows from the one before
   * (docs/proposals/narration.md). The generator works this out in Pass 1 and
   * used to throw it away. Not an item: it belongs to the run, so it is never
   * scored, never set aside and never shuffled into a quiz.
   */
  builds_to: narration(600),
  ideas: IdeasField,
  items: z.array(StudyItemSchema),
});

const ItemCountsSchema = z
  .object({
    mcq: z.number(),
    multi: z.number(),
    flashcard: z.number(),
    definition: z.number(),
    example: z.number(),
    problem: z.number(),
    graphic: z.number(),
  })
  .partial();

/**
 * The generator's own Pass 2 inventory, carried into the file.
 *
 * This is what makes coverage checkable without the original notes: the model
 * declares what it found, and the app holds it to that list. It is
 * self-attestation — a model could under-report to look complete — but a
 * declared checklist the app can verify beats an undeclared one it cannot,
 * and an honest list is the only way the student learns what was missed.
 *
 * Optional, so every course generated before this existed still loads.
 */
/**
 * A list of short strings, read forgivingly: these are the generator's notes
 * about the lecture, never what is studied, so an entry in the wrong shape
 * (an object, a long sentence) is dropped or cut rather than rejecting the
 * whole lecture over it.
 */
const noteList = (maxLength: number, maxItems: number) =>
  z.preprocess(
    (v) =>
      Array.isArray(v)
        ? v
            .map((x) => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : null))
            .filter((x): x is string => !!x && !!x.trim())
            .map((x) => x.slice(0, maxLength))
            .slice(0, maxItems)
        : undefined,
    z.array(z.string()).optional(),
  );

/**
 * The student's material, every slide or page accounted for
 * (docs/proposals/trust.md): how many there are, and the ones nothing in the
 * lecture comes from, each with why (a title slide, a repeat, unreadable).
 * The lecture check sets it against the sections' ranges and the items'
 * pages to find slides skipped without a word. Bounded, and dropped whole if
 * malformed, since it only points.
 */
export const SourcePagesSchema = z.looseObject({
  count: z.number().int().min(1).max(2000),
  /** "slide" or "page": how the material numbers itself. */
  unit: z.string().max(20).optional().catch(undefined),
  not_taught: z
    // Cut, never refused: one long reason used to drop the whole list, and
    // every slide it explained then showed as skipped.
    .array(z.looseObject({ range: z.string().transform((r) => r.slice(0, 200)), why: z.string().transform((w) => w.slice(0, 600)) }))
    .max(500)
    .optional()
    .catch(undefined),
});

export const InventorySchema = z.looseObject({
  terms: noteList(300, 2000),
  /** Terms the source only names (a label, a caption): listed, never defined. */
  mentioned: noteList(300, 2000),
  objectives: noteList(1000, 200),
  /** Figures the generator could not read with confidence ("slide 12: the small labels"), so the student checks them. */
  unclear_figures: noteList(300, 200),
});

/**
 * One of a class's exams, as stored on a lecture it covers (lib/progress/classExams).
 * Every lecture of the class carries the exams that cover it, with its own
 * sections, so the list syncs, backs up and travels in a share link with the
 * lectures themselves. Bounded, because a share link is someone else's file.
 */
export const ClassExamSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(80),
  /** YYYY-MM-DD. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** This lecture's sections it covers; all of them when absent. */
  sections: z.array(z.string().max(200)).max(500).optional(),
});

const CourseMetadataSchema = z.looseObject({
  title: z.string(),
  course_code: z.string().optional(),
  /** YYYY-MM-DD. Set by the student in Course details; drives exam-aware review. */
  exam_date: z.string().optional(),
  /** Section ids the exam covers; all of them when absent. Set with the exam date. */
  exam_sections: z.array(z.string()).optional(),
  /**
   * The class's exams that cover this lecture (a midterm, a final). A
   * malformed list is dropped rather than refusing the whole lecture.
   */
  exams: z.array(ClassExamSchema).max(20).optional().catch(undefined),
  subject: z.string().optional(),
  /** What the student's teacher said matters, sent with every prompt for this lecture (lib/prompts/teacherNotes). */
  student_notes: z.string().max(4000).optional().catch(undefined),
  /** The kinds of item the student chose to have made (lib/prompts/makeKinds); every kind when absent. */
  make: z.array(z.string()).max(20).optional().catch(undefined),
  /** The day the key figures came back (the second reply, lib/prompts/figuresReply), so they are not offered again. */
  figures_drawn: z.string().max(40).optional().catch(undefined),
  /** Made in New lecture with figures, its key figures not yet brought back. */
  figures_waiting: z.boolean().optional().catch(undefined),
  description: z.string().optional(),
  /** What the AI wants the student to know about this lecture (gaps, choices it made); a malformed list is dropped. */
  notes_for_student: z.array(z.string()).max(20).optional().catch(undefined),
  /**
   * What the whole lecture builds to: the thread that joins its sections, as
   * a teacher says where the hour is going (docs/proposals/narration.md).
   */
  builds_to: narration(600),
  tags: z.array(z.string()).optional(),
  total_items: z.number().optional(),
  item_counts: ItemCountsSchema.optional(),
  inventory: InventorySchema.optional(),
  source_pages: SourcePagesSchema.optional().catch(undefined),
});

export const CourseSchema = z.looseObject({
  schema_version: z.string(),
  metadata: CourseMetadataSchema,
  sections: z.array(SectionSchema),
});

export type ClassExam = z.infer<typeof ClassExamSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type StudyItem = z.infer<typeof StudyItemSchema>;
export type ExplainItem = z.infer<typeof ExplainItemSchema>;
export type ItemType = StudyItem['type'];
export type McqItem = z.infer<typeof McqItemSchema>;
export type MultiItem = z.infer<typeof MultiItemSchema>;
export type FlashcardItem = z.infer<typeof FlashcardItemSchema>;
export type DefinitionItem = z.infer<typeof DefinitionItemSchema>;
export type ExampleItem = z.infer<typeof ExampleItemSchema>;
export type ProblemItem = z.infer<typeof ProblemItemSchema>;
export type GraphicItem = z.infer<typeof GraphicItemSchema>;
export type Course = z.infer<typeof CourseSchema>;
