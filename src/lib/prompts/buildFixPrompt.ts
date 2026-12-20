/**
 * Builds the prompt that asks an AI to repair the faults the app's health check found.
 * Asks for additions and corrections, never a regenerated lecture file.
 */
import type { Course, StudyItem } from '@/schema/course';
import { ideaListBlock } from './ideaList';
import { sortedSections } from '../lecture/sortedSections';
import { freshIdPrefix } from './idPrefix';
import { runsOf, sourceCoverage } from '../checks/sourceCoverage';
import { analyseCourseHealth } from '../checks/courseHealth';
import { ideaPlan } from '../checks/ideaPlan';
import { standInTerms } from '../checks/courseWords';
import { QUALITY_BAR_SPEC } from './generatorSpec';
import { teacherNotesBlock } from './teacherNotes';
import { kindsOf, makeOnlyBlock } from './makeKinds';
import { FILE_FALLBACK, handBackFile } from './handBack';

/** Keeps a very large course's prompt inside a sane clipboard paste. */
const MAX_EXCERPTS = 60;
const MAX_FAULTY_ITEMS = 25;

/**
 * The faults a model can actually repair, as opposed to ones the app fixes
 * itself — in the order they are worth fixing. The prompt caps how many items
 * it carries, so the ones that are BROKEN go before the ones that merely
 * teach less well: a question with no valid answer key scores nothing at all.
 */
const CORRECTABLE = [
  // The student's own verdict while studying comes first: they met it.
  'student-flagged',
  'correct-index-out-of-range',
  'multi-key-broken',
  'problem-answer-mismatch',
  'option-count',
  'multi-all-true',
  'multi-reasons',
  'multi-same-count',
  'rationale-misaligned',
  'rationale-missing',
  'two-questions',
  'rationale-cites-source',
  'written-list',
  'written-many',
  'no-explanation',
  'filler-options',
  'length-tell',
  'lopsided-options',
  'cued-to-source',
  'mcq-restates-definition',
  'same-fact',
  'gives-away',
  'hard-one-place',
  'figure-above',
  'left-right',
  'page-numbers',
  'stand-in-terms',
  'echoes-slide',
];
const RANK = new Map(CORRECTABLE.map((id, n) => [id, n]));

const FAULT_LABELS: Record<string, string> = {
  'student-flagged':
    'I marked it as wrong or badly written while studying: check it against my notes and rewrite it, or tell me it should go',
  'correct-index-out-of-range': 'the answer key points outside the options, so no option can be marked correct',
  'multi-key-broken':
    'its `correct` list is empty or names a statement that is not in `options`, so it cannot be marked. Judge each statement against my notes and list the 0-based indices of the true ones, keeping at least one true and one false, with `option_rationale` saying why each is true or false',
  'multi-all-true':
    'every statement is marked true, so ticking them all is always right and nothing is judged. Keep the id and the true statements that matter most; replace one or two with false statements a student who studied might believe (the neighbour\'s property, the fact turned round, the limiting word swapped, the one detail off), and update `correct` and `option_rationale` to match',
  'multi-reasons':
    'it has no reason for each statement, so a wrong tick is marked without saying why. Add `option_rationale` with exactly one reason per statement, in the order of `options`: for a true one, why it holds; for a false one, what is wrong with it, from my notes. Keep the id and the statements',
  'multi-same-count':
    'every select-all question in this lecture has the same number of true statements, so the count is a clue. Rework this one so a different number of its statements are true (at least one true and at least one false), from my notes, keeping the id, and update `correct` and `option_rationale` to match',
  'problem-answer-mismatch':
    'its answer is a number that none of its worked steps reaches, so the answer or the working is wrong. Work it again from the question alone, as a student would, and correct whichever is wrong, keeping the id; check its `mistakes` still follow from their mistakes',
  'rationale-misaligned': "the distractor_rationale array isn't index-aligned with the options",
  'rationale-missing':
    'a wrong option has no reason in distractor_rationale. For each, write one sentence to the student who picked it: what is actually true, and the detail that tells it from the right answer, from my notes. If there is no real reason, the option is filler: replace it with a mistake a student who studied would really make (the neighbouring term, the fact turned round, the one word that limits it swapped) and give it that sentence',
  'two-questions':
    'it asks two things in one question ("What happens, and how else…?"), so the right answer is two facts joined together and knowing one half counts for nothing. Keep the id for one question that asks one thing, with options and reasons to match; if the other half is worth asking, write it as a new MCQ of its own. Leave it as it is if the second half follows from the first (the answer to it depends on the first), since an integrated question is wanted',
  'rationale-cites-source':
    'a wrong option\'s reason only says my notes do not describe it ("not described as…"). Say in one sentence, to the student who picked it, what is actually true and the detail that tells it from the right answer, from my notes',
  'written-list':
    'it asks me to write out a list (names or labels, nothing that explains why or how). Replace it with an MCQ that tells the list\'s members from near-misses, keeping the id; or, if my notes explain each point, rewrite each as a sentence that carries its reason',
  'written-many':
    'its section has more questions to write out than its key ideas need. Keep a written question only for an idea my notes explain in connected points; turn this one into an MCQ or a one-fact flashcard, keeping the id',
  'no-explanation': 'there is no explanation shown after answering',
  'filler-options':
    'it uses "all/none of the above" or a letter combination ("A and C") as an option, which the shuffle breaks. Use "None of the other options" or "All of the other options" instead, or make it a select-all question',
  'option-count': "it doesn't have the four or five options the contract asks for",
  'length-tell':
    'the right answer is longer than every wrong one, so a student can pick it without knowing the material. Keep the question and the right answer; rewrite the wrong options so at least one is as long or longer, usually by giving them the qualifier the right answer has. Make each a mistake a student who studied would really make (the neighbouring term or study, the fact turned round, the step before or after, what is true of a different case), using this lecture\'s own terms, and update distractor_rationale to match',
  'lopsided-options': 'one option is more than twice the length of the others, which draws the eye whether or not it is right',
  'cued-to-source':
    'the question refers to "the notes", "the slide" or a figure — ask the same thing about the subject itself, since that cue will not exist in the exam',
  'mcq-restates-definition':
    'it asks a term back from its own definition, which the app already does by having me type the term. Keep the id and the idea, but make it a medium or hard question on what the definition leaves out or buries: an exception or qualifier ("usually", "most", "only when"), the case that separates it from its nearest neighbour, what follows when it is blocked or missing, or why it works as it does. Distractors are the specific wrong answers a half-reader would give, and difficulty is set to what it now asks',
  'same-fact':
    'it asks the same fact as another card in its section, in nearly the same words, so the second one tests memory of the first wording more than the idea. Keep the fact, but ask it from a different side: use it in a new case, tell it apart from its neighbour, predict from it, or explain why. New wording, not a rephrasing of the other card',
  'hard-one-place':
    "it is marked hard but comes from one slide, so it does not join two things taught apart. Keep the id. Either rebuild it as a real join: find the second passage it needs on another slide, quote both in `source_excerpt` joined with ` … `, name both slides in `source_page`, and ask what only putting them together answers; or keep the question and set `difficulty` to medium",
  'figure-above':
    'it points to a figure "above" or "shown", but this card is shown without one. Ask it so it can be answered without the figure, or name the slide the figure is on',
  'left-right':
    'it says "the left" or "the right" graph or slide, but slides printed together sit one above the other. Name the figure by its slide or by what it shows',
  'page-numbers':
    'it points to a "page", but I follow the lecture by slide and a page of my handout holds several. Name the slide instead',
  'stand-in-terms':
    "it uses everyday words where my slides use the course's own term (the pairs are listed at the top of this part). My exam asks in the course's words: use the slide's term everywhere the card means it, keeping a plain gloss beside it only where it helps (\"unidirectional (one-way)\"), and keep the id. If the words mean something else here, leave them",
  'echoes-slide':
    "its right option repeats the slide's wording and the wrong ones do not, so remembering the sentence picks it without understanding. Keep the id and the question. Reword the right option in your own words, or write each wrong option as a mistake a student who studied would make, in the course's own terms (a neighbouring idea's line, the step before or after, the fact turned round), and update distractor_rationale to match",
  'gives-away':
    "this definition uses its own term's words (\"signaling\" in a definition of \"cell signaling\"), so the app can never ask me to name the term from it. Rewrite the definition to explain the idea without the term's words or their word family, keeping the term exactly as it is; if the idea cannot be stated without them, say so",
};

function itemJson(item: StudyItem): string {
  // The set-aside mark is the student's, not the content's: a corrected item
  // comes back without it and so returns to study.
  const { set_aside: _mark, ...rest } = item;
  void _mark;
  // Nor the questions on a figure set aside by themselves: those are the app's.
  const content = rest.type === 'graphic' ? (({ asks_aside: _asks, ...figure }) => (void _asks, figure))(rest) : rest;
  return JSON.stringify(content, null, 2)
    .split('\n')
    .map((l) => `  ${l}`)
    .join('\n');
}

interface FixPromptPlan {
  missingTerms: string[];
  untestedTerms: string[];
  /** Key terms only one MCQ or flashcard asks about (courseGaps.thinKeyTerms). */
  thinKeyTerms: string[];
  /** Key ideas of the lecture's plan asked by too few cards or from one side (lib/checks/ideaPlan). */
  thinKeyIdeas: { id: string; title: string; section: string }[];
  /** Key ideas with no explanation to read first. */
  unreadKeyIdeas: { id: string; title: string; section: string }[];
  /** Everyday words the cards use in place of the slides' term (lib/checks/courseWords). */
  standIns: { term: string; standIn: string }[];
  /** Slides nothing came from and the AI gave no reason for ("slides 19–21, 30"), or empty. */
  missingSlides: string;
  /** "42 slides": the material's size, as the file states it. */
  slideCount: string;
  faultyItems: { item: StudyItem; sectionId: string; faults: string[] }[];
  /** How many items had a correctable fault — more than faultyItems when capped. */
  totalFaulty: number;
  /** True when there is nothing for a model to do. */
  empty: boolean;
}

/**
 * What the health check found, reduced to the parts a model can act on.
 *
 * Exported so the dialog can show the student exactly what the prompt will
 * ask for before they copy it — the same rule the merge preview follows.
 */
export function planFixes(course: Course): FixPromptPlan {
  const health = analyseCourseHealth(course);
  const faultsByItem = new Map<string, string[]>();

  for (const finding of health.findings) {
    if (!RANK.has(finding.id)) continue;
    for (const id of finding.items ?? []) {
      faultsByItem.set(id, [...(faultsByItem.get(id) ?? []), finding.id]);
    }
  }

  for (const section of course.sections) {
    for (const item of section.items) {
      if (item.set_aside?.reason === 'wrong') faultsByItem.set(item.id, ['student-flagged', ...(faultsByItem.get(item.id) ?? [])]);
    }
  }

  const faultyItems: FixPromptPlan['faultyItems'] = [];
  for (const section of sortedSections(course)) {
    for (const item of section.items) {
      const faults = faultsByItem.get(item.id);
      if (faults) faultyItems.push({ item, sectionId: section.id, faults });
    }
  }

  const missingTerms = health.declaredTermCoverage?.missing ?? [];
  const untestedTerms = health.gaps.untestedTerms;
  const thinKeyTerms = health.gaps.thinKeyTerms;
  const homeOf = new Map(course.sections.flatMap((sec) => (sec.ideas ?? []).map((i) => [i.id, sec.id] as const)));
  const thinKeyIdeas = health.findings.some((f) => f.id === 'thin-key-ideas')
    ? ideaPlan(course).thinKey.map((k) => ({ id: k.idea, title: k.title, section: homeOf.get(k.idea) ?? '' }))
    : [];
  const unreadKeyIdeas = health.findings.some((f) => f.id === 'key-unread')
    ? ideaPlan(course).unread.map((k) => ({ id: k.idea, title: k.title, section: homeOf.get(k.idea) ?? '' }))
    : [];
  const coverage = sourceCoverage(course);
  const missingSlides = coverage?.missing.length
    ? `${coverage.unit}${coverage.missing.length === 1 ? '' : 's'} ${runsOf(coverage.missing)}`
    : '';

  // Worst fault first, then course order, before the cap is applied.
  const worst = (faults: string[]) => Math.min(...faults.map((f) => RANK.get(f) ?? 99));
  faultyItems.sort((a, b) => worst(a.faults) - worst(b.faults));

  return {
    missingTerms,
    untestedTerms,
    thinKeyTerms,
    thinKeyIdeas,
    unreadKeyIdeas,
    standIns: health.findings.some((f) => f.id === 'stand-in-terms') ? standInTerms(course).map(({ term, standIn }) => ({ term, standIn })) : [],
    missingSlides,
    slideCount: coverage ? `${coverage.count} ${coverage.unit}${coverage.count === 1 ? '' : 's'}` : '',
    totalFaulty: faultyItems.length,
    faultyItems: faultyItems.slice(0, MAX_FAULTY_ITEMS),
    empty: missingTerms.length === 0 && untestedTerms.length === 0 && thinKeyTerms.length === 0 && thinKeyIdeas.length === 0 && unreadKeyIdeas.length === 0 && !missingSlides && faultyItems.length === 0,
  };
}

/**
 * Builds the prompt that turns the app's own check into a repair job.
 *
 * The app can see that a term the generator listed never got a definition,
 * and that a question's answer key points nowhere. What it cannot see is
 * whether the missing term was ever worth an item — the inventory records
 * every technical term in the notes, including ones mentioned once in
 * passing, previewed as next week's topic, or explicitly ruled out of the
 * exam. Only something holding the source can judge that.
 *
 * So the prompt asks for a judgement first and content second, and says in as
 * many words that "not worth an item" is a correct answer. Without that, this
 * becomes a machine for manufacturing filler out of a list of words — which
 * is precisely the failure the generator spec exists to prevent.
 *
 * It asks for additions and corrections, never a regenerated course file.
 * Progress is keyed per item id, so a fresh file would carry new ids and
 * silently zero every score the student has built; a correction under the
 * same id keeps that item's history.
 */
export function buildFixPrompt(course: Course, notes = course.metadata.student_notes): string {
  const sections = sortedSections(course);
  const fix = planFixes(course);

  const excerpts = [
    ...new Set(
      sections
        .flatMap((s) => s.items)
        .map((i) => String(i.source_excerpt ?? '').trim())
        .filter(Boolean),
    ),
  ].slice(0, MAX_EXCERPTS);

  const blocks: string[] = [];

  if (fix.missingTerms.length) {
    blocks.push(
      [
        `## 1. Terms the course listed but never defined (${fix.missingTerms.length})`,
        '',
        'While reading my notes you wrote down every technical term you found.',
        'These ones are on that list and no item in the course defines them:',
        '',
        fix.missingTerms.map((t) => `  - ${t}`).join('\n'),
        '',
        '**Judge each one before writing anything.** For each term, decide from',
        'the source material whether it is genuinely examinable content or',
        'whether it is one of these:',
        '',
        '  - mentioned once in passing, with nothing actually taught about it',
        '  - a preview of a later lecture, or a callback to an earlier one',
        '  - something the notes explicitly said would not be assessed',
        '  - a proper noun, a citation, or a piece of admin that only looks technical',
        '',
        'If it is any of those, **say so and skip it**. "Not worth an item" is a',
        'correct answer and I would rather have it than a padded course. Do not',
        'invent content to fill this list — if the notes say nothing about a term,',
        'there is nothing for me to be right or wrong about.',
        '',
        'For the ones that ARE worth it, write a `definition` item, plus an `mcq`',
        'or `flashcard` if the term is important enough to be tested and not just',
        'recognised.',
      ].join('\n'),
    );
  }

  if (fix.untestedTerms.length) {
    blocks.push(
      [
        `## ${blocks.length + 1}. Terms only ever asked for by name (${fix.untestedTerms.length})`,
        '',
        'These have a definition in the course, and the app quizzes me on the',
        'name: it shows the definition and I type the term. But no MCQ or',
        'flashcard ever makes me USE one — apply it, predict with it, or tell it',
        'apart from a neighbour — so I can name each and still not understand it.',
        '',
        fix.untestedTerms.map((t) => `  - ${t}`).join('\n'),
        '',
        'Write a gradable item for each one that deserves testing. The same',
        'judgement applies: if the notes only mention it in passing, say so and',
        'skip it.',
      ].join('\n'),
    );
  }

  if (fix.thinKeyTerms.length) {
    blocks.push(
      [
        `## ${blocks.length + 1}. Key terms asked only one way (${fix.thinKeyTerms.length})`,
        '',
        'These are named in a learning objective or a section title, so they',
        'matter, and exactly one MCQ or flashcard asks about each. I can learn',
        'that one card and still not understand the term.',
        '',
        fix.thinKeyTerms.map((t) => `  - ${t}`).join('\n'),
        '',
        'For each, write one or two gradable items from the sides it is missing:',
        'tell it from its nearest neighbour, use it on a case the notes set up,',
        'predict from it, or explain why. Never another wording of the card it',
        'already has. If the notes say too little about one to ask more, say so.',
      ].join('\n'),
    );
  }

  if (fix.thinKeyIdeas.length) {
    blocks.push(
      [
        `## ${blocks.length + 1}. Key ideas asked too little (${fix.thinKeyIdeas.length})`,
        '',
        "The lecture's plan marks these ideas key, and fewer than three cards, or",
        'cards of one kind only, ask about each.',
        '',
        fix.thinKeyIdeas.map((k) => `  - ${k.title} (idea \`${k.id}\`, section \`${k.section}\`)`).join('\n'),
        '',
        'For each, write the cards it is missing, from the sides it lacks (name',
        'it, say it, tell it apart, use it, predict, explain why), into its',
        'section, each with that idea in `idea`. Never another wording of a card',
        'it already has. If the notes say too little to ask more, say so.',
      ].join('\n'),
    );
  }
  if (fix.unreadKeyIdeas.length) {
    blocks.push(
      [
        `## ${blocks.length + 1}. Key ideas with nothing to read (${fix.unreadKeyIdeas.length})`,
        '',
        "The lecture's plan marks these ideas key, and no explanation is filed",
        'under them, so a student who missed the lecture meets their questions',
        'with only the slides\' bullets.',
        '',
        fix.unreadKeyIdeas.map((k) => `  - ${k.title} (idea \`${k.id}\`, section \`${k.section}\`)`).join('\n'),
        '',
        'For each, write one `explain` into its section, with that idea in',
        '`idea`: what it is, why it works or matters, and how it follows from',
        'the idea before it, as the teacher would have said it, from the notes.',
      ].join('\n'),
    );
  }

  if (fix.missingSlides) {
    blocks.push(
      [
        `## ${blocks.length + 1}. Slides nothing in the course comes from`,
        '',
        `You said my material has ${fix.slideCount}. No section, card or figure comes`,
        `from ${fix.missingSlides}, and you did not say why.`,
        '',
        'Look at each one. If it teaches something (a fact, a term, a step, a',
        'figure the text talks about), write the items it calls for, each with',
        'its `source_page`, under the section it belongs to. If it teaches',
        'nothing (a title, an outline, a repeat, a question slide), say so in',
        'your verdict list: the app learns that from your corrections only if',
        'you also send `"source_pages"` with those slides added to',
        '`not_taught`, as shown below.',
      ].join('\n'),
    );
  }

  if (fix.faultyItems.length) {
    blocks.push(
      [
        `## ${blocks.length + 1}. Cards with something wrong with them (${
          fix.totalFaulty > fix.faultyItems.length
            ? `the ${fix.faultyItems.length} most serious of ${fix.totalFaulty} — I will send the rest in another round`
            : fix.faultyItems.length
        })`,
        '',
        'Each of these is reproduced in full below with what the app found wrong.',
        'Return a FIXED version of each, keeping its `id` exactly as it is — that',
        'id is how my progress on that question is stored, so changing it would',
        'lose my history for it.',
        '',
        ...(fix.standIns.length
          ? [`Words my slides never use, found on these cards: ${fix.standIns.map((p) => `"${p.standIn}" (the slides say "${p.term}")`).join('; ')}.`, '']
          : []),
        fix.faultyItems
          .map(({ item, sectionId, faults }) =>
            [
              `### ${item.id}  (section "${sectionId}")`,
              `Problem: ${faults.map((f) => FAULT_LABELS[f] ?? f).join('; ')}.`,
              '',
              itemJson(item),
            ].join('\n'),
          )
          .join('\n\n'),
      ].join('\n'),
    );
  }

  return `The Arborous app has checked a course you generated for me from my notes,
and found gaps and faults in it. I want you to fix what is worth fixing.

**If this conversation still has my original notes, slides or textbook
material in it, use those — they are the real source and they are complete.**
If it does not, use the excerpts at the bottom: every item in the course
recorded a quote from the passage it came from. Either way the rule is
unchanged — nothing that is not in that material may appear in your answer.

════════ WHAT THE CHECK FOUND ════════

${blocks.join('\n\n')}

════════ WHAT TO SEND BACK ════════

Two things, in this order:

1. **A short plain-text verdict list, in your message** — one line per term
   you were asked about, saying either what you wrote for it or why you
   skipped it. This is the part I actually read to decide whether the course
   was missing something real. Keep it short.

2. **Then the JSON as a file.** ${handBackFile('corrections')}, in exactly this shape. ${FILE_FALLBACK}

\`\`\`json
{
  "sections": [
    { "id": "<an existing section id>", "items": [ /* NEW items only */ ] }
  ],
  "corrections": [ /* FIXED versions of the faulty items, each keeping its id */ ]
}
\`\`\`

Both keys are optional — send only the ones you have something for. If
you were asked about slides nothing comes from, also send
\`"source_pages": { "count": <as before>, "unit": "<slide or page>", "not_taught": [ { "range": "slide 19", "why": "outline" } ] }\`
with every slide that teaches nothing, the earlier ones included.

- Compact: no indentation, each item on one line of its own.
- Do NOT return the whole course. New items go under \`sections\`; fixes go
  under \`corrections\` and must keep the id they already have.
- Do not re-send items that are already fine.
- Every NEW item needs an \`id\` starting with "${freshIdPrefix(course, 'fix')}" (no id in the
  course starts that way), a \`type\`, a \`source_excerpt\` quoting
  the passage it comes from word for word, and a \`source_page\` saying where
  it is ("slide 12").
- Every \`mcq\` needs four or five \`options\`, a 0-based \`correct_index\`, an
  \`explanation\`, and a \`distractor_rationale\` with one entry per option in the
  same order, with an empty string in the correct answer's slot. Each
  rationale tells the student who picked that option what is actually true
  and how to tell it from the right answer; the explanation says
  why the right answer is right, never the answer said again. "None of the
  other options" and "All of the other options" are allowed, written so and
  last; never an option that names others by letter ("A and C").
- Every \`multi\` needs four to six \`options\` (statements), a \`correct\` list of
  the 0-based indices of the true ones (at least one true and at least one
  false), an \`explanation\`, and an \`option_rationale\` with one reason per
  statement in the same order: why it is true, or why it is false.
- A corrected question must still pass the rules below. Fixing a broken key by
  adding a long, qualified right answer beside short wrong ones swaps one
  fault for another.

════════ QUALITY RULES ════════

These are the rules the course was generated under, and the ones the app
checks the result against. Anything you write or correct should meet them.

${QUALITY_BAR_SPEC}

${makeOnlyBlock(kindsOf(course))}${ideaListBlock(course)}${teacherNotesBlock(notes)}════════ THE COURSE ════════

Title: ${course.metadata.title}${course.metadata.course_code ? `\nCourse code: ${course.metadata.course_code}` : ''}

Section ids you can add to:
${sections.map((s) => `  - "${s.id}" — ${s.title}`).join('\n')}

${
  excerpts.length
    ? `Source excerpts recorded across the course${
        excerpts.length === MAX_EXCERPTS ? ' (first ' + MAX_EXCERPTS + ')' : ''
      }:\n${excerpts.map((e) => `  • ${e}`).join('\n')}`
    : ''
}
`;
}
