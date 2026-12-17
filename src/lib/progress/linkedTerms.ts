import type { Course, StudyItem } from '@/schema/course';
import { questionOverlap } from '../checks/contentChecks';
import { recallId } from './scored';
import { normaliseTerm } from '../grading/termMatch';

/**
 * One term taught in two lectures, scored once; and one question asked in
 * two lectures, answered once.
 *
 * The owner's biology lectures each open with the same basics: homeostasis,
 * feedback loop, effector, sensor (21 terms are defined in both Cell
 * Signaling and Endocrinology). Scored separately, every lecture taught and
 * tested them again as new, and the student spent their sittings on feedback
 * loops. Typing a term in one lecture now counts for the same term in the
 * others: Learn treats it as met, and Review brings it back once.
 *
 * The same name is not enough ("conditioning" in psychology and in exercise
 * science): the two definitions must also say much the same thing.
 *
 * Questions too (2026-12-17): a lecture made again for an exam (a "must do"
 * file beside the full lecture, a midterm review beside its parts) carries
 * many of the same questions word for word: 92 of Digestion's, and 344
 * cards across the owner's eleven BIOL 365 files. Scored separately, a
 * quiz over the class asked each one again as new, right answer and all,
 * and its count of what was left barely moved (the owner, after finals:
 * "keeps repeating questions I already got right"). The same stem with the
 * same right answer is the same question, whatever the file.
 */

type Def = Extract<StudyItem, { type: 'definition' }>;

/** Same name (brackets aside, singular or plural), and definitions that share most of their words. */
export function sameTerm(a: Def, b: Def): boolean {
  const name = (d: Def) => normaliseTerm(d.term.replace(/\([^)]*\)/g, ' ')).replace(/s$/, '');
  if (!name(a) || name(a) !== name(b)) return false;
  return questionOverlap({ question: a.definition, answer: '' }, { question: b.definition, answer: '' }).share >= 0.4;
}

const words = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * What makes two questions the same: the question and its right answer, in
 * words (case, spacing and punctuation aside). Null for anything not asked
 * as itself (a definition is its typed term, matched by sameTerm), and for a
 * stem too short to tell apart.
 */
export function questionKey(item: StudyItem): string | null {
  let key: string | null = null;
  if (item.type === 'mcq') key = `q|${words(item.question)}|${words(item.options[item.correct_index])}`;
  else if (item.type === 'multi') key = `m|${words(item.question)}|${item.correct.map((i) => words(item.options[i])).sort().join('|')}`;
  else if (item.type === 'flashcard') key = `f|${words(item.front)}|${words(item.back)}`;
  else if (item.type === 'problem') key = `p|${words(item.question)}|${words(item.answer)}`;
  return key && key.split('|')[1].length >= 12 ? key : null;
}

const cache = new WeakMap<Record<string, Course>, Map<string, { courseId: string; id: string }[]>>();

/** The scored ids (typed-term records) of the same term in the other lectures, keyed by `${courseId}|${recallId}`. */
function index(courses: Record<string, Course>): Map<string, { courseId: string; id: string }[]> {
  const hit = cache.get(courses);
  if (hit) return hit;
  const defs = Object.entries(courses).flatMap(([courseId, c]) =>
    c.sections.flatMap((s) => s.items.filter((i): i is Def => i.type === 'definition' && !i.set_aside).map((d) => ({ courseId, d }))),
  );
  const byName = new Map<string, typeof defs>();
  for (const x of defs) {
    const k = normaliseTerm(x.d.term.replace(/\([^)]*\)/g, ' ')).replace(/s$/, '');
    byName.set(k, [...(byName.get(k) ?? []), x]);
  }
  const out = new Map<string, { courseId: string; id: string }[]>();
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    for (const a of group) {
      const twins = group.filter((b) => b.courseId !== a.courseId && sameTerm(a.d, b.d)).map((b) => ({ courseId: b.courseId, id: recallId(b.d.id) }));
      if (twins.length) out.set(`${a.courseId}|${recallId(a.d.id)}`, twins);
    }
  }
  // The same question in two lectures: each counts for the other.
  const byQuestion = new Map<string, { courseId: string; id: string }[]>();
  for (const [courseId, c] of Object.entries(courses)) {
    for (const s of c.sections) {
      for (const i of s.items) {
        if (i.set_aside) continue;
        const k = questionKey(i);
        if (k) byQuestion.set(k, [...(byQuestion.get(k) ?? []), { courseId, id: i.id }]);
      }
    }
  }
  for (const group of byQuestion.values()) {
    for (const a of group) {
      const twins = group.filter((b) => b.courseId !== a.courseId);
      if (twins.length) out.set(`${a.courseId}|${a.id}`, twins);
    }
  }
  cache.set(courses, out);
  return out;
}

/** Where else an answer counts: the same term, or the same question, in the student's other lectures. */
export function twinsOf(courses: Record<string, Course>, courseId: string, scoredId: string): { courseId: string; id: string }[] {
  return index(courses).get(`${courseId}|${scoredId}`) ?? [];
}
