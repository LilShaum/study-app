/**
 * Questions that name a term the lecture only defines in a later section.
 *
 * Learn teaches a lecture section by section, so a question placed a section
 * ahead of its term is asked before the student has read it. The owner met
 * this on Respiration (2026-12-14): a tidal-ventilation question one section
 * before the section with its definition. Measured on nine real lectures,
 * 55 of 825 cards sat a section or more ahead of a term they name
 * (sim/order-audit.sim.ts). The generator prompt and the course-file-check
 * skill both say definitions come before the questions that use them; a rule
 * is not a check, so this is the check.
 *
 * Only the section is judged. Inside a section Learn orders the steps itself
 * (lib/sessions/learnSteps), which the file cannot fix.
 */
import type { Course, StudyItem } from "@/schema/course";
import { sortedSections } from "@/lib/lecture/sortedSections";
import { normaliseTerm } from "../grading/termMatch";

export interface AskedEarly {
  id: string;
  /** The question as the student meets it, cut short. */
  asked: string;
  /** 1-based, in the lecture's order. */
  section: number;
  terms: { term: string; section: number }[];
}

/** Terms named by more than this share of a lecture's questions are its subject, not a step on the way. */
const SUBJECT_SHARE = 0.15;

/**
 * What the question asks. A multiple choice is judged on its stem: an option
 * naming a later term is a wrong answer to rule out, or an overview of what is
 * to come, not a question about that term.
 */
function askedText(i: StudyItem): string | null {
  switch (i.type) {
    case "mcq":
    case "multi":
      return i.question;
    case "flashcard":
      return i.front;
    case "problem":
      return i.question;
    default:
      return null;
  }
}

const GREEK: Record<string, string> = {
  α: "alpha",
  β: "beta",
  γ: "gamma",
  δ: "delta",
  κ: "kappa",
  μ: "mu",
};

/**
 * Words in order, plurals folded the way the term matcher folds them. Greek
 * letters are kept as words, or "γ motor neurons" reads as "α motor neuron".
 */
function words(s: string): string[] {
  return normaliseTerm(s.replace(/[αβγδκμ]/g, (g) => ` ${GREEK[g]} `))
    .split(" ")
    .filter(Boolean)
    .map((w) =>
      w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w,
    );
}

/**
 * Every name a definition goes by: the term, it without its bracket, the
 * bracket ("Michaelis constant (Km)"), and its other names. A name is matched
 * as a phrase, words in order: as a bag of words "chloride cell" was found in
 * "opens potassium and chloride channels … the cell". A one-word name needs
 * six letters, or plain words a lecture defines ("flow", "blank") are found in
 * every section; a short abbreviation is matched only in capitals, so "MAP"
 * is not found in "a map of the body".
 */
function namesOf(
  term: string,
  also: readonly string[] = [],
): { words: string[]; caps?: string }[] {
  const inner = [...term.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim());
  const outer = term.replace(/\([^)]*\)/g, " ");
  return [term, outer, ...inner, ...also].flatMap((n) => {
    const w = words(n);
    if (!w.length) return [];
    if (w.length > 1) return [{ words: w }];
    if (w[0].length >= 6) return [{ words: w }];
    if (/^[A-Z0-9αβγδ+-]{2,5}$/.test(n)) return [{ words: w, caps: n }];
    return [];
  });
}

function hasPhrase(text: string[], name: string[]): boolean {
  for (let k = 0; k + name.length <= text.length; k++)
    if (name.every((w, j) => text[k + j] === w)) return true;
  return false;
}

export function askedBeforeTaught(course: Course): AskedEarly[] {
  const sections = sortedSections(course);
  const defs: {
    id: string;
    term: string;
    names: ReturnType<typeof namesOf>;
    at: number;
  }[] = [];
  const asks: { item: StudyItem; text: string; words: string[]; at: number }[] =
    [];
  sections.forEach((s, at) =>
    s.items.forEach((i) => {
      if (i.set_aside) return;
      if (i.type === "definition") {
        defs.push({
          id: i.id,
          term: i.term,
          names: namesOf(i.term, i.also_known_as),
          at,
        });
        return;
      }
      const text = askedText(i);
      if (text) asks.push({ item: i, text, words: words(text), at });
    }),
  );
  if (!defs.length || !asks.length) return [];

  const named = asks.map((a) =>
    defs.filter((d) =>
      d.names.some((n) =>
        n.caps
          ? new RegExp(
              `(^|[^A-Za-z0-9])${n.caps.replace(/[+]/g, "\\+")}([^A-Za-z0-9]|$)`,
            ).test(a.text)
          : hasPhrase(a.words, n.words),
      ),
    ),
  );
  const share = new Map<string, number>();
  for (const list of named)
    for (const d of list) share.set(d.id, (share.get(d.id) ?? 0) + 1);
  const subject = (d: (typeof defs)[number]) =>
    (share.get(d.id) ?? 0) > asks.length * SUBJECT_SHARE;
  // A term defined twice counts from its first definition.
  const first = new Map<string, number>();
  for (const d of defs) {
    const key = normaliseTerm(d.term);
    first.set(key, Math.min(first.get(key) ?? Infinity, d.at));
  }

  const out: AskedEarly[] = [];
  asks.forEach((a, k) => {
    const ahead = named[k].filter(
      (d) => !subject(d) && (first.get(normaliseTerm(d.term)) ?? d.at) > a.at,
    );
    if (!ahead.length) return;
    const terms = [
      ...new Map(
        ahead.map((d) => [
          normaliseTerm(d.term),
          { term: d.term, section: d.at + 1 },
        ]),
      ).values(),
    ];
    out.push({
      id: a.item.id,
      asked: a.text.length > 80 ? `${a.text.slice(0, 77).trimEnd()}…` : a.text,
      section: a.at + 1,
      terms,
    });
  });
  return out;
}
