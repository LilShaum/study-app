/**
 * Runs the checks on a lecture that need no source material and returns findings by severity.
 * Also groups each finding by what it asks of the student (fix, slides, minor).
 */
import type { Course, StudyItem } from '@/schema/course';
import { normalizeDiagram } from '@/schema/diagram';
import { figureQuestions } from '@/lib/figures/questions';
import { cycleOf, readingProblems, turns, wordsAbout, type ReadingProblem } from '../figures/reading';
import { analyseCourseGaps, type CourseGaps } from '../prompts/courseGaps';
import { itemPrompt } from '@/schema/fragment';
import { coversTokens, normaliseTerm, termTokens } from '../grading/termMatch';
import { analyseQuestionQuality, type QuestionQuality } from './questionQuality';
import { normalisedRationale } from '../grading/mcqRationale';
import { answerPoints, isListOfNames } from '../grading/answerPoints';
import { givesAway, restatesDefinition, sameFact, sameName, type Asked } from './contentChecks';
import { acceptedForms, normalise } from '../grading/typedAnswer';
import { sectionDensity } from './sectionDensity';
import { placesIn, sourceCoverage } from './sourceCoverage';
import { kindsOf } from '../prompts/makeKinds';
import { answerReached } from '../grading/problemAnswer';
import { multiKey, multiReasons } from '../grading/multiKey';
import { ideaPlan } from './ideaPlan';
import { slideWording } from './slideWording';
import { echoesSlide, standInTerms } from './courseWords';
import { sceneFaults } from './sceneCheck';

export type HealthSeverity = 'problem' | 'warning';

export interface HealthFinding {
  id: string;
  severity: HealthSeverity;
  /** One line a student can act on. */
  message: string;
  /** Item ids involved, when naming them helps. */
  items?: string[];
}

interface CourseHealth {
  findings: HealthFinding[];
  problems: number;
  warnings: number;
  gaps: CourseGaps;
  /** Terms the generator declared but never defined. Null when it declared none. */
  declaredTermCoverage: { covered: number; total: number; missing: string[] } | null;
  /** What the questions ask, as opposed to whether the file is well formed. */
  quality: QuestionQuality;
}

const promptOf = itemPrompt;

/**
 * The checks from scripts/audit-course.mjs that need no source material, run
 * in the app so a student sees them without a terminal.
 *
 * The auditor's sharpest check — does every source_excerpt really appear in
 * the notes — cannot live here, because the app never sees the notes. What it
 * CAN do is hold the generator to its own declared inventory
 * (`metadata.inventory.terms`) and catch the structural faults that make a
 * course quietly worse than it looks: an MCQ whose rationale array is
 * misaligned shows the wrong reason under the wrong option, a duplicate id
 * makes two items share one score, and a term that is defined but never asked
 * about is read and never retrieved.
 */
/** Questions to write out a section can carry before they crowd it. */
const WRITTEN_PER_SECTION = 2;

export function analyseCourseHealth(course: Course): CourseHealth {
  const findings: HealthFinding[] = [];
  const gaps = analyseCourseGaps(course);
  // A finding whose cure is a kind the student chose not to have made is
  // not reported (lib/prompts/makeKinds): a lecture of flashcards only lacks MCQs
  // on purpose.
  const make = kindsOf(course);
  const questions = make.includes('mcq') || make.includes('multi') || make.includes('flashcard') || make.includes('problem');
  const items = course.sections.flatMap((s) => s.items);

  /* ---- structural faults ---- */
  const ids = items.map((i) => i.id);
  const dupIds = [...new Set(ids.filter((id, n) => ids.indexOf(id) !== n))];
  if (dupIds.length) {
    findings.push({
      id: 'duplicate-ids',
      severity: 'problem',
      message: `${dupIds.length} item id${dupIds.length === 1 ? ' is' : 's are'} used twice, so those items share one score.`,
      items: dupIds,
    });
  }

  const mcqs = items.filter((i): i is Extract<StudyItem, { type: 'mcq' }> => i.type === 'mcq');

  const badIdx = mcqs.filter(
    (m) => !Number.isInteger(m.correct_index) || m.correct_index < 0 || m.correct_index >= (m.options?.length ?? 0),
  );
  if (badIdx.length) {
    findings.push({
      id: 'correct-index-out-of-range',
      severity: 'problem',
      message: `${badIdx.length} question${badIdx.length === 1 ? ' has' : 's have'} an answer index pointing outside its options, so no option can be marked correct.`,
      items: badIdx.map((m) => m.id),
    });
  }

  /* ---- select all that apply (docs/proposals/multi-select.md) ---- */
  const multis = items.filter((i): i is Extract<StudyItem, { type: 'multi' }> => i.type === 'multi');
  // A key that marks nothing true or names a statement that is not there:
  // the card cannot mark it, so it scores nothing (lib/grading/multiKey).
  const brokenKey = multis.filter((m) => !multiKey(m));
  if (brokenKey.length) {
    const n = brokenKey.length;
    findings.push({
      id: 'multi-key-broken',
      severity: 'problem',
      message: `${n} select-all question${n === 1 ? '’s key marks' : 's’ keys mark'} no statement true or name${n === 1 ? 's' : ''} one that isn’t there, so ${n === 1 ? 'it' : 'they'} can’t be marked.`,
      items: brokenKey.map((m) => m.id),
    });
  }
  // Every statement true: ticking them all is always right, so nothing is
  // judged and the question tests nothing.
  const allTrue = multis.filter((m) => !m.set_aside && (multiKey(m)?.size ?? 0) === (m.options?.length ?? 0) && (m.options?.length ?? 0) > 0);
  if (allTrue.length) {
    const n = allTrue.length;
    findings.push({
      id: 'multi-all-true',
      severity: 'warning',
      message: `${n} select-all question${n === 1 ? ' has' : 's have'} every statement true, so ticking them all is always right and nothing is judged.`,
      items: allTrue.map((m) => m.id),
    });
  }
  // No reason for each statement: the card then marks a wrong tick without
  // saying why (lib/grading/multiKey multiReasons).
  const noReasons = multis.filter((m) => !m.set_aside && !multiReasons(m));
  if (noReasons.length) {
    const n = noReasons.length;
    findings.push({
      id: 'multi-reasons',
      severity: 'warning',
      message: `${n} select-all question${n === 1 ? ' has' : 's have'} no reason for each statement, so a wrong tick is marked without saying why.`,
      items: noReasons.map((m) => m.id),
    });
  }
  // The same number true in every one: the count becomes a clue ("it is
  // always two"), and the question turns back into elimination. Every other
  // one is named, so a Fix round leaves the counts varied.
  const counted = multis.filter((m) => !m.set_aside && multiKey(m));
  const sizes = new Set(counted.map((m) => multiKey(m)!.size));
  if (counted.length >= 3 && sizes.size === 1) {
    const [k] = sizes;
    findings.push({
      id: 'multi-same-count',
      severity: 'warning',
      message: `All ${counted.length} select-all questions have ${k} true statement${k === 1 ? '' : 's'}, so the count is a clue. Fix can vary how many are true.`,
      items: counted.filter((_, n) => n % 2 === 1).map((m) => m.id),
    });
  }

  const badRationale = mcqs.filter(
    (m) => Array.isArray(m.distractor_rationale) && m.distractor_rationale.length !== (m.options?.length ?? 0),
  );
  if (badRationale.length) {
    findings.push({
      id: 'rationale-misaligned',
      severity: 'problem',
      message: `${badRationale.length} question${badRationale.length === 1 ? ' has' : 's have'} explanations that don't line up with their options, so the wrong reason shows under the wrong answer.`,
      items: badRationale.map((m) => m.id),
    });
  }

  // A wrong option with no reason gives a student who picked it nothing to
  // learn from, which is what a wrong option is for (the owner, 2026-10-17
  // and 10-20). A rationale that does not line up is reported above instead.
  const reasonless = mcqs.filter((m) => {
    if (Array.isArray(m.distractor_rationale) && m.distractor_rationale.length !== (m.options?.length ?? 0) && m.distractor_rationale.length !== (m.options?.length ?? 0) - 1) return false;
    const notes = normalisedRationale(m);
    return (m.options ?? []).some((_, i) => i !== m.correct_index && !notes?.[i]);
  });
  if (reasonless.length) {
    findings.push({
      id: 'rationale-missing',
      severity: 'warning',
      message: `${reasonless.length} question${reasonless.length === 1 ? ' has' : 's have'} wrong options with no reason, so picking one teaches nothing about why it is wrong.`,
      items: reasonless.map((m) => m.id),
    });
  }

  // Two questions in one stem ("What happens, and how else could they…?"):
  // the right answer is two facts glued together and a wrong option can fail
  // on either half. The owner read one as an answer "completely unrelated to
  // the question" (2026-10-26).
  // A flashcard too: its front asks one thing (prompts/generator.md,
  // `flashcard`); the owner's two-in-one card (2026-12-07) and eleven on the
  // first planned Respiration run (2026-12-17) asked two.
  const twoAsked = [
    ...mcqs.filter((m) => asksTwoThings(m.question ?? '', m.options?.[m.correct_index] ?? '')),
    // A card is held to one fact even when its two halves are linked: it is
    // recalled whole, and the eleven were linked ("…, so babies born early…").
    ...items.filter((i) => i.type === 'flashcard' && asksTwoThings(i.front ?? '', i.back ?? '', true)),
  ];
  if (twoAsked.length) {
    findings.push({
      id: 'two-questions',
      severity: 'warning',
      message: `${twoAsked.length} card${twoAsked.length === 1 ? ' asks' : 's ask'} two things at once, so the answer is two facts joined together and knowing one half counts for nothing.`,
      items: twoAsked.map((m) => m.id),
    });
  }
  // A wrong option's reason that only says the notes don't say it ("not
  // described as…"): the student learns nothing about why it is wrong.
  const citesSource = mcqs.filter((m) => (normalisedRationale(m) ?? []).some((r, i) => i !== m.correct_index && !!r && reasonFromSource(r)));
  if (citesSource.length) {
    findings.push({
      id: 'rationale-cites-source',
      severity: 'warning',
      message: `${citesSource.length} question${citesSource.length === 1 ? ' explains' : 's explain'} a wrong option only by saying your notes don't mention it, not by why it is wrong.`,
      items: citesSource.map((m) => m.id),
    });
  }

  // A problem whose answer is a number none of its steps reaches: the key or
  // the working is wrong, and a wrong key marks a right student wrong.
  const unreached = course.sections.flatMap((s) => s.items.filter((i) => i.type === 'problem' && !i.set_aside && answerReached(i) === false));
  if (unreached.length) {
    findings.push({
      id: 'problem-answer-mismatch',
      severity: 'warning',
      message: `${unreached.length} problem${unreached.length === 1 ? '’s answer is' : 's’ answers are'} a number its worked steps never reach, so the answer or the working is wrong.`,
      items: unreached.map((i) => i.id),
    });
  }

  // "Write the answer" is the slowest card, for an idea the lecture explains
  // in connected points. A list of bare words asked that way is memorising
  // on the spot, and a section of them is the owner's "five in a row about
  // things I don't know" (2026-10-26).
  const written = course.sections.map((section) => ({
    section,
    cards: section.items.filter(
      (i): i is Extract<StudyItem, { type: 'flashcard' }> => i.type === 'flashcard' && !i.set_aside && (answerPoints(i)?.points.length ?? 0) >= 2,
    ),
  }));
  const lists = written.flatMap((w) => w.cards).filter((c) => isListOfNames(answerPoints(c)!.points));
  if (lists.length) {
    findings.push({
      id: 'written-list',
      severity: 'warning',
      message: `${lists.length} question${lists.length === 1 ? ' asks' : 's ask'} you to write out a list (names or labels, nothing explaining why or how). Multiple choice tests a list better.`,
      items: lists.map((c) => c.id),
    });
  }
  // A study's write-up is left out of the count: the prompt writes one per
  // taught study when the student's example questions ask to describe studies,
  // so a section of three studies has three, in the exam's own format.
  const crowded = written
    .map((w) => ({ ...w, cards: w.cards.filter((c) => !c.tags?.some((t) => /^study:/i.test(t))) }))
    .filter((w) => w.cards.length > WRITTEN_PER_SECTION);
  if (crowded.length) {
    findings.push({
      id: 'written-many',
      severity: 'warning',
      message: `${crowded.length} section${crowded.length === 1 ? ' has' : 's have'} more than ${WRITTEN_PER_SECTION} questions to write out. They are the slowest kind; one or two for the key ideas is enough.`,
      items: crowded.flatMap((w) => w.cards.slice(WRITTEN_PER_SECTION).map((c) => c.id)),
    });
  }

  const noExplanation = mcqs.filter((m) => !String(m.explanation ?? '').trim());
  if (noExplanation.length) {
    findings.push({
      id: 'no-explanation',
      severity: 'warning',
      message: `${noExplanation.length} question${noExplanation.length === 1 ? '' : 's'} give no explanation after you answer.`,
      items: noExplanation.map((m) => m.id),
    });
  }

  // The generator's contract asks for four or five options. Fewer is a
  // weaker question rather than a broken one — a two-option MCQ is a coin
  // flip — and it is fixable in place, so it is worth saying.
  const wrongOptionCount = mcqs.filter((m) => {
    const n = m.options?.length ?? 0;
    return n < 4 || n > 5;
  });
  if (wrongOptionCount.length) {
    findings.push({
      id: 'option-count',
      severity: 'warning',
      message: `${wrongOptionCount.length} question${wrongOptionCount.length === 1 ? ' has' : 's have'} something other than four or five options, which the generator's contract asks for. You can add or remove options in Browse.`,
      items: wrongOptionCount.map((m) => m.id),
    });
  }

  // "None of the other options" and "All of the other options" are allowed
  // wordings; "of the above" depends on where the option lands, and a
  // letter combination points at options that get shuffled.
  const filler = mcqs.filter((m) =>
    m.options?.some((o) => {
      const t = String(o).trim().replace(/[.\s]+$/, '');
      return /^(all|none) of the above$/i.test(t) || /^(?:[Bb]oth\s+)?[A-E](?:\s*,\s*(?:and\s+)?|\s*&\s*|\s+and\s+|\s+or\s+)[A-E](?:(?:\s*,\s*(?:and\s+)?|\s*&\s*|\s+and\s+|\s+or\s+)[A-E])*$/.test(t);
    }),
  );
  if (filler.length) {
    findings.push({
      id: 'filler-options',
      severity: 'warning',
      message: `${filler.length} question${filler.length === 1 ? ' uses' : 's use'} "all/none of the above" or a letter combination as an option.`,
      items: filler.map((m) => m.id),
    });
  }

  /* ---- duplicates ---- */
  const seen = new Map<string, string>();
  const dupPrompts: string[] = [];
  for (const item of items) {
    const key = `${item.type}:${normaliseTerm(promptOf(item) ?? '')}`;
    if (seen.has(key)) dupPrompts.push(item.id);
    else seen.set(key, item.id);
  }
  if (dupPrompts.length) {
    findings.push({
      id: 'duplicate-prompts',
      severity: 'warning',
      message: `${dupPrompts.length} item${dupPrompts.length === 1 ? ' asks' : 's ask'} the same thing as another of the same type.`,
      items: dupPrompts,
    });
  }

  /* ---- metadata honesty ---- */
  // The running head carries the course code, because on a course page the
  // course's own title is already set large under the tree and a second copy
  // of it in the head says nothing. Without a code the head falls back to
  // that title, which on a phone is long enough to be clipped to "…". The
  // generator can only supply a code the source actually states, so when the
  // slides never name the unit this is the one thing worth asking a person.
  // Only worth raising when the fallback actually misbehaves. A code is
  // optional in the schema and plenty of courses have none; nagging every
  // one of them is noise. A title this long is the case that gets clipped.
  // Measured, not guessed: at 390px the location slot is 175px wide, and in
  // the letterspaced capitals the head is set in that holds 13 of the widest
  // glyphs and around 20 average ones. A 28-character title clips.
  const HEAD_FITS = 20;
  const codeless = !String(course.metadata.course_code ?? '').trim();
  if (codeless && course.metadata.title.length > HEAD_FITS) {
    findings.push({
      id: 'no-course-code',
      severity: 'warning',
      message:
        'No class code is set, so the top bar falls back to this long title and clips it. Add one under Edit details, e.g. BIOL 365.',
    });
  }

  if (course.metadata.total_items !== undefined && course.metadata.total_items !== items.length) {
    findings.push({
      id: 'stale-total',
      severity: 'warning',
      message: `The lecture claims ${course.metadata.total_items} items but holds ${items.length}.`,
    });
  }

  /* ---- diagram safety ---- */
  const unsafeSvg = items.filter(
    (i) => i.type === 'graphic' && /<script|\son[a-z]+\s*=|<foreignObject/i.test(String(i.svg ?? '')),
  );
  if (unsafeSvg.length) {
    findings.push({
      id: 'unsafe-svg',
      severity: 'warning',
      message: `${unsafeSvg.length} diagram${unsafeSvg.length === 1 ? ' contains' : 's contain'} scripting, which is stripped before display.`,
      items: unsafeSvg.map((i) => i.id),
    });
  }

  // A described diagram the app cannot draw (a flow with fewer than two
  // parts, a comparison with one column): the figure falls back to its
  // svg or its `where`, and the AI that wrote it can rewrite it.
  const undrawable = items.filter((i) => i.type === 'graphic' && i.diagram !== undefined && !normalizeDiagram(i.diagram));
  if (undrawable.length) {
    findings.push({
      id: 'diagram-undrawable',
      severity: 'warning',
      message: `${undrawable.length} diagram${undrawable.length === 1 ? ' is' : 's are'} described in a way the app cannot draw (too few parts, or a comparison with one column).`,
      items: undrawable.map((i) => i.id),
    });
  }

  // A moving figure that says more than the app can show: a move to a place
  // that is not there, a step done by a helper it never names (lib/checks/sceneCheck).
  const scenes = items.flatMap((i) => (i.type === 'graphic' ? sceneFaults(i.diagram).map((why) => ({ id: i.id, title: i.title, why })) : []));
  if (scenes.length) {
    const ids = [...new Set(scenes.map((f) => f.id))];
    findings.push({
      id: 'scene-faults',
      severity: 'warning',
      message: `${ids.length === 1 ? 'A moving figure loses' : `${ids.length} moving figures lose`} part of what ${ids.length === 1 ? 'it says' : 'they say'}: ${scenes.slice(0, 3).map((f) => `“${f.title}”: ${f.why}`).join('; ')}${scenes.length > 3 ? `; +${scenes.length - 3} more` : ''}.`,
      items: ids,
    });
  }

  // A graph whose own words point at what its plot does not show: a gap from
  // one peak to the next on a plot with one peak, a period the line does not
  // repeat at, a moment past the end of the time axis (lib/figures/reading;
  // the owner, 2026-12-11, on a wave whose caption measured to "where the
  // next peak would be"). The student is told to read what is not there.
  const misread: { id: string; title: string; problem: ReadingProblem }[] = [];
  for (const i of items) {
    if (i.type !== 'graphic' || i.diagram === undefined) continue;
    const d = normalizeDiagram(i.diagram);
    if (d?.kind !== 'process') continue;
    const words = [i.caption, i.why].filter(Boolean).join(' ');
    // A gap or a period is read against the line a sentence names; a moment past the axis, against the whole figure.
    const problem =
      d.traces.map((tr) => readingProblems(wordsAbout(words, tr.label, d.traces.map((x) => x.label)), d.time, cycleOf(tr.points), turns(tr.points)).find((p) => p.kind !== 'outside')).find(Boolean) ??
      readingProblems(words, d.time, null)[0];
    if (problem) misread.push({ id: i.id, title: i.title, problem });
  }
  if (misread.length) {
    const say = (p: ReadingProblem) =>
      p.kind === 'one-turn'
        ? `measures from one ${p.turn} to the next, but the plot shows one${p.other ? ` (it does show a whole cycle ${p.other.kind} to ${p.other.kind}, about ${+p.other.period.toPrecision(2)})` : ''}`
        : p.kind === 'period'
          ? `says a cycle takes ${p.said}, but the line repeats about every ${+p.read.toPrecision(2)}`
          : p.kind === 'unseen'
            ? `says the line repeats every ${p.said}, but the plot covers only ${+p.shown.toPrecision(2)}, less than one whole cycle`
            : `points at ${p.said}, past the end of the plot`;
    findings.push({
      id: 'graph-words-mismatch',
      severity: 'warning',
      message: `${misread.length === 1 ? 'A graph’s words point' : `${misread.length} graphs’ words point`} at something the plot does not show: ${misread.map((m) => `“${m.title}” ${say(m.problem)}`).join('; ')}.`,
      items: misread.map((m) => m.id),
    });
  }

  // A figure the lecture marks to know that nothing asks about. The app asks
  // its own questions only where a figure has something to work out (a
  // route that splits, a what-if, a line to sketch); a straight chain gets
  // none by design, so it needs questions written with `on_figure`. A
  // pathway with seven steps and none was found on a phone check
  // (2026-12-11): the student met it only as a picture.
  //
  // A figure left on its slide has nothing to set above a question
  // (lib/figures/questions, withItsFigure), so a question from the same slide
  // counts for it. Without that, 21 of the 23 such figures reported in five
  // new lectures were asked about already, and Add questions was offered for
  // nothing (2026-12-21).
  const askedSlides = new Set(
    items.filter((i) => !i.set_aside && (i.type === 'mcq' || i.type === 'multi' || i.type === 'flashcard' || i.type === 'problem')).flatMap((i) => placesIn(i.source_page).map((p) => `${p.key}#${p.n}`)),
  );
  const askedFromSlide = (g: Extract<StudyItem, { type: 'graphic' }>) => !normalizeDiagram(g.diagram) && placesIn(g.source_page).some((p) => askedSlides.has(`${p.key}#${p.n}`));
  const onFigure = new Set(items.flatMap((i) => ('on_figure' in i && typeof i.on_figure === 'string' ? [i.on_figure] : [])));
  const unasked = questions
    ? items.filter((i): i is Extract<StudyItem, { type: 'graphic' }> => i.type === 'graphic' && i.purpose === 'know' && !i.set_aside && !onFigure.has(i.id) && figureQuestions(i).length === 0 && !askedFromSlide(i))
    : [];
  if (unasked.length) {
    findings.push({
      id: 'figure-unasked',
      severity: 'warning',
      message: `${unasked.length === 1 ? 'A figure marked to know has' : `${unasked.length} figures marked to know have`} no question on ${unasked.length === 1 ? 'it' : 'them'}, so ${unasked.length === 1 ? 'it is' : 'they are'} only ever seen: ${unasked.map((i) => `“${i.title}”`).join(', ')}. Add questions writes some that use ${unasked.length === 1 ? 'it' : 'them'}.`,
      items: unasked.map((i) => i.id),
    });
  }

  /* ---- coverage against the generator's own declared inventory ---- */
  // Terms the generator says the notes only name were never meant to get a
  // definition (prompts/generator.md), so they are not counted as missing.
  const mentioned = new Set((course.metadata.inventory?.mentioned ?? []).map((t) => t.trim().toLowerCase()));
  const declared = course.metadata.inventory?.terms?.filter((t) => !mentioned.has(t.trim().toLowerCase())) ?? null;
  let declaredTermCoverage: CourseHealth['declaredTermCoverage'] = null;

  if (declared && declared.length) {
    const defined = items
      .filter((i): i is Extract<StudyItem, { type: 'definition' }> => i.type === 'definition')
      .map((d) => termTokens(d.term ?? ''));
    const missing = declared.filter((term) => {
      const want = termTokens(term);
      if (!want.size) return false;
      return !defined.some((have) => coversTokens(have, want));
    });

    declaredTermCoverage = { covered: declared.length - missing.length, total: declared.length, missing };

    if (missing.length && make.includes('terms')) {
      findings.push({
        id: 'declared-terms-missing',
        // A gap, not a fault: nothing already in the course is wrong.
        severity: 'warning',
        message: `${missing.length} of ${declared.length} terms the generator listed as being in your notes never got a definition: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? `, +${missing.length - 8} more` : ''}.`,
      });
    }
  }

  // Figures the generator said it could not read: nothing in the course
  // tests them, and only the student, with the slide open, can tell whether
  // that matters.
  const unclear = (course.metadata.inventory?.unclear_figures ?? []).filter((f) => f.trim());
  if (unclear.length) {
    const n = unclear.length;
    findings.push({
      id: 'unclear-figures',
      severity: 'warning',
      message: `The AI couldn't read ${n === 1 ? 'one figure' : `${n} figures`} clearly, so nothing here tests ${n === 1 ? 'it' : 'them'}. Check ${n === 1 ? 'it' : 'them'} on your slides (${unclear.slice(0, 4).join('; ')}${n > 4 ? `; +${n - 4} more` : ''}).`,
    });
  }

  // Slides the file neither taught nor said why it left out (lib/checks/sourceCoverage,
  // docs/proposals/trust.md): the one gap the generator's own inventory
  // cannot show, since a skipped slide is missing from that list too.
  const coverage = sourceCoverage(course);
  if (coverage?.gaps) {
    const n = coverage.gaps;
    findings.push({
      id: 'uncovered-slides',
      severity: 'warning',
      message: `Nothing here comes from ${coverage.where}, and the AI didn't say why. Look at ${n === 1 ? 'it' : 'them'} on your ${coverage.unit}s: anything to know there is missing from this lecture.`,
    });
  }

  // Items per slide, section against section (lib/checks/sectionDensity). Only a
  // pointer: a dense key slide deserves its cards, and only the student,
  // with the slides, can tell that from basics written up at length.
  const density = sectionDensity(course);
  const per = (n: number) => (n < 1.95 ? n.toFixed(1) : String(Math.round(n)));
  const names = (rows: { title: string; items: number; slides: number }[]) =>
    rows
      .slice(0, 4)
      .map((r) => `${r.title} (${r.items} for ${r.slides} slide${r.slides === 1 ? '' : 's'})`)
      .join('; ') + (rows.length > 4 ? `; +${rows.length - 4} more` : '');
  if (density?.sparse.length) {
    const n = density.sparse.length;
    findings.push({
      id: 'sparse-sections',
      severity: 'warning',
      message: `${n === 1 ? 'One section has' : `${n} sections have`} few items for the slides ${n === 1 ? 'it covers' : 'they cover'}, against about ${per(density.typical)} a slide elsewhere in this lecture: ${names(density.sparse)}. If those slides matter, Add questions writes new questions on them first.`,
    });
  }
  if (density?.dense.length) {
    const n = density.dense.length;
    findings.push({
      id: 'dense-sections',
      severity: 'warning',
      message: `${n === 1 ? 'One section has' : `${n} sections have`} many items for few slides, against about ${per(density.typical)} a slide elsewhere: ${names(density.dense)}. Fine for a packed slide the lecture builds on. If it is basics you already know, Not needed on those cards keeps them out of your sittings.`,
    });
  }

  /* ---- testability ---- */
  if (gaps.untestedTerms.length && questions) {
    findings.push({
      id: 'untested-terms',
      severity: 'warning',
      // Terms mode now asks for every defined term by name, so these ARE
      // tested — but only as recall of the word. No question makes the
      // student use them, which is the gap worth closing.
      message: `${gaps.untestedTerms.length} term${gaps.untestedTerms.length === 1 ? ' is' : 's are'} only ever asked for by name. No question makes you use ${gaps.untestedTerms.length === 1 ? 'it' : 'them'}: ${gaps.untestedTerms.slice(0, 6).join(', ')}${gaps.untestedTerms.length > 6 ? '…' : ''}.`,
    });
  }

  // A figure is scored only through the questions asked on it: the app's own
  // (lib/figures/questions) or a question that names it. The generator marks
  // the ones that are content rather than scenery, and marking one is a
  // promise that the lecture asks about it (docs/proposals/narration.md).
  if (gaps.untestedFigures.length && questions) {
    const n = gaps.untestedFigures.length;
    findings.push({
      id: 'untested-figures',
      severity: 'warning',
      message: `${n === 1 ? 'One diagram is' : `${n} diagrams are`} marked as something to know, but nothing asks about ${n === 1 ? 'it' : 'them'} yet: ${gaps.untestedFigures.slice(0, 3).join(', ')}${n > 3 ? `, +${n - 3} more` : ''}. Until something does, ${n === 1 ? 'it is' : 'they are'} only read, so Add questions is what turns ${n === 1 ? 'it' : 'them'} into something you are tested on.`,
    });
  }

  if (items.length > 0 && gaps.gradableRatio < 0.4 && questions) {
    findings.push({
      id: 'low-gradable',
      severity: 'warning',
      message: `Only ${Math.round(gaps.gradableRatio * 100)}% of items are questions. Terms mode quizzes the definitions by name, but most of this lecture never asks you to apply anything.`,
    });
  }

  /* ---- the lecture's own plan (lib/checks/ideaPlan, prompts/generator.md Pass 3) ---- */
  const asking = (['mcq', 'multi', 'flashcard', 'terms', 'problem', 'written'] as const).filter((k) => make.includes(k)).length;
  const plan = ideaPlan(course, asking > 1);
  const few = (ids: string[]) => ids.slice(0, 12);
  if (plan.thinKey.length && questions) {
    const n = plan.thinKey.length;
    findings.push({
      id: 'thin-key-ideas',
      severity: 'warning',
      message: `${n === 1 ? 'One idea this lecture is about is' : `${n} ideas this lecture is about are`} asked by fewer than three cards or from one side only: ${plan.thinKey
        .slice(0, 3)
        .map((k) => k.title)
        .join('; ')}${n > 3 ? `; +${n - 3} more` : ''}. Add questions asks ${n === 1 ? 'it' : 'them'} from other sides.`,
    });
  }
  if (plan.hardOnePlace.length && make.includes('mcq')) {
    const n = plan.hardOnePlace.length;
    findings.push({
      id: 'hard-one-place',
      severity: 'warning',
      message: `${n} question${n === 1 ? ' is' : 's are'} marked hard but come${n === 1 ? 's' : ''} from one passage on one slide. A hard question joins two things taught apart, so ${n === 1 ? 'this one is' : 'these are'} likely medium, labelled hard.`,
      items: few(plan.hardOnePlace),
    });
  }
  if (plan.misfiled.length || plan.termAhead.length) {
    const ids = [...new Set([...plan.misfiled.map((m) => m.item), ...plan.termAhead.map((t) => t.item)])];
    const terms = [...new Set(plan.termAhead.map((t) => t.term))];
    findings.push({
      id: 'asks-ahead',
      severity: 'warning',
      message: `${ids.length} card${ids.length === 1 ? ' asks' : 's ask'} about something this lecture only teaches in a later section${terms.length ? ` (${terms.slice(0, 4).join(', ')}${terms.length > 4 ? ', …' : ''})` : ''}, so in Learn ${ids.length === 1 ? 'it comes' : 'they come'} before ${ids.length === 1 ? 'its' : 'their'} answer is taught${
        plan.termAhead.length
          ? `: ${plan.termAhead
              .slice(0, 3)
              .map((t) => `“${t.asked}” (section ${t.section}) uses “${t.term}”, taught in section ${t.taught}`)
              .join('; ')}${plan.termAhead.length > 3 ? `; +${plan.termAhead.length - 3} more` : ''}`
          : ''
      }.`,
      // Every card, not a few: Fix and the file check act on each one.
      items: ids,
    });
  }
  if (plan.leansAhead.length) {
    findings.push({
      id: 'plan-order',
      severity: 'warning',
      message: `The lecture's plan has ${plan.leansAhead.length} idea${plan.leansAhead.length === 1 ? '' : 's'} built on one that comes later or isn't listed (${plan.leansAhead
        .slice(0, 3)
        .map((l) => `${l.idea} on ${l.on}`)
        .join('; ')}).`,
    });
  }
  if (plan.unplanned.length) {
    findings.push({
      id: 'unplanned-cards',
      severity: 'warning',
      message: `${plan.unplanned.length} card${plan.unplanned.length === 1 ? " doesn't" : "s don't"} say which idea of the lecture's plan ${plan.unplanned.length === 1 ? 'it is' : 'they are'} for, so the app orders ${plan.unplanned.length === 1 ? 'it' : 'them'} by guesswork.`,
      items: few(plan.unplanned),
    });
  }
  if (plan.sceneAsked.length && questions) {
    findings.push({
      id: 'scene-asked',
      severity: 'warning',
      message: `${plan.sceneAsked.length} idea${plan.sceneAsked.length === 1 ? ' is' : 's are'} marked as only setting the scene, but still ${plan.sceneAsked.length === 1 ? 'has' : 'have'} questions: ${plan.sceneAsked.slice(0, 3).join(', ')}. If your exam doesn't ask about ${plan.sceneAsked.length === 1 ? 'it' : 'them'}, Not needed keeps those cards out of your sittings.`,
    });
  }
  // The prompt asks for one key idea a section, two where a section joins
  // two (Pass 3); half as many again is the most a reading of it allows.
  if (plan.key > Math.max(4, Math.ceil(plan.plannedSections * 1.5))) {
    findings.push({
      id: 'too-many-key',
      severity: 'warning',
      message: `${plan.key} of this lecture's ideas are marked key, across ${plan.plannedSections} sections. When nearly everything is key, nothing is: the weights may not say what your teacher stressed, and the Key ideas deck is too long to help.`,
    });
  }
  if (plan.unread.length && make.includes('explain')) {
    const n = plan.unread.length;
    findings.push({
      id: 'key-unread',
      severity: 'warning',
      message: `${n === 1 ? 'One idea this lecture is about has' : `${n} ideas this lecture is about have`} nothing to read before the questions: ${plan.unread
        .slice(0, 3)
        .map((k) => k.title)
        .join('; ')}${n > 3 ? `; +${n - 3} more` : ''}. The slides give the pieces; the explanation is the part the teacher said out loud.`,
    });
  }

  const standIns = standInTerms(course);
  if (standIns.length) {
    const ids = [...new Set(standIns.flatMap((s) => s.items))];
    findings.push({
      id: 'stand-in-terms',
      severity: 'warning',
      message: `${ids.length} card${ids.length === 1 ? ' says' : 's say'} ${standIns
        .slice(0, 3)
        .map((s) => `"${s.standIn}" where the slides say "${s.term}"`)
        .join('; ')}${standIns.length > 3 ? `; +${standIns.length - 3} more` : ''}. Your exam asks in the course's words, so a card should use them too, with a plain gloss beside the term if it helps.`,
      items: few(ids),
    });
  }
  const echoes = make.includes('mcq') ? echoesSlide(course) : [];
  if (echoes.length >= 3) {
    findings.push({
      id: 'echoes-slide',
      severity: 'warning',
      message: `${echoes.length} question${echoes.length === 1 ? "'s right answer repeats" : "s' right answers repeat"} the slide's wording and the wrong options don't, so remembering the sentence picks it without understanding it.`,
      items: few(echoes),
    });
  }

  const wording = slideWording(course);
  if (wording.pageNumbers.length) {
    findings.push({
      id: 'page-numbers',
      severity: 'warning',
      message: `${wording.pageNumbers.length} card${wording.pageNumbers.length === 1 ? ' points' : 's point'} to a "page" of a lecture made from slides. A page of a handout holds several slides, so look for it by slide.`,
      items: few(wording.pageNumbers),
    });
  }
  if (wording.leftRight.length) {
    findings.push({
      id: 'left-right',
      severity: 'warning',
      message: `${wording.leftRight.length} card${wording.leftRight.length === 1 ? ' says' : 's say'} "the left" or "the right" graph or slide. Slides printed together sit one above the other, so it may mean the upper or lower one.`,
      items: few(wording.leftRight),
    });
  }
  if (wording.figureAbove.length) {
    findings.push({
      id: 'figure-above',
      severity: 'warning',
      message: `${wording.figureAbove.length} card${wording.figureAbove.length === 1 ? ' points' : 's point'} to a figure "above" or "shown", but ${wording.figureAbove.length === 1 ? 'it shows' : 'they show'} none. Open the figure on its slide to answer.`,
      items: few(wording.figureAbove),
    });
  }

  /* ---- what the questions actually ask ---- */
  const quality = analyseQuestionQuality(course);

  // Reported as a z-score, not a percentage: at small n a percentage is
  // noise. Three sigma on at least twenty questions is a real pattern, and
  // it is the one that lets a student who knows nothing beat chance.
  // Also from a share of 35% on 16 questions or more: on the owner's eleven
  // lectures, three sigma missed two at 41 and 50% (docs/archive/audits/2026-10-17).
  if (lengthTellFires(quality.length)) {
    const pct = Math.round((quality.length.longestIsCorrect / quality.length.mcqs) * 100);
    findings.push({
      id: 'length-tell',
      // Serious, but it weakens questions rather than breaking the course.
      // "Problem" — the red cross on the course page — is kept for what
      // corrupts scoring: shared ids, answer keys pointing nowhere,
      // explanations under the wrong option. Flagging a clean, fully covered
      // course red for an answer-length pattern alarmed more than it told.
      severity: 'warning',
      message: `Guessing the longest option would get ${pct}% of these questions right; it should be about 25%. Guessing the longest beats guessing at random here, so some of these are scoring length rather than knowledge.`,
      // Enough of the questions behind it, most lopsided first, that
      // reworking them brings the share back to about one in four.
      items: quality.length.toFix,
    });
  }

  if (quality.length.lopsided.length >= Math.max(4, quality.length.mcqs * 0.15)) {
    findings.push({
      id: 'lopsided-options',
      severity: 'warning',
      message: `${quality.length.lopsided.length} questions have one option more than twice the length of the others, which draws the eye to it whether or not it is right.`,
      items: quality.length.lopsided,
    });
  }

  if (quality.gradable > 0 && quality.restated.length > quality.gradable * 0.25) {
    const pct = Math.round((quality.restated.length / quality.gradable) * 100);
    findings.push({
      id: 'restates-source',
      severity: 'warning',
      message: `${pct}% of questions are worded very close to the passage they came from. Each is fine on its own (a definition has to use the term's own words), but at this share the lecture is mostly asking you to recognise sentences you have read, rather than to use what they say.`,
      items: quality.restated,
    });
  }

  if (quality.gradable > 0 && quality.sourceCued.length > quality.gradable * 0.08) {
    const pct = Math.round((quality.sourceCued.length / quality.gradable) * 100);
    findings.push({
      id: 'cued-to-source',
      severity: 'warning',
      message: `${pct}% of questions ask about "the notes" or "the slide" rather than about the subject. That cue will not be there in the exam.`,
      items: quality.sourceCued,
    });
  }

  if (quality.recallOnlySections.length && make.includes('mcq')) {
    const n = quality.recallOnlySections.length;
    findings.push({
      id: 'recall-only-sections',
      severity: 'warning',
      message: `${n} section${n === 1 ? '' : 's'} only ever ask you to recall a fact. Nothing asks you to apply or compare: ${quality.recallOnlySections.slice(0, 3).join('; ')}${n > 3 ? `, +${n - 3} more` : ''}.`,
    });
  }

  /* ---- what a sitting would ask (docs/proposals/content-quality.md) ---- */
  if (gaps.thinKeyTerms.length && questions) {
    const n = gaps.thinKeyTerms.length;
    findings.push({
      id: 'thin-key-terms',
      severity: 'warning',
      message: `${n} key term${n === 1 ? ' is' : 's are'} asked by one question or flashcard at most (${gaps.thinKeyTerms
        .slice(0, 3)
        .join(', ')}${n > 3 ? ', …' : ''}), so ${n === 1 ? 'it' : 'each'} can be learned as that card rather than understood. Fix or Add questions asks ${n === 1 ? 'it' : 'them'} from other sides.`,
    });
  }

  const live = items.filter((i) => !i.set_aside);
  const giveaways = live.filter((i): i is Extract<StudyItem, { type: 'definition' }> => i.type === 'definition' && givesAway(i.term, i.definition));
  if (giveaways.length) {
    const n = giveaways.length;
    findings.push({
      id: 'gives-away',
      severity: 'warning',
      message: `${n} definition${n === 1 ? ' uses' : 's use'} the words of ${n === 1 ? 'its own term' : 'their own terms'} (${giveaways
        .slice(0, 2)
        .map((d) => `"${d.term}"`)
        .join(', ')}${n > 2 ? ', …' : ''}), so the app shows ${n === 1 ? 'it' : 'them'} to read but never asks you to name the term. Fix can reword ${n === 1 ? 'it' : 'them'}.`,
      items: giveaways.map((d) => d.id),
    });
  }

  // An MCQ that asks a term back from its own definition: the typed term
  // already does that, harder. Its answer is a defined term and most of its
  // stem is that definition's words (measured on the owner's lectures: about
  // one MCQ in eight).
  const defsLive = live.filter((i): i is Extract<StudyItem, { type: 'definition' }> => i.type === 'definition');
  const byForm = new Map<string, Extract<StudyItem, { type: 'definition' }>>();
  for (const d of defsLive) for (const f of acceptedForms(d)) if (!byForm.has(f.norm)) byForm.set(f.norm, d);
  const restating = live.filter((i): i is Extract<StudyItem, { type: 'mcq' }> => {
    if (i.type !== 'mcq') return false;
    const answer = i.options?.[i.correct_index] ?? '';
    const d = byForm.get(normalise(answer)) ?? defsLive.find((x) => sameName(x.term, answer));
    if (!d) return false;
    return restatesDefinition(i.question, `${d.definition} ${d.example_sentence ?? ''}`);
  });
  if (restating.length) {
    const n = restating.length;
    findings.push({
      id: 'mcq-restates-definition',
      severity: 'warning',
      message: `${n} question${n === 1 ? ' asks' : 's ask'} a term back from its own definition, which the typed term already does. Fix can rewrite ${n === 1 ? 'it' : 'them'} to test what the definition leaves out: an exception, the line between it and its neighbour, or what follows when it fails.`,
      items: restating.map((m) => m.id),
    });
  }

  // Two cards on one fact in the same section, in nearly the same words: the
  // app keeps them apart in a sitting, but the second still tests the
  // wording of the first more than the idea. Only the later of each pair is
  // named, so Fix rewrites one and keeps the other.
  const asked = (i: StudyItem): Asked | null =>
    i.type === 'mcq'
      ? { question: i.question, answer: i.options?.[i.correct_index] ?? '' }
      : i.type === 'flashcard'
        ? // Written cards repeat facts on purpose: a point-by-point answer is the exam's wording.
          answerPoints(i)
          ? null
          : { question: i.front, answer: i.back }
        : i.type === 'definition' && !givesAway(i.term, i.definition)
          ? { question: i.definition, answer: i.term }
          : null;
  const repeats: string[] = [];
  for (const section of course.sections) {
    const cards = section.items.filter((i) => !i.set_aside).map((i) => ({ i, a: asked(i) })).filter((x) => x.a);
    for (let b = 1; b < cards.length; b++) {
      // A definition is the plain statement; the question is what gets rewritten.
      if (cards[b].i.type === 'definition') continue;
      if (cards.slice(0, b).some((x) => sameFact(x.a!, cards[b].a!))) repeats.push(cards[b].i.id);
    }
  }
  if (repeats.length) {
    const n = repeats.length;
    findings.push({
      id: 'same-fact',
      severity: 'warning',
      message: `${n} question${n === 1 ? ' asks' : 's ask'} the same fact as another card in ${n === 1 ? 'its' : 'their'} section, in nearly the same words. The app keeps them apart, but a second wording of one fact teaches less than a new angle on it. Fix can rewrite ${n === 1 ? 'it' : 'them'}.`,
      items: repeats,
    });
  }

  return {
    findings,
    problems: findings.filter((f) => f.severity === 'problem').length,
    warnings: findings.filter((f) => f.severity === 'warning').length,
    gaps,
    declaredTermCoverage,
    quality,
  };
}

/**
 * What a finding asks of the student, so the check can lead with the few
 * that change their score or what they learn, and fold the rest. On the
 * owner's lectures every one had 2 to 10 findings, mostly of the third kind,
 * and a flat list of them all read as noise (docs/archive/audits/2026-10-17).
 *
 * - `fix`: a question is broken or can be answered without knowing the
 *   material. Worth an AI round.
 * - `slides`: only the student, with the slides, can say (a figure the AI
 *   could not read, a section with far fewer or more cards than its slides).
 * - `minor`: the app already works round it (never asks a term that spells
 *   itself out, keeps repeats apart), or it would only make a good lecture
 *   a little better.
 */
type FindingGroup = 'fix' | 'slides' | 'minor';

const GROUPS: Record<string, FindingGroup> = {
  'length-tell': 'fix',
  'lopsided-options': 'fix',
  'cued-to-source': 'fix',
  'filler-options': 'fix',
  'option-count': 'fix',
  'rationale-missing': 'fix',
  'two-questions': 'fix',
  'problem-answer-mismatch': 'fix',
  'multi-all-true': 'fix',
  'multi-reasons': 'fix',
  'multi-same-count': 'fix',
  'rationale-cites-source': 'fix',
  'written-list': 'fix',
  'written-many': 'fix',
  'unsafe-svg': 'fix',
  'diagram-undrawable': 'fix',
  'scene-faults': 'fix',
  'graph-words-mismatch': 'fix',
  'unclear-figures': 'slides',
  'uncovered-slides': 'slides',
  'untested-figures': 'slides',
  'sparse-sections': 'slides',
  'dense-sections': 'slides',
  'declared-terms-missing': 'slides',
  'thin-key-ideas': 'fix',
  'hard-one-place': 'fix',
  'figure-above': 'fix',
  'left-right': 'fix',
  'page-numbers': 'fix',
  'stand-in-terms': 'fix',
  'echoes-slide': 'fix',
};

export function findingGroup(f: Pick<HealthFinding, 'id' | 'severity'>): FindingGroup {
  if (f.severity === 'problem') return 'fix';
  return GROUPS[f.id] ?? 'minor';
}

/**
 * A stem that asks two unrelated things: a second question joined on with
 * "and" ("What happens, and how else…?"), or two question marks, whose
 * right answer is two facts side by side. "…, and why?" is one: the answer
 * and its reason.
 *
 * Two kinds look the same and are what the owner asked for (2026-12-14: "I
 * specifically have asked for integrated concept questions"), so they pass:
 * - the second part follows from the first, which the right answer says by
 *   joining its halves with a reason ("Nine times as long, so B must add
 *   bulk flow"; "Hemocyanin, which binds oxygen with copper"; a colon);
 * - one question asked of two things to compare ("Which signal sets breathing
 *   in a trout, and which in a dog?"): the second part is a few words.
 * On the owner's eight finals lectures the old pattern flagged 26; this
 * leaves one, two facts side by side after a semicolon.
 */
const LINKED = /\b(so|because|therefore|thus|hence|which|meaning|unless|as a result|so that|since)\b/i;

function asksTwoThings(question: string, rightAnswer: string, oneFact = false): boolean {
  const joined = question.match(/,\s*and\s+(what|how|which|when|where|who)\b([^?]*)\?\s*$/i);
  const twoMarks = (question.match(/\?/g)?.length ?? 0) >= 2;
  if (!joined && !twoMarks) return false;
  if (joined && joined[2].trim().split(/\s+/).filter(Boolean).length <= 4) return false;
  if (oneFact) return true;
  // A colon is a link too: the second half spells out the first ("Tonic:
  // sustained, fatigue-resistant contractions").
  return !LINKED.test(rightAnswer) && !rightAnswer.includes(':');
}

const FROM_SOURCE = /\bnot (described|mentioned|stated|listed|discussed|covered|given|shown|named)\b|\b(notes|slides?|lecture|source)\s+(do(es)?\s*n[o']?t|never)\b/i;

/** A short reason that is only that the source does not say it; a longer one says why as well. */
const reasonFromSource = (reason: string) => FROM_SOURCE.test(reason) && reason.trim().split(/\s+/).length <= 12;

/**
 * When the right answer is the longest option often enough to report:
 * three sigma on 20 or more questions, or a share of 35% on 16 or more (on
 * the owner's eleven lectures three sigma alone missed two at 41 and 50%).
 * The lecture check and the class page's Even out line both use this.
 */
export function lengthTellFires(length: { mcqs: number; longestIsCorrect: number; z: number }): boolean {
  const share = length.mcqs ? length.longestIsCorrect / length.mcqs : 0;
  return (length.mcqs >= 20 && length.z >= 3) || (length.mcqs >= 16 && share >= 0.35);
}
