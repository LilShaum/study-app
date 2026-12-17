import { z } from 'zod';
import { CourseSchema, IdeasField, InventorySchema, narration, SourcePagesSchema, StudyItemSchema, type Section, type StudyItem } from './course';
import { formatZodError } from './formatZodError';

/* ============================================================
   COURSE FRAGMENT — the shape accepted when ADDING to an
   existing course, as opposed to importing a whole new one.
   ============================================================ */

/**
 * A section in a fragment. `title` is optional because the common case is
 * appending to a section that already exists — you only need its `id`. A
 * brand-new section needs a title, which `mergeFragment` enforces (it falls
 * back to the id rather than rejecting, so a generator that forgets one
 * doesn't cost the student the whole paste).
 */
const FragmentSectionSchema = z.looseObject({
  id: z.string().min(1),
  title: z.string().optional(),
  description: z.string().optional(),
  order: z.number().optional(),
  source_range: z.string().optional().catch(undefined),
  builds_to: narration(600),
  /** The new material's ideas (prompts/generator.md, Pass 3), joined to the section's. */
  ideas: IdeasField,
  items: z.array(StudyItemSchema),
});

/**
 * `sections` adds items; `corrections` replaces existing ones by id.
 *
 * Both are optional because the two follow-up prompts produce different
 * mixes: filling a coverage gap is pure addition, fixing a broken answer key
 * is pure correction, and the "fix what the check found" prompt returns
 * whichever of the two the course actually needs. At least one must be
 * present, which the refinement enforces.
 */
export const FragmentSchema = z
  .looseObject({
    sections: z.array(FragmentSectionSchema).optional(),
    corrections: z.array(StudyItemSchema).optional(),
    /** The new material's own Pass 2 inventory, joined to the course's (see applyMerge). */
    inventory: InventorySchema.optional(),
    /** What the whole lecture builds to, for a lecture that does not say yet. */
    builds_to: narration(600),
    /** Slides Fix found teach nothing, joined to the lecture's (docs/proposals/trust.md). */
    source_pages: SourcePagesSchema.optional().catch(undefined),
  })
  .refine((f) => (f.sections?.length ?? 0) > 0 || (f.corrections?.length ?? 0) > 0 || !!f.source_pages?.not_taught?.length, {
    message: 'Expected at least one section of items, or at least one correction.',
  });

export type Fragment = z.infer<typeof FragmentSchema>;

type ParseFragmentResult = { ok: true; fragment: Fragment } | { ok: false; error: string };

/**
 * Parses pasted JSON as something to merge into an existing course.
 *
 * Deliberately permissive about the wrapper, because a generator asked for
 * "more items for this course" reasonably returns any of these:
 *
 *   1. `{ "sections": [ { "id": "...", "items": [...] } ] }`  — the fragment
 *   2. a full `.study.json` course                            — use its sections
 *   3. `{ "items": [...] }` or a bare `[ ...items ]`          — loose items
 *
 * Only the item objects themselves are held to the real schema. Being strict
 * about the envelope would just mean rejecting good content over packaging.
 */
export function parseFragment(raw: unknown, fallbackSectionId: string): ParseFragmentResult {
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, error: 'Expected a JSON object or array of items.' };
  }

  // (3) A bare array, or { items: [...] } — wrap it into one section.
  const looseItems = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as Record<string, unknown>).items)
      ? ((raw as Record<string, unknown>).items as unknown[])
      : null;

  if (looseItems) {
    const parsed = z.array(StudyItemSchema).min(1).safeParse(looseItems);
    if (!parsed.success) {
      return { ok: false, error: `Those items aren't valid:\n${formatZodError(parsed.error)}` };
    }
    return { ok: true, fragment: { sections: [{ id: fallbackSectionId, items: parsed.data }] } };
  }

  // (2) A full course file — a whole-course generation pasted in by mistake,
  // or on purpose to fold one course into another. Take its sections.
  const asCourse = CourseSchema.safeParse(raw);
  if (asCourse.success) {
    return { ok: true, fragment: { sections: asCourse.data.sections, inventory: asCourse.data.metadata.inventory } };
  }

  // (1) The fragment shape — items to add, corrections to apply, or both.
  // The lecture's thread may come beside `sections` or, as the narration
  // rules word it for a whole lecture, inside a `metadata` object.
  const meta = (raw as Record<string, unknown>).metadata as Record<string, unknown> | undefined;
  if (meta && typeof meta === 'object' && meta.builds_to !== undefined && (raw as Record<string, unknown>).builds_to === undefined) {
    raw = { ...(raw as Record<string, unknown>), builds_to: meta.builds_to };
  }
  const asFragment = FragmentSchema.safeParse(raw);
  if (asFragment.success) {
    return { ok: true, fragment: asFragment.data };
  }

  return {
    ok: false,
    error: `This doesn't look like lecture content:\n${formatZodError(asFragment.error)}`,
  };
}

/** The text an item leads with — what a reader would call "the same question". */
export function itemPrompt(item: StudyItem): string {
  switch (item.type) {
    case 'mcq':
    case 'multi':
      return item.question;
    case 'flashcard':
      return item.front;
    case 'definition':
      return item.term;
    case 'problem':
      return item.question;
    default:
      return item.title;
  }
}

/** Loose key for duplicate detection: case/punctuation/whitespace-insensitive. */
export function duplicateKey(item: StudyItem): string {
  return `${item.type}:${itemPrompt(item)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()}`;
}

/** Every item in a course, flattened. */
export function allItems(sections: readonly Section[]): StudyItem[] {
  return sections.flatMap((s) => s.items);
}
