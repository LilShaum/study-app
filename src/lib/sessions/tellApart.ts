import type { Course, DefinitionItem, StudyItem } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { recallId } from '../progress/scored';
import { isDueFor, retrievability } from '../scheduling/memory';
import { givesAway } from '../checks/contentChecks';

/**
 * Tell two linked terms apart, before they are mixed up (the owner's yes,
 * 2026-12-20; docs/proposals/chunks.md, question 2). Review already brings a
 * term's partner beside it once the student has confused the two
 * (`pairConfusions`); this asks before the mistake.
 *
 * Made by the app from two or more definitions the lecture already has, so
 * the AI writes nothing more. Linked means one family of names: terms that
 * end in the same word ("tidal ventilation", "unidirectional ventilation";
 * "concurrent flow", "countercurrent flow"; the lung volumes), or that a
 * definition lists in `related_terms`. Those are the neighbours a student
 * mixes up, and the neighbour is the distractor the generator is told to
 * prefer (prompts/generator.md, Item rules).
 *
 * Asked as multiple choice: "Which is tidal ventilation, not unidirectional
 * ventilation?" with each term's definition as an option, once the student
 * has met at least two of the family, and again when it fades, like any card.
 */
const words = (term: string) => term.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
const plural = (w: string) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** The lecture's families of linked terms, each in lecture order: two or more definitions. */
export function termFamilies(course: Course): DefinitionItem[][] {
  const defs = course.sections.flatMap((s) =>
    s.items.filter((i): i is DefinitionItem => i.type === 'definition' && !i.set_aside && !givesAway(i.term, i.definition)),
  );
  const byTerm = new Map(defs.map((d) => [d.term.trim().toLowerCase(), d]));
  const groups = new Map<string, DefinitionItem[]>();
  const add = (key: string, d: DefinitionItem) => {
    const g = groups.get(key) ?? [];
    if (!g.includes(d)) g.push(d);
    groups.set(key, g);
  };
  for (const d of defs) {
    const w = words(d.term);
    // A shared last word of four letters or more names one kind of thing; one-word terms have none.
    if (w.length > 1 && w[w.length - 1].length >= 4) add(`end:${plural(w[w.length - 1])}`, d);
    for (const r of d.related_terms ?? []) {
      const other = byTerm.get(r.trim().toLowerCase());
      // Related is not always confusable (pepsin and the chief cells that make it):
      // kept when the names look alike too.
      if (other && other !== d && alike(d.term, other.term)) {
        const key = `rel:${[d.id, other.id].sort().join('|')}`;
        add(key, d);
        add(key, other);
      }
    }
  }
  const order = new Map(defs.map((d, k) => [d.id, k]));
  const keys = new Set<string>();
  return [...groups.values()]
    .filter((g) => g.length >= 2)
    .map((g) => g.sort((a, b) => order.get(a.id)! - order.get(b.id)!))
    // The same pair found twice (a shared word and related_terms) is one family.
    .filter((g) => {
      const k = g.map((d) => d.id).join('|');
      return !keys.has(k) && !!keys.add(k);
    });
}

/** Names a student could mix up: a word in common, or the same start or end of five letters or more (pepsin, pepsinogen; endosymbionts, exosymbionts). */
function alike(a: string, b: string): boolean {
  const wa = words(a).map(plural);
  const wb = new Set(words(b).map(plural));
  if (wa.some((w) => w.length >= 4 && wb.has(w))) return true;
  const x = a.toLowerCase().replace(/[^a-z]/g, '');
  const y = b.toLowerCase().replace(/[^a-z]/g, '');
  let pre = 0;
  while (pre < x.length && x[pre] === y[pre]) pre++;
  let suf = 0;
  while (suf < x.length && suf < y.length && x[x.length - 1 - suf] === y[y.length - 1 - suf]) suf++;
  return pre >= 5 || suf >= 5;
}

const met = (d: DefinitionItem, progress?: Record<string, ItemResult>) => {
  const r = progress?.[recallId(d.id)];
  return !!r && r.got + r.missed > 0;
};

/**
 * The tell-apart cards due in a sitting: for each family with two terms met,
 * one card on the term the student holds least well, its options that term
 * and up to three of its nearest neighbours the student has also met. New
 * ones (never asked) come only `newCap` at a time, so a review is never
 * swamped; a card asked before comes back when it is due.
 */
export function tellApartCards(
  course: Course,
  progress: Record<string, ItemResult> | undefined,
  now: number,
  newCap = 2,
): (StudyItem & { _home: string })[] {
  const home = new Map(course.sections.flatMap((s) => s.items.map((i) => [i.id, s.id] as const)));
  const out: (StudyItem & { _home: string })[] = [];
  let fresh = 0;
  const seenIds = new Set<string>();
  for (const family of termFamilies(course)) {
    const known = family.filter((d) => met(d, progress));
    if (known.length < 2) continue;
    const id = `${known[0].id}+${known[1].id}~apart`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const r = progress?.[id];
    const asked = !!r && r.got + r.missed > 0;
    if (asked ? !isDueFor(r, now, null) : fresh >= newCap) continue;
    if (!asked) fresh++;
    // The term held least well is the one asked; its nearest met neighbours are the options.
    const hold = (d: DefinitionItem) => retrievability(progress?.[recallId(d.id)], now) ?? 0;
    const target = [...known].sort((a, b) => hold(a) - hold(b))[0];
    const at = known.indexOf(target);
    const others = known
      .filter((d) => d !== target)
      .sort((a, b) => Math.abs(known.indexOf(a) - at) - Math.abs(known.indexOf(b) - at))
      .slice(0, 3);
    const options = [target, ...others];
    out.push({
      id,
      type: 'mcq',
      question: `Which is ${target.term}, not ${others.map((o) => o.term).join(' or ')}?`,
      options: options.map((d) => d.definition),
      correct_index: 0,
      explanation: `This is the definition of ${target.term}. The others define ${others.map((o) => o.term).join(' and ')}, the terms it sits beside in this lecture.`,
      distractor_rationale: options.map((d, k) => (k === 0 ? '' : `That is ${d.term}.`)),
      source_excerpt: target.source_excerpt,
      ...(target.source_page ? { source_page: target.source_page } : {}),
      difficulty: 'medium',
      ...(target.idea ? { idea: target.idea } : {}),
      _home: home.get(target.id) ?? '',
    } as StudyItem & { _home: string });
  }
  return out;
}
