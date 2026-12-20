import type { Course } from '@/schema/course';

/**
 * Every slide of the student's material accounted for (docs/proposals/trust.md).
 *
 * The generator's inventory is its own list, so a slide it skipped is missing
 * from the cards and the list alike, and every other check passes. The file's
 * `metadata.source_pages` says how many slides there are and which ones teach
 * nothing (with why); the sections' `source_range`, each item's `source_page`
 * and each figure's `where` say what the rest became. A slide in none of them
 * was skipped without a word: the student should look at it.
 */

interface SourceCoverage {
  /** How many slides or pages the material has, as the file states. */
  count: number;
  /** "slide" or "page". */
  unit: string;
  /** Slides something in the lecture comes from. */
  taught: number;
  /** Slides the file says teach nothing, with why. */
  notTaught: number;
  /**
   * Slides neither taught nor explained, ascending: only when the material is
   * numbered once. Material in parts says where in `where` instead.
   */
  missing: number[];
  /** How many slides are neither taught nor explained, in any numbering. */
  gaps: number;
  /**
   * Where they are, for a line a student reads: "slides 4–6", or with parts
   * "Part 1, slide 19; Part 2, slides 3–4". Empty when there are none.
   */
  where: string;
}

/**
 * The slide or page numbers a piece of text names: "slides 12–18", "slide 4",
 * "pp. 4-6", "slides 3, 5 and 9". The unit word must be there, so a figure
 * number or a year is never read as a slide.
 */
export function pagesIn(text: string | undefined): number[] {
  if (!text) return [];
  const out: number[] = [];
  for (const m of text.matchAll(/\b(?:slides?|pages?|pp?\.)\s*((?:\d+(?:\s*(?:[–—-]|to)\s*\d+)?(?:\s*(?:,|and|&)\s*)?)+)/gi)) {
    for (const part of m[1].matchAll(/(\d+)(?:\s*(?:[–—-]|to)\s*(\d+))?/g)) {
      const from = Number(part[1]);
      const to = part[2] ? Number(part[2]) : from;
      if (to >= from && to - from < 500) for (let n = from; n <= to; n++) out.push(n);
    }
  }
  return out;
}

/**
 * The words that start a numbering of its own: material in parts ("Part 3,
 * slides 4–13"), weeks or several lectures numbers its slides again from 1.
 */
const NUMBERING = /\b(part|week|lecture|chapter|deck|file)\s*(\d+)/gi;

/**
 * The slides a place names, each with the numbering it belongs to: "Part 2,
 * slide 3; Part 1, slide 26" gives Part 2's 3 and Part 1's 26. Numbers before
 * any label belong to no part (`''`).
 */
export function placesIn(text: string | undefined): { part: string; n: number }[] {
  if (!text) return [];
  const labels = [...text.matchAll(NUMBERING)];
  const out: { part: string; n: number }[] = [];
  const add = (part: string, span: string) => pagesIn(span).forEach((n) => out.push({ part, n }));
  add('', text.slice(0, labels[0]?.index ?? text.length));
  labels.forEach((m, i) => {
    const word = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    add(`${word} ${Number(m[2])}`, text.slice(m.index! + m[0].length, labels[i + 1]?.index ?? text.length));
  });
  return out;
}

/** Null when the file does not account for its slides. */
export function sourceCoverage(course: Course): SourceCoverage | null {
  const src = course.metadata.source_pages;
  if (!src) return null;
  const places: string[] = [];
  for (const s of course.sections) {
    if (s.source_range) places.push(s.source_range);
    for (const i of s.items) {
      if (i.source_page) places.push(i.source_page);
      if (i.type === 'graphic' && i.where) places.push(i.where);
    }
  }
  const skipped = (src.not_taught ?? []).map((r) => r.range);
  const unit = /^page/i.test(src.unit ?? '') ? 'page' : 'slide';
  const units = (n: number) => (n === 1 ? unit : `${unit}s`);

  const taughtAt = places.flatMap(placesIn);
  const skippedAt = skipped.flatMap(placesIn);
  if (![...taughtAt, ...skippedAt].some((p) => p.part)) {
    const inRange = (n: number) => n >= 1 && n <= src.count;
    const taught = new Set(taughtAt.map((p) => p.n).filter(inRange));
    const explained = new Set(skippedAt.map((p) => p.n).filter((n) => inRange(n) && !taught.has(n)));
    // Nothing in the file names a slide at all: it cannot be checked, which is
    // not the same as every slide missing.
    if (!taught.size && !explained.size) return null;
    const missing: number[] = [];
    for (let n = 1; n <= src.count; n++) if (!taught.has(n) && !explained.has(n)) missing.push(n);
    const where = missing.length ? `${units(missing.length)} ${runsOf(missing)}` : '';
    return { count: src.count, unit, taught: taught.size, notTaught: explained.size, missing, gaps: missing.length, where };
  }

  // Material in parts. The file states one count for all of it, not each
  // part's, so a part runs to the highest number anything names in it; slides
  // past that, at the end of a part, show only as the parts falling short of
  // the count. A number named with no part cannot be placed, and is left out.
  const key = (p: { part: string; n: number }) => `${p.part}#${p.n}`;
  const taught = new Set(taughtAt.filter((p) => p.part && p.n >= 1).map(key));
  const explained = new Set(skippedAt.filter((p) => p.part && p.n >= 1).map(key).filter((k) => !taught.has(k)));
  const last = new Map<string, number>();
  for (const p of [...taughtAt, ...skippedAt]) if (p.part && p.n <= src.count) last.set(p.part, Math.max(last.get(p.part) ?? 0, p.n));
  const parts = [...last.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const lines: string[] = [];
  let gaps = 0;
  let named = 0;
  for (const part of parts) {
    const holes: number[] = [];
    for (let n = 1; n <= last.get(part)!; n++) if (!taught.has(`${part}#${n}`) && !explained.has(`${part}#${n}`)) holes.push(n);
    named += last.get(part)!;
    gaps += holes.length;
    if (holes.length) lines.push(`${part}, ${units(holes.length)} ${runsOf(holes)}`);
  }
  const unnamed = Math.max(0, src.count - named);
  if (unnamed) lines.push(`${unnamed} ${units(unnamed)} at the end of a part (the file counts ${src.count}, and names ${named})`);
  return { count: src.count, unit, taught: taught.size, notTaught: explained.size, missing: [], gaps: gaps + unnamed, where: lines.join('; ') };
}

/** "19–21, 30": runs of consecutive numbers joined, for a line a student reads. */
export function runsOf(ns: number[]): string {
  const runs: string[] = [];
  for (let i = 0; i < ns.length; ) {
    let j = i;
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    runs.push(j === i ? String(ns[i]) : `${ns[i]}–${ns[j]}`);
    i = j + 1;
  }
  return runs.join(', ');
}
