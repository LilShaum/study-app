/**
 * Builds a lecture's glossary from its definitions, indexed by letter, and filters it by search.
 */
import type { Course, DefinitionItem } from '@/schema/course';
import { normaliseTerm, someTextCoversTerm } from '../grading/termMatch';
import { classOf, lectureName, lecturesOf } from '../progress/classExams';
import { sortedSections } from './sortedSections';

export interface GlossaryEntry {
  item: DefinitionItem;
  sectionId: string;
  sectionTitle: string;
  /** The index letter it files under: A–Z, or # for a term that starts with a symbol or digit. */
  letter: string;
  /** Set when the meaning comes from another lecture of the class: that lecture's id and its name within the class. */
  from?: { id: string; name: string };
}

/** The letter a term files under. "[S]" and "5′ cap" have none, so they go under #, first, as in a printed index. */
function letterOf(term: string): string {
  const raw = term.trim();
  if (/^[^\p{L}]/u.test(raw)) return '#';
  const first = normaliseTerm(raw)[0] ?? '';
  return /[a-z]/.test(first) ? first.toUpperCase() : '#';
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

/** Every definition in the course, A–Z by term, the # entries first. */
export function glossaryOf(course: Course): GlossaryEntry[] {
  const entries: GlossaryEntry[] = [];
  for (const section of sortedSections(course)) {
    for (const item of section.items) {
      if (item.type !== 'definition' || !item.term.trim()) continue;
      entries.push({ item, sectionId: section.id, sectionTitle: section.title, letter: letterOf(item.term) });
    }
  }
  return entries.sort(
    (a, b) =>
      Number(b.letter === '#') - Number(a.letter === '#') ||
      collator.compare(normaliseTerm(a.item.term), normaliseTerm(b.item.term)),
  );
}

const termKey = (e: GlossaryEntry) => normaliseTerm(e.item.term);

/** Every piece of text on a card: its question, options, answer and explanation, however its type names them. */
export function cardTexts(card: unknown): string[] {
  const out: string[] = [];
  if (!card || typeof card !== 'object') return out;
  for (const [key, value] of Object.entries(card)) {
    if (key.startsWith('_') || key === 'id' || key === 'type') continue;
    if (typeof value === 'string') out.push(value);
    else if (Array.isArray(value)) for (const v of value) if (typeof v === 'string') out.push(v);
  }
  return out;
}

/** The entries in A–Z order, the # entries first, each term once (the first given wins). */
function inOrder(entries: GlossaryEntry[]): GlossaryEntry[] {
  const seen = new Set<string>();
  const once = entries.filter((e) => {
    const key = termKey(e);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return once.sort(
    (a, b) =>
      Number(b.letter === '#') - Number(a.letter === '#') ||
      collator.compare(normaliseTerm(a.item.term), normaliseTerm(b.item.term)),
  );
}

/** The other lectures of a lecture's class, each definition marked with where it is from. */
function classmates(courses: Record<string, Course>, id: string): GlossaryEntry[] {
  const code = classOf(courses[id]);
  if (!code) return [];
  return lecturesOf(courses, code)
    .filter(([other]) => other !== id)
    .flatMap(([other, c]) => glossaryOf(c).map((e) => ({ ...e, from: { id: other, name: lectureName(c.metadata.title, code) } })));
}

/**
 * A lecture's glossary: its own definitions, and the meaning of every other
 * term it uses that another lecture of its class defines. A lecture made
 * without definitions (only multiple choice ticked, or a review drawn from
 * other lectures) had no glossary at all, though its class held every
 * meaning (the owner, 2026-12-15: "the glossary has been gone forever").
 */
export function lectureGlossaryOf(courses: Record<string, Course>, id: string): GlossaryEntry[] {
  const course = courses[id];
  if (!course) return [];
  const own = glossaryOf(course);
  const others = classmates(courses, id);
  if (!others.length) return own;
  const have = new Set(own.map(termKey));
  const named = new Set([...(course.metadata.inventory?.terms ?? []), ...(course.metadata.inventory?.mentioned ?? [])].map(normaliseTerm));
  const texts = course.sections.flatMap((s) => s.items.flatMap(cardTexts));
  const used = others.filter((e) => !have.has(termKey(e)) && (named.has(termKey(e)) || someTextCoversTerm(texts, e.item.term)));
  return inOrder([...own, ...used]);
}

/** A sitting across a class's lectures: every term the class defines, each once. */
export function classGlossaryOf(courses: Record<string, Course>, code: string): GlossaryEntry[] {
  return inOrder(
    lecturesOf(courses, code).flatMap(([id, c]) => glossaryOf(c).map((e) => ({ ...e, from: { id, name: lectureName(c.metadata.title, code) } }))),
  );
}

/**
 * The other lecture most of a glossary's meanings come from, when it is at
 * least half of them: named once at the top, and only the others say where
 * they are from (under every term it was the same line a hundred times).
 */
export function mainSource(entries: GlossaryEntry[]): string | null {
  const counts = new Map<string, number>();
  for (const e of entries) if (e.from) counts.set(e.from.name, (counts.get(e.from.name) ?? 0) + 1);
  const [name, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  return name && n * 2 >= entries.length ? name : null;
}

/** Entries whose term, other names or meaning contain every word of the search. */
export function filterGlossary(entries: GlossaryEntry[], search: string): GlossaryEntry[] {
  const words = normaliseTerm(search).split(' ').filter(Boolean);
  if (!words.length) return entries;
  return entries.filter(({ item }) => {
    const text = normaliseTerm([item.term, ...(item.also_known_as ?? []), item.definition].join(' '));
    return words.every((w) => text.includes(w));
  });
}
