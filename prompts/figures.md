# The figure pass

The prompt the app hands out after a lecture is made (the second reply in
New lecture, or Finish this lecture later), to draw the few figures the
lecture builds on most. It is not
instructions for coding here. `src/lib/prompts/buildFiguresPrompt.ts` quotes
its sections by heading, with the `graphic` rules from `generator.md`.

## Which figures to draw

Draw the three to six figures this lecture builds on most, and no more: the
ones many of its ideas rest on, or the slides clearly stress (the bullets
walk through it, a summary slide returns to it, the exam would ask the
student to draw or use it). A figure the student must know, never one for
decoration. Prefer a figure where the idea moves or connects (a pathway, a
mechanism, a cycle, something carried from place to place) over one a
sentence already says; that is where a drawing teaches what words cannot.
Where the lecture describes such a process in words with no figure, draw
it anyway: the teacher would have drawn it on the board.

Where the lecture already has a figure for the idea (listed under its
section below, with its id), redraw that one: send it back under
`corrections` with the same id, so the student keeps one figure, not two.
Otherwise add it to the section whose slides show it.

Choose the kind by what the figure does, in any subject:
- things travel between places, or change as they go, several at once (air
  through lungs, ions across a membrane, blood through a heart, goods along
  a supply chain, data from disk to processor): a `scene`, below;
- one thing causes the next (a signal pathway, a regulation loop, a chain of
  events): a `flow`, with what-ifs where the slides say what breaking a part
  does;
- the same states come round in order (a cell cycle, a life cycle): a `cycle`;
- the other kinds as the `graphic` rules below describe them.

Draw only what the slides or notes say: every place, step, note and effect
comes from them, in their words. Where you cannot see the slides, write
nothing: a figure guessed from the lecture's quotes is worse than none.

## Writing a scene

A `scene` draws the places and moves the things through them, one step at a
time; the student steps through it, can block a helper to see what stalls,
and is then asked on it. The app lays it out and writes its questions
(where a thing goes next, where one goes while another moves, which steps
still go when a helper is blocked), so write no coordinates and no
questions.

```
{ "kind": "scene",
  "grid": [columns, rows],        // up to 6 by 6; a phone is narrow, so 3 to 4 columns
  "intro"?: one sentence: what to follow ("Follow one breath of air through two breaths"),
  "point"?: the conclusion the slides draw from it, said at the last step,
  "places": [{ "id", "label" (the slide's own term),
               "at": [column, row] (from 0, top left), "span"?: [columns, rows],
               "shape"?: "zone" | "box" | "tube" | "sac" | "organ" | "cell" | "site",
               "in"?: the id of the place it sits inside,
               "short"?: how it reads after "the" in a sentence ("posterior air sacs"),
               "to"?: how "goes …" reads for it ("out of the bird", "into the plasma"),
               "notChoice"?: true for a place no answer should be (where things only start, a container),
               "showDirection"?: true where the slides stress one-way flow through it }],
  "paths": [{ "from", "to", "label"? (the structure's name: "primary bronchus") }],
  "things": [{ "id", "name" (as it reads in a sentence: "breath 1", "bicarbonate (HCO₃⁻)"),
               "chip"? (up to 10 characters shown on it: "CO₂", "HCO₃⁻"),
               "mark"? (1 or 2 characters on a dot, named in a legend: "1"),
               "look"?: "main" | "second" }],
  "start": { thing id: place id },  // a thing made by a step has no start
  "steps": [{ "name" (the slide's words for the stage), "cue"? (what happens, never where
                things end up: "the chest expands"), "note"? (one to three sentences, from the slides),
              "moves"?: [{ "thing", "to", "via"? (a place it must pass through: the exchanger) }],
              "makes"?: [{ "from": [thing ids used up; [] when none is drawn], "into": [thing ids made], "at": place id }],
              "becomes"?: [{ "thing", "label" (its new form, up to 12 characters: "Hb·CO₂") }],
              "by"?: the name of the agent that does this step }],
  "agents"?: [{ "name" (as it reads after "Block": "carbonic anhydrase", "the sodium pump"),
                "role": "speeds" (without it the step slows to a trickle: an enzyme)
                      | "needed" (without it the step stops: a valve, a transporter) }],
  "focus"?: the thing the questions follow (the one the slides follow),
  "together"?: why two of a step's moves happen at once, said after that question,
  "blocked"?: what blocking the first agent listed does, in the slides' words (the app asks about that one) }
```

How to lay it out:
- Places sit on cells and never share one, unless one is `in` the other and
  lies within its cells. A place with places inside it keeps one cell free
  for its own name. Put places side by side in the order things travel, so
  paths are short and do not cross.
- `shape` says what kind of place it is: `zone` an open space (outside, the
  plasma), `box` a compartment or tissue, `tube` a duct or vessel, `sac` an
  air sac or bladder, `organ` an organ, `cell` a cell, `site` a spot inside
  one (an enzyme, a receptor, a transporter, a channel).
- Paths are the connections the slides show; a move follows them, by the
  shortest way unless it names a `via`. A place `in` another is joined to
  it without a path. A move with no way between its two places is drawn
  straight across, so add the path.
- Every move of a step happens at once, as in life. Where the slides say two
  things happen together (breath 2 comes in as breath 1 moves on; chloride
  in as bicarbonate out), put them in one step: that is the point the
  student must see, and the app asks about it.
- A step the slides name is its own step, even with no move (binding is a
  `becomes`). Every step `blocked` names must be one of the steps.
- An agent only where the slides name it doing a step (an enzyme that
  catalyses it, a transporter that carries it, a valve that opens for it):
  `speeds` for a catalyst, `needed` where the step cannot go without it.
  Its steps carry `by`; the app works out which later steps lose what they
  need, and `blocked` says only what the slides support.
- Write the `graphic` around it as for any figure: `why` says what to
  follow, `purpose` is `"know"`, `where` gives its slide.
