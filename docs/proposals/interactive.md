# Interactive figures for any course: a general framework

The owner, 2026-11-29 (full quote in `docs/FEEDBACK.md`): diagrams should
be "interactable to a major extent" in any course they apply to, through
"a general protocol for various types of interactions that are possible
with the framework of arborous, and outlining when they can work", with
"a lot of posibilities", not "nothing burger interactions". Examples given:
lesion the speech pathway and see which aphasia results; move sliders on
a stats concept and watch it respond; fill in the named steps of an action
potential. "Some of these ideas are quite ambitious so im leaving it up to
you to tell me what can be done and what is too ambitious."

This follows `docs/proposals/diagrams.md` (phase 1, live 2026-11-29),
which gave the app drawn flows, cycles, tables, trees and a normal/t curve.
Those draw a figure well. Almost none of them let the student *do*
anything that teaches. That is the gap.

## 0. How this is decided

**What an interactive figure is for.** A student who missed the lecture
should be able to cause something and see the consequence the teacher
described: cut this, lose that; raise this, that narrows. An interaction
earns its place only if the student understands something after playing
that they would not get from the static figure. So the test of every
option below is: *can it express the consequences the slides state, for
figures from many subjects, with no new app code per figure?*

**Who meets it.** A student in Learn (reading the section, then asked
about the figure), on the Diagrams page (playing), and in Review (asked
again when it fades).

**Evidence that bears on it.** Prediction before seeing an outcome
(generation, the pretesting effect) and self-explanation help learning
more than viewing; manipulating a simulation helps when the student is
asked to predict and then check, and little when they only fiddle
(`docs/evidence.md`, worked examples and generation). So every
interaction gets a *predict* form ("what happens if…?") that is scored,
not only a free-play form.

**Code that bears on it.** `src/schema/diagram.ts` (kinds),
`src/components/items/DrawnDiagram.tsx` (flow/cycle, step-through,
what-ifs as authored text), `CurveView.tsx` (the curve), `lib/lecture/
distributions.ts` (maths). The what-if today is a sentence the generator
wrote; nothing is computed from the drawing.

## 1. What figures teach, across subjects

Grouping figures by what they teach, not by subject, gives four families.
Each line names figures from at least three unrelated courses.

| Family | What the student should get | Examples |
|---|---|---|
| **A system of parts** (a pathway, a circuit, a network) | which part does what, and what is lost when one part or link fails | the language pathway and the aphasias (psych); the corticospinal tract and where a lesion paralyses (biology); a metabolic pathway and an enzyme block (biochem); a supply chain or the circular flow of income (economics); a reflex arc |
| **A relationship between quantities** (a formula, a model, a graph) | which way the output moves, and how fast, when each input changes | a confidence interval narrowing with n (stats); supply and demand shifting (economics); dose and response (pharmacology); the Nernst potential with ion concentrations (physiology); stimulation rate and muscle force (biology); projectile range with angle (physics) |
| **A process over time** (phases, a course of events) | the order of phases, what is happening in each, and what changes if one is blocked | an action potential and its channels (neuro); the cell cycle; the stages of a disease or of grief (psych); a business cycle |
| **A comparison or classification** (tables, keys) | what tells similar things apart | aphasia types; TRP channels; test statistics; drug classes |

The fourth family is already served (side-by-side tables, the decision
tree walk). The first three are where interaction teaches.

## 2. The interactions, and when each is made

The owner's three examples (aphasias, sliders, an action potential) are
seeds, not the set (2026-11-29: "I want to see a lot more than the 3 that
I said. I want you to expand on what I said"). Going through every figure
in the ten lectures in project files (about 150: BIOL circulatory,
muscles, nervous system 2 to 4; PSYC language, learning and memory,
cognitive control; STAT sets 10 to 21) gives these interactions. Each is
named by what the student does, and each works for every figure of its
kind, in any subject.

**On a system of parts**
1. **Break a part.** Damage a part or link; what it fed goes dark and the
   outcome the slides name appears. *Lesion the left corticospinal tract
   above or below the crossing and see which side is paralysed; remove
   the hippocampus's input and see which memory fails; the supervisory
   system knocked out of Shallice's model gives the frontal patient's
   behaviour; one aphasia per lesion.*
2. **Drive or block a part.** Turn a part up or down (a drug, an
   agonist, an overactive branch); effects ripple to its targets. *Raise
   sympathetic or parasympathetic tone and watch each organ respond; give
   L-DOPA to the basal ganglia in Parkinson's.*
3. **Send a signal.** Start a stimulus and watch it travel, step by
   step, through the pathway, including where it crosses. *Touch versus
   pain from the left foot: one crosses in the medulla, one at the cord,
   which is why a half-cord lesion splits them; the stretch reflex loop.*
4. **Push a feedback loop.** Disturb a regulated quantity and watch the
   loop correct it, or fail when a part is cut. *Stand up suddenly and the
   baroreceptor reflex restores blood pressure; the Golgi tendon organ
   caps tension; metabolites open arterioles.*

**On a relationship between quantities**
5. **Move the inputs.** Sliders for the inputs of a formula the
   generator writes; outputs drawn and computed live. *Interval width
   from n, σ and confidence; Frank–Starling stroke volume from filling;
   force from stimulation rate; a binomial or Poisson from its
   parameters; adding a constant moves the mean but not the spread.*
6. **Find the threshold.** Move one input until something tips, then
   see why it tips there. *Lower α until the test stops rejecting; raise
   the stimulation rate until twitches fuse into tetanus.*
7. **Run chance.** Draw samples and watch the result pile up. *A hundred
   95% intervals, about five missing µ; the tree for three people with a
   30% trait checked against simulated groups; the average of two draws.*
8. **Compare two settings.** Freeze one setting as a ghost and change
   the other. *Same µ, different σ; the 99% interval around the 95% one;
   the Frank–Starling curve with and without sympathetic drive; T against
   Z as degrees of freedom grow.*

**On a process over time**
9. **Scrub through time.** Drag along the time axis; the phase is named
   and every linked trace is read at the same moment. *The cardiac cycle:
   pressures, valves, volume and ECG on one axis; pacemaker and
   ventricular action potentials; the delay period in dlPFC firing.*
10. **Change the history.** Move when something happened and see what
    follows. *Move the date of hippocampal damage along a lifetime and
    see which memories survive under standard consolidation versus
    multiple-trace theory; ventricular fibrillation versus a normal ECG.*
11. **Put the steps in order.** Drag the stages of a cycle or sequence
    into order, then watch it run. *The cross-bridge cycle; microtubule
    growth and catastrophe; the reconsolidation loop.*

**On things compared or mapped**
12. **Narrow it down.** Pick features and watch the candidates drop out
    until one is left. *Fibre classes by diameter and speed; motor unit
    types by force and fatigue; aphasias by fluency, comprehension and
    repetition.*
13. **Link two views.** Tap one view and see its match in the other.
    *A body part and its share of motor and sensory cortex; a vessel type
    and its pressure, velocity and total area; a task and the network it
    lights.*
14. **Place it on a scale.** Drag a value onto a scale and get its
    verdict. *A p-value onto the strength-of-evidence scale; a memory onto
    a lifetime.*

**Ways to be asked, on any of them** (scored, scheduled, back in Review)
- **Predict, then see:** before the student acts, the app asks what will
  happen, with the other outcomes as the wrong options, then plays it.
- **Name the parts:** labels blanked, filled in typed or picked.
- **Order the steps** (11 as a question).
- **Explain why:** after playing, one written question the slides answer.

The app generates these questions from the figure itself, so the
generator writes no extra items for them, and each follows Learn's order
(never straight after the reading).

**When the generator makes one.** Precision matters more than range,
because an interactive figure on something the student need not know
wastes their time. One rule, three tests, all three required:

- the figure is *to know* (the slide's text talks about it: CLAUDE.md,
  "A diagram the slide's text talks about is the point"), and
- the slides or notes **state the consequences** the interaction would
  show (what each lesion does; that the interval narrows as n grows; what
  happens in each phase). The generator never invents a consequence to
  fill a slider: no stated consequence, no interaction; and
- the interaction answers a question the exam could ask (the class's
  past questions where given; otherwise the slides' own emphasis).

Otherwise the figure stays drawn and static, or stays the slide's picture.

## 2b. Courses that are not concept-and-multiple-choice (added 2026-11-29)

The owner, 2026-11-29: Arborous was built on concept-heavy classes with
multiple-choice exams and must not be biased toward them; organic
chemistry, maths, physics and computer science were named as seeds. In
those courses the exam asks the student to *do* something (push the
arrows, find the slope, trace the code), so a figure there must make the
student do that step and mark it, not show it. Three more interactions
cover the gap, all still data plus the maths language:

| Interaction | What the student does | Serves | Gallery |
|---|---|---|---|
| **Push the arrows** | taps where electrons start (a lone pair or a bond), then where they go, for each curved arrow, step by step; marked per arrow with the reason; a Watch mode plays it | organic chemistry and biochemistry mechanisms (SN1, SN2, E1, E2, additions, enzyme mechanisms), acid-base | SN2, SN1 |
| **Match two views on a structure** | taps a peak of a spectrum, then the atoms it comes from | NMR and IR in organic chemistry; generalises to any "this signal comes from that part" (a gel band to a fragment, an ECG wave to a heart event) | proton NMR of ethyl acetate |
| **Trace step by step** | steps through code or an algorithm (current line, variables, an array with pointers) and predicts each value before the line runs | computer science (loops, recursion, sorting, searching, graph traversal), also any algorithmic procedure (row reduction, the simplex method) | binary search, a loop |

The existing slider engine (Move the inputs, Compare two settings)
already carries maths, physics and general chemistry: a tangent and its
derivative, projectile range, a reaction energy diagram with a catalyst
and a rate-determining step are in the gallery, each only a formula.

**Worked problems** belong to the thread "Make Arborous work for every
kind of course", which is adding checkpoints to problems; a checkpoint
of kind "figure" embeds one of these specs and gets its result through a
callback (`onResult(correct, detail)`), already in the gallery engine.

**What stays out for these courses, and why:**
- *Drawing a structure freehand* (the student sketches a molecule): it
  cannot be marked fairly on a phone, and choosing from drawn options
  plus pushing arrows tests the same understanding.
- *The app working out chemistry itself* (predicting products, assigning
  R/S from a drawing, simulating a spectrum): needs a chemistry engine
  and would be wrong in edge cases. The generator writes each state and
  each answer; the app only draws and marks.
- *Running code*: never. A trace's frames are written by the generator.
  A wrong frame would teach a wrong value, so the generator prompt must
  require frames that are worked line by line, and a later check could
  re-run simple traces in a tiny interpreter for the common cases.
- *3D models* (rotating a chair conformation): heavy to build and to
  draw well on a phone; Newman projections and a dihedral-angle slider on
  an energy curve teach most of it, and fit the slider engine.

## 3. How Arborous houses them: three real options

### Option A: a declarative vocabulary, fixed kinds only

Add three kinds (`system`, `model`, `process`) and extend `compare` into a table you can narrow and link, with the fields above; the
app draws and runs them; the generator only fills in data.

- **For.** Safe to share (data only, nothing runs). Always in the book's
  style, both themes, phone width. The app understands the figure, so it
  can make the name-the-parts and predict questions and schedule them.
  Checked on import: a broken figure is caught, not shown broken.
- **Against.** Without a maths language, `model` is a menu of curves the
  app knows. Every new kind of relationship needs app code: the stats
  curve problem again, one subject at a time.

### Option B: the generator writes the figure's code

The generator writes a small program (HTML and script) per figure; the
app runs it in a sealed frame.

- **For.** Unlimited range in principle; the owner's "Arborous can just
  house whatever it makes".
- **Against, and decisive.** (1) Courses are shared by link; running
  code from a file someone sent is the worst security shape the app could
  take, and a sealed frame narrows it but does not make it safe to
  recommend. (2) The app cannot see inside: no name-the-parts, no predict
  questions, no Review, so the figures are toys again, only prettier.
  (3) Each figure is its own look, so the book's style breaks on every
  page. (4) A course is one long generation; code inside it fails at run
  time with nothing to catch it, and a student finds out mid-study. (5)
  The prompt grows by a coding manual. The owner already distrusts AI
  content; unverifiable AI code is more of that, not less.

### Option C (recommended): the vocabulary plus a maths language

Option A's kinds, with `model` built on a small, safe maths language the
app evaluates itself (parsed, never run as code; a formula can only
compute a number). Range comes from composition: any relationship a
lecture writes as a formula, any system it describes as parts and links,
any process it describes as phases, with no new app code per figure.

- **Why it wins.** It meets "a lot of possibilities" where the
  possibilities actually are (formulas, systems, processes are open-ended;
  widgets are not), keeps everything Option A gives (safe, styled,
  checkable, quizzable), and avoids every failure of B. The existing
  `curve` becomes one `model` (the normal area is a function in the
  language), so nothing is stats-specific any more.
- **Prompt size.** The three kinds, the interactions and the "when"
  rule fit in about 70 lines plus one example per kind, replacing the
  current curve passage. No catalogue of examples.
- **Honest limit.** It cannot draw a figure that is a picture (a brain
  region on a scan, an anatomy plate). Those stay the slide's picture, and
  name-the-parts on a picture needs the slide image (phase 3 of
  `diagrams.md`).

## 4. What is too ambitious, and why

- **Real simulations** (a Hodgkin–Huxley action potential from the
  equations, a population model run step by step): the maths is doable
  but the generator would have to get constants and units right from
  slides that rarely give them. Authored shapes with authored "block"
  variants teach the same thing safely.
- **Drawing anatomy or brain maps**: the app draws structure, not
  pictures. Lesions on a brain *picture* need the slide image; lesions on
  the *pathway* (which is what the aphasia slides teach) are in scope.
- **Generator-written code**: see Option B.
- **Free drawing by the student** (sketch the curve, draw the pathway):
  hard to mark fairly on a phone; name-the-parts and predict cover the
  learning without it.

## 5. Build plan (for Option C)

1. **A gallery of working prototypes, as a phone preview** (not the
   live site): one figure for each of the fourteen interactions above,
   taken from across the ten lectures and at least two subjects per
   family, plus the ways to be asked, every figure written as data the
   same renderer reads, to show the range comes from the vocabulary and
   not from code per figure. With it, a coverage map: every figure in the
   ten lectures, the interaction it would get, or why it stays a picture.
   Then the fresh-eyes student review.
2. **Schema and maths language**, with validation on import and a check
   that flags an interactive figure whose consequences are not in the
   slide text.
3. **Learn and Review**: name-the-parts and predict as card kinds,
   scheduled, never right after the reading; simulator run.
4. **Generator prompt**, coordinated with the trust thread; then a real
   lecture made the way the owner does (Opus, high effort) in a subject
   that is none of the three above, graded for "only where it must".
5. Ripples: Help, EXPECTATIONS, What's new, the course check, RIPPLES row.

Step 1 can be shown before the midterm on a preview. Nothing reaches the
live site before Wednesday unless it is a fix the owner needs.

## 6. Cost

Step 1 is a day of session work. Steps 2–4 are the size of the first
diagrams phase (several sessions), mostly the session itself since a
student sees all of it; agents only for the maths language's tests and
the fixtures.

## 7. Building it (2026-12-04)

The owner, 2026-11-30, on the gallery: "im pretty impressed by what is
possible … I love the ochem drawing the lines idea and if we can perfect
that it would be really cool … they def need testing and also like
figuring out they will be generated and how the prompt will be changed …
and also some more brain storming for ideas that may have been missed".
2026-12-04: interactive diagrams are the priority ("making them super
good"), real slide pictures are dropped, and "how the diagrams show up in
the modes needs to be updated". Read as **macro**: figures stop being a
picture met once in Learn and become something the student works with in
every mode.

### What a student will notice, largest first

1. A figure in Learn is something to do, not only to read: move the
   inputs, scrub the trace, break a part, push the arrows.
2. Later in the same Learn step, and in Review, Practice and the test,
   the figure comes back as a question asked on the figure itself
   (predict, name the part, what breaks), scored and scheduled like any
   card. Today a figure appears once, as reading, and never again.
3. Courses made from now on carry these figures wherever the slides state
   what they would show, in any subject.

**Removed or replaced:** the figure as a reading-only card; the
stats-only `curve` as the one maths figure (it stays readable for old
files, and new files write a `model`).
**The cheap version, not built:** more kinds on the Diagrams page while
the modes stay as they are.

### Slices, each shippable on its own

1. **Engine and generator rules.** The safe maths language (parsed, never
   run as code), the `model` kind (inputs, a plot of any formula,
   readouts and stated outcomes, keep-a-curve to compare, place on a
   scale) and the `process` kind (traces on one time axis, phases,
   variants, scrub). Checked on import. Generator rules for when to make
   each, replacing the curve-only passage.
2. **Figures in the modes.** Questions made from the figure itself (no
   extra generator items): predict-then-see on a model, name the phase on
   a process, what breaks on a system; in Learn's Apply, in Review on the
   usual schedule, in Practice and the test as their own kind. Simulator
   run.
3. **Push the arrows, trace the code, run chance, narrow down, link two
   views** as kinds, from the gallery.
4. **The new interactions from the brainstorm** (section 8) that earn it.

Each slice is a pull request. Nothing reaches the live site before the
owner's PSYC test on 2026-12-07 unless it is clearly safe and checked on
iPhone Safari's engine.

## 8. Brainstorm: what the gallery missed

Gone through by subject and by what a student does, beyond the fourteen.
Each is named by the act, and by the kind that would carry it.

| Interaction | What the student does | Subjects (seeds, not the spec) | Carried by |
|---|---|---|---|
| Sort into bins | drag cases into categories, wrong ones bounce back with why | aphasia cases, functional groups, sampling designs, logical fallacies, cell types | new kind `sort` |
| Fill the grid | complete a table the rules generate, cell by cell | Punnett squares, truth tables, contingency tables, a free-energy table, a payoff matrix | new kind `grid` |
| Spot the wrong step | a worked solution with one step wrong; tap it | a derivation, a mechanism, a proof, a code trace, a dosage calculation | `trace` with a planted fault |
| Place the forces | drag arrows onto a body; checked by direction | free-body diagrams, torque, field lines, enzyme–substrate fit | new kind `vectors` |
| Pick the graph | choose which shape a quantity's graph takes, then see it | kinetics orders, dose–response, supply shifts, motion graphs | `model` + predict |
| Choose the next step | at each fork pick the reagent, test or move; the path plays out | synthesis routes, clinical reasoning, a diagnostic key, a proof strategy | new kind `route` |
| Rotate the view | turn a bond or an object; the energy or projection follows | Newman projections, chair flips, R/S, crystal planes | `model` with a drawn molecule |
| Estimate first | drag a guess onto a number line, then compute | any calculation; teaches sense of size | `model` + predict on a scale |
| Shift a curve | drag a whole curve and watch the crossing move | supply and demand, oxygen–haemoglobin, enzyme inhibition | `model` |
| Zoom a level | tap through organ → tissue → cell → molecule | physiology, ecology, computer architecture | `system` with nested parts |
| Map an argument | claims, evidence and objections as parts; break the evidence | philosophy, history, law, any essay course | `system` |
| Balance it | add or remove until both sides match | equations, equilibrium, budgets, free-body sums | `model` with a state rule |

Built first from this list: **choose the next step** (it is the
organic-chemistry exam: which reagent, which product) and **sort into
bins** (fits almost every concept course). The rest wait for a lecture
that needs them.
