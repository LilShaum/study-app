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
import { pagesIn } from './sourceCoverage';
import { askedBeforeTaught } from './askedBeforeTaught';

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
  /** `asked`: the question cut short; `section` and `taught`: 1-based sections it sits in and its term is defined in. */
  termAhead: { item: string; term: string; asked: string; section: number; taught: number }[];
}

/**
 * Cards that name a term defined only in a later section: the card reaches
 * ahead, and in Learn it asks a word the student has not met (the order
 * thread measured about 55 on nine real lectures; sim/order-audit.sim.ts).
 * The rules (subject terms skipped, short abbreviations only in capitals) are
 * in lib/checks/askedBeforeTaught.
 */
function termsAhead(course: Course): IdeaPlanReport['termAhead'] {
  // One matcher for this and the file check (scripts/audit-course.mjs): words
  // in order, not a bag of words, which on 23 real lectures flagged 95 cards,
  // mostly wrongly ("chloride cell" in "chloride channels … the cell").
  return askedBeforeTaught(course).map((e) => ({ item: e.id, term: e.terms[0].term, asked: e.asked, section: e.section, taught: e.terms[0].section }));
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
