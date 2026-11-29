# Arborous for every kind of course

The owner, 2026-11-29: "the goal is for arborous to work for most course
types, and since we have been making it with only my concept learning multi
choice exams only classes, im afraid arborous is biased towards being able
to handle those types of classes … one of my friends is a cs major and …
he thinks it doesnt really apply to his types of classes." Organic chemistry,
which the owner takes next term, is to get "a lot of forethought".

Read as **macro**: what a student in a methods course (maths, stats,
physics, chemistry, CS, economics, accounting, engineering) or a skills
course (a language, law) does in the app changes shape, not only what the
generator writes. This is a repeat of 2026-10-29 (the CS friend, answered
with the `problem` item); the friend's verdict did not change, so section 2
says why that answer fell short and the plan differs in kind.

Nothing here ships to `main` before the STAT 255 midterm (Wed Dec 2).
Interactive figures (push-the-arrows on a molecule, stepping through code,
sliders) belong to the diagrams thread (`docs/proposals/interactive.md`);
this proposal owns item types, how problems are worked and checked, and the
generator rules for them, and uses their figures as steps (section 5.6).

## 0. How this is decided

- **What it is for.** CLAUDE.md: a lesson plan that teaches "as if a friend
  or tutor were teaching them", testing "comprehension and mastery, not
  recall alone", "built for any class", where "a feature switches on from
  what a lecture contains". So: for each kind of course, what must the
  student be able to *do* on the exam, and can Arborous make them practise
  exactly that, check it, and teach them when they fail?
- **Who meets it.** A student who pastes their own notes for a course
  unlike the owner's, uses the app on a phone, often for ten minutes, and
  has an exam that looks like their course's past papers.
- **Evidence.** Section 3, and `docs/evidence.md`. Where I rely on a
  finding I have not read in full it says "attributed".
- **Code that bears on it.** `src/schema/course.ts` (the eight item types),
  `components/items/ProblemCard.tsx`, `lib/grading/*` (answer checking),
  `lib/sessions/learnSteps.ts` (Learn's order), `lib/prompts/makeKinds.ts`
  (What to make), `prompts/generator.md` (rules for `problem`,
  `example`, `graphic`), `RichText` (no maths typesetting).
- **Judged on** courses that have none of the owner's shape: a CS data
  structures course, calculus, physics, organic chemistry, Spanish, a law
  or ethics course, intro economics. Every proposal below must do
  something for a course *without* the thing it was named for, or switch
  off there.

## 1. What students must learn to do, by kind of course

Course types differ less by subject than by the operations their exams ask
for. Nine operations cover almost every exam question I could name:

| Operation | What the exam asks | Where it dominates |
|---|---|---|
| **Recall and explain** | name it, define it, explain why | biology, psychology, history, nursing, every course in part |
| **Tell apart and apply to a case** | which of two similar things, what happens in this scenario | biology, psychology, pharmacology, law, business |
| **Choose the method** | which test, formula, reagent, data structure, legal rule fits | stats, physics, chemistry, CS, law, economics |
| **Carry out a method in steps** | a multi-step calculation, derivation, synthesis, proof | maths, stats, physics, gen chem, accounting, engineering, economics |
| **Put a process in order** | the steps of a mechanism, pathway, algorithm, proof, procedure, timeline | ochem, biochem, biology, CS, maths (proofs), nursing, history |
| **Track state through a process** | trace code, step an algorithm on data, follow a pathway, fill a ledger, a truth table, a Punnett square, an ICE table | CS, digital logic, genetics, accounting, chemistry |
| **Manipulate a representation** | draw a structure, push arrows, shift a curve, assign R/S, draw a free-body diagram | ochem, economics, physics, maths |
| **Find what is wrong** | find the bug, the wrong step, the issue in a fact pattern, the grammatical error | CS, maths, law, languages, every course as misconceptions |
| **Produce in a system** | write code, write a sentence in the language, conjugate, translate, write an argument | CS, languages, law, humanities essays |

Organic chemistry, with biological applications, is the hardest case
because it needs six of the nine at once: recall (functional groups,
reagents), choose the method (which reaction, which mechanism: SN1, SN2,
E1, E2), carry out in steps (multistep synthesis), put in order (mechanism
steps, synthesis routes), track state (formal charges, electron counts
through a mechanism), manipulate a representation (structures, curved
arrows, stereochemistry, Newman and chair conformations), find what is
wrong (an impossible arrow, a carbon with five bonds), and read spectra
(IR, NMR, mass spec: peak to structure). Research on ochem students finds
many learn to draw arrows that reach the right product without the arrows
meaning anything (Grove, Cooper & Rush, 2012, "decorative arrow pushing";
Bhattacharyya & Bodner, 2005, "it gets me to the product"; attributed), so
the app must check *each* arrow, not only the product.

## 2. What Arborous handles today, and where it fails

**Served well:** recall and explain (definitions, flashcards, explanations),
tell apart and apply (mcq with reasoned wrong options, select-all), written
answers checked against points. That is the owner's courses, and it is good.

**The one item for everything else** is `problem`: a question, the worked
steps, and either a final answer the app checks (a number, or short exact
text) or, for anything else, "Show the solution, then tick each step the
working got right". In the owner's five STAT 255 lectures there are 94
problems; 88 have a number answer, 6 have none.

Where it fails, by operation:

1. **Carry out a method in steps: only the end is checked.** The student
   types 0.7745 or does not. A student who standardised with σ instead of
   σ/√n gets "Where that answer comes from" only if the generator foresaw
   that exact mistake; any other slip gives "not right" and the whole
   solution. Tutoring research calls this an *answer-based* system; systems
   that check each step do markedly better (section 3). For maths and
   physics the step is where learning happens.
2. **The same numbers come back.** Review brings back the same problem
   with the same 0.7745. By the third time, a student can remember the
   answer instead of doing the method. Nothing in the app makes a new case.
3. **Anything without a one-line answer is self-ticked.** A structure, a
   mechanism, a proof, code to write: the student reads the solution and
   ticks what they think they got. That is exactly ochem, proofs and coding,
   and it is the weakest check in the app.
4. **Put in order, track state, find what is wrong: no item does them.**
   They can only be faked as multiple choice ("Which is the third step?"),
   which tests recognition of one step, not the order.
5. **Choose the method** is only implicit: the question does not name the
   method (generator rule), but nothing asks "which method?" on its own,
   and nothing mixes problems of different methods so the student must
   pick (Practice mixes lectures, not methods).
6. **Code**: code is shown in a fixed-width block and "what does it print"
   is checked exactly. There is no tracing of variables, no arranging lines,
   no finding a bug, and code to write is self-ticked. This is what the CS
   friend met.
7. **Maths is plain text.** No typesetting: fractions, integrals, sums,
   matrices and vectors are Unicode at best. Fine for STAT 255, unreadable
   for calculus or linear algebra.
8. **Languages: accents are folded.** `termMatch` and `typedAnswer`
   fold accents on purpose (so "Nemethy" matches "Némethy"). In a French
   course, "ete" for "été" would count right. No listening, no production
   in context (a sentence), no conjugation tables.
9. **Generator.** Its passes (inventory, narration, items) are written
   around slides of concepts. It knows when to write a problem, but not what
   the *course* asks students to do overall, so a course of methods gets
   the same mix of definitions and mcqs as a course of facts, plus problems.
   It has nothing to say about past papers in a coding or language course.

## 3. What the research says

- **Step-based tutoring is nearly as good as a human tutor; answer-based is
  not.** VanLehn (2011, *Educational Psychologist* 46(4), a review of
  experiments): human tutoring d ≈ 0.79, step-based tutoring systems
  d ≈ 0.76, answer-based systems d ≈ 0.31 over no tutoring (attributed;
  figures as widely cited). Arborous's `problem` is answer-based. This is
  the largest single gain available, and it applies to every methods course.
- **Worked examples first, then fade them.** Already in `docs/evidence.md`
  (worked examples, Ngu & Phan 2022). Renkl & Atkinson's fading studies:
  removing worked steps one at a time, from the last step backwards, helps
  transfer more than jumping from example to problem (attributed).
- **Interleave problems so the method must be chosen.** Rohrer, Dedrick &
  Burgess (2014): interleaved maths practice 72% vs blocked 38% on a
  delayed test, because the student must pick the strategy
  (`docs/evidence.md`).
- **Erroneous examples.** Finding and fixing a mistake in a worked solution
  improved delayed learning of decimals over correct examples (McLaren et
  al., 2016; attributed). It also targets misconceptions, which the owner
  wants tested.
- **Programming: trace before you write; arrange before you write.** Xie et
  al. (2019, a theory of instruction for intro programming) order the
  skills as tracing, then reading, then writing; Ericson et al. (2017)
  found Parsons problems (arrange given lines of code) took less time than
  writing the same code for the same learning gain; proof blocks show the
  same in maths proofs (Poulsen et al., 2022) (all attributed).
- **Subgoal labels** ("find σ/√n", "standardise each end") in worked
  examples improve problem solving in programming and statistics
  (Margulieux & Catrambone; attributed).
- **Organic chemistry**: arrows drawn without meaning (above); contrasting
  cases ("which reacts faster, and why") build mechanistic reasoning
  (Graulich and colleagues; attributed).
- **Producing beats recognising** (`docs/evidence.md`, testing effect), so
  in languages and coding, typed production outranks choosing.

## 4. The options, argued

### Decision 1. How a problem is worked and checked

- **A. Keep the final answer, add more foreseen mistakes.** Cheap. Still
  answer-based (d ≈ 0.31), still self-ticked for structures and code, still
  fails the friend. Rejected: it is the 2026-10-29 approach, which did not
  land.
- **B. Always solve in guided steps.** Each step its own box, checked.
  Step-based, so the big gain. But a student who can do it in their head is
  slowed through four boxes every time, which the owner hates ("slows shit
  down") and which is friction for ADHD. And an exam gives no steps, so a
  student who only ever works in boxes never practises planning alone.
- **C. Try it whole, then break it down (recommended).** The student
  answers the whole problem as an exam asks. Right: done, at exam speed.
  Wrong or "Help me through it": the problem opens into its checkpoints,
  each one checked on its own (a number, a choice, an expression, an order,
  a table, a figure), with the student's own earlier values carried forward
  so one slip does not fail every later step. The first time a method is
  met in Learn, the checkpoints come part-filled and fade, last step first
  (worked example, then faded, then alone). **Why it wins:** it is
  step-based exactly where the student is failing, exam-shaped where they
  are not, and the fading falls out of the same data with no extra
  generation. The diagnosis it gives ("step 2: you used σ, not σ/√n") is
  the tutor the owner describes.

### Decision 2. How many new item types

- **A. A new item type per operation** (order, trace, find-the-bug,
  conjugate, mechanism, proof …). Each is easy to describe, but ten new
  types means ten generator sections, ten What-to-make boxes, and modes
  that overlap ("every way to study has one clear use").
- **B. Everything as figures.** Puts the work in the diagrams thread and
  makes a table or an ordering a "figure", which it is not.
- **C. A few input kinds, used everywhere (recommended).** Five ways to
  answer, each usable as a whole item *and* as a checkpoint inside a
  problem: **Order** (arrange), **Grid** (fill a table), **Find** (tap
  the wrong line, step or sentence), **Expression** (an answer that is a
  formula, checked by value), and **Figure** (the diagrams thread's
  interactive figure as a step). Three of them become new item types
  (`order`, `grid`, `find`); expression and figure live inside `problem`.
  **Why it wins:** the operations in section 1 are mostly *answer shapes*;
  covering the shapes covers the subjects, so a new subject needs rules in
  the generator, not new screens. And each new type has a use no other
  has: order for sequence, grid for state, find for errors.

### Decision 3. Fresh cases for problems

- **A. None.** Review keeps asking 0.7745. Rejected (section 2.2).
- **B. The generator writes two or three fixed variants per problem.**
  Works for anything, including table lookups and non-numeric problems,
  but triples the file and runs out.
- **C. Templates (recommended where the answer is a formula of the
  givens).** The problem names its givens with ranges ("σ: 12 to 30, step
  2") and each checkpoint's answer as a formula in the safe maths language
  the diagrams thread is building (parsed, never run as code). The app picks
  new numbers each time a problem comes back, computes every step's answer
  and keeps the foreseen mistakes working (a mistake is also a formula:
  "used σ instead of σ/√n"). Where a step needs a table or judgement, the
  generator writes fixed variants instead (B). **Why it wins:** unlimited
  new cases for the courses where memorising the answer is the risk, from
  one maths language shared with diagrams, so no second evaluator.

### Decision 4. Organic chemistry

- **A. Multiple choice with drawn structures.** Easy, and useful for "which
  product", but recognition only, and it cannot check arrows.
- **B. Freehand structure drawing** (a molecule editor, as ChemDraw). The
  real exam skill, but on a phone it is slow and fiddly, it needs a
  structure editor and canonical comparison (a large library), and it is
  the thing most likely to make studying feel like work. Too ambitious now.
- **C. Tap-based, checked at every arrow (recommended).** Built from the
  pieces above, around molecules the app draws from a text description
  (SMILES, rendered by the diagrams thread): **push the arrows** (tap the
  electron source, then the sink, for each arrow; their figure, as a
  checkpoint), **which product / which reagent** (mcq with drawn
  structures), **order** (the steps of a mechanism, a synthesis route,
  CIP priorities before saying R or S), **find** (the impossible arrow,
  the wrong intermediate), **grid** (reagent → product tables, spectral
  peaks → protons), and **contrasting cases** (which reacts faster, which
  is the major product, and why). **Why it wins:** it checks each arrow,
  which is what the research says students skip, and every input is one
  the app needs for other courses anyway; only the molecule drawing is
  chemistry-specific, and that is the diagrams thread's.

### Decision 5. Code

- **A. Read and reason about code, no running (recommended now):** trace
  (a grid of variables by line), predict the output, arrange lines (Parsons,
  with a decoy line or two), find the bug (tap the line), fill the missing
  line (an expression or short text), choose the data structure or the
  complexity (mcq).
- **B. Also write and run code in the browser** against tests. The real
  skill, but it needs a language runtime in the page (Python is about 10 MB
  as WebAssembly), a sandbox, and tests the generator writes correctly.
  Later, for Python and JavaScript only, once A is used.
- **Why A first:** it is the research's order (trace, read, then write),
  covers every language the course uses without a runtime, and all of it
  is the shared inputs.

### Decision 6. The generator

- **A. Add rules per new item type only.** The generator still does not
  know what the course asks students to do, so a methods course gets the
  owner's mix.
- **B. A course profile first (recommended).** Pass 1 already inventories
  the material; it gains one short judgement: which of the nine operations
  this lecture's exam asks for, from the material and any past questions
  the student gives ("Course content" line in CLAUDE.md: assignments show
  what kind of question that class's exam asks). That profile chooses the
  mix: a lecture of methods leans on problems with checkpoints, order and
  find; a lecture of concepts keeps today's mix. **Why it wins:** "a
  feature switches on from what a lecture contains", and this is how it
  knows.

## 5. The build, ranked by impact

Impact is how many course types gain, times how much, over the cost.

1. **Problems you try, then work through in checked steps** (Decision 1C).
   `problem.checkpoints`: each `{ ask, input, answer, why?, uses? }`, with
   per-step mistakes; the card flow try → break down → carried values;
   Learn's first meeting part-filled and fading. Gains: maths, stats,
   physics, chemistry, economics, accounting, engineering, genetics, CS
   algorithms. The largest gain (step-based tutoring).
2. **Order** (`order` item and checkpoint): the steps, lines or stages
   shuffled with up to two decoys; placed by tapping into slots (Decision
   7 in the gallery), marked by the longest run already right so a near
   miss shows where it broke. Gains: every course: pathways, mechanisms,
   syntheses, Parsons code, proofs, procedures, timelines, IRAC.
3. **Find** (`find` item and checkpoint): a worked solution, block of
   code, passage or fact pattern; tap the line that is wrong (or every
   issue), then say why from choices. Gains: erroneous examples in maths,
   bugs in CS, issue spotting in law, errors in a language, misconceptions
   in biology.
4. **Fresh numbers** (Decision 3C), with the diagrams thread's maths
   language. Gains: every numeric course; stops answer memorising.
5. **Grid** (`grid` item and checkpoint): a table with some cells given,
   the rest typed or picked. Gains: code traces, truth tables, Punnett
   squares, ICE tables, ledgers, conjugation tables, comparison tables in
   any concept course (skeletal vs cardiac vs smooth muscle).
6. **Organic chemistry set** (Decision 4C), with the diagrams thread:
   molecules drawn from SMILES, push-the-arrows as a checkpoint, structure
   mcqs, contrasting cases; generator rules for mechanisms, syntheses,
   stereochemistry and spectra. Before January, for the owner's term.
7. **Maths typesetting and expression answers.** `$…$` in any text set as
   maths (KaTeX, loaded only when a lecture has maths); an expression
   answer checked by evaluating both at random values, so "2(x+1)" equals
   "2x+2". Gains: calculus, linear algebra, physics, economics.
8. **Course profile and the mixed-method drill** (Decision 6B), and in
   Practice a "Mixed problems" set that interleaves methods and can ask
   "Which method?" before the work.
9. **Languages:** accents strict when the lecture is a language course (a
   course setting the generator fills); listening (the phone's own speech,
   no download); production in context via grid (conjugation) and order
   (build the sentence).
10. **Write and run code** (Decision 5B). Later.

**Too ambitious, and why** (left out on purpose):
- Freehand molecule or free-body drawing with automatic grading: phone
  input and recognition both unreliable; tap-based inputs get most of the
  learning (Decision 4).
- Photographing handwritten working and grading it: needs an AI step at
  study time, which the owner does not want ("no extra AI step").
- Grading proofs or essays automatically: same reason; proofs get order
  (proof blocks) and find, essays keep written answers' points.
- A computer algebra system: expression answers are checked by value at
  random points, which is enough for exam answers and far smaller.

## 6. What a student will notice (the change contract)

1. A stats or physics problem missed opens into its steps, and the step
   that went wrong is named, with the student's own numbers carried on.
2. A problem that comes back has new numbers.
3. A CS lecture has code to trace in a table, lines to arrange, and a bug
   to find, not only "what does it print".
4. An ochem lecture asks for each arrow of a mechanism by tapping atoms,
   and for the order of a synthesis.
5. Any lecture with a process (a pathway, a cycle) asks for it in order;
   any lecture with a comparison asks for it as a table.

**Removed or replaced:** self-ticking steps as the only check for
structures and code (replaced by checkpoints); one fixed set of numbers per
problem; the generator's single mix for every course.

**The cheap version, named so it is not built:** more foreseen `mistakes`
per problem; more problems; a "coding" tick box; a molecule picture with
a multiple choice under it.

**Screens that move:** the problem card (Learn, Today, Practice, the
practice test), two new cards (order, find) and one (grid), Practice's
setup (Mixed problems), New lecture's What to make (section 7).

## 7. What to make, on New lecture

New boxes cost the student a decision. Order, grid and find are made when
the lecture has a sequence, a state or an error worth finding, under the
existing kinds' rules; one new box, **Put in order and fill in tables**,
lets a student turn them off. Checkpoints come with Problem sets.

## 8. Phases

- **Before Dec 2:** this proposal and the prototype gallery only.
- **Phase 1 (after Dec 2):** checkpoints with try-then-steps and fading;
  order; find; generator rules and the course profile; whatsNew, Help,
  EXPECTATIONS; tested on a CS, a calculus and a physics lecture generated
  on Opus 5.5 from real public course notes, and on STAT 255.
- **Phase 2:** fresh numbers (with the maths language), grid, maths
  typesetting and expression answers, Mixed problems in Practice. The
  simulator modelling a problem as a method, not a fact.
- **Phase 3 (before January):** the ochem set with the diagrams thread,
  tested on real ochem notes.
- **Phase 4:** languages, then write-and-run code.

Each phase is a pull request the owner merges, with before/after pictures
and a fresh-eyes review on real content.
