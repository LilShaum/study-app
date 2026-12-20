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
 * A numbering of its own: material in parts ("Part 3, slides 4–13"), weeks or
 * several lectures numbers its slides again from 1. The label is the words
 * just before the slide numbers, with what names the deck in front of it
 * ("Nervous Part 2", "Muscles Part 2"): a label after them, in a slide's
 * title ("slide 7 (Chapter 9 figure)"), names nothing.
 */
const LABEL = /((?:[A-Z][\w&'’-]*\s+){0,3}?)\b([Pp]art|[Ww]eek|[Ll]ecture|[Cc]hapter|[Dd]eck|[Ff]ile)\s*(\d+)\s*[,:–—-]?\s*$/;
/** Words that can stand capitalised before a label without naming a deck. */
const NOT_A_DECK = /^(also|again|and|as|at|both|but|from|in|of|on|or|see|the|then|with)$/i;
const UNIT = /\b(?:slides?|pages?|pp?\.)\s*((?:\d+(?:\s*(?:[–—-]|to)\s*\d+)?(?:\s*(?:,|and|&)\s*)?)+)/gi;

/**
 * The slides a place names, each with the numbering it belongs to: "Part 2,
 * slide 3; Part 1, slide 26" gives Part 2's 3 and Part 1's 26. `part` is the
 * label as written ("" for a number with none), `key` the same label
 * lower-cased, to match it wherever it is written, and `unit` the word it
 * was counted in.
 */
export function placesIn(text: string | undefined): { part: string; key: string; n: number; unit: 'slide' | 'page' }[] {
  if (!text) return [];
  const out: { part: string; key: string; n: number; unit: 'slide' | 'page' }[] = [];
  // "Nervous Part 2, slide 14; Part 3, slide 6": a later part with no deck
  // named is the same deck's.
  let lastDeck: string[] = [];
  for (const clause of text.split(';')) {
    let from = 0;
    for (const m of clause.matchAll(UNIT)) {
      const label = clause.slice(from, m.index).trim().match(LABEL);
      // The deck's name is the capitalised words in front, up to one that
      // only joins a sentence ("See Part 2" is Part 2).
      const deck = label ? label[1].trim().split(/\s+/).filter(Boolean) : [];
      while (deck.length && deck.some((w) => NOT_A_DECK.test(w))) deck.shift();
      if (label && !deck.length) deck.push(...lastDeck);
      else if (label) lastDeck = deck;
      const part = label ? [...deck, `${label[2][0].toUpperCase()}${label[2].slice(1)}`, String(Number(label[3]))].join(' ') : '';
      const unit = /^slide/i.test(m[0]) ? 'slide' : 'page';
      for (const n of pagesIn(m[0])) out.push({ part, key: part.toLowerCase(), n, unit });
      from = m.index! + m[0].length;
    }
  }
  return out;
}

/** Null when the file does not account for its slides, or names them in a way that cannot be checked without guessing. */
export function sourceCoverage(course: Course): SourceCoverage | null {
  const src = course.metadata.source_pages;
  if (!src) return null;
  // Each place with the section it is in, so a bare number in a lecture in
  // parts can take its section's part.
  const places: { text: string; section: number }[] = [];
  course.sections.forEach((s, section) => {
    if (s.source_range) places.push({ text: s.source_range, section });
    for (const i of s.items) {
      if (i.source_page) places.push({ text: i.source_page, section });
      if (i.type === 'graphic' && i.where) places.push({ text: i.where, section });
    }
  });
  const skipped = (src.not_taught ?? []).map((r) => r.range);
  const unit = /^page/i.test(src.unit ?? '') ? 'page' : 'slide';
  const units = (n: number) => (n === 1 ? unit : `${unit}s`);

  // The lecture's own parts: a label a section's range or the untaught list
  // uses, one that three places use, or every label when most places carry
  // one. A label here and there in a file of bare numbers is a reference to
  // another lecture ("lecture 4, slide 29"), not a numbering of this one.
  const uses = new Map<string, number>();
  const own = new Set<string>();
  const alias = new Map<string, string>();
  let labelled = 0;
  let numbered = 0;
  for (const pl of places) {
    const found = placesIn(pl.text);
    if (found.length) numbered++;
    if (found.some((p) => p.key)) labelled++;
    for (const k of new Set(found.map((p) => p.key))) if (k) uses.set(k, (uses.get(k) ?? 0) + 1);
  }
  for (const [k, n] of uses) if (n >= 3 || labelled * 2 > numbered) own.add(k);
  for (const t of [...course.sections.map((s) => s.source_range), ...skipped]) for (const p of placesIn(t)) if (p.key) own.add(p.key);

  if (!own.size) {
    const inRange = (n: number) => n >= 1 && n <= src.count;
    const bare = (t: string | undefined) => placesIn(t).filter((p) => !p.key).map((p) => p.n);
    const taught = new Set(places.flatMap((pl) => bare(pl.text)).filter(inRange));
    const explained = new Set(skipped.flatMap(bare).filter((n) => inRange(n) && !taught.has(n)));
    // Nothing in the file names a slide at all: it cannot be checked, which is
    // not the same as every slide missing.
    if (!taught.size && !explained.size) return null;
    const missing: number[] = [];
    for (let n = 1; n <= src.count; n++) if (!taught.has(n) && !explained.has(n)) missing.push(n);
    const where = missing.length ? `${units(missing.length)} ${runsOf(missing)}` : '';
    return { count: src.count, unit, taught: taught.size, notTaught: explained.size, missing, gaps: missing.length, where };
  }

  // One part written with its deck's name and without ("Respiration Part 1",
  // "Part 1") is one part, when only one deck has that part.
  for (const k of [...own]) {
    if (/\s/.test(k.replace(/^(part|week|lecture|chapter|deck|file) /, ''))) continue;
    const named = [...own].filter((o) => o !== k && o.endsWith(` ${k}`));
    if (named.length === 1) alias.set(k, named[0]);
  }
  for (const k of alias.keys()) own.delete(k);
  const keyOf = (k: string) => alias.get(k) ?? k;

  // Material in parts. A bare number takes its section's part when the
  // section's range names exactly one; one that cannot be placed would show
  // its slide as skipped, so the check stays out rather than guess.
  const partOf = new Map<number, string>();
  course.sections.forEach((s, i) => {
    const keys = new Set(placesIn(s.source_range).map((p) => keyOf(p.key)).filter((k) => own.has(k)));
    if (keys.size === 1) partOf.set(i, [...keys][0]);
  });
  // A number in another unit than the file counts in ("slide 26" in a file
  // that counts pages) is taught, but never says how long a part runs: it
  // would stretch the part and report pages that do not exist.
  const label = new Map<string, string>();
  const taught = new Set<string>();
  const sized = new Set<string>();
  for (const pl of places) {
    for (const p of placesIn(pl.text)) {
      const key = p.key ? keyOf(p.key) : partOf.get(pl.section);
      if (!key) return null;
      if (!own.has(key) || p.n < 1 || p.n > src.count) continue;
      if (p.key && p.key === key && !label.has(key)) label.set(key, p.part);
      taught.add(`${key}#${p.n}`);
      if (p.unit === unit) sized.add(`${key}#${p.n}`);
    }
  }
  const explained = new Set<string>();
  for (const p of skipped.flatMap((t) => placesIn(t))) {
    const key = keyOf(p.key);
    if (!key || !own.has(key) || p.n < 1 || p.n > src.count) continue;
    if (p.key === key && !label.has(key)) label.set(key, p.part);
    if (!taught.has(`${key}#${p.n}`)) explained.add(`${key}#${p.n}`);
    if (p.unit === unit) sized.add(`${key}#${p.n}`);
  }
  // The file states one count for all of it, not each part's, so a part runs
  // to the highest number anything names in it. A slide after that, at the end
  // of a part, cannot be told from the end of the deck: it is not reported
  // (the slides' own files, docs/proposals/trust.md §8, would settle it).
  const last = new Map<string, number>();
  for (const k of sized) {
    const [key, n] = [k.slice(0, k.lastIndexOf('#')), Number(k.slice(k.lastIndexOf('#') + 1))];
    last.set(key, Math.max(last.get(key) ?? 0, n));
  }
  const lines: string[] = [];
  let gaps = 0;
  for (const key of [...last.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
    const holes: number[] = [];
    for (let n = 1; n <= last.get(key)!; n++) if (!taught.has(`${key}#${n}`) && !explained.has(`${key}#${n}`)) holes.push(n);
    gaps += holes.length;
    if (holes.length) lines.push(`${label.get(key) ?? key}, ${units(holes.length)} ${runsOf(holes)}`);
  }
  return { count: src.count, unit, taught: taught.size, notTaught: explained.size, missing: [], gaps, where: lines.join('; ') };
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
