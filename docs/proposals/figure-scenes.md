# Figures that teach a hard idea, then test it

Written 2026-12-17 by the figures thread, after the finals. Picks up
`figure-pipeline.md` (the owner's 12-05 decision: today's figure kinds,
each chosen on purpose), `figure-modes.md` (the bar for a figure's own
questions) and `figure-foundation.md` (Duet's six pull requests, 30 and
33 to 37, and its rating of every prototype).

**The bar** (relayed from the owner through Duet, 2026-12-17, so a
paraphrase): polished, richer versions of the figures already drawn for
his biology lectures, which illustrate an idea that is hard the first
time and then test it; not tables or graphs. In his own words earlier:
those figures are "a decent proof of concept, ~10% of what I want"
(12-07); an important figure that can be built must be, never "see page
N", with a cheaper "just point to the slide" choice (12-14); figures as an
add-on made after the lecture file, to explore (12-14); labels on top of
each other, "never double checked" (12-06, 12-14).

## 1. How this was decided

What a figure is for: a student who missed the lecture should come away
understanding the mechanism the slide's picture holds (why air crosses a
bird's lungs one way; why most carbon dioxide ends up in the plasma), then
be asked it on the figure, so a miss shows them where their picture was
wrong. Evidence looked at: every figure in his Respiration and
Circulatory files at phone width in the app with the six PRs merged onto
today's main (`scripts/app-check.mjs`), the figure questions those PRs
make (Practice, "On a diagram" only), and the slides behind two of the
hardest ideas (Respiration Part 1 slide 23, Part 3 slide 17).

## 2. What the real files show

- **Most hard figures are not drawn.** Respiration: 11 of 18 figures say
  "What the picture on slide N shows" (every oxygen equilibrium curve and
  both CO₂ figures but one). Circulatory: every figure on the first page
  of nine does (the cardiac cycle, the reptile shunt, pressure along the
  vessels).
- **What is drawn is boxes and arrows, and the drawing hides the idea.**
  The bird's breathing is a ring of four boxes ("1st inhalation" →
  "1st exhalation" → …) with "chest expands" on the arrows. The idea on
  the slide, that one parcel of air takes two breaths to pass through and
  crosses the lungs the same way each time, is not in the picture at all.
- **The layout engine breaks on real figures.** On the breathing-control
  figure lines run through "Carotid and aortic" and through "Pons"; in
  Push a part the labels break mid-word ("Pon / s", "chemorecepto / rs").
  The new label check (PR 59) only measures text against text, so it
  passed both.
- **Boxes give substances the wrong meaning.** Cut the carbonic anhydrase
  asks "which are still reached?" of "Hb·H" and "Cl⁻ into cell", as if a
  chloride ion were a stop on a route. And the cut is drawn as red dashes
  down every route it blocks, so the figure shows the answer.

## 3. The options for what a figure is

**A. Polish the boxes.** Keep the figure kinds; fix routing and wrapping;
merge the six PRs (cut, push, where it gets stuck, smooth graphs,
textbook mechanisms). *For:* cheapest; works on lectures already made;
push and where-it-stops are genuinely good on cause-and-effect chains and
cycles. *Against:* most of physiology, and much of chemistry and
biology, is stuff moving between places in steps (air, blood, ions, food,
signals, water). Drawn as a graph of boxes, the places and the stuff
collapse into one kind of node, so the drawing cannot show the mechanism
and the questions on it misfire (§2). Polish makes it neater, not
clearer: still ~10%.

**B. Scenes: places, and things that move between them.** A new figure
kind. The generator names the places (sacs, a cell, plasma, a site in the
cell) on a small grid, the paths between them, the things that move
(breath 1, CO₂, HCO₃⁻), and the steps, each saying what moves where,
what is made, and what drives it. The app draws it, plays each step with
everything that happens at once moving at once, and asks on the figure.
*For:* the drawing is the mechanism; one kind covers a huge share of hard
first-time ideas in any science (a nephron, a synapse, the cardiac cycle
through its valves, digestion and absorption, a titration, heat flow, a
supply chain, memory in a program); the questions are made by the app
from the steps, so the generator writes no options and no consequences.
*Against:* new app code and new prompt words; does not fit pure
cause-and-effect regulation (blood pressure, breathing control), where
nothing travels.

**C. Both, each where it fits.** Scenes where something travels; today's
flows and cycles, fixed, where the idea is a chain of cause (push a part,
feedback loops) or a sequence of states (where it gets stuck). The
generator picks by what the slide shows. *For:* each idea gets the
drawing that carries it; keeps Duet's best work. *Against:* two systems to
keep good, and the generator must choose well (a rule it can follow: "does
something travel between places? scene; does one thing change another?
flow").

**Recommended: C.** B alone throws away the push and stuck questions that
are right for regulation and cycles; A alone stays at the drawing that
hides the idea. C costs B's build plus the engine fixes A needs anyway.

## 4. Where figures are made

1. **In the lecture's own generation (today).** The figure rules ride in
   every run (about 17 KB of the 91 KB prompt), compete with the questions for the
   model's attention, and come out thin: hence "see slide N".
2. **A figure pass after the lecture (his 12-14 idea).** A second, short
   prompt reads the finished lecture file and the slides and writes only
   figures, for the 3 to 6 ideas the slides build on most. The app merges
   them into the lecture by id.
3. **The app alone, from what the file already holds.** No new AI step,
   but the file does not hold places, things or steps, so it can only
   redraw what is there.

**Recommended: 2.** Clean (the lecture prompt loses its figure rules,
which the prompt thread is already splitting out); efficient (the figure
pass spends its whole effort on a handful of figures); effective (a
figure is built or the student chose not to have figures, never "see
slide N"). The cheaper "just point to the slide" choice is not running
the pass. Cost: one more short run per lecture, which a student can skip.

## 5. The pipeline for a scene

**What the generator writes** (illustrative; the real words go in the
figure pass's prompt):

```json
{ "kind": "scene", "grid": [4, 3],
  "places": [{ "id": "post", "label": "Posterior air sacs", "at": [3, 1], "span": [1, 2], "shape": "sac" }],
  "paths": [{ "from": "tr", "to": "post", "label": "primary bronchus" }],
  "things": [{ "id": "b1", "name": "breath 1" }],
  "start": { "b1": "out" },
  "steps": [{ "name": "1st inhalation: the chest expands", "cue": "the chest expands",
              "moves": [{ "thing": "b1", "to": "post" }], "note": "…" }],
  "agents": [{ "name": "Carbonic anhydrase", "role": "speeds" }] }
```

Places sit on a grid of cells, never coordinates, so the app sizes them
and nothing can land on anything else: the overlap fix is in the format,
not a check afterwards. Shapes are a short list (sac, organ, tube, cell,
site inside a cell, open zone). An agent's role is "speeds" (an enzyme:
without it, a step slows to a trickle) or "needed" (a valve: without it,
the step stops), so a block question keeps the slide's nuance.

**What the app does with it.** Teach first: in Learn, in the slide's
place, the scene steps through with Next, every move of a step at once,
the active channel marked with its direction, the slide's own words under
it. Then ask, made from the steps alone:

- *Where next?* A thing is in a place; the step's cue (never its name,
  which can give the answer) says what happens; tap where it goes.
- *At the same time?* One thing's move is given; tap where another thing
  goes in the same step. It joins two moves, which is the integrated
  question he asked for (on the bird it is the whole point: breath 2
  comes in as breath 1 moves on).
- *Block it.* Block an agent; which steps still go? The app works out
  which steps lose what they need, then runs the scene blocked.

The figure is the answer sheet: a tap marks the place right or wrong in
place, the real step plays over it, and the slide's note explains it.
These come back in Review and Practice like any card; the practice test
leaves them out, as it does the other figure tasks, since it marks at
the end.

## 6. What happens to the six pull requests

Merged onto today's main on `claude/project-thread-d9w9h4` (2026-12-17),
keeping main's 12-12 rule that a table gets no questions of its own, so
PR 30's table questions and their views are gone. Under C they stay:
push a part (regulation), where it gets stuck (cycles), cut and send
(pathways that really are routes, such as a nerve tract), smooth graphs
and the caption check, textbook mechanisms, Not needed on figure
questions. Done on the branch (2026-12-17): lines keep to the gaps
between rows and feedback lines come in from above, so none runs through a
name; names never break mid-word; long units drop their bracketed note
instead of being cut; the cut no longer draws its own answer.

## 7. Build order and real estimates

1. Engine fixes for flows (done 12-17), then merge the stack once he
   picks a direction.
2. The scene kind in the app (schema, drawing, steps, the three
   questions, Learn, Review and Practice, tests on made-up scenes from
   other subjects): one and a half to two days.
3. The figure pass (prompt, merge into the lecture, the file check for
   scenes): about a day, then one real run on a lecture he has not
   imported yet, judged against the slides.

Prototype of B on his Respiration slides: `/mnt/project-files/figures/`
(not in this public repo).
