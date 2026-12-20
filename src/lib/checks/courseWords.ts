/**
 * Whether the cards say things the way the slides do, from two of the
 * owner's standing corrections (CLAUDE.md, "What he has had to correct
 * again and again"):
 *
 * - **Stand-in terms.** "unidirectional ventilation being consistently
 *   refered to as 'one way'" (2026-12-14). The rule has been in the
 *   generator prompt since 2026-12-15 and three runs on Respiration still
 *   wrote "one way" about thirty times, so it is checked here, from the file
 *   alone: a stand-in is a phrase the cards keep using where their own
 *   quoted slide has the course's term, and which no slide ever uses.
 * - **The right answer echoes the slide.** The right option repeats the
 *   slide's wording and the wrong ones do not, so remembering the sentence
 *   picks it without understanding it (his "the trick answers here fucking
 *   suck", 2026-12-14). A wrong option a student who studied would pick is
 *   written in the course's words too.
 *
 * No AI: what the student reads is compared with the passage each card
 * quotes. Measured on his 20 real lecture files: the stand-in check finds
 * "one way" for "unidirectional" in the Respiration files and nothing else.
 */
import type { Course, StudyItem } from '@/schema/course';

/** The fields a student reads (never the quote, the ids or the tags). */
const SHOWN = new Set([
  'question', 'options', 'explanation', 'distractor_rationale', 'option_rationale', 'front', 'back',
  'definition', 'term', 'text', 'title', 'steps', 'answer', 'why', 'caption', 'statements', 'hint', 'hints',
  'solution', 'example_sentence',
]);

function shownText(node: unknown, shown = false, out: string[] = []): string[] {
  if (typeof node === 'string') {
    if (shown) out.push(node);
  } else if (Array.isArray(node)) node.forEach((v) => shownText(v, shown, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) shownText(v, shown || SHOWN.has(k), out);
  }
  return out;
}

const STOP = new Set(
  ('the a an of to in and or is are be by for on at as it its that this with from into than then their they them which what ' +
    'when how why does do not can only more less most also so but both each all any some other others same while where there ' +
    'these those has have had was were will would could should may might very much many just like such about over under per via ' +
    'because if your you').split(' '),
);

const stem = (w: string) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** Lower case, possessives and punctuation gone, plurals folded: "Bird's lungs" → "bird lung". */
export function plainWords(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/-/g, ' ')
    .replace(/[^a-z0-9₂ ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(stem)
    .join(' ');
}

const has = (text: string, phrase: string) => ` ${text} `.includes(` ${phrase} `);

export interface StandIn {
  /** The course's term, as the slides write it. */
  term: string;
  /** What the cards say instead. */
  standIn: string;
  /** Every card that says the stand-in without the term. */
  items: string[];
}

export function standInTerms(course: Course): StandIn[] {
  const items: StudyItem[] = course.sections.flatMap((s) => s.items.filter((i) => !i.set_aside));
  const shown = new Map(items.map((i) => [i.id, plainWords(shownText(i).join(' '))]));
  const quoted = new Map(items.map((i) => [i.id, plainWords(i.source_excerpt ?? '')]));
  const allQuoted = ` ${[...quoted.values()].join(' ')} `;

  const terms = new Set<string>();
  for (const i of items) {
    if (i.type !== 'definition') continue;
    terms.add(plainWords(i.term));
    for (const a of i.also_known_as ?? []) terms.add(plainWords(a));
  }
  // The long first word of a two-word term stands for it too: "unidirectional"
  // is what the slides say of birds as well as of ventilation.
  const heads = [...terms].map((t) => t.split(' ')).filter((w) => w.length > 1 && w[0].length >= 8).map((w) => w[0]);

  const found: StandIn[] = [];
  for (const term of new Set([...terms, ...heads])) {
    if (term.length < 6) continue;
    // Cards whose own slide has the term but which never say it.
    const missing = items.filter((i) => has(quoted.get(i.id)!, term) && !has(shown.get(i.id)!, term)).map((i) => i.id);
    if (missing.length < 3) continue;
    const slideWords = new Set(missing.flatMap((id) => quoted.get(id)!.split(' ')));

    const counts = new Map<string, number>();
    for (const id of missing) {
      const w = shown.get(id)!.split(' ');
      const grams = new Set<string>();
      for (let n = 1; n <= 3; n++) {
        for (let j = 0; j + n <= w.length; j++) {
          const g = w.slice(j, j + n);
          if (STOP.has(g[0]) || STOP.has(g[n - 1])) continue;
          if (n === 1 && g[0].length < 7) continue;
          grams.add(g.join(' '));
        }
      }
      for (const g of grams) counts.set(g, (counts.get(g) ?? 0) + 1);
    }

    let best: StandIn | undefined;
    for (const [g, n] of counts) {
      if (n < Math.max(3, missing.length * 0.6)) continue;
      // A stand-in is never the slides' own words, nor a rearrangement of
      // the words on these cards' slides ("bird lung" from "lungs of birds").
      if (!everyday(g) || allQuoted.includes(` ${g} `)) continue;
      if (g.split(' ').every((w) => slideWords.has(w))) continue;
      if ([...terms].some((t) => t.includes(g) || g.includes(t))) continue;
      const users = items.filter((i) => has(shown.get(i.id)!, g) && !has(shown.get(i.id)!, term)).map((i) => i.id);
      if (users.length < 5) continue;
      if (!best || users.length > best.items.length) best = { term, standIn: g, items: users };
    }
    if (best && !found.some((f) => f.standIn === best!.standIn)) found.push(best);
  }

  // A phrase can also stand in on cards whose quote never names the term
  // (the old prompt's Respiration wrote "one way" on 21 cards, most quoting
  // slides about sharks and teleosts). There the trail is the definition: the
  // phrase is the gloss its own definition card gives the term, ten or more
  // cards use it without the term, and no slide uses it.
  const definitions = items.filter((i) => i.type === 'definition');
  for (const d of definitions) {
    const term = plainWords(d.term);
    if (term.length < 6 || found.some((f) => f.term === term)) continue;
    const w = shown.get(d.id)!.split(' ');
    const grams = new Set<string>();
    for (let n = 2; n <= 3; n++) {
      for (let j = 0; j + n <= w.length; j++) {
        const g = w.slice(j, j + n);
        if (STOP.has(g[0]) || STOP.has(g[n - 1])) continue;
        grams.add(g.join(' '));
      }
    }
    let best: StandIn | undefined;
    for (const g of grams) {
      if (!everyday(g) || allQuoted.includes(` ${g} `)) continue;
      if ([...terms].some((t) => t.includes(g) || g.includes(t))) continue;
      const users = items.filter((i) => has(shown.get(i.id)!, g) && !has(shown.get(i.id)!, term)).map((i) => i.id);
      const beside = items.filter((i) => i.id !== d.id && has(shown.get(i.id)!, g) && has(shown.get(i.id)!, term)).length;
      if (users.length < 10 || beside < 2) continue;
      if (!best || users.length > best.items.length) best = { term, standIn: g, items: users };
    }
    if (best && !found.some((f) => f.standIn === best!.standIn)) found.push(best);
  }
  return found;
}

/**
 * A stand-in is everyday words put where the course's term goes: "one way"
 * for "unidirectional", "S curve" for "sigmoid", "fat tissue" for "adipose
 * tissue". Short plain words are the sign; a long word in the phrase
 * ("partial pressure", "temporal") is usually a term of its own.
 */
const everyday = (g: string) => g.split(' ').every((w) => w.length <= 6);

const contentWords = (s: string) =>
  new Set(plainWords(s).split(' ').filter((w) => w.length > 2 && !STOP.has(w)));

/**
 * Multiple-choice questions whose right option shares at least three more of
 * its slide's words than any wrong option does (words the question itself
 * uses do not count). On the owner's lectures this is about one in six of
 * the generator's questions and one in twenty of his hand-checked reviews.
 */
export function echoesSlide(course: Course): string[] {
  const out: string[] = [];
  for (const s of course.sections) {
    for (const i of s.items) {
      if (i.type !== 'mcq' || i.set_aside || !i.source_excerpt || !Array.isArray(i.options)) continue;
      const asked = contentWords(i.question ?? '');
      const slide = [...contentWords(i.source_excerpt)].filter((w) => !asked.has(w));
      const shared = i.options.map((o) => {
        const ws = contentWords(String(o));
        return slide.filter((w) => ws.has(w)).length;
      });
      const right = shared[i.correct_index] ?? 0;
      const bestWrong = Math.max(0, ...shared.filter((_, k) => k !== i.correct_index));
      if (right >= bestWrong + 3) out.push(i.id);
    }
  }
  return out;
}
