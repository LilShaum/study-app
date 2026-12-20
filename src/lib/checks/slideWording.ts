/**
 * Wording that points the student at the wrong place, from the owner's
 * standing corrections (CLAUDE.md, "What he has had to correct again and
 * again"; first run only in scripts/audit-course.mjs, so only his files were
 * checked). Read from what the student sees, never the quoted slide text.
 *
 * - "page 12" in a lecture made from slides: he follows along by slide, and
 *   a page of a handout holds several.
 * - "the left graph": stacked slides sit one above the other.
 * - a problem or flashcard that points at a figure "above": neither shows one.
 */
import type { Course, StudyItem } from '@/schema/course';

const SKIP = new Set(['id', 'source_excerpt', 'source_page', 'source_range', 'svg', 'on_figure', 'idea', 'tags', 'type', 'difficulty']);

function textOf(node: unknown, key = '', out: string[] = []): string[] {
  if (SKIP.has(key)) return out;
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((v) => textOf(v, key, out));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) textOf(v, k, out);
  return out;
}

const PAGE = /\b(page|pp?\.|pg\.?)\s*\d+/i;
const SIDE = /\b(left|right)(-hand)?\s+(graph|panel|slide|figure|image|diagram|picture|plot)\b/i;
const ABOVE = /\b(figure|graph|diagram) (above|below|shown)\b|\bthe (figure|graph) above\b/i;

interface SlideWording {
  pageNumbers: string[];
  leftRight: string[];
  figureAbove: string[];
}

export function slideWording(course: Course): SlideWording {
  const slides = course.metadata.source_pages?.unit === 'slide' || course.sections.some((s) => s.items.some((i) => /\bslides?\s*\d/i.test(i.source_page ?? '')));
  const out: SlideWording = { pageNumbers: [], leftRight: [], figureAbove: [] };
  const items: StudyItem[] = course.sections.flatMap((s) => s.items.filter((i) => !i.set_aside));
  for (const item of items) {
    const text = textOf(item).join(' ‖ ');
    if (slides && PAGE.test(text)) out.pageNumbers.push(item.id);
    if (SIDE.test(text)) out.leftRight.push(item.id);
    if ((item.type === 'problem' || item.type === 'flashcard') && ABOVE.test(text)) out.figureAbove.push(item.id);
  }
  return out;
}
