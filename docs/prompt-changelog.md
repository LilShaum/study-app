# Generator prompt change log

Every addition to or removal from `prompts/generator.md`, with what it is
for and why, so a later audit can tell a real vestige from a rule something
still needs (the owner, 2026-12-07). Newest first. `docs/rubric-log.md` logs
graded runs; this logs the prompt's own changes.

Each entry: **what changed**, **goal**, **why** (the evidence and the
owner's words), and **what it replaced**.

---

## 2026-12-21 — rebuilt: one home per rule, quote-first kept, hard from the plan

- What changed: the whole prompt laid out in the order the AI works
  (read, plan, write, check), each rule in one place: 30 rules that were
  said two or three times now said once (`src/lib/prompts/promptRules.test.ts`
  fails if one goes missing or is repeated). 98.6 KB to about 85 KB with
  every kind ticked. A card's quote is the one line that proves it (a card
  resting on two lines quotes both, joined with " … "). The sides of an
  idea name their form: telling apart, using and predicting are
  multiple-choice; "why" is multiple-choice only where the reason has a
  believable rival. Hard questions come from the plan's `builds_on` links
  (or a result set against two explanations), and the AI covers each quote
  in turn: if the other alone answers it, it is not a join, and it is
  medium. A card read off a graph quotes what the slide or a note says
  about it, or asks only what the plot plainly shows. Before output, every
  figure marked `know` is checked for a question on it.
- Goal: the owner's "build it all" pick of 2026-12-20 (plan:
  https://claude.ai/artifact/7zEDTtSzSJyGA9oihvNRyv): a leaner prompt,
  fewer right answers that echo the slide, multiple choice back, hard
  questions hard because of the thinking.
- Why, with the numbers (Opus 5.5 high, his BIOL lectures, one run each):
  answer-first (writing the card before its quote, the plan's idea) was
  tested against quote-first on Respiration and lost: right answers that
  echo the slide 25/87 against 15/97, right answer the longest 33% against
  18%. **Quote-first stays** (his Dec 7 "write the source quote first, then
  the card from it"; REVIEW.md part 3 (d): nothing reversed, so nothing to
  ask). Unbacked cards, checked by a reader on every gradable card: live
  prompt 5 of 157 (3.2%), quote-first 9 of 188 (4.8%), answer-first 6 of
  197 (3.0%); most were graph questions quoting only the axes, hence the
  graph rule. Digestion: echoes 14/96 live, 9/82 new. The final Respiration
  run: 265 items, 96 multiple-choice (live 71 on 12-20), echoes 17/96, 13
  hard (quote-first before the cover test 24/97: the test demotes
  questions one slide answers alone; whether it demotes real joins too is
  open). The multiple-choice count moves ±20% between runs of one prompt,
  so the 12-20 "fixed output budget" reading was wrong. Break check on
  ASTR 201 lecture 7 (not his use, ranked last): 71 items, 7/32 hard, two
  `know` figures without a question (the check flags them).
- After the gate (2026-12-21): the final run's hard share (13/96) was under
  the prompt's own one in four, and "one way" for "unidirectional" was back
  (11). Fixed: a question the cover test demotes stays medium and a hard
  one is built again from another link; before settling under one in four,
  the AI walks every `builds_on` again. "In your own words around the
  course's terms" became "rewording the slide's sentence but never its
  terms", and two pointers to the course's-own-term rule that the rebuild
  had dropped (the inventory's terms, a flashcard's front) are back. The
  graphic shape lists `idea` and its quote first like every other card.
  Rerun (Respiration G): 236 items, 108 multiple-choice, 24 hard (22%),
  "one way" 0, echoes 19/108; right answer the longest 33% (14% and 18% in
  the two runs before). Two length tells came from one line, "at least one
  wrong option as long as it or longer": run F met it with exactly one
  longer option in 58 of 96 questions (so second longest was the answer),
  run G with ties. The line now asks for the right answer's place among
  the lengths to vary as by chance (longest about one in four, shortest
  about one in four). The even-out repair keeps "at least one longer":
  it rewrites only questions already flagged. "Nor the wording" no longer
  says "your own words" either.
- The course's own terms (the owner, 2026-12-21, by voice through Duet:
  "unidirectional" was only his example; rewording an important term
  "removes the user from making that connection of those new concepts to
  that term", and fixing only the example he named "shitified it").
  Measured across every term three lectures define or mention, by a reader
  who checked each card field: 26 swaps in 498 cards (12-20 live
  Respiration 9, Respiration on this rebuild 13, Digestion 4), 15
  different terms. Kinds: a technical adjective made plain (unidirectional,
  sigmoidal), a Latin anatomical noun made everyday (tracheae, nares,
  operculum), a two-word term losing its technical half (cutaneous
  respiration), a class name made generic (chemoreceptors), a procedure
  made a description (parabiosis). Nearly always on the second mention, in
  the freely written fields (explanations, reasons, wrong options, titles,
  recaps), and nearly always the plain words of the term's own definition.
  So the rule (Quality bar, part 4, point 7) now says why, covers every
  term the source defines, bolds, titles, lists or keeps returning to, and
  forbids a plain handle standing in on later cards; Before you output
  walks the `terms` list one term at a time. His two examples are no
  longer in the prompt, and neither are three past cases cited as reasons.
  A no-AI check was tried (a gloss from the term's own definition on a card
  whose slide names the term): it found 0 to 4 a file, mostly not swaps,
  and missed the real ones, so it was not shipped.
- What it replaced: the 12-17 to 12-20 layout, where quality rules sat in
  three places; "about 60 KB" in the plan was wrong, since the main prompt
  keeps drawing figures (the figures pick of 12-20).

---

## 2026-12-21 — the figure pass no longer asks for questions it forbids (generator.md unchanged)

- What changed: no change to `generator.md`. `buildFiguresPrompt` quotes
  the generator's `graphic` rules without the sentence "a figure marked
  `know` still needs questions that use it … each with `on_figure`", and
  its own line now says only "Write no questions in this reply: the app
  asks on every figure it draws" (it used to add "even where these rules
  ask for questions on a figure").
- Goal: one instruction, not an instruction and its countermand, so the
  AI's attention goes to the figures.
- Why: the prompt-against-app audit of 2026-12-21
  (`/mnt/project-files/audits/2026-12-21-prompt-handoff/findings.md`,
  point 1) found the pass pasted a rule and then overrode it.
  `buildFiguresPrompt.test.ts` fails if the sentence comes back.
- What it replaced: the countermand added on 2026-12-20.

## 2026-12-20 — the figure pass becomes the lecture's second reply (generator.md unchanged)

- What changed: no change to `generator.md`. `prompts/figures.md` and
  `buildFiguresPrompt` are now handed out as the second reply in the same
  chat right after a lecture is made (New lecture stays open for it), or
  later from Finish this lecture; the Figures tab is gone. The pass now
  says to write no questions (the app asks on every figure it draws),
  `makes.from` is `[]` when nothing drawn is used up, `blocked` describes
  blocking the first agent listed, and tags are the section's terms as
  listed. `buildExplainPrompt` (Add explanations) no longer asks for figure
  notes or carries the graphic rules.
- Goal: the owner's pick of 2026-12-20, "Test it, then build", on the
  two-replies design (`docs/proposals/figure-system.md`): one chat, the
  lecture with figures as today, then its key figures drawn to move.
- Why: tested on two of his biology lectures (Ion & Water, Digestion) with
  Opus on high effort: 6 and 5 figures redrawn so they move, all merged
  cleanly, 0 label problems at any step. The test agents' unclear points
  (makes from nothing, which agent `blocked` means, questions written
  beside figures, tags) are the wording changes above.
- What it replaced: the Add material → Figures step (PR 76), and the
  figure notes in Add explanations (PR 79, kept for a few hours).

---

## 2026-12-20 — a reason on the table rows that matter

- What changed: Compare tables take an optional `why` on a row, written
  only for the rows the slides or teacher stress: one sentence on why the
  things differ there. The app has the student fill those rows back in
  and shows the `why` after.
- Goal: fill-in tables (the owner, 2026-12-07 and 2026-12-11) without
  bringing back grid memorising (2026-12-12): only the rows that carry a
  contrast are asked, each with the link that makes it make sense.
- Why: every real comparison table was already marked `know`, so the
  table's mark could not pick what to ask (`docs/proposals/fill-tables.md`).
- What it replaced: nothing; one sentence added to the Compare paragraph
  and `"why"?` on the row in the schema line.

---

## 2026-12-20 — a table in order may hold up to eight things

- What changed: the compare schema line says "2 to 4 things on the same
  rows; up to 8 when they run in an order the axis names".
- Goal: a table of the vessels from the heart, the layers of the atmosphere
  or the stages of a process can hold all of them, and the app sets every
  amount side by side down the list (All together, lib/figures/amounts
  `together`), the act of his vessels proof of concept from the table's
  own numbers.
- Why: the 12-20 figure audit found the vessels chart he liked had no native
  equal; a four-column cap cut a seven-vessel table in half.
- Replaced: "2 to 4 things on the same rows".

---

## 2026-12-20 — a pathway can say where it crosses the midline

- What changed: a flow's link may carry `"crosses": true` where the slides
  say the pathway crosses the midline.
- Goal: the app draws such a pathway on both sides and lets the student cut
  one side (lib/figures/sides), the act of his favourite proof of concept
  (the PSYC 351C spinal lesion), on any paired pathway: sensory and motor
  tracts, the optic chiasm, hearing.
- Why: the 2026-12-20 audit found every made lecture draws a pathway once,
  with the crossing as a box, so the lesson of sides never appeared;
  doubling every pathway in the prompt was rejected as heavy and error-prone
  (docs/proposals/figure-gaps.md §1). One optional word, only where the
  slide says it.
- What it replaced: nothing.

## 2026-12-20 — what the check of his rants found missing

- Goal: the rants check (https://claude.ai/artifact/Wu5TWzmm8CDQW2hWP78vdn)
  found points of the owner's Dec 13 to 15 messages missed or watered down
  in the Dec 17 rework: the key-items deck (Dec 7), stand-ins for the
  course's terms, two-in-one flashcards, wrong options that a remembered
  sentence rules out, too many ideas marked key, and fewer explanations.
- What: (1) key is about one idea a section, two where a section joins
  two; (2) each key idea gets a `recap` (`name`, 2 to 4 `points`) in the
  plan, which the app turns into the Key ideas deck whatever is ticked;
  (3) every key idea gets an `explain` (it was only those whose questions
  needed more than a definition); (4) a flashcard front asks one thing,
  with two failing examples; (5) "Nor the wording": the right option is not
  the slide's sentence while the wrong ones are new words; (6) Before you
  output gains a fifth check, read every question cold and search the
  draft for everyday stand-ins; (7) the definition rule says other course
  terms stay as written (a run read it as banning them); (8) "plain words"
  for explanations and flashcards now says around the course's terms.
- Why: rules in the prompt alone did not hold ("one way" for
  "unidirectional" about 30 times in each of three runs), so each is
  paired with a lecture check (`lib/checks/courseWords`, `ideaPlan` unread,
  flashcards in two-questions) that Fix acts on.
- Measured: Respiration rerun 2026-12-20 on this prompt and on main's, same
  notes, Opus 5.5 high effort. See PR 62 for the numbers.

## 2026-12-20 — no promise that the app looks quotes up

- What changed: the line on `source_excerpt` said "the app looks the quote
  up there, so a quote that is not on its slide marks the card as
  untrustworthy". It now says "The student checks the card against that
  slide, so a quote that is not on its slide is a card they cannot trust."
- Goal: the prompt says only what the app does.
- Why: the app has no slide text to look a quote up in; nothing in it
  checks an excerpt against a slide (found by the figures audit,
  2026-12-20). Same wording as PR 62, so the two do not conflict.
- What it replaced: the sentence quoted above.

## 2026-12-20 — figures are scored through their questions

- What changed: "What is graded" said diagrams are read, not scored. It now
  says a figure is scored only through the questions asked on it
  (`on_figure`).
- Goal: the prompt says what the app does.
- Why: since the figure work (PRs 30 to 37, folded into direction C) the
  app asks its own questions on a figure and scores them
  (lib/progress/scored), and a multiple-choice question can name its
  figure. The lecture check said the same stale thing to students ("never
  scored", the roadmap's small-fix list, 2026-12-15).
- What it replaced: "Explanations, examples and diagrams are read, not scored."

## 2026-12-18 — what the figure step's first real run showed

- What changed: the figure prompt now says the fields every figure carries
  in the form the app reads (`difficulty` as a word, `source_page` and
  `where` as "Part 2, slide 14", never the PDF page). In `generator.md`'s
  figure rules: a `flow` is read down a phone, one main chain with at most
  three parts side by side; an `svg` is one picture about as wide as tall,
  text at 14 or more in a `viewBox` about 360 wide. `figures.md`: an agent
  needs only the slides naming it doing a step (an enzyme that catalyses
  it), not a stated "without it"; a place `in` another is joined to it
  without a path. After a second run: a `process` may run along any one
  axis, not only time (PO₂ along a gill), with `base_label` naming the
  unchanged case, and a curve the slides only draw is a `process` with its
  points as drawn.
- Goal: a reply that imports, and figures a student can read on a phone.
- Why: the first run on Respiration (Opus 5.5, the slides attached) gave
  `difficulty: 2` and `source_page: "17"`, so Add to lecture refused the
  whole reply; drew the three flow-pattern graphs stacked in one `svg`
  (text shrank to 5 points); and a breathing chain with five starts side
  by side that ran off the phone. The prompt quoted the generator's
  `graphic` rules, which point to fields defined elsewhere.
- What it replaced: nothing; these are additions.

## 2026-12-18 — the figure pass (a new prompt, `prompts/figures.md`)

- What changed: a second, short prompt, handed out from Add to lecture →
  Figures after a lecture is made. It quotes its own two sections (which
  figures to draw; how to write a `scene`, the moving figure) and the
  generator's `graphic` rules. `generator.md` itself is unchanged for now.
- Goal: the few figures a lecture rests on drawn properly, with the AI's
  whole effort on them, instead of squeezed in among the cards and coming
  out as "see slide N" (owner 2026-12-14; option C, 2026-12-17).
- Why not move the figure rules out of `generator.md` yet: the pass has
  not been run on a real lecture. Once a run shows it draws better
  figures than the lecture prompt does, the lecture prompt's drawing rules
  move here (docs/proposals/figure-scenes.md §4) and it only notes where
  figures are.
- Replaced: nothing.
## 2026-12-17 — the plan goes into the file; hard is built, not labelled

- Goal: the owner's Dec 14 and Dec 17 asks for big changes to how the
  prompt works, not more patches: the note-reading step deciding from the
  teacher's goals what gets cards and how many, hard questions hard because
  of the thinking ("questions are made and then they are tagged with
  difficulty"), and order that builds a picture. The plan, the options
  argued and the critic's review are in `docs/proposals/prompt-ideas.md`.
- What: (1) Pass 3 now starts by writing the plan into the file: each
  section's `ideas` (id, title in the slides' terms, weight
  key/supporting/background/scene, slides, builds_on earlier ideas only).
  Every item carries `idea`, the latest idea it relies on, its wrong options
  included, and is filed in that idea's section. (2) The weight table is
  now the `weight` each idea is written with. (3) A hard question is built
  from two passages on two slides, both quoted and both named, or it is
  medium; wording never makes a question hard. (4) Pass 4 and the last
  check walk the plan (cards per weight, every `idea` listed in its own
  section, hard questions quoting two passages). (5) The false line that
  the app looks each quote up on its slide is gone (that check is planned,
  `trust.md` step B, not built). (6) The figure, select-all and problem
  rules sit in their own blocks, sent only when that kind is ticked (about
  15 KB less without Diagrams).
- Why: the planning step already existed (Pass 1 map, the weight table) but
  none of it reached the file, so nothing could hold the cards to it; the
  Nov 22 round found that what the model writes per item sticks and what it
  must remember does not; every finals lecture needed 10 to 15 hard
  questions added by hand; and the order thread measured 25 of 25
  cross-section cards reaching ahead of a later definition.
- Replaced: "Turn the inventory into items" opening, the Pass 4 calibration
  paragraph ("add up what each idea's weight calls for"), "For every entry
  in your inventory, decide its weight first", "the app looks the quote up
  there, so a quote that is not on its slide marks the card as
  untrustworthy", and "using, comparing or calculating is medium or hard".
- Checked by: the lecture check (`src/lib/checks/ideaPlan.ts`: key ideas
  asked too little, hard questions from one slide, cards filed ahead of
  their idea or naming a term a later section defines, plan order,
  scene-setting ideas with questions, too many key ideas; and
  `slideWording.ts`: page numbers, left/right, a figure "above"), which the
  Fix prompt now repairs.

---

## 2026-12-16 — the course's own terms; slides, not PDF pages

- Goal: (1) the source's own term everywhere, never a plain stand-in (the
  owner, 2026-12-14: "refers to the sigmoid as an S curve"; "unidirectional
  ventilation being consistently refered to as 'one way'"). His Digestion
  slide says "one-way gut", so the rule is the slide's term, not always the
  technical one. (2) Places cited as slides, not PDF pages, and stacked
  slides never called left and right (the owner, 2026-12-14).
- What: (1) the Pass 2 "every technical term" bullet now says to write each
  term as the source does, a gloss beside it at most once. (2) `source_page`
  cites the slide (printed number, or counted top to bottom on a multi-slide
  page); pages only for sources without slides. `source_range` uses the same
  numbers.
- Replaced: "Use the numbers of the file the student opens (a page that holds
  two slides is one page)", and the `"Part 2, page 3"` / `"pp. 2–9"` examples.
- Checked by: `scripts/audit-course.mjs` (stand-in terms, "page N", left/right).

---

## 2026-12-16 — a question on a figure never answered by the figure (`on_figure`)

- Goal: a question set above a figure is not answered by the figure's own
  title or labels (the owner, 2026-12-16: the bird-breathing question "How
  many breaths…" sat under "Two breaths move one parcel of air" and labels
  "1st inhalation … 2nd exhalation").
- What: the app now hides the title until the answer; the `on_figure` field
  says to attach a question only where the answer is read off the figure,
  and to ask it without the figure where a label states it.
- Replaced: nothing; two sentences added to the field.

---

## 2026-12-15 — Fix keeps integrated questions (`buildFixPrompt.ts`, not the generator)

The lecture check's `two-questions` finding now passes a question whose
second half follows from the first, or that asks one thing of two subjects
to compare. Fix's instruction for the finding adds: leave a question whose
second half follows from the first.
- Goal: Fix never splits the integrated questions the owner asked for
  (2026-12-14: "I specifically have asked for integrated concept questions").
- Why: the check flagged 26 questions on his finals lectures, 25 of them
  integrated or comparisons; Fix would have split them.
- Replaced: nothing; one sentence added.

---

## 2026-12-13 — question quality from PSYC 351 (PR on `claude/project-thread-17lfox`)

Asked by the owner 2026-12-13 ("make sure the good question shit from PSYC
351 that has been failing is fixed and even better"), before new BIOL 365
and STAT 255 files. Proof: `docs/rubric-log.md`, 2026-12-13 entry.

1. **Quote first, then the card.** `source_page` and `source_excerpt` now
   come first in the mcq, multi, flashcard and definition shapes, and
   obligation 1 says why: know the idea and its weight, quote the passage
   that states it, then write the card from the quote. A fragment that means
   nothing alone is quoted with the line it refers to.
   - Goal: cards that say what their quote says (the NAcc flashcard,
     2026-12-07, had a quote that did not back its answer).
   - Why this form: the owner asked for a structural fix, not a new checker
     (2026-12-07, "write the source quote first, then the card from it"), and
     warned quote-first alone can anchor on side remarks. So the idea and its
     weight (Quality bar part 2) come before the quote, and the keep/skip
     change (5) handles side remarks. Costs no extra output.
   - Replaced: the fields' old place at the end of each shape.

2. **What a flashcard is for.** The flashcard type now says: the passage's
   point decides the card. A naming point is a definition, never "why is it
   called…"; ask why only where the passage gives a reason that is more than
   the fact again; one question per front, in exam wording.
   - Goal: no circular fake-why cards (neurula, 2026-12-07), no two questions
     in one, no chatty fronts (NAcc, 2026-12-07).
   - Why: the neurula card was grounded and still wrong, so the root is
     choosing the card type and point. "One question per stem" existed for
     MCQs only.
   - Replaced: "one atomic fact" in the flashcard heading.

3. **The reversal needs a stem that makes direction matter.** Same guard
   the qualifier swap already had.
   - Goal: no "wrong" option that is the right answer read the other way.
   - Why: owner 2026-12-06, clarified 2026-12-11: swapped options are a fair
     trick; the fault was a stem that did not make order matter. The
     reversal is the 2nd preferred wrong-option kind and had no guard.

4. **Wrong-answer notes speak to the student.** `distractor_rationale` is
   one sentence to the student who picked it: what is true and the detail
   that tells it from the right answer. Never "Picked by a student who…".
   The Fix prompts (`buildFixPrompt.ts`) say the same.
   - Goal: the note teaches instead of diagnosing.
   - Why: owner 2026-12-06 ("reads as a diagnosis, not teaching"; keep it to
     one sentence for length and cost). The 2026-12-11 astronomy fix pass
     rewrote 99 notes in one lecture by hand for this.
   - Replaced: "one short phrase … the belief that leads a student to pick
     it … ("picked by a student who…")".

5. **Scene-setting gets no cards of its own.** A new row in the weight
   table: history of an idea and who held which view, numbers for
   perspective, how a study or mission was run, why something is hard to
   study, asides. It is used where it frames what is learned (explain,
   builds_to, a figure's why); cards only where later slides return to it,
   the teacher stresses it, or the example questions ask that kind of thing.
   - Goal: no off-test filler (the intro philosophers in Social Cognition,
     2026-12-07; the 21 fluff items cut from the astronomy files,
     2026-12-11), without starving key ideas (the Key row is unchanged).
   - Why: the weight table had no place for this kind of slide, so the
     "account for every slide" step pushed each one into cards. A slide used
     in an explain already counts as accounted for.

6. **Say each thing once** in the narration (builds_to, explain, figure
   why).
   - Goal: no list told three times in a row.
   - Why: the 2026-12-11 astronomy fix pass found the same list in a
     section's builds_to, its explain and its figure's why in most lectures.

7. **Example questions: match their forms and how often.** Pass 2 now lists
   the forms the student's example questions use and how often; the style
   paragraph says to use them about as often, with the harder joined
   questions on top. None/All follow the examples' rate (one in eight only
   with no examples). When the examples ask to describe a study, each taught
   study gets a written card in that format. "What does the lecture predict"
   joins the banned cues.
   - Goal: practice that looks like the real test (Test 1: blanks, NOT, None,
     five options, study write-ups).
   - Why: audit 2026-12-07 (`/mnt/project-files/audits/2026-12-07-psyc-test1-style.md`):
     the 2026-11-22 rules were still there but written as an optional guide
     with a ceiling, so ~3 in 10 MCQs used a Test 1 form and blanks never
     appeared. Owner picked: mostly match the test's format, plus some harder
     cross-slide questions.
   - Replaced: "write questions of the same types and style …" and the fixed
     one-in-eight ceiling.

8. **Tables are read, not memorised.** A compare figure's questions ask what
   a difference means, never one cell back, and only for rows the slides or
   teacher stress. The app no longer makes its own "Row: 'value'. Which is
   it?" questions from tables (`src/lib/figures/questions.ts`).
   - Goal: no table-memorisation questions.
   - Why: owner 2026-12-12: BIOL lecture tables are usually not for
     memorising. The 2026-12-11 astronomy pass also found the app's table
     questions vague.

9. **One title pattern.** `metadata.title` is "Lecture N: topic" when the
   lecture has a number; the previous-lecture block asks for the same
   pattern as the lecture before.
   - Why: owner 2026-12-11 (angry): every lecture of a class uses one title
     format. The app matches a re-imported lecture by title.
