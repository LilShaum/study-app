# What Arborous is expected to do

The goal of every feature, how it is meant to work, and what counts as
working. Read the entries for anything you are about to change. If a change
alters what a feature does, update its entry in the same commit. When the
code and this file disagree, don't pick one yourself: ask the owner which is
wrong.

Each entry is that feature's page (2026-12-20, the workflow the owner asked
for: one record of his asks, visions and how each feature should work).
Besides how it works and what counts as working, an entry holds the owner's
own words behind it, dated, and the decisions made with the options turned
down (or a pointer to the `docs/proposals/` file that argues them). His
visions go into the entry they belong to, not a separate pile; his open asks
stay in `docs/ASKS.md`. Entries gain these when next touched.

Each entry opens with a **Map** line: the names the feature goes by, where
it lives in the code, and the tests and checks that guard it, so an ask in
the owner's words leads straight to the code
(`src/lib/checks/featureMap.test.ts` fails when a path in one stops
existing). Add a Map line to a new entry.

`docs/HANDOFF.md` has the state of the work and its history; this file only
says what the app should be. Numbers quoted here are the current settings in
code; the code is their source of truth.

## The whole app

A student turns their own lecture slides into a lecture file with the app's
prompt, opens it, and from then on the app decides what to study each day.
Two bars:

- **A lecture file**: a student who works through every item meets nothing
  on the exam they have not practised, and spends their time on what the
  lecture teaches, in proportion to how much it matters.
- **The app**: a student who just presses Today each day, for the time they
  have, ends up as ready as that time allows, without knowing anything
  about spacing, retrieval or scheduling.

It is built for one real student first (the owner: university, several
classes and exams at once, studies mostly on a phone), then for classmates
they share lectures with.

## Standing expectations

These hold for every feature.

**Learning**

- Asking beats showing. Retrieval over rereading, producing over
  recognising, spacing over massing (`docs/evidence.md`).
- Any change to scheduling, Today, Learn, review or the memory model is
  modelled in the simulator first, and counts only if it holds under both
  simulated students (`.claude/skills/simulate`).
- Check a feature through the doors a student uses, not by calling its
  code directly.
- Everything that tests can be answered "I don't know": multiple choice,
  typed terms, flashcards, written answers and the practice test. The
  answer (its reasons, the points to make) and the passage show, and it
  counts as a miss, never a mix-up. A guess that happens to be right would
  count as known; in the practice test it is a miss where Skip is a blank.
- Multiple-choice options are shuffled at every showing (`lib/sessions/optionOrder`),
  the key and each option's "why not" with them, so where an answer sits
  tells nothing: one generated lecture had every right answer first. A
  question that comes back has its right answer in a new place
  (`orderForShowing`): a plain reshuffle repeated it one time in four. A
  practice test keeps one order through a reload. An option that names
  others by letter ("A and C") keeps the written order; "all/none of the
  other options" is shuffled out of the way and always goes last
  (`optionOrder.ts`).

**Content** (the owner's rules, 2026-10-13 to 10-15)

- Item counts follow importance, not slide count or text length. Key ideas
  (an objective, what later slides build on, a pathway, a mechanism, a
  comparison) get 3 to 5 cards from different sides. Basics get their
  definition and little else: a definition is the right card for a basic
  term, because a basic term usually is just its definition, and later
  content needs it.
- A taught pathway is content, never an example: its steps, order and
  parts are tested. Labels in a figure the lecture builds on (shown twice,
  named by later slides, the subject of the slide) are content.
- MCQs carry the nuance: exceptions, the line between neighbours, what
  happens when a step fails, why. Not trivia, not a definition asked back.
  At most a quarter easy, at least a quarter hard.
- Nothing invented: every item quotes where it came from.
- Nothing the student's notes say to skip; anything they say matters is
  covered, even if it looks like an illustration.

**Product**

- Today is the one button. Everything else is for choosing yourself.
- Honest signals: the reason to come back is when knowledge will fade,
  never a streak or guilt.
- Local first: everything works offline without an account; sync is
  optional and merges. It keeps a row per lecture and sends only the
  lectures that changed (lib/data/lectureRows, 2026-12-17), so a sync costs
  the same however big the library or its history grows.
- Phone first (390 px), plain words, a way back from every page, Undo for
  anything destructive (`.claude/skills/arborous-design`).
- Back goes where the student came from: a lecture in a class goes up to
  the class, the class to the Library; a sitting goes back to the page it
  was started from (`?from=class|library`, lib/sessions/sessionHome.ts),
  else its lecture or class Practice (the owner, 2026-11-29).
- The repo is public: no course content in it, ever.

**Work**

- A change is done when it is tested, pushed, live on the site and checked
  there. Anything blocked stays open with what it waits on.

## Getting lectures in

### New lecture (the generator prompt)

> **Map.** Also called: New lecture, the prompt, the generator (it grew from his first-year "master prompt"). Code: `prompts/generator.md`, `src/components/NewCourseDialog.tsx`, `src/lib/prompts/buildNewCoursePrompt.ts`, `src/lib/prompts/makeKinds.ts`. Guarded by: `src/lib/prompts/generatorSpec.test.ts`, `src/components/NewCourseDialog.test.tsx`, `scripts/audit-course.mjs`, `docs/prompt-changelog.md` (CI: `scripts/pr-rules.mjs`).

**Goal.** Turn a student's slides into a complete, well-weighted lecture
file in one AI chat.

The file can carry `metadata.notes_for_student`: what the AI needs the
student to check (a note that disagreed with its slide and which was used,
slides missing from what was sent). On import a one-line notice with Read
(`notesFromAI.ts`), and in full as "Notes from the AI" under About this
lecture. Questions have four options, five at
most; "None of the other options" and "All of the other options" are
allowed and shown last (prompt round of 2026-11-22,
docs/proposals/prompt-rewrite.md). Example questions the student gives
(a past test, a study guide) set the types and style of the questions; an
explanation says why the answer is right, never the answer again; the
prompt's guide to types is guidance the AI may depart from where another
type tests better (the owner, 2026-11-22). The same rules reach the Add and
Add questions prompts; Fix carries the quality bar only, even-out has its
own short rules, and Add explanations carries the explain and narration
rules.

**The plan is in the file** (2026-12-17, docs/proposals/prompt-ideas.md):
the AI writes each section's ideas first (`ideas`: a short id, a title in
the slides' terms, a weight of key, supporting, background or scene, the
slides, and the earlier ideas it builds on), then every card from it, each
naming its `idea` (the latest idea it relies on) and filed in that idea's
section. A hard question is built from two passages on two slides, both
quoted and named. The lecture check holds the cards to the plan (below),
and the Fix, Add questions, Add material and Add explanations prompts
list the plan so new cards join it. A file without a plan works as before.
The prompt carries the figure, select-all and problem rules only when that
kind is ticked.

**Quote first, one home per rule** (2026-12-21, the owner's "build it all"
of 2026-12-20; `docs/prompt-changelog.md`). The prompt runs in the order the
AI works, each rule said once (`promptRules.test.ts`). Each card is written
from its quote, and the quote is the line that proves it. Writing the card
before its quote was tested and not taken: right answers echoing the slide
25 of 87 against 15 of 97 for quote-first, unbacked cards 3.0% against
4.8% (the live prompt 3.2%), so his Dec 7 "write the source quote first"
holds unchanged. A hard question joins two passages that each fail alone;
the passage shown after an answer is now that one line, shorter than
before.

**Which class** (2026-11-25): from the library, step 1 first asks which
class it is for (the classes in the library, Another to type a code, or
nothing picked); the pick is stamped on the lecture whatever the AI wrote,
as a class page's New lecture already did (the owner, 2026-11-11: "it would
now know no matter what"). Checking a new class code against the library's
when the reply comes back (option C of docs/proposals/onboarding.md):
with no class picked, a code a typo or a section letter away from one in
the library ("PSYC351C", "PYSC 351" for "PSYC 351", `lib/lecture/courseCode`
closeClass) is asked about once in the preview, "Put it with PSYC 351"
chosen, "Keep PSYC351C" beside it.

**How it works.** Three short steps (the owner, 2026-10-29: the prompt
screens were "massive blocks of text … not intuitive for new users"): what
to make, copy the prompt, upload the file the AI made (the paste box went
2026-11-22: the prompts ask for a downloadable file, or the JSON alone in
one code block to save as one; the upload shows the same preview before
Add lecture); one line each, the reasons and
options folded behind a "more" line (`PromptStep`, `More`). What to make
is a specimen label of ruled rows, each named in small caps (`Rows`,
`Row`; docs/proposals/new-lecture-screen.md, after the owner, 2026-11-25:
"That whole screen honestly needs some reorganization … a lot more
intuitive without losing function"): Class, Make, Also (studies, explain
more, each with its cost in quiet type), More (teacher's notes, follows on
from, folded). Make has two named ways over a box per kind, always in
view: "The AI chooses" (the default: every kind is open and the AI picks
the kind that fits each idea, as the spec's "Which type for what" says;
the boxes show every kind ticked, quiet) or "Only these" (a kind unticked
is not made). Touching a box in the AI's way moves to Only these with that
box changed. No line of text under them; how the AI decides is in Help
(2026-11-25, Testing 6: the choice had been dropped for "looking ugly" and
replaced by an explainer line; the owner: "I was telling you it LOOKED
ugly, not to remove it"). The steps' headings are each step's whole task:
"Choose what to make", "Give the AI the prompt and your slides or notes,
in one message" (its button "Copy the prompt", and the model advice under
it; why attach and how the prompt works are in Help, Testing 7), "Bring
back the file it makes" (its button "Upload the file"). The boxes: (multiple choice, select all that apply, flashcards,
terms to name, written answers, explanations, step-by-step examples, problem sets, diagrams;
renamed 2026-11-16 from "worked examples" and "problems to work out",
which the owner could not tell apart; a problem is any method to carry
out, not only math: a calculation, code, a reaction, a proof),
all ticked; untick one
and the prompt says to make only the rest and where their content goes
instead (`lib/prompts/makeKinds`, "if they just want flash cards … they will just
get flash cards"). The choice is kept on the lecture (`metadata.make`):
Add material, Add questions and Fix keep to it, Add explanations is not
offered without explanations, and the lecture check does not ask for a
kind left out. The app hands out `prompts/generator.md` plus the
student's notes on what their teacher stressed and, optionally, the lecture
it follows on from. The student attaches their slides to the same message.
"Explain more than my slides do" is off unless ticked (the owner,
2026-11-24: an option "clear on what it does", not a default that strains
the AI): ticked, the prompt asks for an explanation for every key and
supporting idea the slides state without the how or why, a figure note for
every figure, and a gloss for each unexplained term, all labelled
"Outside the slides" and none scored (lib/prompts/moreContext).
"My exams ask about the studies in my material" is off unless ticked
(the owner, 2026-10-26: in depth by default wasted their usage on a class
that never asks): ticked, each study is taught in full (question, method,
result, what it shows) and one the slides only cite is filled in from the
AI's knowledge, labelled; off, a study is evidence for its point, at most
one card on what it found as the slide states it, nothing from outside
(`generatorSpec(studies)`, the `<!-- studies -->` blocks).
The AI reads everything, maps why each slide is there, builds an inventory,
weights each idea, writes items, audits itself, and returns JSON. The app
reads the reply even if it is wrapped in text or cut off.
Part of the map is written out as the narration the slides leave out
(the owner, 2026-11-03: "slides are … a narrated lecture with the
narration missing"; docs/proposals/narration.md): what the lecture and each
section build to (`builds_to`), why each figure the lecture turns on is on
the screen and what to see in it (`why`; `purpose`, to know or just to
picture it; `where`, when there is no drawing of its own), and an `explain`
for each comparison the slides only imply, with a question that turns on
it. Every handwritten note that says more than its slide reaches the
student. A reason the slides do not give, an everyday case or a plain gloss
may be added in an `explain`, labelled `Outside the slides:`; nothing
scored rests on one, and the student sees "Not from your notes" on it.

**Working means.**

- Every term, objective, mechanism and figure the lecture builds on is
  covered; weights follow the content rules above.
- `metadata.inventory` lists `terms` (each has a definition), `mentioned`
  (only named, or covered another way) and `unclear_figures` (figures it
  could not read, so the student checks them).
- Each section has a `source_range` when the slides are numbered.
- The reply is compact (no indentation, an item a line) and leaves counts
  to the app: about a sixth less to write. A cut reply still keeps every
  whole item.
- Every item about an empirical study carries `study:<author> (<year>)`;
  with studies off there are few.
- Each wrong option is a mistake a student who studied would make (the
  neighbour, the reversal, the wrong step, another case's answer), from the
  lecture's own terms; at least one is as long as the right answer.
- If the AI can see only the text of the slides, it says so and asks for
  the file attached, rather than generating without the figures.
- The lecture and every section that builds to something say what, in a
  teacher's words, not a list of contents; each figure the lecture turns on
  has a note on what to look at; a figure marked to know is asked about.

**Not wanted.** Over-taught basics (twenty cards from one slide), skipped
figures and pathways, definitions of things only named, trivia about how a
figure was drawn.

### Add material

> **Map.** Also called: Add material, add to a lecture. Code: `src/components/AddToCourseDialog.tsx`, `src/lib/prompts/buildAddPrompt.ts`, `src/lib/prompts/mergeFragment.ts`. Guarded by: `src/components/AddToCourseDialog.test.tsx`, `src/lib/prompts/mergeFragment.test.ts`.

**Goal.** Add later slides to a lecture the student already has, without
repeating it and without dropping what the new slides teach.

**How it works.** The prompt carries the whole generator spec, every item
already in the lecture, its sections, ids and tags. The studies box starts
ticked only if the lecture already has study cards; What to make starts as
the lecture was made. The AI writes only what
is new and returns a fragment the app previews and merges.

**Working means.** A fact is skipped only when an item already tests it at
the same depth. A known topic taught in more depth (steps explained, a
mechanism, exceptions, new parts) is new content and gets the items the
spec asks for. New items join the right existing section.

### Add questions (once called More practice)

> **Map.** Also called: Add questions, More practice. Code: `src/lib/prompts/buildPractisePrompt.ts`. Guarded by: `src/lib/prompts/buildPractisePrompt.test.ts`.

**Goal.** New questions on material the student already has, when the
existing ones are known.

**How it works.** A prompt with the lecture's excerpts and the course
check's gaps as priorities: sparse sections first, thin key terms, an MCQ
mix that is too easy, too few gradable items. What to make starts at
multiple choice, select-all and flashcards, with problems too in a lecture that has
them; written answers only when ticked.

**Working means.** New angles on the same material, never rewordings of
existing cards, and nothing that is not in the notes.

### Add explanations

> **Map.** Also called: Add explanations, the reasons. Code: `src/lib/prompts/buildExplainPrompt.ts`. Guarded by: `src/lib/prompts/buildExplainPrompt.test.ts`.

**Goal.** Give a lecture made before explanations existed the teaching
before its questions: the connections a teacher makes in class, for a
student who may never have been (2026-10-26).

**How it works.** "Add explanations" on the lecture page (shown while the
lecture has none, or says nothing of what it builds to; also a tab of Add
material). The prompt lists each
section by id with its slide range, the terms it defines, every question
it asks, the explanations it already has and the passages its items
quoted, and the generator's own `explain` rules word for word
(lib/prompts/buildExplainPrompt). Pasted into the chat that wrote the lecture, it
writes from the slides; elsewhere from the quoted passages. The reply is
explanations, merged into their sections like any fragment, with what the
lecture and each section build to where they do not say yet (never over
what one already says). It asks for no figures (2026-12-20): those come
from the lecture's own reply and its key figures (Figures, below).

**Working means.** One to three per section where its questions turn on a
mechanism, a cause, a comparison or a reason; none for a section of plain
terms; nothing the slides do not support, and anything from outside them
labelled. The lecture's questions and scores are untouched. Only
explanations are kept: a figure or question in the reply is left out and
counted (2026-12-20; for a few hours that day figure notes were kept, until
figures moved to the key-figures reply).

### Figures (the figure pass)

> **Map.** Also called: figures, diagrams, interactive figures (code name: the figure pass). Code: `src/lib/prompts/buildFiguresPrompt.ts`, `src/components/items/DrawnDiagram.tsx`, `src/lib/figures`, `src/routes/DiagramsRoute.tsx`. Guarded by: `src/lib/prompts/buildFiguresPrompt.test.ts`, `scripts/app-check.mjs` (labels, small words).

**Goal.** The few figures a lecture's ideas rest on, drawn well enough to
teach a student who missed the lecture and then test them, never "see
slide N" (owner 2026-12-14; option C picked 2026-12-17,
`docs/proposals/figure-scenes.md`).

**Where it is** (the owner's pick of 2026-12-20, "Test it, then build";
`docs/proposals/figure-system.md`): a lecture is one chat, two replies. The
first reply is the lecture, its figures drawn as the main prompt draws them
(the most illustrative only, the rest pointing to the slide). Made with
diagrams, the New lecture sheet then stays open for the second reply, in
the same chat that still has the slides: "Its key figures", one Copy and one
upload, and "Study now" (or closing the sheet) leaves it (the lecture is
saved already); the AI's notes on the lecture are a line in that sheet,
never a toast over it. Skipped, the lecture waits (`figures_waiting`): its
check lists them under "Still to come" (not "To fix": nothing is wrong with
the lecture) and **Finish this lecture**, the action that also sends what
the check found, offers them first. Where a student looks for figures, the
Diagrams row and the Diagrams page say **Draw the key ones so they move**,
opening the same step (the fresh-eyes test of 2026-12-21: nobody found it
under the check alone). Both places show the result the same way ("6
figures that move", how many in place of still ones) and the same button,
Add the figures. A lecture made before
this offers them there too, never first and never as a gap in its check.
Once they come back the lecture is stamped `figures_drawn` and nothing
asks again. There is no Figures tab, and Add
explanations draws no figures: figures come from those two replies only.

**How it works.** The second reply copies a short prompt
(lib/prompts/buildFiguresPrompt, its rules in `prompts/figures.md` plus
the generator's `graphic` rules): each section by id with its slide range,
its terms and the figures it has, by id. Pasted into the chat that wrote
the lecture, the AI draws three to six figures from the slides: a moving
figure (`scene`) where things travel between places, a flow or cycle for
chains of cause, the other kinds as the generator describes them. Without
the slides it writes none. The reply keeps only figures: new ones join
their section, a redraw of one the lecture has comes back under its own id
and replaces it. The lecture check names anything a moving figure says
that the app cannot show (lib/checks/sceneCheck: a move to a missing place,
a helper no step names, a move with no path).

**Working means.** Three to six figures, each one the slides stress, in
the slides' terms, every step and effect from the slides; nothing drawn
twice; the check finds nothing.

### The lecture check and Fix

> **Map.** Also called: the lecture check, course health, Fix. Code: `src/lib/checks/courseHealth.ts`, `src/components/CourseHealthPanel.tsx`, `src/lib/prompts/buildFixPrompt.ts`, `scripts/audit-course.mjs`. Guarded by: `src/lib/checks/courseHealth.test.ts`, `src/lib/checks/auditScript.test.ts`, `src/lib/checks/rubric.test.ts`.

**Goal.** Show the student what is wrong or missing in a lecture file,
and get it corrected by the AI that wrote it.

**How it works.** `lib/checks/courseHealth.ts` checks structure (ids, answer
keys), answer-shape give-aways, definitions that name their own term, the
same fact asked twice, MCQs that restate a definition, wrong options with
no reason (`rationale-missing`: Fix writes the reason, or replaces an
option that has none), a wrong option's short reason that only says the
notes don't mention it (`rationale-cites-source`: Fix says what is wrong
about the subject), questions that ask two things at once ("What happens,
and how else…?", `two-questions`; "…, and why?" is one: Fix splits it,
2026-10-26; a second part that follows from the first, shown by a right
answer joined with "so", "because", "which" or a colon, and one question
asked of two things to compare, pass: the owner wants integrated
questions, 2026-12-14), questions to write out that are lists (names,
labels or questions, nothing explaining why or how: `written-list`) or crowd a section past two (`written-many`), which
Fix turns into multiple choice, terms never defined, sections that only test recall, figures the AI could not read,
sections with far fewer or far more items for their slides than the
rest of the lecture (`lib/checks/sectionDensity.ts`), and questions that name a term
the lecture only defines in a later section, so Learn asks them before the term is
read (`asks-ahead`, matched by `lib/checks/askedBeforeTaught.ts`, 2026-12-20: the owner's
Respiration example; minor, since only whoever made the file can move them; the same
rule in `scripts/audit-course.mjs`). Fix turns the findings into
a prompt for the same chat, which judges each one against the notes.
The check's button is **Finish this lecture** (2026-12-20, was "Send these
to your AI to fix"): it also offers the key figures while they have not
come back, first when the lecture was made in New lecture with figures and
the second reply was skipped, when the check also lists "key figures to
draw". A lecture made before the second reply existed is never told it
lacks them (its student may no longer have the chat); Finish this lecture
still offers them.

Against the lecture's own plan (`lib/checks/ideaPlan.ts`, a file with
`ideas` only): a key idea asked by fewer than three cards or one kind
(`thin-key-ideas`, Fix writes the missing sides), a hard question that cites
one slide (`hard-one-place`, Fix rebuilds the join or marks it medium), a
card filed before its idea is taught (`asks-ahead`), an idea built on a
later one (`plan-order`), cards naming no idea (`unplanned-cards`), a
scene-setting idea with questions (`scene-asked`), and more key ideas than
about one for every two slides (`too-many-key`). On any file: a card that
names a term only a later section defines (`asks-ahead`, a term named by
over 15% of cards being the lecture's subject). From the owner's standing
corrections (`lib/checks/slideWording.ts`, first only in
`scripts/audit-course.mjs`): "page N" in a lecture made from slides,
"the left/right graph", and a written card pointing at a figure "above";
Fix repairs each.

Before a lecture made here is handed over, `scripts/audit-course.mjs` also
fails it (2026-12-21, his worry that the hard-question rules were in the
prompt and ignored) for a hard question resting on one passage, whether or not
the file has a plan; fewer than one multiple choice in four hard (16 or more
questions); the right answer longest in over a third of the hard ones (over
half when there are fewer than eight); a wrong option with no reason; and,
given five or more of the student's past questions (`--examples`), their forms
used less than half as often. Two things it only lists for a person to read:
a hard question whose second passage looks unused, and a right option that
alone repeats the slides' wording.

Every slide accounted for (`lib/checks/sourceCoverage.ts`, docs/proposals/trust.md):
the file says how many slides there are (`metadata.source_pages`) and which
teach nothing, with why; the sections' ranges, each item's `source_page`
and each figure's `where` say what the rest became. A slide in none of them
is reported (`uncovered-slides`, with the slides to look at), and Fix asks
the AI to write its cards or say why it teaches nothing, which comes back
as `source_pages.not_taught`. Material numbered more than once (parts,
weeks: "Part 2, slide 8") is checked part by part. A part is the label just
before the slide numbers, with the deck's name in front when there is one
("Muscles Part 2" is not "Nervous Part 2"); a label after them, in a slide's
title, names nothing. A label in only a place or two of a file of bare
numbers is a reference to another lecture, not a part. A bare number in a
lecture in parts takes its section's part; if one cannot be placed the check
stays out rather than report its slide as skipped. "Part 1" and "Respiration
Part 1" are one part when only one deck has a Part 1. A number in another unit
than the file counts in ("slide 26" in a file of pages) is taught but never
sets how long a part runs. The file gives one count
for all the parts, so a part runs to the highest number anything names in it,
and a slide after that, at the very end of a part, is not reported (the
slides' own files, docs/proposals/trust.md, would settle it). Until
2026-12-20 every lecture in parts went unchecked. A reason in
`not_taught` longer than the file allows is cut, never the cause of the whole
list being dropped. About this lecture shows
"42 slides, all accounted for" or the slides nothing came from. Each
card's "From your notes" line names its slide ("From your notes, slide
12").

A figure the generator marked as something to know that no question asks
about is reported with the slides' findings (`untested-figures`), unless
the app asks on it itself or a question is set on it (`on_figure`). The app
asks a few questions on a figure itself (lib/figures/questions: a
what-if's consequence, a model's prediction, which phase a moment is in; never a
comparison table's cell, which is memorising a grid, owner 2026-12-12; a table is filled in only on
the rows the generator gave a `why`, the ones the slides stress: placed in Learn, short ones written
elsewhere, each row's `why` shown after, docs/proposals/fill-tables.md), shown on the figure in Learn's
Apply, Review, Practice and the test like any multiple choice, the figure
still before the answer and alive in the asked case after; those do not
stand in for the lecture's own questions on it. A mechanism is drawn
the way a textbook draws it, laid out by the app (lib/figures/molecule2d:
skeletal, rings as polygons, chains zigzag, hidden hydrogens counted, the
molecules facing the atoms they react with, still from step to step), and
asked as arrows to push (a tap takes the nearest atom or bond within a
fingertip, so atoms drawn close on a phone are still each tappable;
lib/figures/mechanism checks what the arrows do,
in any order, and explains a step that breaks chemistry), right only if
every step was right first time; the practice test leaves it out, with the
rebuild and sketch tasks, since it marks at the end. Where a figure's `joins` names a connection the lecture makes,
the app finds its steps through the figures' shared `term`s and asks which
way each goes (lib/figures/chains), never a chain the lecture did not list.
A pathway is asked as a lesion (Cut and send, lib/figures/trace): with
two or more starts, which still get through a cut part; with one start
that branches, which ends are still reached; never on a chain of causes.
A pathway whose link says it `crosses` the midline, as the slide does, is
drawn on both sides, left and right with a midline between (lib/figures/
sides, 2026-12-20, from his favourite proof of concept, the spinal lesion):
each start follows its own side until it crosses, so a cut on one side
loses what has not yet crossed from this side and what has already crossed
from the other, and Brown-Séquard comes out with nobody writing it down.
An arrow can be cut as well as a part (a tract or nerve drawn as a link,
the arcuate fasciculus), named by its label in the result.
Steps in order (a cycle or a straight chain of four or more, one way
through, nothing signed) are asked as a block (Where does it get stuck?,
lib/figures/stall): the app picks the one cause near the middle whose label
names something that can fail, not a condition or a plain "leads to", hides
the causes, the student taps where it stops, and a run lights the steps up
to that one, the rest left dark, with the stuck step's note.
A graph with cases to switch between (countercurrent and concurrent, an
electrode moved) keeps one way of drawing and one scale for all of them, so
switching moves the lines and never the axis; same-unit lines of very
different sizes are drawn as change from the start unless they come
together, where how close they get is the point (lib/figures/processLayout,
2026-12-21: concurrent flow was drawn as blood climbing to 325% under words
saying the two level off). In a pathway, an outside input sits just above
what it acts on, not at the top of the page (lib/lecture/diagram
`settleInputs`). A model that opens with a question of its own holds what
the page says about it, and the lines under its plot, until it is answered
(useHeldNotes); a question on a model hides those lines the same way.
Stepping through a figure taller than the screen, or trying a what-if on
it, the part that changed is brought into view and its note and buttons
stay at the foot of the screen (useDock). Symbols keep their case and their
subscripts (r with a small m, never "R_M").
A figure whose links say what raises or lowers what (an `effect`, or a
block), with at least one that lowers, can be pushed (lib/figures/signs,
figure-foundation §17). In Learn, Push a part sits beside Cut and send:
tap a part, push it up or down, and the change spreads step by step, each
part it reaches marked with which way it goes, every link that turns the
change over drawn in the warning colour and named in its own words (two
turns said to cancel), a loop's return called negative or positive
feedback. Routes that disagree are said to pull a part both ways, never
weighed; an arrow with no sign claims nothing past it; a part the slides
only block is held back more or less, never said to rise. Asked, the push
is the lecture's own what-if on one part, else a loop from its first part,
else a part nothing leads into, raised, and only where a route turns the
change over: the student says which way two or three parts two steps or
more out go (and, for a loop, whether the change comes back to push the
part back or further), then sees it spread; right only if all were. That
what-if is not asked again in words, and the practice test leaves it out.
Exploring, a push on a part that sits on a loop also plays out over time
(lib/figures/loop, LoopTrace; `docs/proposals/figure-gaps.md` §2): a line of
the pushed part leaves where it was and comes back (negative feedback) or
climbs off the chart (positive), from the signs alone, captioned "which way
it goes, not how far or how fast". The loop's arrows then turn blue: tapping
one cuts it, the push plays again without it, the line stays where the push
left it against the faint line with the loop whole, and the words say what
the loop was doing ("So the loop was what pulled it back"). Mend the loop
puts it back. The parts reached are listed in the order the change reaches
them, and a turn shared by several in a row is said once.
A comparison table whose things run in an order the table names (its
`axis`: the vessels from the heart, the planets from the Sun) keeps up to
eight things, not four, and where it has two rows of amounts or more besides
the axis it has an **All together** view (lib/figures/amounts `together`,
AmountViews TogetherView; `docs/proposals/figure-gaps.md` §3): the things
down the side in order, one column of bars per amount on its own scale (a
ten-times scale where it spans a hundredfold, said under it), so reading
down shows how each changes and reading across shows one thing whole;
tapping a name reads every row of the table for it. Only the table's own
numbers are drawn. A list of five or more opens on it; the table is one tap
away, listed rather than squeezed side by side, and the pattern's names sit
slanted under the axis once there are more than five.
Where things travel between places (a scene, lib/figures/scene, planned in
`docs/proposals/figure-scenes.md`; owner chose it 2026-12-17 for movement,
with boxes kept for chains of cause and cycles), places sit on a grid of at
most 6 by 6 and the things in them move one step at a time, several at
once where the slides say they do: Start, Next step, Back, each step's
note, the point at the end. A step's words change the moment it starts, and
Next step tapped while things still move lands them and plays the next
(2026-12-20: taps mid-move were ignored). Each place is sized for
everything that ever rests in it, and each thing keeps its own spot there,
so nothing sits on a name or slides into a gap another left (seeming to
turn into it); a path's name may break onto two lines. A thing is a named chip or a dot with a legend;
each step draws the whole way each thing went (through a named gate where
the move says `via`, never straight across); arrows saying one way are
drawn only where the steps make it true; a path's name never sits on a
line or an outline. A helper the steps name can be blocked while learning
(What if … is blocked?): the run starts again and plays its first step at
once, the steps it holds up are
struck through and say why, and the file's `blocked` words close it. Asked,
the app writes the questions itself: where the focus thing goes next (not
on the first step, never a cue that names the answer), where it goes while
something else moves, and, for a helper the steps name, which steps still
go when it is blocked (a speeder slows its steps to a trickle, a needed one
stops them, and what waited on them waits too, but only what has no other
source: things that cross through the same carrier go together or not at
all, anything else carries on with what arrived, and something is made
from whatever of its sources is there; 2026-12-21, after blocking salivary
amylase slowed all carbohydrate digestion, where the slides say pancreatic
amylase does most of it). The student taps a place
on the figure or ticks steps, then watches it play, each step's verdict
landing as the run reaches it; a wrong place gets why it is not there
(where it goes another time, or what passes through it on this step). The practice test leaves these out, since it marks at
the end.
Pathways drawn as separate figures that share two or more `term`s are
joined into one (lib/figures/pathways), so a cut shared structure stops
every pathway through it and each keeps its own route; that question is
asked after the last of their sections, in every mode but Browse; the
practice test leaves it out, since it marks at the end.

**Working means.** Findings are plain, each says what to do, and none
blocks studying. They are grouped by what they ask (`findingGroup`): to
fix (a question answerable without the material, a problem whose answer
its own worked steps never reach: `problem-answer-mismatch`, which Fix has
worked again from the question alone), to check on the slides,
and smaller notes, folded. A pattern finding (the right answer longest too
often, from 35% of 16+ questions) hands Fix enough of the questions behind
it to undo the pattern. "Too often" is what a guess at the longest option
would score, a tie shared between the options in it (`longestCredit`): a
tie gives away a half, not a whole, and counting it whole flagged lectures
where length gave little away. The finding also has its own small repair, **Even out the
answers** (`lib/prompts/evenOptions.ts`): only new wrong options come back, placed
round the untouched right answer (one that leaves it longest, or tied for
it, is refused), merged as corrections under the same
ids. A class page does the same for all its lectures in one prompt and one
reply (`buildClassEvenOptionsPrompt`); each question carries its passage
from the notes, so the prompt works in any chat, not only the one that made
the lecture. A density finding only points; the student, with the
slides, decides.

## Studying

### Today

> **Map.** Also called: Today, Start. Code: `src/lib/scheduling/today.ts`, `src/lib/scheduling/todaySitting.ts`, `src/lib/scheduling/todaySuggestions.ts`, `src/routes/LibraryRoute.tsx`, `src/store/plan.ts`. Guarded by: `src/lib/scheduling/today.test.ts`, `src/components/session/TodayEnd.test.tsx`, `sim/run.sim.ts`.

**Goal.** The one thing to press each day: the best use of the time the
student has.

**How it works.** Reviews what is starting to fade (most urgent first;
in a lecture with a plan of ideas, due cards on one idea kept 3 apart so one
does not hand the next its answer, and a due card got wrong last time has
one studied card on each idea it builds on just before it, at most 4 a
sitting, 2026-12-20; and, once two linked terms are met, a card to tell
them apart before they are mixed up: "Which is tidal ventilation, not
unidirectional ventilation?" with each term's definition as an option, at
most 2 new a sitting, then back when due like any card. Linked means names
ending in the same word, or related terms whose names look alike;
`lib/sessions/tellApart`, the owner's yes 2026-12-20. A first one waits
until every card of the lecture has been met once, in Today and Review
alike (not settled: the owner is asked, 2026-12-21): before that its
minutes came out of new cards, up to 4 points on the simulated exam, and
the simulator cannot credit what telling terms apart teaches; 2026-12-21,
sim/FINDINGS.md), then carries on with new material in
the order Learn teaches it (a lecture's plan of ideas where it has one; a
held-back card on an idea got right every time, twice or more, waits for
Learn or the quiz unless it is a written answer or a problem: the owner,
2026-12-14, strong on a topic, its unseen cards that add nothing new need
not rush in; docs/proposals/item-order.md), within the day's minutes (default 30,
re-asks of misses and measured card times included). In the last 4 days
before an exam with unseen material, review takes at most 40% of the time.
In the last 3 days, a day of 30 minutes or more is split into 3 sittings
3 hours apart. A few hours after a sitting, coming back gives a short
catch-up on what was missed. With several lectures, one daily time is
shared by how soon each exam is. A class page's Today starts in the lecture
with the nearest exam and carries on through the others. The library's
Today is two to four suggestions, not a sitting (the owner, 2026-11-22:
"there will never be a day when I need to review everything I have";
docs/proposals/ecosystem.md, `lib/scheduling/todaySuggestions`): a practice test for
a class whose exam is within three days, Review with how many questions
are due, Carry on in Learn where it was left, Learn for the first lecture
not started; the nearest exam first, at most two lines a class and four
in all, the first struck hardest. A class whose exams are all behind it
suggests nothing; on an exam's own day it still counts.
It replaced one Start over every lecture and a row per lecture with a
share of the daily time, which shrank as the library grew.
Since option D (designed 2026-12-17, picked and merged 2026-12-20, PR 81; grading report reworks 1 and 3): on a phone
the home page opens on the day's time, set large with "change" under it,
one Start into the first suggestion, the others as quiet links after
"Then", and "Stop whenever. What's left waits for tomorrow." Under it, one
row per exam coming, saying in plain words what the daily time reaches
("At 60 min a day you get through 7 of Midterm 1 Review's 10 parts. The
other 4 lectures won't fit."). Upload, New lecture and Find move to the
foot; the search shows when Find is tapped. On a computer the same day and
exams sit on the left page. The "to review" counts on the library are the
sitting's, the number the class page shows.

In a Today or Learn sitting the header counts within the part you are
in, "Review · 2 of 5" then "Section 1 · 3 of 9" (`lib/sessions/partCount`), which
is what the lecture page promised; the bar under it is the whole sitting.
"1 / 57" across the sitting read as a broken promise (2026-11-27).

**Working means.** A sitting ends close to its planned minutes; nothing
due is starved; new material is reached; the plan follows the exam.

### Learn

> **Map.** Also called: Learn, following along with the slides, Read / Recall / Apply. Code: `src/lib/sessions/learnSteps.ts`, `src/components/session/CardSession.tsx`, `src/store/learn.ts`, `src/store/session.ts`, `src/lib/sessions/buildSessionItems.ts`, `src/routes/SessionRoute.tsx`. Guarded by: `src/lib/sessions/learnSteps.test.ts`, `sim/order-audit.sim.ts`, `scripts/app-check.mjs` (walk: learn).

**Goal.** The first time through a section: teach it in small steps so it
sticks.

Enter checks an answer (or turns a flashcard over), and Enter again moves
on, so a sitting runs on the keyboard alone (the owner, 2026-12-07, which
replaces 2026-11-20's "Enter only checks"). A held key's repeats and a
second press within 350ms of the check are ignored, so a double tap cannot
skip the feedback; a focused button keeps its own Enter; → moves on too. The pause between steps
and sections has ← Last card, to the card that ended the step, beside Next
("Next step", "Next section" or "Start learning") and Stop here (the owner,
2026-11-20; "Last card" because the page's own ← Back leaves the sitting).

Prev (in any sitting) goes back to a card as it was left: the option
picked in the order shown, the words written, the verdict and the why, for
the last 15 or so answered cards (the owner, 2026-11-17). A flip card goes
back to its front, its grade kept.

**How it works.** Steps of at most 12 cards, each Read, Recall, Apply (the
owner, 2026-10-26): read a few definitions (and explanations, examples);
recall them easy to hard, an easy multiple choice first, then the
flashcards, then each term typed from its meaning; then apply them in the
medium and hard multiple choice, then a problem to work out, with a card
to write last (`rankOf`). A
question with no difficulty counts as medium. Where a step has nothing
easy to recall first, its terms are named after its questions, never
straight after reading them (named straight after reading was
"accomplishing no teaching"). A card goes in the step of the last term it
names, and never before the passage it was written from: a question naming
only an earlier term but quoting a later definition's passage waits for
that step (a decay-chain question in step 1 of a real lecture, 2026-10-26).
A step with no question of its own whose terms a later question uses
joins the next step; so does one whose terms no question uses, when the
next step asks something and the two fit in one (2026-11-29: two real
statistics lectures read terms and named them on the spot). A step left
with only reading once spacing has moved its questions on is read with the
next step, or in the second look when its questions all went there; it is
never skipped (2026-12-17: "test statistic" and "p-value" were never shown
in a real statistics lecture). A lecture that writes down its plan of
ideas (each section's `ideas`, each card's `idea`: the latest idea it
relies on) is taught idea by idea instead, in the plan's order: each card
with its idea, small ideas sharing a step, an idea never split, an idea
with only terms read with the step before; the word matching, the
3-cards-a-term budget and the joins above apply only to lectures without a
plan (2026-12-17, docs/proposals/item-order.md: the owner's tidal
ventilation question came a section before its definition). Where every question on a
term only restates its definition, the question still waits five cards
after it, and the typed terms are what comes between; a term named in a
question waits five cards before it is typed, so in a short section it can
be named in the next sitting. Two cards
on one fact are at least 5 cards apart; at most 3 cards on a term at its
first meeting, the rest in a second look at the next sitting (never in the
sitting that taught it). A miss comes back later in its step with the
passage from the notes, before the step's question to write, which stays
last. On a reading card the passage is open, except on a definition with
an example sentence: there it is folded behind "From your notes ▸", since
the card already said the idea twice, and it still opens by itself after
an answer (design audit 3B, live 2026-11-06; not yet checked on a real
lecture's sitting). A term defined the same way in two lectures counts
once. Every section starts with one choice, asked at each section's start
(the owner, 2026-11-22): **Start reading** (as above), the one wide
button, or **Questions first** beside it ("Read it already? Questions
first", 2026-11-27: two equal buttons were a decision before anything was
taught), for a part just read in the notes or heard in class. Questions
first leaves out every card that teaches before asking (definitions,
explanations, worked examples, figures, flashcards shown open): each card
is asked cold, and the why and the passage open after a miss or Not sure.
The card says where the part is in the notes when the file knows. The
step line has the other choice, to change it partway: Questions first
drops the reading still ahead; Read it here first puts the current step's
reading back in front of the card on screen, answers so far kept. A
sitting left partway and opened again within a day carries on the way
the section began; a new start asks again. (Until 2026-11-22 this was
"Skip the reading", one setting for every lecture, and a separate "I've
read it" that only showed on some sections and often changed nothing.)
At the end Learn offers the next section.

A section that says what it builds to opens with it, as a teacher opens a
new part of a lecture, on the same first card as its slide range when it
has one; the lecture's first section opens with what the whole lecture
builds to as well (the owner, 2026-11-03; docs/proposals/narration.md).
It is read once, in the section's first step, in Learn and in Today's new
material, never in a review, Practice or the test, and is the card that
asks read first or questions first. A figure's card says what to look at and whether it is to
know or just to picture it; one with no drawing of the app's says where it
is in the student's own notes. Neither moves a card or changes a schedule:
one more card to read per section cost nothing measurable in the simulator
(sim/FINDINGS.md, 2026-11-05).

An explanation (`explain`: a key idea in 2 to 4 sentences, what it is,
why, how it follows from the one before, as a tutor would say it) is also
the why behind each question that rests on it, wherever the question is
asked (Learn, Today, Review, Practice, the practice test): open under the
answer after a miss, folded as "Why ▸" after a right one, before the
passage from the notes. **Not sure**, beside Check answer and tapped
before it, opens the why and the passage after a right answer too, as a
miss does; **I wasn't sure**, under the verdict, does the same after
checking and logs the answer as unsure (the owner, 2026-11-20) (feedback doubled what was kept of right answers given unsure:
Butler, Karpicke & Roediger 2008). In the practice test a question still
marked "?" when handed in is the unsure one, listed under Right, but
marked ? with its why. Sureness is logged, never scheduled on: both rules
tried cost more than they gave (sim/FINDINGS.md, 2026-11-03). A question rests on the explanation in its section
most of its words are in, or failing that one quoting the same passage;
with none, nothing shows (lib/sessions/learnSteps explanationFor; the owner,
2026-11-03: "use the new like explanation things … to help the user learn
and understand better"). It is read
in the step of the terms it uses, before that step's worked examples and
questions, and a card on it (most of its words in the explanation) never
comes a step before it. One that names no term is read with the first card
it teaches, or first of all. A card whose answer it prints waits at least
five cards, as after a definition. It does not change which terms place the
cards, nor count toward a section's density in the lecture check. Questions
first ("Read it already?") leaves explanations out; Review and Practice never
show them.

A card that practises a worked example (most of its words in the example)
comes after the example, never a step before it. So does a problem: the
worked example teaches the method, the problem has the student use it on a
new case (the example-problem pair, docs/evidence.md). A step works at most
two problems at the first meeting, the one on each of its worked examples
first; the rest open the next sitting, since problems of one kind spread
over sittings and mixed with other kinds teach maths far better than a
block of them (docs/evidence.md). A problem counts as three cards in a step's
size, is not held back by a term's three-card limit, and is never asked
again in the sitting after a miss: its whole solution was just shown. A written answer of several points
is not asked again within the sitting after a miss (Review brings it back a
later day), and a section asks at most two cards to write in a sitting, the
rest in the next. A question that asks for some of the points listed
("Name three…" with five given, "Any three of:") is full marks at that many
(lib/grading/answerPoints `need`), in sessions and the practice test. Every card asked as
"Write the answer" (one point or several) comes after the multiple choice:
in its section's last step, and last in any step it is in, the next
sitting's second look included. A short or long answer of several points
comes last in its section, after its parts; at its first
meeting the section opens with it and its points to read ("This section
builds to this answer"), so it is never asked cold and never read back: in
a section of one step it waits for the next sitting. Questions first
leaves the outline out and asks it cold, with I don't know. A one-point
written card (a calculation) has no outline and follows its worked example. A long answer laid out as
a worked example (tagged or titled as one) is asked as a written question
everywhere a student is asked, and scored; Browse still shows it as the
model answer.

**Working means.** A step only asks about what it showed; no answer is
printed on the card before; no term that spells itself out is asked; no
two-card dead ends.

**Leaving and coming back.** Learn picks up at the card it was left on,
whichever way it is opened again (Back, Learn on the lecture page, a reload
after switching apps), and says so, with Start from the beginning. Today
does the same within the day. Practice modes reshuffle, so they start fresh
unless Continue is pressed (store/resume resumesOnOpen); a reload soon after
leaving resumes any mode (store/resume `RELOAD_KEEPS_MS`). When the card
left on was answered before leaving (so it is no longer in Learn's list),
Learn carries on from the next card after it in the lecture's order, never
the earliest step with a card left (the owner, 2026-12-17: Learn "jumps back
to the earliest section that still has an unstudied item"); and another way
of studying the lecture in between keeps Learn's place under its own
bookmark (`learnAt`).

### Adaptive quiz

> **Map.** Also called: the adaptive quiz, the continuous quiz, zen (its plan). Code: `src/lib/sessions/adaptivePick.ts`, `src/components/session/AdaptiveBar.tsx`, `src/store/adaptiveSitting.ts`, `src/store/session.ts`, `src/lib/sessions/buildSessionItems.ts`, `src/routes/SessionRoute.tsx`. Guarded by: `src/lib/sessions/adaptiveCoverage.test.ts`, `src/lib/sessions/adaptivePick.test.ts`, `scripts/app-check.mjs` (walk: adaptive).

**Goal.** A quiz, never a lesson (the owner, 2026-12-14: "the whole point is
that based on how well u do, it adapts to what u need to focus on more either
what u got wrong, or is weak, or u havent learned yet"; "all of this while
still testing things you supposidly know"). Point it at any lecture or class,
studied or not; it asks straight away and the why comes after each answer
(docs/proposals/zen.md, "2026-12-14: the rebuild").

**How it works.** The lecture and class pages' "Adaptive quiz" row opens a
short setup (`PracticeRoute` with `?for=adaptive`): ticks for kinds and for
lectures and sections, remembered per lecture and class
(`arborous:practice-built:adaptive:…`), then Start. The session holds every
card in scope (`buildSessionItems` 'adaptive', the whole pool) and the engine
(`lib/sessions/adaptivePick` `pickNext`) picks one question after every
answer: a miss back after 4 others, then about 10 later, put right only when
right twice (`MISS_GAP`, `SECOND_GAP`); right but unsure back once (8 on);
a check one question in four (one in six while the last 12 answers are 85%+
right, one in three under 60%, one fewer within a week of an exam), only
where one is worth it: a standing mistake from before, a card put right this sitting
(after a miss or unsure) once, at least 25 questions on (never sooner than
the gap before it; the owner, 2026-12-15: a card missed once then right every
time came back "too soon"), what the memory model
says is fading by the exam, a card right first time once, 25 or more on (a card unsure then right not again; one recheck a sitting since 2026-12-15, the owner: repeats of what he got right were "slowing me down"), every
gap stretched or shrunk by how that section is going this sitting (x0.5 at
none right, about x1.2 at 70%, x2 at all right); at most one recheck a
sitting; new cards drawn more from the sections going worst, and never a card held well and not due (the
owner, 2026-12-15: rechecks "too linear … should probably scale", and no
feeling "stuck in mud"); the rest new cards from anywhere
in scope in the order Learn teaches (`withTeachingOrder`), an idea's
apply-it questions held until something on that idea was asked, and a card
held until the ideas it builds on were met where the lecture has a plan
(and after a miss on such an idea, one question on each of up to two ideas
it builds on comes in the gap before the miss is re-asked, unless that idea
was got right, sure, in the 10 answers before; 2026-12-20); an
idea got right every time (twice or more) draws new cards less (x0.4), one
with a miss more (x1.5) (the owner, 2026-12-14: strong on a topic, its
unseen cards need not rush in); an idea is the lecture's own, or Learn's
step for a lecture without a plan (2026-12-17, docs/proposals/item-order.md); with 6 misses open (4 held back over half the new cards in a cram, 2026-12-15), checks instead of new cards when there are any;
a card missed 3 times in a sitting, or a problem or several-point written
answer, waits for a later day. Never the last two cards again. The bar above
the card: known / to revisit / new over the chosen cards (`coverage`; a
fresh-eyes student found "solid / shaky" unclear, 2026-12-14); Stop here
ends it on "Stopped here" with those numbers and what changed. Marked as
you go, progress shared with Learn and Today. A new card is not drawn from a slide
(`source_page`) asked about in the last 6 questions while another is left:
a dense slide's cards are versions of one another, and back to back they
were the answer just seen (the owner, 2026-12-17; this replaced 12-15's
"a miss brings in one more card from its slide", which did exactly that).
The same question in two chosen lectures (a lecture and its exam-review
file) is one card, and an answer counts for both
(`lib/progress/linkedTerms`, as a term in two lectures already did). A skipped card is not
asked again straight away; an unsure card comes back once, not each time it
is answered unsure; a parked card is not drawn again when new cards run out.
No "Try the missed again" at the end (the quiz brings misses back itself),
and the quiz never saves a bookmark over the lecture's Learn one. A term
defined the same way in two chosen lectures is one card too. A reload, or
opening the same quiz again within 2 hours before Stop here, carries the
sitting on: what was asked, the tally, the misses still to come back and
the start the end compares with (`store/adaptiveSitting`; the owner's
leftover of 2026-12-15). On the setup, and on Practice's, each kind has an
"only" beside it that ticks it alone in one tap.

### Practice

> **Map.** Also called: Practice, the boxes to tick. Code: `src/routes/PracticeRoute.tsx`, `src/lib/sessions/practice.ts`, `src/lib/sessions/practiceChoice.ts`, `src/store/session.ts`, `src/lib/sessions/buildSessionItems.ts`, `src/routes/SessionRoute.tsx`. Guarded by: `src/routes/PracticeRoute.test.tsx`, `src/lib/sessions/practiceChoice.test.ts`.

**Goal.** Study what you choose, the way you choose, outside the plan:
before a quiz, a part that feels shaky, only problems, only flashcards on a
bus. Each answer is marked as it is given (docs/proposals/practice.md).

**How it works.** One page for a lecture and one for a class, each a row
on its page under Today (on the class page it was a link inside a
sentence; the owner, 2026-11-03: "having it hidden is bad").

- **Ready-made** sittings on top, one tap each, with their counts: To
  review (weakest first), Mistakes, Flashcards (Anki's way: every flashcard
  already met that is due or a mistake, weakest first, then up to ten new
  in the lecture's order; `PracticeChoice.newCap`), Problems when
  there are any, and Key ideas when the lecture's plan has them.
- **Key ideas** (the owner, 2026-12-07: a deck of the key items, "front =
  item, back = all its key traits together", made "regardless of ticks"):
  one card for each idea the lecture is about, from the `recap` the
  generator writes for each key idea in the plan (`lib/lecture/keyIdeas`).
  The front is what the course calls it; the student recalls what makes it
  up, writing or in their head, then ticks each point they had, as a written
  answer is marked. Its own kind under Choose it yourself, in Flashcards
  mode and in Review once met; never in Learn, which teaches the pieces
  first, and none in a lecture made before the plan.
- **Choose it yourself**: ticks for the kinds (multiple choice, flashcards,
  written answers, terms, problems; written answers apart from flashcards
  and unticked by default), ticks for which cards (to review, mistakes,
  new, already strong: any of them), ticks for the sections, and for a
  class each lecture with its sections, behind one line ("3 of 12
  sections"). Studies, when there are any: every card, every study's, or
  one study's. Each tick shows how many cards it holds.
- **Order**, one of: Mixed (shuffled, cards on one fact kept apart),
  In order (as taught: the order Learn teaches in, the same for every
  mode, not the order of the file; a class's lectures one after another, each end
  offering the next), Weakest first. A class mixes its lectures by default
  in the last week before one of its exams and says why ("Mixed because
  Midterm 2 is in 3 days"); a pick holds in the situation it was made in.
- **Start** is pinned to the bottom with the number of cards the ticks
  give, so every tick shows its effect.

Under a lecture's and a section's Practice row are one-tap links per kind
(Multiple choice, On a diagram, Flashcards, Written answers, Terms,
Problems: every card of that kind, in order; a task done on a figure, drawn,
placed, filled, ordered, traced or blocked, is On a diagram, never Multiple choice,
so Multiple choice and its header hold choices only) and the practice test. A sitting carries its
choice in its link (`?p=`), so Continue and a reload keep it. Choices are
remembered per lecture and per class (`lib/sessions/practiceChoice`, the
`practice` session mode).
Mistakes holds a card from its miss until it is got right on a later day
(`isMistake`): a right answer minutes after the miss used to clear it, and
in the simulator such a retry kept nothing for a later day (sim/FINDINGS.md,
2026-10-12). A miss is not asked again within a Practice sitting for the
same reason; Review brings it back a few hours on.

**Working means.** A study is found by the generator's `study:` tag or, in
older lectures, a citation in the card's question or answer (never the
slide excerpt, where image credits live). Progress stays on the lecture's
own cards: in a mixed sitting every card carries its lecture, and its
answer, time, set-aside, mix-up and bookmark go to that lecture; the end
shows each lecture's tree and score. A sitting cut short has reached every
lecture. The count on Start is the sitting Start opens.

### Practice test

> **Map.** Also called: the practice test, the test. Code: `src/routes/TestRoute.tsx`, `src/routes/test`, `src/lib/sessions/practiceTest.ts`. Guarded by: `src/routes/TestRoute.test.tsx`, `src/lib/sessions/practiceTest.test.ts`, `scripts/app-check.mjs` (walk: test, taken to the end).

**Goal.** Rehearse the exam: find out whether you are ready, the way the
exam will ask, with nothing marked until it ends. Studying with each answer
marked as you give it is Practice's job (docs/proposals/practice.md: one
use each; the owner, 2026-11-03: "a practice test that doesn't show u
answers right after and maybe it has u timed or smth but u can still
customize what shows on it").

**How it works.** Only medium and hard MCQs (a question with no
difficulty counts as medium); problems and written questions too only when
ticked under On it, which lists the kinds the lecture or class has
(Multiple choice ticked alone by default; the owner, 2026-10-26: "BY
DEFAULT ONLY MULTIPLE CHOICE"). A problem of any difficulty: an easy one
is still worked, never recognised. A problem whose answer the app checks
is typed, its unit beside the box (it asks for a number it can read before
moving on); one checked against its steps is asked as a written question,
its steps the points to tick. No steps as hints in a test. From: the
sections of a lecture, or the lectures of a class, ticked (folded, all by
default); also a lecture's or a class's studies, everything an exam
covers, or a whole class, from the links that open it. 20, 40 or all. Over
several lectures, 20 or 40 are shared by each lecture's size, or equally if
the student picks Each the same. Timer: None (the default) or Timed, with
the minutes suggested from what is on it (1¼ a multiple choice, 3 a
problem, 5 a written answer, rounded to 5) and changeable. The time left
shows beside the count, red in the last minute; at zero the test ends and
is marked, as an exam is collected. A timed test left and reopened keeps
its time running, and is marked on return if it ran out.
Like a paper test (the owner, 2026-11-03: "mark questions to go back to and
let u swap between questions … with pages u can flip between irl"): the
question count ("Question 5 of 20 ▸") opens every question by number,
answered in ink, the rest faint, and any can be turned to; Mark to come
back to puts a "?" beside one, kept if the test is left. Ending with any
blank or marked shows them first (Before you hand it in: "2 not answered ·
1 marked"), to go back to one or end; time running out hands it in as it
is.
Answers are given at the end, always: nothing is marked while it is taken,
and an answer can be changed (feedback held to the end of a test teaches
as well as or better than feedback after each answer, and any feedback
beats none: docs/evidence.md). Help says where marking as you go is:
"Want each answer marked as you give it? That is Practice." (the test's
setup does not). The end gives
the score, each section weakest first, and every miss with its reasons and
the passage; a written answer is ticked point by point there first, and a
missed one shows each point ✓ or ✗; a missed problem names the mistake
behind the answer when the lecture knows it. A written question left blank
with nothing ticked is not recorded, like a blank MCQ. Retake the missed
ones (untimed).
A new test asks first what was last got wrong (a miss or I don't know, in
a test or anywhere: "Remember, ADAPTIVE", the owner, 2026-10-26), then the
questions never answered in a test, then those answered in one longest ago (`ItemResult.testedAt`, kept across devices by
sync; random within each group, and mixed in the test), so tests taken one
after another work through the pool: two random tests of 20 from 60 shared
a third of their questions (the owner, 2026-10-26). The setup says how many
are new to a test.
A test in progress, and its results, survive leaving and a reload (a phone
reloads the app after switching away) until the student starts a new one.
Answers count as practice once, when the test is marked, so Today knows
what the test found.

### Select all that apply

> **Map.** Also called: select all, multi. Code: `src/components/items/MultiCard.tsx`. Guarded by: `src/components/items/MultiCard.test.tsx`.

**Goal.** Make each statement about an idea a judgement of its own, true
or false, so a half-known idea shows: a student cannot strike out three
options and take the fourth (the owner, 2026-11-04: "multi select
questions"; docs/proposals/multi-select.md). Multiple true-false questions
show incomplete understanding and held misconceptions that single-answer
questions miss (Couch, Wood & Knight 2015).

**How it works.** A `multi` item: a question and four to six statements,
any number of them true (`correct`), each with its reason
(`option_rationale`). It says "Select all that apply" and never how many.
Tick the true ones, then Check answer; Not sure and I don't know work as
in multiple choice. Got it only when every true statement is ticked and no
false one is (all or nothing, as a written answer needs every point); each
statement is then marked (ticked and true, ticked but false with why,
"Also true" for one missed), with a count ("3 of 4 statements right"),
or, where the question is asked in the negative (NOT or EXCEPT in
capitals; the owner, 2026-11-17), "right to tick" and "Also one to tick"
in place of true;
the explanation, Why and the passage. In Learn it is with the Apply
questions; in Practice and the practice test it counts as Multiple choice
(the test marks it at the end, the "?" as Not sure). Making a lecture,
"Select all that apply" is its own kind to tick, ticked by default. The
lecture check flags one with no true statement, one naming an option that
is not there, one with every statement true, one without a reason for each
statement, and a lecture whose multis always have the same number true; the
question-quality checks (restated from the notes, cued by "the notes",
sections of recall only) count them as they count multiple choice.

### Flip cards

> **Map.** Also called: flashcards, the deck, Got it / Missed it. Code: `src/components/items/FlashcardCard.tsx`, `src/components/session/cardModes.ts`, `src/store/session.ts`, `src/lib/sessions/buildSessionItems.ts`, `src/routes/SessionRoute.tsx`. Guarded by: `src/components/items/FlashcardCard.test.tsx`, `scripts/app-check.mjs` (walks: flashcards, deck).

**Goal.** A flashcard you check yourself, graded as honestly as the student
can: knowing it cold, only just, or not at all are three different things
to schedule (the owner, 2026-10-29: Anki's "say how sure you were about ur
answer").

**How it works.** The question, Flip (or Space), the answer under the
question, then Got it · Hard · Missed it (G, H, M), Got it and Missed it
where they always were. Hard is right but shaky: it grows the card's
memory half as much as Got it, and a first Hard holds a day where a first
Got it holds two (`lib/scheduling/memory` Grade). Under each button, when the card
would come back ("in 14 hours", "in 4 days", worked out from the same
rule that schedules it, an exam near included; in Learn a miss says
"again this sitting"). No Easy: the simulator found it gave a student who
grades well nothing and cost one who grades kindly, while Hard won back
most of what a near miss called Got it costs (sim/FINDINGS.md,
2026-11-03). A Hard is logged with the answer, to check on real answers.
I don't know shows the answer and counts as a miss.

In **Flashcards mode** the sitting is a deck (the owner approved it on a
try page, 2026-12-06, after the first version mixed right and wrong in one
pile). Got it takes the card out: it flies into "Done n" at the top, and
its note says when Review brings it back. Hard and Missed it send it to the
back of the deck, and it comes round again this sitting until Got it, with
no limit, as a real deck does; their notes say "again this round". Each
note speaks of one clock only. The cards still to go show as one or two
edges under the top card, drawn as shadows so they are always its size.
The pressed key fills with its colour for a moment, in every mode; only
Flashcards mode moves the card, since elsewhere a flashcard sits between
other kinds of question and there is no deck. A second right answer
minutes later adds next to nothing to the memory model, so the repeats do
not over-schedule. Checked by store/session.test.ts (the deck test).
Every Flashcards button opens this deck: the lecture page's and a section's
Flashcards row (every flashcard, in order) and the Practice page's
Flashcards row or a choice of only flashcards (that choice's cards, in its
order), since `choiceLink` sends a flashcards-only choice to it. Until
2026-12-20 they opened a plain Practice sitting and the deck was reached
only by its address (the grading walk found it; app-check now opens every
way to study by tapping, and fails if a button lands elsewhere). In a deck
whose sections are mixed, the jump to a section is hidden.

**Working means.** In Learn, Today, Review and Practice alike; a card with
numbered points is a written answer, not a flip card; the three labels
differ on a card's first answer.

### Written answers

> **Map.** Also called: written answers, write the answer, short answer. Code: `src/components/items/RecallCard.tsx`, `src/lib/grading`. Guarded by: `src/components/items/RecallCard.test.tsx`.

**Goal.** Practise the questions an exam asks you to write (short and long
answers, a worked calculation) by writing them, not by flipping a card.

**How it works.** A flashcard whose back is numbered points, "(1) … (2) …",
or that is tagged `short-answer`, `long-answer` or `assignment-style`, is
asked as a written answer wherever it comes up (Learn, Today, Practice).
Write the answer in the box, or answer in your head, then Show the answer:
what you wrote stays above the model answer, and you tick each of its
points you made. Every point ticked counts as got it; fewer counts as a
miss and comes back sooner. A card with one point asks Got it or Missed it.
Numbers tick points, Enter is Done (lib/grading/answerPoints, FlashcardCard).

**Working means.** A point is never split mid-sentence; a number inside a
point ("2) hours") does not start a new one; an ordinary flashcard stays a
flip card.

### Worked problems

> **Map.** Also called: problems, calculations. Code: `src/components/items/ProblemCard.tsx`. Guarded by: `src/components/items/ProblemCard.test.tsx`.

**Goal.** Practise what an exam has the student work out (a calculation,
code to trace or write, a reaction to predict, a proof) by working it, in a
class built on methods rather than facts (the owner, 2026-10-29: a computer
science student found the app "mainly good for multiple choice", not for
"software development classes or math centered classes").

**How it works.** A `problem` item (schema `ProblemItemSchema`, card
`ProblemCard`): the question as an exam sets it, the code it asks about in
a fixed-width block, and the worked steps. Made by default wherever the
material teaches a method to carry out, at least one per worked example on
a new case; a lecture with no method gets none. The student works it on
paper or in their head, then:

- **A number** (its unit beside the box) is checked as typed: "1.2e-3",
  "1.2 × 10⁻³", "3/4", "2π", "x = 4", a unit after it or not. Right within
  1% (a problem can set its own tolerance) or as the answer rounded to the
  places typed, from two significant figures ("1.7" for 1.738, never "2")
  (`lib/grading/problemAnswer`).
- **A short exact answer** (what code prints, a name, "O(n log n)") is
  matched without case, spaces, quotes or a closing full stop, against its
  other accepted forms too.
- **Anything else** (an expression, a structure, a proof, code to write):
  Show the solution, then tick each step the working got right; every
  step is got it, as a written answer's points.

Stuck, "Show the first step" gives the worked steps one at a time, never
the last; right with a step shown counts as not yet, so it comes back
sooner, to do alone. A wrong answer that a known mistake leads to says
which ("Where that answer comes from: the time was not squared"). After
every answer: the verdict, the whole solution, the method in a sentence,
the passage (open after a miss), and for a checked answer "I was right,
count it", as a typed term has. I don't know shows the solution as a miss.
Code in any card's text is set as code: `inline` in backticks and lines of
code between ``` lines, exactly as written (`RichText`); never read as
markup.

**Working means.** A right answer typed any reasonable way is right; a
wrong one is never counted right by rounding; nothing typed that the
checker cannot read counts at all ("Type the answer as a number"). Each
problem's answer is one its own steps reach, or the lecture check says
so. A lecture with code in its strings reads, pasted or uploaded.

### The memory model and review

> **Map.** Also called: memory, Review (also a way to study, built by the shared session code below), what is fading. Code: `src/lib/scheduling/memory.ts`, `src/lib/progress/due.ts`, `sim/engine.ts`, `src/store/session.ts`, `src/lib/sessions/buildSessionItems.ts`, `src/routes/SessionRoute.tsx`, `src/store/progress.ts`. Guarded by: `src/lib/scheduling/memory.test.ts`, `sim/run.sim.ts` against `sim/baseline.json`.

**Goal.** Bring each card back when it is about to be forgotten.

**How it works.** Each card's memory is R = exp(−t/S); it is due below
0.75. A right answer grows S more the more had faded; a flip card's Hard
grows it half as much (Flip cards). A miss halves the card's strength (a
floor of 1 day; `LAPSE_KEEPS`), and the catch-up rule brings it back after
about 3 hours (`CATCH_UP_HOURS`); put right on a retry in the same sitting
and graded Hard, after 1.5 hours, so Hard comes back sooner than Got it
(the owner, 2026-12-16). The forgetting rate is fitted to the student's own
answers as they build up, starting from the default (`lib/scheduling/personalScale.ts`),
and card times are measured on the device.

**Waiting on the owner's study log (back burner):** calibrating the model
and forecast, re-checking the 3-cards rule, weighting by importance, and
measuring where repetition comes from.

### Exams and classes

> **Map.** Also called: exams, the class page, plan to the exam. Code: `src/routes/ClassRoute.tsx`, `src/routes/ExamRoute.tsx`, `src/lib/scheduling/examPlan.ts`, `src/lib/progress/classExams.ts`, `src/store/plan.ts`. Guarded by: `src/routes/ExamRoute.test.tsx`, `src/lib/scheduling/examPlan.test.ts`.

**Goal.** Plan for the exam the student actually has.

**How it works.** A class is the class code its lectures share. A class can
have several exams, each covering some lectures and sections; they are
stored on the lectures, so they sync, back up and share with them. Each
lecture follows the nearest upcoming exam that covers it, and the next one
after that has passed.

**An exam's page** (`/class/:code/exam/:id`, `lib/scheduling/examPlan`,
2026-12-17): one sentence first that answers "is my time enough" (what
share of the exam the daily time covers, and what all of it takes a day:
every section met once, plus the reviews the app's own memory rules will
ask for before the day, rounded and said as "about"), a Start into today's
sitting for the class (the class page's own), the daily time to change, each lecture
with how much is studied and whether the time reaches it, a dashed line
where it runs out, and the practice test for that exam. What the time
reaches is what is studied first (kept up), then the rest in class order:
a part learned and reviewed beat the whole seen once in the simulator.
With one daily time shared between exams, each day to the exam is shared
afresh, so a final behind a midterm gets more once the midterm is sat.

**Working means.** The figure lands within about a fifth of what the
simulated student needed (checked on one real lecture, 2026-12-17; more
to do); a student can tell in one look what won't fit and change their
time from the same page.

### Arranging the library

> **Map.** Also called: Arrange, the library order. Code: `src/components/ArrangeTree.tsx`, `src/components/ArrangeSheet.tsx`, `src/lib/library/arrange.ts`, `src/store/library.ts`. Guarded by: `src/lib/library/arrange.test.ts`, `src/routes/LibraryRoute.test.tsx`.

**Goal.** The library and every class are in the student's order, with the
names they want, so what Today starts with and how lectures are numbered
match how the class was taught (the owner, 2026-11-29: "edit the order of
lectures and edit the order of courses and various QOL things like this").

**How it works.** Holding a lecture or class on the library (a lecture on a
class page), or a right click, turns the list into rows (the owner,
2026-12-06: the Arrange button should be "more integrated and hidden away
but still intuitive to find", not in a menu; a line under the list says so
until it has been used once; Arrange shows for a keyboard on focus). Then,
after trying both on a PC: "arrange button to access rearranging on pc and
press and hold then drag on mobile". So a computer has the Arrange button,
and a mouse never holds; on a phone a held lecture or class opens the
arranging list already under the finger, and the same press drags it
(lib/ui/followPointer keeps following it as the list changes under it).
The arranging list (components/ArrangeTree) is one list in which each
class heads its lectures: a lecture's dots drag it anywhere, under another
class too, which moves it there; a class's dots move it with its lectures;
tapping a name opens rename, move and put away. It replaced two kinds of
row each with its own grip and EDIT, which the owner found "broken and
weird". The lecture order is
the courses record's own order (store/courses `reorder`), so every list
that walks it follows: library, class page, Today, practice, exams, numbers.
The class order and what is put away live in store/library, synced as one
piece with the lecture order (newest wins, lib/data/syncMerge `layout`).
Edit renames a lecture or class (a class code another class has merges
them), moves a lecture to another or a new class, puts a class or lecture
away (out of Today, reminders and the list, under Put away at the foot of
the library), or removes a lecture. When every lecture of a class has a
distinct number in its name, "Put in order: 10, 13, …" sorts them in one
tap. Every change has Undo in its toast. Ids never change, so progress,
bookmarks and links stay with each lecture.

A class folded on the library stays folded in the arranging list, its
arrow there showing its lectures; a lecture dropped on a folded class joins
its end. A hold that opens the list and lets go without moving moves
nothing. On a phone Done sits at the foot in thumb reach (the owner,
2026-12-06: holding spilled every class open, and Done at the top was hard
to find). Upload on the library takes several files at once (the owner,
2026-12-11), one message for what arrived and one per file that did not.

**Check.** lib/library/arrange.test.ts; drag on a phone at 390px, then
reload: the order holds and Today starts at the first lecture. Hold a
folded class and let go: same order, classes still folded.

### Set aside

> **Map.** Also called: set aside, Not needed. Code: `src/routes/SetAsideRoute.tsx`, `src/store/courses.ts` (setAside). Guarded by: `src/routes/SetAsideRoute.test.tsx`.

**Goal.** Let the student take a card out of study without deleting it.

**How it works.** "Not needed?" under any card: not on my exam, or wrong or
badly written. The Set aside page lists them with Put back; Fix sends the
wrong ones to the AI to rewrite. A missed card set aside leaves the sitting with
its copies still to come, and is not in the step's "Not yet", "Try the
ones you missed" or anything else that brings misses back (the owner,
2026-11-17); Undo puts it back in them. On a question the app asks on a
figure (a sketch, a cut, a which-phase, a join between figures), it sets that
one question aside (schema: asks_aside, kept on the figure the question is
named after), and the figure and its other questions stay: not needing one
question says nothing about the figure (the owner, 2026-12-11: "there is no
way to say not needed to any of the diagrams question's"; before, the button
showed and did nothing). The Set aside page lists it under its figure with
Put back; set aside as wrong, it stays out of Fix, which rewrites the
lecture, not the app's questions.

## Seeing progress and the material

> **Map.** Also called: the tree, the lecture page, Progress, Browse, Glossary. Code: `src/lib/tree/growTree.ts`, `src/components/CourseTree.tsx`, `src/routes/CourseRoute.tsx`, `src/routes/ProgressRoute.tsx`, `src/routes/GlossaryRoute.tsx`, `src/store/fallen.ts`, `src/components/session/BrowseSession.tsx` (Browse, a way to read the lecture). Guarded by: `src/lib/tree/growTree.test.ts`, `src/components/CourseTree.test.tsx`, `src/routes/CourseRoute.test.tsx`.

- **The tree** shows a lecture's state at a glance: a section never opened
  is a bare branch, what is learned is in leaf, what has faded falls. The
  same lecture always grows the same tree (`lib/tree/growTree.ts` holds the
  drawing rules). Its look is the one the owner chose (2026-11-07, look C
  of docs/proposals/tree.md): larger leaves and fewer, each with a vein;
  limbs at uneven angles, the low ones opening out; one ground line, and
  the fallen leaves lying flat along it under their branch. A leaf falls
  only for a card once got right that has
  faded to where Review asks it again (`heldShare`): a card missed and not
  yet got right was never learned, and thins the branch through accuracy
  instead, so a section studied today keeps its leaves (the owner,
  2026-11-03, watched one drop them hours after studying it). The leaves
  lost since the student last looked fall when the lecture opens, with a
  small shake of the tree, on a phone and a computer alike; the first
  opening of a lecture in a visit draws the tree on first, outward from the
  foot of its trunk (the owner, 2026-11-22 and 2026-11-25). Pointing at or
  sweeping over a branch only names it; it drops nothing. A leaf falls
  once (`store/fallen`). In a sitting the tree grows a leaf only when its
  measure counts a part learned, and never drops one on a miss
  (`CourseTree` growOnly; the owner, 2026-11-24). A branch fills a leaf at
  a time, not a clump: past its first clump each right answer that adds to
  what is learned grows a few leaves (a 20-card section, five to seven)
  rather than a dozen every other answer (2026-12-20; the owner, 2026-12-06,
  "would make the app feel more alive"). On the lecture page it is large, with a line of words
  that agrees with it ("11 sections · 6 fading · 4 not started", read from
  the same `sectionMemory`). Of three versions the owner chose the drawing
  alone, as large as the first screen holds it (2026-11-06; design audit
  §4). Any touch on it raises a number on every branch, on a ring round
  the crown, each riding its branch as it swings; the branch under the
  finger is picked out and named under the tree with "Open"; a tap on a
  number opens its section, and so does a tap on the branch already picked
  (a mouse picks by pointing, so one click; a finger, the second tap; the
  owner, 2026-11-27); a tap on bare paper or another branch only picks.
  A branch in leaf is picked by its leaves as well as its wood (a sweep
    across a clump skipped it, 2026-11-27). (The enlarged tree in a sheet of
  its own was removed 2026-11-25, Testing 11: it did nothing the page could
  not, and a stray tap opened it; its info card's words are in Help, The
  tree.) An up-and-down drag still scrolls the page. Every number is in the same ink
  but the picked one, in the accent and larger; a branch's state is never a
  colour on its number (the owner could not tell a fading branch's blue
  from the one touched, Testing 1 and 3). Hidden numbers draw nothing, in
  either theme (Testing 8). In the first run a touch fades the other
  branches on every page, as here; the tree rests in full ink while a
  question is open and while its leaves grow (2026-11-26), and it stands
  at a fixed place as the words under it change. Every leaf on a
  branch grows from its twig's wood (`growTree` nearestOnWood; Testing 2),
  and every leaf, standing, falling or fallen, is drawn the same: outline,
  vein, and filled with the paper, its colour and grain at the page's
  scale (`lib/tree/usePaperFill`; the owner, 2026-11-26). The words under the
  tree are plain: blue is only for what can be tapped. Mouse: hover;
  keyboard: focus, Tab through the numbers, Enter (docs/proposals/tree.md
  §2; live 2026-11-07, look C the same day). Picking a branch sets the rest
  in a flat lighter ink, never per-stroke see-through (overlaps darkened
  into dots and scribble), and draws the picked branch and its leaves in
  front of everything, since every leaf is painted over every branch and
  the pale leaves otherwise hid the branch you were touching. The large
  tree starts at its crown.
- **The lecture page** opens on the tree, the title (with how much is
  studied under it: "41% studied", "Not started", "All studied", in the
  class page's words) and Today's Start: the
  file's own details (description, code, subject, exam, contents, tags)
  fold behind "About this lecture ▸" (design audit 3C). What the whole
  lecture builds to is the first thing inside the fold. Today is the
  page's one block (phone round, 2026-11-27, docs/proposals/phone-round.md):
  what the sitting holds in words ("5 questions to review, then 24 new
  cards, from section 1, …"), a time choice (the planned time and 10, 15,
  30 min) that sizes this sitting only (`?min=`, store/session
  pendingMinutes; not the plan, and not a resumed sitting or Keep going),
  and one wide Start that says the time. Learn, Adaptive quiz and Practice
  follow as rows you tap, each with its use and a › (the owner chose these rows over one quiet line of links, 2026-11-27); on a phone the View
  and Lecture tools and the lecture check fold under one "More" line, which
  says when the check found something to fix. Sections say "5 of 10
  studied" and then "% right", not "100% · 5 studied".
- **Progress** opens with what needs the student in words ("4 sections
  fading, 5 questions to review; 5 not started"), then each section
  studied as a row you tap, weakest first ("87% still held", Review n, or
  Nothing due), then the sections not started, each one tap into Learn; on a
  phone Review (or Practise the weakest when nothing is fading) is pinned
  at the foot. Closest to gone first; how well it was answered (accuracy and the least
  accurate sections and tags) folds below it (design audit 3D, live
  2026-11-06). It also shows the mix-ups on record: answers that named another term of the lecture
  (`lib/sessions/mixUps.ts`), typed or picked from the options. Each brings that term
  straight after the card in Review until the card is right on a later day.
- **Related terms** under a definition, and under a typed term once it is
  answered, are the neighbours the lecture sets beside it: only those the
  lecture defines are shown ("Compare with"), and a tap opens that term's
  meaning under this one, to read the two side by side. They used to be
  buttons that did nothing (the owner, 2026-10-26). The Glossary's "See
  also" jumps to the entry.
- **Browse** is the whole lecture to read and edit; **Glossary** every term
  A to Z; **Plates** the diagrams.

### Your page (Account) and its days of study

> **Map.** Also called: your page, the account page, days of study. Code: `src/routes/AccountRoute.tsx`, `src/components/StudyHeatmap.tsx`. Guarded by: `src/routes/AccountRoute.test.tsx`, `src/components/StudyHeatmap.test.tsx`.

**Goal.** The student's own place (docs/proposals/account.md): their study
habits to see and to show (the owner, 2026-11-11: "for users to see their
study habits or to flex"), and their account and things, without guilt
(CLAUDE.md, Today). Named for them ("probably the users name … if not then
just account"). Friends are a plan of their own, later.

**How it works.** `#/account` (`routes/AccountRoute`), reached from the
foot of every page, where the link carries the student's name or
"Account", beside Settings. The name shows once, as the title; changing
it, Sync, Reminders and Back up are in Settings (Testing 5). Days of
study: a column a week, Sunday at the top, half a year on a phone, up to a
year from 640px, from the first week studied; each day a drawn leaf,
larger and deeper green for more time, a day without a small bud, never a
colour for "missed"; today edged in the accent (`components/StudyHeatmap`,
`lib/progress/dayLeaf`, `lib/progress/heatmap`). A line counted from the first day studied;
a tap shows a day's minutes and lectures. The figures: time studied, days
studied, longest and current streak (from yesterday until today is
studied; the current one shows only while it runs, since "0 days" reads as
a broken streak). Time by class, most first, then Other, then Removed lectures. A
removed lecture keeps its days, class code and title (studyLog `retire`,
kept by sync), so its time stays under its class. Under each class, how
much of it is learned and still fresh, read from the trees' own leaves
(`lib/progress/record`, weighted by cards; cards never studied count as
not), said as that and not as a chance of recall, and its next exam that
the exam page has a plan for, the exam's words tapping through to it (the
class page when there is none) (2026-12-20,
docs/proposals/account.md item 2). Your trees: every lecture's tree side by
side, put-away ones too, its name and the same figure under it, so trees can be ranked at a glance, tapping through to the lecture
(item 3).
Milestones, newest first: the first day of study and each hours mark
(1, 10, 25, 50, 100, 250, 500, 1000), dated by the day it was crossed
(the first hour left out when it fell on the first day),
then, under Every card met and undated, each lecture with every card met
(item 4). A record, never a badge or
a nudge. No streak nudges, no forecast ahead.

**Working means.** "2 of the last 3 days" for a student who began three
days ago; a finished class removed from the library still counts.

### Settings

> **Map.** Also called: Settings. Code: `src/routes/SettingsRoute.tsx`. Guarded by: `src/routes/SettingsRoute.test.tsx`.

**What it is for.** One place for everything a student sets once (the
owner, 2026-11-25: "we need a settings area for all this kind of shit to
live … light mode … their username … notifications, help, changing your
email … your password"); docs/proposals/settings.md.

**How it works.** `#/settings` (`routes/SettingsRoute`), from the foot of
every page, which holds only the student's page and Settings. Ruled
sections: You (name, saved on leaving the field), Appearance (Light, Dark,
Match this device), Reminders, Account (signed out: sign in or make an
account; signed in: the email, when it last synced, Sync now, Sign out,
Change email and Change password opened in place; a new email is confirmed
by a link Supabase sends), Your lectures (Back up, Restore), Help (Help,
What's new: `#/help?s=new` opens that section). `#/sync` opens Settings.

**Working means.** The theme, the name and the account are found without
being told where; nothing set once sits on a page that shows something else.

### Reminders

> **Map.** Also called: reminders, notifications. Code: `src/lib/scheduling/reminderPlan.ts`, `src/lib/data/push.ts`, `src/components/RemindersField.tsx`, `supabase/functions/arborous-push`, `src/store/reminders.ts`. Guarded by: `src/lib/scheduling/reminderPlan.test.ts`.

**Goal.** Bring the student back when it is true that something is there
(the owner, 2026-11-25: notifications "for various things", asked about
"near the end of onboarding", adjustable "in the settings"; "the most
obvious kind which is like a daily study reminder"). Never a streak or
guilt (CLAUDE.md, Today). Plan: docs/proposals/notifications.md.

**How it works.** Web push through Supabase. The device plans the next
week (`lib/scheduling/reminderPlan`) and saves it in place of the last plan after
each sync, when the app opens and when it is put away (`lib/data/push`,
`lib/data/autoSync`); the `arborous-push` function sends what is due each
minute, at most two a day, and drops anything over six hours late. Kinds,
each a tick on the student's page (`components/RemindersField`, settings
per device in `store/reminders`): each day at the chosen time when there
is something to study, saying what ("12 to review in PSYC 351. About 30
minutes."), skipped once the day's time is studied; a second look three
hours after the latest sitting's misses, never 10 pm to 8 am; three days
and one day before an exam, which takes that day's slot with the day's
line under it. A tap opens the library, the lecture or the class. Where
push can't work, one line says why (sign in; add to the Home Screen on an
iPhone; blocked in settings). The first run asks after the account page,
only when signed in on a device that can take a push, with the daily time
to tap (8 am, noon, 6 pm, 9 pm; 6 pm chosen). Once four days of the last
30 have been studied, the page offers "You usually start around 9 pm. Use
that" (`lib/scheduling/usualTime`: the middle of each day's first answer, to the
quarter hour; the owner, 2026-11-25: "why not help the user choose?").

**Working means.** A student who studied their time in the morning hears
nothing that evening; one with an exam in three days hears about the exam,
once, with what is left.

## Layout and devices

**Goal.** Use the device's shape (the owner, on the pass that made a phone
and a desktop view: "so that it takes advantage of the formfactor of the
device it is being used on"). A phone is held upright in one hand, on a
bus: one column, the main action in thumb reach. A desktop, or an iPad on
its side, sits on a desk with room to look around: the page spreads out.

**How it works.**
- Phone first, designed at 390px. Width alone picks the layout: from
  1024px (`lib/ui/useMediaQuery` WIDE, Tailwind `lg:`) the desktop one. An
  iPad on its side (1024 to 1366 wide) gets the desktop layout, upright
  the phone one (checked at the iPad Mini, 7th generation and Pro 11
  sizes, 2026-11-10).
- On a phone: the lecture page pins Start to the foot of the screen while
  Today's own Start is out of view, and messages rise above it (2026-09-27,
  `CourseRoute` PinnedBar); tap targets are 44px on touch (`tap-safe`);
  fields are held at 16px on touch so the iPhone does not zoom into them;
  Browse's sections scroll in a strip at the top.
- On a desktop: the lecture page is two columns, the tree and sections on
  the left, the title and ways to work on the right (2026-09-26); a
  sitting has a margin each side from 1280px (P4, 2026-11-25): the tree
  large on the left with where you are, the sitting's parts and the score
  (`SessionRail`: the part you are in and its step, the next three parts
  by name, the rest as a count; it used to list every step of every
  section, twenty-five rows cut off mid-name, 2026-12-06), the lecture's
  glossary on the right, the card
  between. Below 1280px the glossary has no margin: "Glossary" at the top
  of the left margin swaps it for the terms, "← This sitting" swaps back.
  Not in a sitting that mixes lectures. It is shut while a question is on
  screen and not yet answered, as the term asked would be in it; it says
  so and why. Otherwise it is the student's to open ("Open the glossary"),
  on reading cards too, with the card's own terms at the top, and stays open
  once opened until Close; it never opens itself, beside a missed answer or
  the opening of a lecture ("its overwhelming … you are allowed to open
  it", the owner, 2026-12-06). The keys are one quiet line under
  the card on a screen with a keyboard, only the ones that work on this
  card now ("1-4 choose, Enter check" before an answer, "next" after);
  "?" lists them all, Escape closes that before it leaves. On a phone a
  sitting is the whole screen: no running head, clear of the status bar.
  Browse lists its sections at the side, the glossary has a letter rail.
  The quieter pages differ by format (P4-1, 2026-11-25): the glossary's
  letters run down the phone's right edge (a thumb can slide along them) and
  on a computer sit at the side with the picked or hovered term's full
  meaning beside the list ("/" searches, J and K move); Diagrams is one
  plate at a time with a swipe on a phone, its row of sections the
  figures' running head (the section shown marked, a count on each name,
  the edges fading where more names wait, a glide once on arrival, the
  mark following Next and swipes, held at the top of the screen;
  docs/proposals/diagrams-row.md, Testing 9), a grid with the plate opened
  large beside its note on a computer; Progress on a computer has the
  forecast of what comes due and this lecture's days of study on the right
  page; Help folds its sections on a phone and has a contents column on a
  computer; Set aside's Put back has Undo, and on a computer the picked card
  shows beside the list; Browse edits in a sheet on a phone and beside the
  card on a computer.
- **A phone on its side** (the owner, 2026-11-10: "when it does the view is
  very cut off"). iOS gives a web page no rotation lock, so a short screen
  held sideways (landscape, under 500px tall, 600px or wider) gets the
  wide layouts (Tailwind `wide:`, `lib/ui/useMediaQuery` WIDE): the lecture
  page in two columns, a sitting with its side column, where the section
  picker moves (`sideways:`), and no running head over a sitting
  (`short:`), so the card is on the first screen. A "Turn your phone
  upright" cover was tried and taken out the same day: it said what was
  already obvious. Checked at 750x340 (Safari) and 844x390 (home screen).
- **Opening a page** starts at its top, so a lecture shows its tree
  first; Back returns to where you were (the owner, 2026-11-10).

- **A sitting on a phone** (2026-11-25): the whole screen, no running
  head; Prev, the glossary and Next in a bar at the bottom; the glossary a
  sheet, greyed while a question waits. One way forward on a screen (the
  owner, 2026-12-06: "the double next buttons"): where the card holds its
  own way on (Start reading, Check, a flashcard's grades, the Next after
  I don't know), the bar's button says Skip, quietly, or is absent on a
  section's first page; it says Next only once the card is done. No card
  has a Next of its own beside the bar's, at any width. Once an answer is in, a swipe turns
  the page: left on, right back; never on a waiting question, never a
  verdict (docs/proposals/swipes.md). One motion (the owner, 2026-11-25:
  "when you let go it just jumps"): the page stays under the finger 1:1,
  carries on off the screen at the finger's speed (a quick flick counts),
  and the next slides in from the far edge at that speed and settles
  (`lib/ui/useSwipe`; measured frame by frame, no frame over 40px).
- **Paper** (2026-11-25, Testing 10): every surface that is paper carries
  the grain to its bottom at every scroll position (the grain sits on a
  scrolling sheet's content, not on the scrolling box); bands pinned over
  the page and slips on it (the bottom bar, sticky rows, flashcards,
  toasts) are paper too; a note is a rule at its side, never a filled box.
  The rule is in the arborous-design skill.

**Working means.** Every screen fits a 390px phone with its main action on
the first screen, and uses the room on a desktop rather than stretching a
phone column across it.

## Data

> **Map.** Also called: sync, backups, import and export. Code: `src/lib/data/cloud.ts`, `src/lib/data/syncMerge.ts`, `src/lib/data/backup.ts`, `src/lib/data/byCourseStorage.ts`. Guarded by: `src/lib/data/cloud.test.ts`, `src/lib/data/syncMerge.test.ts`, `src/lib/data/backup.test.ts`.

- **Backup** (Help → Back up everything) saves everything, including the
  study log and the full answer log (a restore adds its answers to the
  device's, never takes any away); restore refuses a newer app's format. Without sync, the
  library says when work has never been backed up, or not for a week with
  new answers since (`lib/data/keepSafe.ts`; Not now quiets it for 3 days), and
  a restore counts as a backup.
- **Restore** (Help, or the empty library) asks in the app's own sheet,
  never a browser box: the backup beside this device (date, lectures,
  answers, last backed up), naming what the device has that the file lacks,
  with "Back up this device first". A device with nothing on it restores
  without asking. After the reload a toast says what was restored, with
  Undo for 20 seconds, gone as soon as anything is studied; the copy for
  it is kept packed in the tab's sessionStorage. No Undo with sync on, or
  where the browser won't keep that copy, and the sheet says so first.
- **Toasts** sit above the page (and its dialogs) on every screen width.
- **Updates** reach an app left open: it looks for a new version each time
  it comes back into view, and once one is in, reloads where that loses
  nothing (not in a session or the practice test, no dialog open, not
  typing), or on coming back to it, or on leaving the session; in a session
  a toast offers Reload. An iPhone home-screen app otherwise ran a copy
  days old (the owner, 2026-10-26). Help shows the version running
  (`lib/data/appUpdate.ts`) as MAJOR.MINOR.PATCH, counted by the deploy (the
  owner, 2026-11-24: "a version number rule"): the middle number goes up
  with each change a student would notice (each adds to What's new), the
  last with each fix since; the first only when old course files stop
  working or the app is remade.
- **What's new** (Help, last section, and the link beside the version):
  what a student would notice, day by day, newest first, the last three
  days open and the rest under Earlier. Only how the app teaches, what the
  prompt makes, new ways to study and screens that work differently, one
  plain sentence each (the owner, 2026-11-10: "really concise"); a prompt
  change says it is for lectures made from now. The lines live in
  `lib/data/whatsNew.ts`, added in the commit that ships the change.
- **Share Arborous** (Help, under the welcome replay): a QR code of the
  app's own address to scan with a phone camera, the address, Copy link,
  and the phone's share sheet where there is one. The code is dark on
  light paper in both themes, since inverted codes fail on many cameras;
  its library loads only when opened.
- **Storage**: lectures are kept compressed, one key each
  (`lib/data/packedStorage.ts`), about an eighth of their plain size; the old
  plain form is still read and converted on load, and backups stay plain
  JSON. From 75% full the library warns. When a save does not fit, the
  oldest part of the study log is trimmed (half, then three quarters) and
  the student is told; it is never deleted outright.
- **Sync** is optional (email and password). Per lecture the latest edit
  wins, a deletion counts as an edit; per card the latest answer wins.
- **Share links** hand a lecture to someone else; anything from someone
  else is untrusted (diagrams are cleaned, files are checked on the way in).

## Goals to confirm

Drafted 2026-11-03 for the grading session (docs/archive/prompts/grade-the-app.md),
from CLAUDE.md and the owner's words in docs/ASKS.md. These parts have no
**Goal** line above. Each is a draft until the owner confirms or corrects
it; then it moves into its entry. A grade is only as good as the goal it is
measured against.

Checked 2026-12-20 against everything the owner has said on record: 13
match his words, 3 contradicted them and are reworded below to match
(the library, the first run, Diagrams), and 7 he has never spoken to
(Progress, Browse, Sync, Backup, Share links, Jump to a section, Dark mode),
which stand as drafts. The check, goal by goal with his quotes, is in the
project files (work-with-you-2026-12-20/goals-check.md).

- **The library**: every class at a glance, and a few suggestions for
  what to study today, each one tap into studying (reworded 2026-12-20 to
  match the owner: classes folded, 11-16 and 11-22; a suggestion rather
  than an all-lectures Today, 11-22). Since his pick of home page D
  (2026-12-20, PR 81, with "keep what you studied fresh first"), home opens
  on one Start for the day and each exam says what the daily time reaches;
  the Today entry above has the detail. On 2026-12-20 he also asked for
  the classes page and class page to be redesigned together, with no
  drop-down of lectures on the classes page; that redesign will replace
  the folding described here.
  Each class is folded under its name, with its count of lectures and what
  is due; a tap opens it, and which are open is remembered on the device.
  A search or filter shows what it found, folded or not. Lectures are
  numbered within their class, each class from I (the owner, 2026-11-22).
- **A lecture's page**: one place to start studying a lecture the right way
  (Today first, then Learn and Practice, each with one clear use) and to
  find everything else about it, without the rest crowding the first
  screen.
- **A class's page**: the lectures of one class, its exams and what each
  covers, and the ways to study across them.
- **The tree**: the reason to come back, made visible: what is held, what
  is fading, which part, at a glance, never guilt.
- **Progress**: what needs the student now (what is fading, where the
  mistakes are) and the way to it, before figures about the past.
- **Browse**: the whole lecture to read straight through and to correct any
  card.
- **Glossary**: any term of the lecture, found in a second, with its
  neighbours to tell it apart from. A term the lecture uses that another
  lecture of its class defines is in it too, so a lecture made without
  definitions (questions only, a review) still has one, and a class's
  mixed practice has the whole class's (the owner, 2026-12-15: "the
  glossary has been gone forever"; lib/lecture/glossary). Where most come
  from one other lecture, the count names it once; any other says its
  own. Check: a must-do with no definitions in a class shows Glossary (N).
- **Diagrams**: the lecture's key figures in one place, to learn from and
  be tested on, not only to look at (reworded 2026-12-20 to match the
  owner: "interactable to a major extent", 11-29; "high yield interactive
  diagrams", 12-07), each with what it shows, what to look at in it, and
  whether it is to know or just to picture it. A figure the app has no drawing of is still a plate: it
  says where the real one is in the student's own notes. A figure the
  generator described as a `diagram` (flow, cycle, compare, curve, model,
  process, mechanism or results; schema/diagram.ts and figureKinds.ts, docs/proposals/diagrams.md and
  interactive.md; a model's formulas are read by lib/figures/expr.ts, never
  run as code) is drawn by the app in the book's
  type, both themes, at the width given: "Step through it" walks its parts
  in the order written with each one's note, a tapped part shows its note,
  and each "What if …?" draws what is cut or damaged (dashed, in the error
  ink) and what stops working (the warning ink), with the consequence in
  words. Parts are set as labels ruled underneath, not boxes (the owner's
  pick, 2026-11-29). Rows never wrap: a link that skips rows runs through
  waypoints beside the parts, never through one. A flow that is a tree
  (one start, every part reached one way, every part that goes on
  branching) is set down the page as an outline; a key of questions with
  answers ("Fluent?" yes / no) can also be walked one question at a time.
  A process (measures over one time axis) draws its measures against each
  other so the change is plain: the same unit on one scale fitted to the
  data with round numbers; same-unit measures of very different sizes as
  % of their value at the start, from one 100% line; a panel each only for
  different units. Each line is named at its end with how much it changed,
  and the reading below lists each value and its change since the start
  (lib/figures/processLayout.ts; the owner, 2026-12-07).
  Every line is drawn smooth through its points, never past them (a
  monotone curve, lib/figures/reading.ts), and the dot and readings sit on
  that curve. A line that repeats has one whole cycle the plot shows
  marked, turn to the same turn, with how long it takes and how far it
  swings read out, so the student never reads a gap that runs past the
  plot's edge (the owner, 2026-12-11, 51 Pegasi). A line repeats when
  three turns of one kind come evenly, or two do with the stretch between
  them shaped like one swing (same height, the other turn near halfway,
  not lying flat), so one heartbeat's two atrial bumps or a receptor's
  burst at a press and at its release are never called a rhythm. The
  check on a graph's words reads, on a plot of several lines, only the
  sentences that name the line. Under a question about
  the figure as a whole, the graph shows no moment: no cursor, no phase in
  bold, no reading; under a which-phase question, only the asked moment.
  The lecture check flags a graph whose caption measures peak to next
  peak on a plot that shows one, gives a period the line does not repeat
  at, says the line repeats every so long on a plot shorter than that (less
  than one whole cycle drawn), or points past the time axis. A line its
  words call a repeating wave gets no sketch, even when the plot shows
  less than a cycle and its shape alone cannot tell.
  A figure's own modes (lib/figures/modes.ts, docs/proposals/figure-modes.md;
  the owner, 2026-12-07: "high yield", never interactive for show): a
  pathway that splits, joins or names what travels is rebuilt (its names
  lifted off, put back, each wrong place marked with what it receives and
  sends; tapping an empty place opens the names right under it, so on a
  phone they are beside the place, not below the whole figure); a graph over time is sketched first and the real line drawn
  over, marked on each rise and fall, never on exact values, with nothing
  on screen that gives the shape away. A line's handles sit on its start
  and its end, then each where a line through the handles so far would
  miss the real line most, so a second burst, or the dip between two, is
  held before any detail; the real line drawn back is the whole line,
  smooth; a line that repeats is not sketched, since "up, down, up" tests
  nothing (the owner, 2026-12-11: "what is this meant to teach me at
  all"). The sketch's scale stays inside the figure's own axis (no
  negative firing rate to drag to), and times too close to print apart on
  a phone show only the later one. No two handles sit closer than a finger
  can tell apart (an eighth of the plot): a turn that close to a handle
  gets none and shows in the line drawn back. Both come back like any question, except in the
  practice test. A question with `on_figure` shows that figure above it, its title hidden until the answer (it can state the answer, 2026-12-16), and so is the text under it: a process figure's phase, note and values at that moment, a mechanism step's note ("that massive chunk of irrelevant text under the graphs", 2026-12-14). A process figure keeps its phase names on the plot, since the question may need them to read it.
  A comparison is a true table, the column names once at the top: tapping
  one reads that column alone; rows the same in all show once, stepping
  back; four long columns fall back to a list per row. A `curve` is a
  normal or t curve with an area hatched under it: dragging on it, or the
  slider, moves the cut and the probability above updates (z to two
  places, t to three, x as written, with the z it standardizes to);
  `choose_side` lets the student switch tails. A `results` chart
  (lib/figures/results.ts) redraws a study's bar or line chart from the
  values read off the slide: groups told apart by solid, hatched, open or
  dotted bars (never colour), values printed only when the slide printed
  them, then the method above and the finding, what it means and the
  models it fits or does not below: question, method, result, meaning, as
  the PSYC study guide asks a study to be known (2026-12-06). Asked on, it
  hides the data until the student predicts the pattern, then the bars
  rise one after another, overlapping; or it shows the data and asks which
  account they support. An `interactive` diagram (2026-12-13) is a
  hand-built figure from the figure gallery (docs/proposals/interactive.md),
  `{kind: 'interactive', spec}` with the spec as the gallery writes it, drawn
  by lib/figures/gallery/engine.js with its own controls and modes; the
  generator does not write it yet, so it comes only from a file edited by
  hand, and a spec the engine can't read says so in its place. A figure with no drawing
  leads with the first sentence of its `why` (its point) and folds the
  rest under "What the picture on slide N shows". Diagrams is a row among
  the ways to study on the lecture page (the fresh-eyes test, 2026-11-27,
  found it hidden under More). The same diagram is interactive in Learn, the section page
  and here, a grid tile on a computer included: a still tile read as a picture and was never opened (the owner, 2026-11-30: "none of the diagrams … were interactable"). A diagram the app
  cannot draw falls back to the svg or `where`, and the lecture check
  reports it (`diagram-undrawable`) for Fix. A drawing the lecture made
  itself (`svg`) is never shrunk past reading: where fitting it to the
  screen would make its words smaller than body-text size, it is drawn at
  that size, opens on its topmost words, and scrolls sideways, with a line
  that says so (2026-12-20, a check of every lecture's figures found 6px
  words on a phone). A figure marked to know that
  no question uses (the app asks nothing on a straight chain by itself) is
  reported too (`figure-unasked`), so it is not only ever seen. One left on
  its slide, with no drawing, cannot be set above a question, so a question
  from the same slide counts for it (2026-12-21: it was reported as never
  asked while its slide's questions asked about it).
- **Help**: the answer to what a student wonders while studying, short,
  found without reading the rest.
- **The first run**: from opening the app for the first time to studying a
  first lecture with no confusion, learning by doing, not reading, the few
  things the app rests on (what the tree shows, what fading means, that
  Review brings it back) and where a new student finds what they will need,
  such as fixing a lecture already added (reworded 2026-12-20 to match the
  owner, 11-11 and 11-24: "a new user should know of some of our important
  QOL features and where they can find things").
  Built 2026-11-25 as something to do, not to read (docs/proposals/
  onboarding.md): the tree draws itself on with the name; on a phone,
  install first; the tree stands for any lecture, its branches numbered
  sections with no names (2026-11-27: a general explanation of the tree's
  parts, no made-up topic or questions; docs/proposals/first-run-general.md):
  "each branch is one section of a lecture", the student points across the
  tree ("That's section 3") and taps two branches or their numbers to study
  them, and their branches grow leaves ("leaves grow as you learn its topics
  and concepts"), lets three weeks pass and watches the sections not
  reviewed lose their leaves to the ground (where "fading" is taught), then
  reviews one and sees its leaves come back and its pile clear ("Review
  brings the leaves back"; the loop the app is built on). One lesson a page,
  none twice: the separate page for finding a section repeated the first
  (the owner, 2026-11-27; docs/proposals/first-run-flow.md). The tree
  answers the pointer as soon as it moves after a tap. Then the daily time
  (a day's session brings back what's fading, then teaches what's next), their name, an
  account (made or signed in to on the page, or Not now; "I already have
  an account" on the title page goes straight to signing in), and New
  lecture. Skip on every page. One tree stays through every page, growing
  or shrinking for the words, which leave and arrive line by line (the
  owner, 2026-11-25: "dynamic and elegant"); on a computer the tree faces
  the words, on a phone the one action sits at the bottom.
- **Sync**: the same library, progress and log on every device, nothing
  ever lost or overwritten unseen.
- **Backup and export**: a student's work is theirs and can never be lost,
  even without sync.
- **Share links**: a lecture passed to a classmate in one step, safely.
- **Studies**: where a class's exams ask about empirical studies, every
  card on them found together; where they do not, out of the way.

Drafted 2026-11-10, for parts the feature inventory found with no entry
at all (each a draft to confirm, as above):

- **A section's page** (Study just this section, Everything in this
  section): one part alone, for the part that keeps slipping or a quiz on
  one topic.
- **Jump to a section** in a sitting: go to the part you want without
  leaving the sitting.
- **Today's end, and Keep going**: the day ends on what was done and when
  to come back; Keep going is there for a student with more time, never a
  push.
- **Terms to name** (typed terms): recall the term itself from its
  meaning, the step after recognising it among options.
- **Export and Edit details**: keep a copy of one lecture or give it to
  someone; fix its title, class code and tags without losing progress.
- **Keyboard shortcuts**: study at a desk without reaching for the mouse.
- **Dark mode**: follows the device unless the student picks; readable at
  night.
- **Installing and offline**: on the home screen like an app, opening
  with no signal.
- **What's new** and **Share Arborous** (Help): see what changed without
  reading the whole of Help; pass the app on with a phone camera.
