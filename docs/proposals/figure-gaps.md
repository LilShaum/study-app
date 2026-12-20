# Closing the gap to the proofs of concept he liked (2026-12-20)

The owner (2026-12-11, `docs/FEEDBACK.md`): the proofs of concept are "our
base … not build shit worse than them". An audit on 2026-12-20 put his
favourites from his BIOL 365 Midterm 2 file side by side with what a lecture
made today gets. Each of the three below is a hand-built `interactive`
figure that no prompt can make, and the app's own version teaches less:

| His figure (Midterm 2) | What it lets him do | What a made lecture gets |
|---|---|---|
| 3, Touch and pain from the feet (`system`) | Cut the left or right half of the cord at T10, send touch and pain from each foot, see Brown-Séquard come out (touch lost on the cut side, pain on the other) | Fig 2: one straight chain, "Crossing in spinal cord" as a box; nothing has a side; cut-and-send only once two pathways are joined, and then never by side |
| 23, Blood-pressure loop (`loop`) | Stand up suddenly, watch pressure fall and come back; cut a nerve and watch it stay down | "Push a part": arrows say which way each part goes, once. Nothing plays out, nothing can be cut |
| 24, Along the vessels (`linked`) | Tap a vessel and read pressure, total area and speed together; raise cardiac output and every speed rises, capillaries stay slowest | A table, if the slides have one. No linked view |

## How this is decided

What each is for: the eye-opener the proof gave (a side that follows from
where a pathway crosses; a loop that holds only while every link works; the
slowest flow where the total area is largest). Who meets it: a student on a
phone in Learn, then asked in Review and Practice. The bar (CLAUDE.md):
general, never built for this one example; the shell in the app and the
prompt light; nothing the slides do not state (no invented gains or
numbers, the reason the gallery's versions could not be generated).

## 1. Sides and crossings (the lesion)

**What generalises.** Paired left and right structures with pathways that
cross the midline at a known place: every sensory and motor tract, the
visual pathway (optic chiasm), hearing, the autonomic outflow, and outside
neuroscience any mirrored circuit. The lesson is always the same: a cut on
one side loses what has already crossed from the other side and what has not
yet crossed from this one.

- **A. The prompt writes both sides** (parts with `side`, positions, crossing
  links). For: no app guessing. Against: the generator already draws one
  pathway per slide under every prompt (2026-12-11); doubling every pathway
  is the kind of heavy prompt work he asked to avoid, and positions were
  where hand-written figures went wrong.
- **B. The prompt marks where a pathway crosses; the app mirrors it.** A
  link may say `"crosses": true` where the slides say the pathway crosses
  the midline (one word, only where the slide says it). The app draws the
  pathway twice, left and right, the crossing link going to the other side,
  with a midline between; joined pathways share parts per side. Cutting a
  part on one side stops what runs through it there. For: one optional field,
  the drawing and the mirror are the app's. Against: only for pathways that
  really are paired; a pathway with no crossing stays single.
- **C. Keep one chain, add a "which side?" question in words.** Cheap and
  the cheap version: it asks the lesson without showing it.

**Pick: B.** It is the proof's act on any paired pathway, from one word the
slide states. A cut can also fall on a link (a tract or nerve drawn as an
arrow, the arcuate fasciculus), which the proof needed and the app could not
do: tapping a link cuts it.

## 2. A loop that plays out over time

- **A. The generator writes the set point, gain and disturbance** (the
  gallery's way). Against: the gain and leak were tuned by hand; the slides
  never state them; "never invent a consequence".
- **B. Signs only, played as a shape.** A loop of raise and lower links
  (already written) is disturbed at its first part; the change goes round
  link by link, each part marked up or down as it arrives; a small trace of
  the disturbed part dips and comes back (negative feedback) or keeps going
  (positive), labelled as a shape, not to scale. Cut a link and the trace
  stays where the disturbance left it, with the line "nothing brings it back".
  For: the proof's act from facts already in files; nothing invented.
  Against: no numbers on the trace, so "how far, how fast" is not taught
  (the slides rarely give them).
- **C. Leave push as it is.** The cheap version.

**Pick: B**, beside the existing push.

**Built (2026-12-20):** inside Push a part rather than as another button: a
push on a loop part draws the trace under the result; the loop's arrows turn
blue to cut; the words say what the loop was doing. On his files only two
native figures have a fully signed loop (ASTR L04 CO₂ thermostat, BIOL Ion and
Water Balance filtration control); the blood-pressure loop he liked is a
hand-built gallery figure, so new lectures need signed loop links to get it.

## 3. Linked views

- **A. A new `linked` kind the generator writes, with formulas.** Against:
  the velocity formula was hand-written; a generator's formula is silently
  wrong when wrong.
- **B. Inside tables of amounts.** A table of amounts over ordered
  categories (vessels, stages, layers) with two or more number columns is
  drawn as stacked charts sharing one row of categories; tapping a category
  reads every column there. A column the slide states as a ratio of two
  others may say so (`"ratio": ["flow", "area"]`); only then is there a
  slider, on the numerator. For: tables already carry the numbers; one
  optional field; a slider only where the slide gives the relation.
  Against: a table with unlike categories (not an order) is left as it is.

**Pick: B.**

**Built (2026-12-20), the first half:** `together` and the All together view;
a table with an axis keeps up to eight things (the prompt says so). The
`ratio` field and its slider are not built: on his files no table yet has
two amount rows in an order (only two ASTR tables have two amount rows, and
neither names an axis), so the slider waits until a real lecture has a table
that states a ratio.

## Build order

1. Link cuts, then sides and crossings (his favourite), checked on his BIOL
   nervous-system and PSYC lectures and on a non-neuro pathway.
2. The loop played as a shape.
3. Linked views inside amounts.

Each ships with the prompt's one optional field (where one is needed), the
lecture check, Help, EXPECTATIONS and What's new, and is checked in the app
on every lecture with figures (LESSONS 2026-12-20). The prompt words go in
the `<!-- kind:graphic -->` blocks after telling the prompt-rework thread.
