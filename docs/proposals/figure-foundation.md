# The foundation under interactive figures, reopened

Written 2026-12-11 after the owner asked whether "fixed kinds the AI fills
in" is really the best foundation, and to reopen the closed options in
`figure-pipeline.md` (especially option 3) if something better was there.
He wants a goal met, not a path followed: any STEM class, high quality,
true to the lecture, intuitive, new ways to explore and to practise, easy
for one long generation, safe, one look.

**Recommendation, in one line:** keep each figure as the slide drew it, but
write what is *inside* it as a few kinds of fact the app can read (amounts
with units, an order, links that raise or lower, steps, formulas), so the
app can show those facts other ways inside the same figure and ask about
them with practice written once per kind of fact, not once per kind of
figure. Call it **facts inside the figure**.

## 1. What the real files show

Two of the owner's real lectures, read before deciding anything:

**ASTR 201 lecture 3** (generated 2026-12-11 with today's prompt). Six
figures. Three are comparison tables, and every cell is display text:
`"650 K (100 K)"`, `"0.39 to 1.52 AU"`, `"At the inner edge"`. The app can
draw them, but it cannot tell that 737 is more than 650, so the only
questions it can make are "which column says this?", which the lecture's
own review (`L03-changes.md`) calls coin flips. Worse, the lecture's two
number tables were never drawn at all: slide 5 (each planet's distance and
light travel time) and slide 7 (sunlight at each planet). They appear only
inside quotes. Those are the tables an exam reads from, and the current
kinds had nothing to do with them. The habitable zone, which is positions
on a distance line against two bands, was squeezed into a table of words.

**BIOL 365 nervous system, part 2** (generated 2026-11-27 with the old
prompt). Table 9.1, the four sensory fibre types with their diameter and
conduction speed, is a pointer to a page and nothing more. Today's prompt
would make it a table of text, with the same coin-flip questions.

**Across 150 figures in 13 files** (`diagrams/coverage/coverage.md`,
2026-11-29), the interactions the figures call for that today's kinds
cannot do are: link two views, place on a scale, find the threshold, run
chance, change the history, rings, and do the task.

## 2. What is wrong with the current foundation

The kinds (flow, cycle, compare, curve, model, process, mechanism,
results) are good **layouts**: each draws one shape of slide well, and the
generator picks the one the slide used. That part should stay.

What is wrong is that the kind is also where the **meaning** lives, and it
lives there as words to display. The app can lay a table out, but it
cannot reason about it, so:

1. Every new kind of practice has to be built again for every kind of
   figure. "Put them in order" exists for a process's steps but not for a
   table's values, though both are an order.
2. Content that does not match a layout gets nothing. A table of numbers is
   drawn as text; a scale, a threshold or a trend has no kind.
3. Figures are islands. Two slides that talk about the same planet cannot
   be joined unless the generator happened to tag them (`term`, which only
   pathways use).

That is why so much effort went into one-off figures and why the tables
were the weakest thing in the gallery: the app was being asked to make
interesting practice from content it could not read.

## 3. Option 3 again, and the owner's two doubts

Option 3 ("the AI describes the subject, the app makes the figures from
it") was dropped on 2026-12-05 over two doubts. Both were right, and both
were about **where figures come from**, not about the app understanding
them:

- *Thinner than today's figures.* True, because option 3 built figures
  from a description instead of from the slide, so the slide's own layout,
  example and emphasis were lost.
- *Samey filler.* True, because one description made many figures, which
  breaks "only where it must".

So keep what option 3 got right (the app should understand the content)
and drop the part that caused both doubts (figures made by the app from a
description). The generator still draws each figure on purpose, as the
slide drew it, and only the slide's figures. What changes is what the
figure is written in.

## 4. The recommendation: facts inside the figure

Four parts.

**a. The figure is the slide's figure.** One figure per figure the lecture
turns on, in the layout the slide used. Today's kinds become layouts and
stay as they are. Nothing about "only where it must" changes.

**b. What is inside it is written as facts the app can read.** A small,
fixed vocabulary, most of which already exists somewhere in the schema:

| Fact | Written as | Already in the schema? |
|---|---|---|
| An amount | a number or a range with its unit, one per cell: `13–20 µm`, `737 K` | inputs have units; table cells do not |
| An order | which way the things run, or which row the others are read against (`axis`) | no |
| A category | a short word from a set: `Yes`, `No`, `Myelinated` | as plain cells |
| A link | this raises or lowers that, this leads to or blocks that | yes, on pathways |
| Steps | in order, with what changes at each | yes, on processes |
| A formula | an expression over named amounts | yes, on models |
| A shared name | the same thing named the same way on every figure | `term`, pathways only |

The generator writes these in plain words. An amount is just a cell that
reads as a number and unit, so old files already contain many of them and
the app can read those without regenerating anything. Only one new field
is needed for tables: `axis`, the row the others are read against or what
the columns are already in order of.

**c. Lenses: other ways to see the same facts, inside the same figure.**
A table whose rows are amounts can be flipped to a **scale** (each thing
placed on one line, logarithmic when the values span a hundredfold or
more) and, when it has an axis, to a **trend** (one amount against the
axis, with the pattern and its exceptions). Links can be seen as a chain,
steps as a timeline. A lens is a toggle on the figure, never a new figure,
which is what keeps option 3's samey filler out.

**d. Practice written once per kind of fact.** Each act asks about a kind
of fact wherever it appears, in any layout, any subject, and only when the
facts make the answer worth working out (at least three things, values
that differ, a pattern that holds):

| Act | Works on | Example in biology | Example in astronomy |
|---|---|---|---|
| Put them in order, then see them on the scale | any amount | fibre types by conduction speed | planets by surface temperature |
| Which way does it go | an amount against the axis | speed as diameter grows | light time as distance grows ("in step", not squared) |
| Which one breaks the pattern | an amount against the axis, exactly one exception | | Venus: hotter than Mercury though farther out |
| Which one is it (built) | categories and amounts | which fibre is thin, slow and unmyelinated | which planet has a magnetic field and liquid water |
| Fill the table, rebuild the pathway, predict the step (built) | categories, links, steps | | |

New acts add to every figure that has the right facts, in every course, at
once. That is the generalisation the kinds could not give: the number of
things the app can do grows as **kinds of fact × acts**, not as **kinds of
figure × acts built for each**.

**Kept from the other options.** Notations with a checking engine (option
4: molecules, code, crosses) remain the answer for skills that live in a
notation, and an amount with a spread is what a chance engine (option 5:
draw again and watch the distribution build) would run on. Slide pictures
with labels to name (option 9) stay the answer for anatomy. Not 6 (a
drawing language the app can't read) and not 7 (AI-written code).

## 5. Against his goals

| Goal | Today's kinds | Facts inside the figure |
|---|---|---|
| Any class, STEM first | each new shape needs a kind; numbers unread | every table, pathway and process in any course gets the same acts; numbers become usable |
| Quality | high where a kind fits | same layouts; the scale and trend lenses are drawn by the app in its own style |
| Fits the lecture | high | same: the slide's figure, the slide's numbers |
| Intuitive | strong for models, weak for tables | a table of magnitudes becomes a picture of how far apart they are; a pattern and its exception are seen |
| Explore | one view per figure | two or three lenses on the same figure |
| Practise | coin flips on tables | order, direction, exception, which-one, all marked by the app |
| One long generation | moderate | lower load: amounts are plain cells, one optional field |
| Safe, one look | yes | yes: nothing runs, nothing new is claimed; every act uses only stated values |

Trust stays where the owner put it: an act may only use what the figure
states. A trend question is asked only against an axis the generator
named, never because four numbers happen to line up, so the app never
invents a relationship the lecture did not draw.

## 6. The proof, planned before building

The question the proof must settle: **can one mechanism, written once,
turn real figures from two different courses into better figures and
better practice than today's system made from the same files, without new
kinds and without filler?**

Built for the proof, and nothing else:

1. Reading amounts out of table cells (number, range, unit, a note in
   brackets), so old and new files both work. Rows that do not read
   cleanly stay text.
2. `axis` on tables, in the schema and the prompt.
3. The scale lens and the trend lens, as toggles on any table with
   amounts.
4. Three acts: put them in order, which way does it go (with "in step" and
   "with the square" when the numbers fit), and which one breaks the
   pattern.
5. The prompt paragraph that tells the generator to write amounts as
   amounts and to draw number tables.

Not built for the proof: shared names across figures beyond what exists,
rings, chance, the timeline lens. They follow the same pattern and do not
change the decision.

The two lectures: BIOL 365 nervous system part 2 (Table 9.1) and ASTR 201
lecture 3 (the terrestrial planets table and the slide 5 distance table).
For each, three pictures at phone width: what the old prompt made, what
today's prompt made, and what this makes. The figures are written the way
the new prompt asks, using only values the existing files already state;
the real lecture files stay out of the repository.

## 7. What the proof showed

Run on 2026-12-11 on the branch `claude/fill-the-table`, at phone width
(500 px, the narrowest the test browser allows), light and dark. The
pictures show real lecture content, so they were sent to the owner
privately and are **not** in this repository. The figures were written by
hand the way the new prompt asks, using only values the lecture files
already state; nothing was regenerated, so this proves the app side and
the shape of the prompt, not a fresh generation.

**BIOL 365, Table 9.1 (sensory fibre types).** Old prompt: a pointer to a
page. Today's prompt: a table of text, with "which column says this?"
questions. New: the same table, plus a *scale* lens (the four fibres on
one logarithmic line by speed, so a C fibre sits a hundred times further
left than Aα) and a *pattern* lens (speed against diameter, with "in
step" read off the numbers). Practice: put the fibres in order by speed,
then see the answer on the scale; which way does speed go as diameter
grows.

**ASTR 201 lecture 3 (two tables).** The terrestrial planets table now
asks "which one breaks the pattern" (Venus: hotter than Mercury though
farther from the Sun), marked from the stated temperatures, with the
reason shown on the table after answering. The slide 5 distance and light
time table, which today's prompt never drew, is drawn and asks for an
order and a direction ("in step", not "with the square").

**Compared with today's system on the same files:** the same layouts, the
same numbers, two or three ways to see each table instead of one, and
practice that has a worked answer instead of a coin flip. No new figure
kind was added, and every act is written once and works on any table
with amounts in any course.

## 8. Cut and send: the spinal lesion, made generic

The owner's favourite proof of concept (PSYC 351C) let him lesion parts of
the spinal cord, send touch or movement through, and watch where it
stopped. It was built as a one-off figure. Under this foundation it needs
no figure of its own and nothing in the prompt:

- A pathway is already written as links (`leads`) between parts. That is
  a graph the app can read.
- Any pathway with two or more starting points gets **Cut and send**: tap
  parts to cut them, press Send, and the signal spreads step by step from
  every start (`lib/figures/trace.ts`), stopping at each cut. The figure
  dims what nothing reached, and a line states the upshot ("Lost: touch,
  left leg; pain, right leg.") above a list of where each start stopped.
- The same graph gives a **predict, then send** question with no
  authoring: the app picks a cut that changes something, asks "which still
  get through?", and marks the answer by sending. A wrong pick is shown by
  running the signal, which teaches as well as tests.
- An authored `what_if` on the pathway is still welcome as a *name* for a
  cut ("a left hemisection"), but it is optional.

**Proven on a real lecture:** his BIOL 365 CNS pathways notes, written as
one pathway of touch and pain from each leg through the dorsal columns and
anterolateral tracts to each side's cortex. Cutting the left dorsal
column and the left anterolateral tract gives the Brown-Séquard pattern
(touch lost on the left, pain lost on the right) without anyone writing
that answer down. The question "The left thalamus (VPL) is cut. Which
still get through?" was generated by the app and marked correctly.

The same act works on any pathway with several inputs: a signalling
cascade with two receptors, a metabolic map, a circuit, a food web, or a
reaction roadmap (section 10).

**What real generation showed (2026-12-11), and the fix.** Run on his
BIOL 365 pathway slides with the full prompt, both the current prompt and
the new one drew each pathway as its own figure with one start (touch up
the dorsal columns on one slide, lower-body proprioception on the next).
So Cut and send never turned on from a real lecture; the proof above used
a hand-written combined figure. Two general changes, no prompt words:

- **Pathways are joined where they share structures**
  (`lib/figures/pathways.ts`). Figures whose parts share two `term`s or
  more (the prompt already asks for the same `term` in every figure that
  shows a thing) become one figure: one part per structure, so a cut
  there stops every pathway through it, while each pathway keeps its own
  links (`via`, never in a file), so two signals sharing the dorsal column
  still part ways after it. A pathway whose first part is shared gets a
  start named by its figure. The lesion question is asked after the last
  pathway's section: on the real run, "Cut the gracile or cuneate nuclei.
  Which still get through?" (touch stops, proprioception gets through).
  One shared word (only "thalamus") is too thin to join on.
- **A pathway with one start that branches** asks which of its ends are
  still reached ("Cut the caudal medulla": cerebellum still reached,
  cortex not; the corticospinal tract's distal and proximal muscles).
  Not on a chain of causes (any link that raises or lowers), where cutting
  "threshold" to see if firing rate is still reached means nothing; the
  first real run asked exactly that before this rule.

Questions are now worded as an act, "Cut the X.", so a plural part reads
right ("the nuclei is cut" did not).

## 9. Why "move the dots to match the bar" failed

The PSYC test 3 task asked the student to drag points until they matched
a study's bars. It scored how well he guessed numbers, not whether he
understood the result, and a study's exact values are rarely what an
exam asks. It has been removed (`sketchResults` in `lib/figures/modes.ts`).
Sketching is kept only for a process over time, where the *shape* is the
idea (an action potential's rise, peak, undershoot), and results are
asked about with order and direction instead ("which group scored
higher", "did the effect reverse").

The rule this leaves: **an interactive act must make the student reason
about a relationship the lecture states** (an order, a direction, a cut,
a step), never reproduce a number from memory by hand.

## 10. Interaction for understanding first, then a test

The owner's goal for interactive figures is to make a hard idea click the
first time (an action potential, the phases of a heartbeat) and then test
it. Each act here has an explore form and an ask form on the same figure:
the scale lens and then "put them in order"; Cut and send and then
"predict, then send"; Step through it and then "what happens next". The
explore form never marks anything; the ask form always shows the explore
form as its answer.

## 11. How heavy the prompt is, today and under this pick

- Today: the diagram section of `prompts/generator.md` is about 15.5 KB
  of an 86 KB prompt (about 18%), describing 8 kinds. About 6 KB of that
  is "When a figure is interactive" rules that tell the generator how the
  app will behave.
- This pick adds about 0.9 KB (write amounts as amounts, draw number
  tables, the optional `axis`). Cut and send adds nothing.
- Proposed next, not done here: move those ~6 KB of interaction rules
  into the app, where the acts already live, leaving the prompt to say
  only what each kind of fact looks like. That would bring the diagram
  section to roughly 10 KB.

The shell stays in the app; the prompt describes content.

## 12. Reaction mechanisms under this foundation (Orgo 2)

Mechanisms are not a one-off kind under this pick. They are already the
clearest case of it: the generator writes facts (atoms, bonds, lone pairs,
and arrows from a lone pair or bond to an atom), and the app reads them
with a chemistry engine (`lib/figures/mechanism.ts`) that applies each
step and checks valence and charge. That is "facts inside the figure"
with a checker, the same as amounts with a scale.

What it would take to make them excellent for Orgo 2 and the MCAT, in the
order I suggest after finals:

1. **Lighter writing.** Let the generator write each species as SMILES
   with atom numbers instead of hand-placed coordinates, and let the app
   lay the molecule out (a small chemistry layout library). Hand
   coordinates are the main source of jank and the heaviest part of the
   mechanism prompt.
2. **Skeletal drawing polish.** Proper bond angles, implicit hydrogens,
   wedges and dashes, rings that look like rings, arrows that curve from
   the electrons they move.
3. **Acts derived by the engine, not written.** Wrong answers that are
   plausible because they still pass valence; naming each step from its
   arrows (proton transfer, attack, loss of a leaving group,
   rearrangement); predict the product of a step; draw the arrows for a
   step on a phone with a finger.
4. **Comparisons as tables of facts.** SN1 vs SN2 and E1 vs E2 as tables
   (rate law, stereochemistry, substrate, solvent), which then get the
   same order, which-one and odd-one-out acts as every other table.
5. **A reaction roadmap.** Reactions across lectures written as links
   (reagent turns A into B). That is a pathway, so Cut and send applies
   for free: "without reagent X, which products can you still make from
   A?" is a synthesis question.
6. **Stereochemistry and resonance** as engine checks (inversion at a
   centre, where a charge can move), each with its own ask.

Items 1 to 3 are the core; 4 and 5 come almost free from this foundation.

## 13. A runtime AI later (design note only, not built)

The owner suggested free runtime models (Cloudflare Workers AI and the
Gemini free tier), one per kind of task. Where they would add the most:

- **Filling gaps** when a lecture has content that fits none of the app's
  kinds of fact, by proposing facts the app can then check and draw.
- **Explaining a step** the student got wrong, in their own course's
  words.
- **Extra wrong answers** and **rewording** a question so a repeat is not
  word for word.
- **A study helper** that answers questions from the student's own notes.

The core must work fully without it: free models are weak, share daily
limits and go down. So a runtime model may only add on top of facts the
generator wrote, and anything it produces is checked by the app (an
amount against the table, a mechanism step against the engine) before
it is shown. Nothing here is built.

## 14. Design review and what was done

A fresh reviewer looked at the phone-width pictures in light and dark.
Fixed: no midline rule on the result (the "Lost:" upshot now states it),
pill-shaped chips in the cut question and the order task (now ruled
checkboxes and underlined words), no hint that a placed name can be taken
back (added), a link label cut off at the figure's edge (off-edge labels
now cost more than overlapping a line). Left for later, because they are
older than this work: the bottom bar can cover feedback, questions offer
five ways out, a correct answer is a filled green row, two styles of
Check button, no source line on figures.

## 15. Limits, stated plainly

- The new figures were written by hand following the new prompt, not
  regenerated. The next step is one real generation per course with the
  new prompt.
- Venus's distance is not in the ASTR file, so the odd-one-out question
  uses temperature against the order planets are in.
- Compare tables are capped at 4 columns by the existing layout.
- The CNS pathway leaves out the motor path, and the layout does not keep
  left and right sides apart with a midline; a cut label at the far edge
  can still be clipped at 500 px.
- Pictures were taken at 500 px, a little wider than most phones.


## 16. Every prototype rated, and the build order it sets (2026-12-11)

The owner, 2026-12-11: the proofs of concept "shouldnt be our peak/goal,
they should be our base"; rate them on how many subjects they serve and
how much they teach, fix what a real change could lift, keep useful
niches (organic chemistry) as niches, and drop what is low on both.

**How it was rated.** Every figure in the gallery
(`diagrams/gallery/specs.js` in the owner's files, 25 figures) and every
question kind in the course-types prototypes (`course-types/prototypes.html`),
grouped by what the student does. Two measures, each high, medium or low:

- **Yield:** how many kinds of course and topic have a slide it fits. High
  means most STEM courses; low means one or two subjects.
- **Teaching value:** whether doing it shows something that is hard to
  see the first time (a mechanism, a crossing, a trade-off, a
  misconception), or only checks recall. High means a student is likely to
  say "oh, that's why".

"In the app" says whether a lecture can carry it today (on PR 30's branch).
"What is wrong" names the flaws, including small ones that ruin it.

| Act (gallery examples) | Yield | Teaching | In the app | What is wrong | Verdict |
|---|---|---|---|---|---|
| **Cut and send / break a part** (corticospinal tract, aphasias, Brown-Séquard) | High: any pathway, circuit, cascade, food web, supply chain | High: the owner's favourite; shows why a lesion's side or symptom follows | Yes (trace, what-ifs) | Real files drew one pathway per slide, so it never turned on until today's join (§8). No midline, so crossing pathways read poorly. A cut on a link (the arcuate fasciculus as a link), and "repeat without going through meaning", are not expressible yet | **Keep, polish** |
| **Predict, then see** (on any model) | High | High: commits the student before showing | Yes | One prediction per figure; options can give themselves away by wording | **Keep** |
| **Move the inputs** (interval width, Frank–Starling, supply and demand, a derivative, a projectile) | High: stats, physics, physiology, economics, chemistry | High with a prediction; low as a bare slider (the dots task was this gone wrong) | Yes (model) | A wrong formula is silently wrong; nothing checks the caption against what is plotted (the 51 Pegasi graph points to a period the plot does not contain); sampled smooth curves are joined by straight lines | **Fix**: reading checks (next) |
| **Scrub through time** (cardiac cycle, SA node) | Medium-high: physiology, waves, light curves, kinetics | High: everything read at one moment is the lesson of the cardiac cycle | Yes (process) | Same caption-versus-range gap; straight segments between points; no reading of peaks or period. Under a question about the whole graph it still showed its cursor and the reading of step 1, so the question, the cursor and the text pointed at three different things (the owner's light-curve question, 2026-12-11) | **Fix**, with the above |
| **Sketch it first** (a graph over time hidden, drawn by the student, the real one drawn over) | Medium-high: any graph over time | Medium where the shape is the idea (an action potential's rise, overshoot and undershoot); low on a wave that repeats, where "up, down, up" tests nothing and the heights depend on the case (which star, which planet) | Yes | Found on the owner's own studying, 2026-12-11: the handles were spread evenly in time, so they missed the peaks (40 drawn where the slide peaks at 55) and the "real line" drawn back was a zigzag through six points. Fixed on `claude/read-graphs`: handles on the line's turns, the whole line drawn back smooth, and no sketch for a repeating wave | **Keep, narrowed** to one-off shapes |
| **Compare two settings** (ghost curve, variants) | High | Medium-high | Yes (model ghost, process variants) | One ghost only; fine otherwise | **Keep** |
| **Find the threshold** (stimulation rate and tetanus) | Medium: muscle, action potentials, α, saturation, phase changes | High where the slides state each state | Yes, as a model's stated outcomes | The tetanus curve needed a hand-written formula no generator should be trusted with; fine where the slide gives the states | **Keep inside the model**, no own code |
| **Place on a scale** (p-value bands) | Medium: evidence, pH, magnitudes, decibels, temperature | Medium | Yes (model scale, and the amounts scale lens) | Nothing large | **Keep** |
| **Change the history** (when the hippocampus is damaged) | Low: memory, some geology and epidemiology | High in its topic: two theories' predictions side by side | Yes, as a model with a choice | Needs a formula per theory, easily invented | **Niche, inside the model** |
| **Put the steps in order** (cross-bridge cycle, code lines, a proof) | High | Low alone (recall); high with "block a step" (no ATP, so rigor) | Only for a table's values (amounts order); not for the steps of a cycle or pathway | Order alone is the recall the owner warns against; the block-a-step half depends on the generator writing a what-if | **Fix**: steps of a cycle, always with a block. **Built** 2026-12-12 as Where does it get stuck? (`lib/figures/stall`), on cycles and straight chains |
| **Narrow it down** (fibre classes) | Medium-high: any classification | Medium: telling similar things apart | Yes | Text-only tables gave coin flips (amounts fixed part of it on PR 30) | **Keep** |
| **Drive or block a part** (dopamine and the direct pathway) | Medium-high: pharmacology, signalling, gene regulation, hormones | High: "two inhibitions make a go" is the eye-opener | No | The gallery's output bands were invented numbers, not the slides'. Links that raise or lower are already in files, so the sign can be worked out along the path with no numbers at all | **Fix**: from link signs |
| **Push a feedback loop** (baroreceptor reflex) | Medium-high: every homeostasis slide, hormones, ecology, control | High: why a cut loop leaves you dizzy | No | Gain and leak were tuned by hand, which breaks "never invent a consequence". A ring of raise and lower links tells the app it is negative or positive feedback, so "disturb, watch it come back, cut a link, watch it fail" can run on signs alone | **Fix**: from link signs, with drive |
| **Link two views** (pressure, area and velocity along the vessels) | Medium: physiology, maps, cortex and body | High: slowest where the total area is largest | No | Written as its own kind with its own formula. A table of amounts already holds the columns; a column the slide states as a ratio of two others is all it needs | **Fix, inside amounts** |
| **Run chance** (a hundred intervals) | Medium: statistics, genetics, decay, drift | High: undoes the commonest misreading of a confidence interval | No | Needs a random-draw engine; fine as designed | **Build later** |
| **Reaction energy diagram** (catalyst, rate-determining step) | Medium: chemistry, biochemistry, physics | High | Yes as a model, badly | The curve is a formula of smoothsteps and sines a generator cannot be trusted to write; a profile drawn from stated levels (reactants, hills, intermediate, products) would need none | **Fix**: a profile shape |
| **Push the arrows** (SN2, SN1) | Low across subjects | Very high in organic chemistry and the MCAT | Yes (mechanism) | Atoms are placed by the generator's coordinates, so layouts vary and crowd; overlaps were patched for marks, not for whole molecules | **Niche, keep and polish** (§12) |
| **Match a spectrum** (proton NMR) | Low | High in organic chemistry | No | Fine as designed | **Niche, after mechanisms** |
| **Trace the code** (binary search, a loop) | Medium: CS courses | High: how code exams are answered | No | Every frame was worked out by a script; a generator writing frames by hand will get some wrong, and the app cannot run code safely yet | **Defer** until a CS course |
| **Name the parts** (labels blanked) | High | Low: recall | Yes (rebuild: put the names back) | Never straight after reading (CLAUDE.md) | **Keep, minor** |
| **Watch it happen** (a mechanism playing by itself) | Medium | Low: passive | Yes | Teaches only after the student has tried | **Keep only after a try** |
| **Move the dots to match a bar** (PSYC test 3) | Medium | Low: scored guessed numbers | Removed on PR 30 | It tested dragging, not understanding | **Dropped** |
| **Try it, then steps** (a missed problem opens into checked steps) | High: every course with calculations | Very high: the largest gain in the tutoring research | No (steps are self-checked) | Not a figure; belongs to problems | **Build**, problems track |
| **Find what's wrong** (a wrong step, a bug, a legal issue) | High: any subject | High: misconceptions on purpose | No | The generator must plant one fault and say why; fits the existing worked steps | **Build**, problems track |
| **New numbers every time** | High: calculation courses | High: redo the method, not the remembered answer | No | Needs a problem written as a formula, like a model | **Build**, problems track |
| **Fill the table** (a trace, a cross, a conjugation) | High | Medium | Yes (fill) | Nothing large | **Keep** |
| **A formula as the answer** | Medium: maths, physics | Medium | Partly (the maths language exists) | Not yet an answer kind | **Later** |

**What the table says.** Nothing in the gallery is low on both measures
except the dots task, which is already gone; two others teach only after
a try (name the parts, watch it happen) and stay minor. The strongest
ideas are the ones that show a consequence of structure: cut a part, push
a part, a loop that corrects itself, everything at one moment. Three of
the four are on the facts already in files (links, and links that raise
or lower), so they need app code, not prompt words. The weakest
implementations are the ones where the generator had to write a formula
or a number the slides never gave (tetanus, the loop's gain, the energy
curve, the output bands): those get a shape the app owns instead.

**Build order it sets.**
1. **Reading checks on graphs** (model and process): the caption's
   numbers against the plotted range, the period and peaks read from the
   trace, smooth curves drawn smooth. Every graph in every course, and a
   small flaw that ruins trust (51 Pegasi). *Built for process graphs on
   `claude/read-graphs` (2026-12-11):* `lib/figures/reading.ts` draws a
   monotone smooth curve (never past the points), reads turns and a
   repeating cycle, marks one whole cycle the plot shows with its length
   and swing, and the lecture check `graph-words-mismatch` flags a caption
   that measures peak to next peak on a plot with one peak, a stated
   period the line does not repeat at, or a moment past the axis. A graph
   under a question about it as a whole shows no moment. Not yet: the
   same caption check on model plots.
   *Next, on the same graphs:* the concept a wave teaches is what sets
   its timing and size (a heavier planet swings its star further, a
   farther one more slowly), not the numbers on one plot. A process
   variant the slides contrast can be asked as "if this, how does the
   curve change?", with the answer read from the two traces (taller or
   smaller swing, longer or shorter cycle, higher or lower level), no
   generator-written options. Files rarely carry variants yet (none of
   the six test runs did), so this waits on whether the prompt should ask
   for one where the slides state a dependence.
2. **Signs along links**: drive or block a part, and feedback loops, from
   the raise and lower links already written. High on both measures, no
   invented numbers, no new prompt words.
3. **Organic chemistry mechanisms** (§12), starting with the app laying
   out molecules: a niche, but the owner's next term starts in January.
4. **Problems track**: try then steps, find what's wrong, new numbers.
   Highest yield of all, but it is about problems, not figures; its own
   plan before code.
5. **Inside amounts**: a stated ratio column, for linked views.
6. **Energy profile shape**, then **run chance**, then the spectrum.
7. **Trace the code** when a CS course arrives.

## 17. Signs along links: push a part, and loops that push back (2026-12-11)

**How it was decided.** What it is for: the eye-opener the gallery's
dopamine and baroreceptor examples gave, that a chain of raises and lowers
can end the opposite way from the first push ("two inhibitions make a go"),
and that a ring of them either corrects itself or runs away. Who meets it:
a student on a phone, in Learn on the figure and later as a question in
Review and Practice. Evidence: the owner's own lectures. Four regulation
figures in his files carry signed links already: blood pressure (BIOL 365,
10 parts, every link signed), metabolic control of arterioles (two flips in
a row: more metabolism, more flow), the early Mars to Mars today chain
(ASTR 201 L08: interior cools, the magnetic field drops, the solar wind is
no longer blocked and strips the air), and Earth's CO₂ thermostat (ASTR 201
L04, a closed loop with one lowering link). The pathway and table runs had
none, so this must stay off where links are unsigned.

**What a sign is.** `effect` when written; otherwise a `blocks` link
lowers; a `leads` link with no effect is unknown, and nothing is claimed
past it. Pushing a part follows every simple route from it (never through
a part twice) and multiplies the signs. A part reached by routes that
disagree is "pulled both ways" and is never asked about; one reached
through an unknown link is "not said". A route back to the pushed part is
the loop's answer: the same sign as the push runs away (positive
feedback), the opposite corrects it (negative feedback).

**Options for the student's act.**

1. *A choice question, no figure* (rises or falls), as the joined chains
   already do. For: costs nothing. Against: the route, which is the
   lesson, is never seen; and on one figure it is answered by counting
   arrows.
2. *Set every part up or down, then compare.* For: tests each step. Against:
   ten parts of three-way toggles is a chore on a phone, and most of them
   are not what the slide is for.
3. *Say which way the figure's outcomes go (two or three), then watch the
   push spread, each flip named.* For: one commitment per outcome the
   slide draws, the route shown step by step after it, the lecture's own
   what-if used as the push where it names one ("What if the interior
   cools?"). Against: needs a rule for which outcomes to ask.

**Pick: 3.** It is the "predict, then see" that rated high, on the figure,
and asks about what the slide draws as outcomes rather than every box.

**Which outcomes are asked.** For a loop: push the loop's first part the
slide lists, ask a part where the sign has flipped on the way, and the
pushed part itself once the change comes round ("pushed back" or "pushed
further"). Otherwise: the parts the push ends at (that lead nowhere), two
signed steps or more away, one sign only, at most three, and only when at
least one route flips; a push where everything simply rises teaches
nothing and is not asked. The push is the lecture's own what-if when one
breaks a single signed part (that part falls), else the first part nothing
leads into, raised.

**Exploring** (in Learn, beside Cut and send): "Push a part": tap one, raise
or lower it, and watch the change spread with an arrow on each part;
underneath, one line of what it comes to, then each outcome's route with
its flips named by the link's own words.

**Limits.** Signs only, no sizes: two routes that pull opposite ways are
said to, never weighed. Only links drawn in one figure are followed; the
joined chains across figures stay the lecture's own `joins`, for the reason
§8 gives. No prompt change: figures already sign links where the slides do.

**What building it changed** (checked on the four figures above, by
rendering the screen and its words; not seen in a real browser). A part
the slides only *block* (a shield, a brake) is not a quantity: "the solar
wind rises" when a field stops shielding is wrong, so such a part is said
to be held back less or more and never asked about. A push that is the
lecture's own what-if replaces that what-if's word question, which asked
the same thing twice. A part reached two ways that agree says so, since
the second route (outgassing stops too) is part of the answer. What the
four figures ask: metabolic rate up (tone, resistance, flow, with flow
turned twice); parasympathetic activity up (output and pressure);
temperature up round the thermostat (CO₂, greenhouse effect, and the push
back); the interior cooling (atmosphere and greenhouse warming, each
reached two ways). The fifth signed figure, where every link raises, gets
no push at all.
