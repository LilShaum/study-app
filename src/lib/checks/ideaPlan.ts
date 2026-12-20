/**
 * Checks a lecture against its own plan: each section's `ideas` and every
 * card's `idea` (prompts/generator.md, Pass 3; docs/proposals/prompt-ideas.md).
 *
 * The prompt asks the AI to write its plan first and every card from it, so
 * the plan is the one thing in the file a script can hold the cards to:
 * whether each card belongs to an idea of its own section, whether an idea
 * leans on one taught later, whether a key idea is asked from more than one
 * side, and whether a hard question really joins two places in the slides.
 * A file with no plan (older lectures, other AIs) gets none of these, only
 * the check that works on any file: a card that names a term the lecture
 * defines in a later section.
 */
import type { Course, Idea, StudyItem } from '@/schema/course';
import { coversTokens, normaliseTerm, termTokens } from '../grading/termMatch';
import { pagesIn } from './sourceCoverage';

const ASKED = new Set(['mcq', 'multi', 'flashcard', 'problem']);

interface IdeaPlanReport {
  /** Whether any section lists ideas; the plan checks below are empty otherwise. */
  planned: boolean;
  /** Cards with no `idea`, or one no section lists. */
  unplanned: string[];
  /** Cards whose idea is listed in another section: filed away from where it is taught. */
  misfiled: { item: string; idea: string }[];
  /** Ideas whose `builds_on` names an idea listed later, or none at all. */
  leansAhead: { idea: string; on: string }[];
  /** Key ideas asked by fewer than three cards, or by one kind of card only. */
  thinKey: { idea: string; title: string; cards: number }[];
  /** Key ideas with no `explain` to read: the narration the slides are missing (any file with a plan). */
  unread: { idea: string; title: string }[];
  /** Scene-setting ideas that still have questions. */
  sceneAsked: string[];
  /** How many ideas are key, and how many slides the lecture has (null when it does not say). */
  key: number;
  slides: number | null;
  /** Sections that list ideas: the prompt asks for one key idea in each, two where a section joins two. */
  plannedSections: number;
  /** Hard questions that cite one place: a join needs two (Quality bar, part 3). */
  hardOnePlace: string[];
  /** Questions that name a term the lecture only defines in a later section (any file). */
  termAhead: { item: string; term: string }[];
}

/** What the student sees before answering. */
function askedText(i: StudyItem): string {
  switch (i.type) {
    case 'mcq':
    case 'multi':
      return [i.question, ...i.options].join(' ');
    case 'flashcard':
      return i.front;
    case 'problem':
      return i.question;
    default:
      return '';
  }
}

/** The names a definition can be met by: the term, its bracketed and unbracketed forms, its other names. */
function namesOf(term: string, aka: string[] = []): Set<string>[] {
  // A short abbreviation in brackets or as another name ("MAP") would match
  // the everyday word ("cortex maps it"), so only longer ones count.
  const inner = [...term.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]);
  const outer = term.replace(/\([^)]*\)/g, ' ');
  return [term, outer, ...[...inner, ...aka].filter((n) => n.trim().length >= 5)]
    .filter((n) => normaliseTerm(n).replace(/ /g, '').length >= 3)
    .map(termTokens)
    .filter((t) => t.size > 0);
}

/**
 * Cards that name a term defined only in a later section: the card reaches
 * ahead, and in Learn it asks a word the student has not met (the order
 * thread measured about 55 on nine real lectures; sim/order-audit.sim.ts).
 * A term named by more than 15% of the cards is the lecture's subject, not
 * something to learn first, and is skipped.
 */
function termsAhead(course: Course): IdeaPlanReport['termAhead'] {
  const defs = course.sections.flatMap((s, k) =>
    s.items.flatMap((i) => (i.type === 'definition' && !i.set_aside ? [{ term: i.term, k, names: namesOf(i.term, i.also_known_as) }] : [])),
  );
  if (!defs.length) return [];
  const asks = course.sections.flatMap((s, k) => s.items.filter((i) => ASKED.has(i.type) && !i.set_aside).map((i) => ({ i, k, tokens: termTokens(askedText(i)) })));
  const uses = (tokens: Set<string>) => defs.filter((d) => d.names.some((n) => coversTokens(tokens, n)));
  const share = new Map<string, number>();
  for (const a of asks) for (const d of uses(a.tokens)) share.set(d.term, (share.get(d.term) ?? 0) + 1);
  const subject = new Set([...share].filter(([, n]) => n > asks.length * 0.15).map(([t]) => t));
  const out: IdeaPlanReport['termAhead'] = [];
  for (const a of asks) {
    // Defined here or earlier too: the student has met it.
    const met = new Set(defs.filter((d) => d.k <= a.k).map((d) => normaliseTerm(d.term)));
    const ahead = uses(a.tokens).find((d) => d.k > a.k && !subject.has(d.term) && !met.has(normaliseTerm(d.term)));
    if (ahead) out.push({ item: a.i.id, term: ahead.term });
  }
  return out;
}

/**
 * `manyKinds`: the student had more than one kind of question made, so a key
 * idea asked by one kind only is a gap rather than their choice.
 */
export function ideaPlan(course: Course, manyKinds = true): IdeaPlanReport {
  const report: IdeaPlanReport = {
    planned: false,
    unplanned: [],
    misfiled: [],
    leansAhead: [],
    thinKey: [],
    unread: [],
    sceneAsked: [],
    key: 0,
    slides: course.metadata.source_pages?.count ?? null,
    plannedSections: course.sections.filter((s) => s.ideas?.length).length,
    hardOnePlace: [],
    termAhead: termsAhead(course),
  };
  const home = new Map<string, number>();
  const ideas: (Idea & { k: number; n: number })[] = [];
  course.sections.forEach((s, k) =>
    (s.ideas ?? []).forEach((idea) => {
      if (home.has(idea.id)) return;
      home.set(idea.id, k);
      ideas.push({ ...idea, k, n: ideas.length });
    }),
  );
  if (!ideas.length) return report;
  report.planned = true;
  const order = new Map(ideas.map((i) => [i.id, i.n]));

  for (const idea of ideas) {
    for (const on of idea.builds_on ?? []) {
      const at = order.get(on);
      if (at === undefined || at >= idea.n) report.leansAhead.push({ idea: idea.id, on });
    }
  }

  const cards = new Map<string, StudyItem[]>();
  // A source with no slide or page numbers cannot name two places.
  const numbered = course.sections.some((s) => s.items.some((i) => pagesIn(i.source_page).length > 0));
  course.sections.forEach((s, k) => {
    for (const item of s.items) {
      if (item.set_aside) continue;
      const at = item.idea ? home.get(item.idea) : undefined;
      if (!item.idea || at === undefined) {
        report.unplanned.push(item.id);
        continue;
      }
      if (at !== k) report.misfiled.push({ item: item.id, idea: item.idea });
      cards.set(item.idea, [...(cards.get(item.idea) ?? []), item]);
      if (numbered && (item.type === 'mcq' || item.type === 'multi') && item.difficulty === 'hard') {
        // Two slides, or two passages quoted from one (a result set against
        // two explanations); a single quote from a single slide is no join.
        const places = new Set(pagesIn(item.source_page));
        const twoQuotes = /\S\s…\s\S/.test(item.source_excerpt ?? '') && (item.source_excerpt ?? '').length > 80;
        if (places.size < 2 && !twoQuotes) report.hardOnePlace.push(item.id);
      }
    }
  });

  for (const idea of ideas) {
    const asked = (cards.get(idea.id) ?? []).filter((i) => ASKED.has(i.type) || i.type === 'definition');
    if (idea.weight === 'key') {
      report.key++;
      const kinds = new Set(asked.map((i) => i.type));
      if (asked.length < 3 || (manyKinds && kinds.size < 2)) report.thinKey.push({ idea: idea.id, title: idea.title, cards: asked.length });
      if (!(cards.get(idea.id) ?? []).some((i) => i.type === 'explain')) report.unread.push({ idea: idea.id, title: idea.title });
    }
    if (idea.weight === 'scene' && asked.some((i) => ASKED.has(i.type))) report.sceneAsked.push(idea.id);
  }
  return report;
}
