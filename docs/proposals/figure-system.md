# The figure system, end to end (2026-12-20)

The owner, on a call (relayed 2026-12-20 21:16Z): his "basic diagrams by
default, plus a richer pass on demand" was a spitball from someone who does
not do UI or code; he wants the best system it points toward, not a worse
copy of the spitball. "Add material, then Figures" confuses: if figures
exist by default, a plain "Figures" option says they don't. Design what
every lecture gets, what the richer pass adds and when a student reaches for
it, how it is named and placed so it reads without explainer text, and
whether a button is even the right shape. Goals: figures that teach hard
concepts and then test them; a premium, intuitive feel.

## What the spitball reaches for

Read for the words he chose:
- **"by default"**: no lecture is ever left without its figures. A student
  who does nothing extra still sees and uses them. Today's plan (pointers
  until a pass is run) breaks this.
- **"on demand"**: the richer figures are worth an extra step only when the
  student wants them, and the step should not be forced on every lecture.
- **"button"**: one obvious act, at the moment it makes sense, not a tab in a
  menu of six. Not literally a button: the shape of the act is open.
- His complaint about the name: the act must say what it **adds**, not name a
  thing the lecture already has.

## The constraint every option lives under

The app has no AI of its own. A figure is drawn by the student's AI chat
from the slides, through a prompt the app hands out and a file pasted back.
So a richer figure always costs one more round trip in a chat that still
has the slides. Three things follow:
1. The cheapest moment for that round trip is **right after the lecture is
   made**, in the same chat, while the slides are there. Later, the chat may
   be gone and the student must re-upload the slides.
2. What the app can add **without** AI is free and instant: every figure the
   AI describes is laid out, stepped through, pushed, cut, played over time,
   asked on (all built 12-07 to 12-20). So the default figures should be as
   many as the AI can describe well, and the app should do the rest.
3. What needs the AI's focus is the figures whose content is hard to
   describe: things moving between places (scenes), curves with sliders
   (models), changes over time with a contrasting case (processes),
   reaction mechanisms, and a redraw of any figure the first pass got wrong.

## The options

**A. Pointers until a Figures pass (the plan as it stood).** Every figure is
"see slide 12" until the student pastes a second prompt.
- For: main prompt about 17 KB shorter; every drawing gets full attention.
- Against: a lecture with no figure work at all for anyone who skips it;
  statistics curves and study results charts vanish (the pass draws a
  handful); breaks "by default". **Ruled out.**

**B. Everything in the main prompt (before 12-17).** One pass draws all.
- For: one paste.
- Against: the Respiration test: the separate pass drew moving and
  switchable figures where the main prompt gave plain boxes or pointers; the
  main prompt carries all 17 KB of rules for every lecture. **Ruled out** as
  the whole answer; kept as the default half of D.

**C. The spitball, as literally built: basic by default, a "Figures" tab in
Add material.**
- For: by default and on demand.
- Against: the name says the lecture has none; it is the fourth of six tabs
  in a sheet nobody opens right after making a lecture; by the time a student
  finds it the chat with the slides may be gone. The worse copy he warned of.
  **Ruled out.**

**D. Two stages of making a lecture, the second offered when it is cheapest.**
- *Every lecture* (stage 1, the main prompt): the figures that are close to
  copying a slide, drawn: pathways and cause chains, cycles, comparison
  tables, study results charts, shaded statistics curves. The app makes
  each one steppable, pushable, cuttable and asked on, with no more AI.
- *In depth* (stage 2): the few figures the lecture rests on, drawn with the
  AI's whole attention: moving figures, sliders, processes with their
  contrasting case, mechanisms, and redraws of stage-1 figures that came out
  thin. The stage-2 rules leave the main prompt (about 6 KB).
- *Where it sits*: not in Add material. It is the next step of making the
  lecture: when the file comes back, the lecture opens with the step waiting
  where the figures are, worded by what it adds ("Draw 4 key figures in
  depth"), one Copy for the same chat. Skipped, it stays on the lecture's
  Diagrams page in the same words, and goes away once done.
- For: never empty; the AI's focus goes where it shows; the extra step comes
  at the one moment it is cheap, and its words say what it adds.
- Against: two pastes for a student who wants the best figures; the main
  prompt keeps about 11 KB of figure rules.

**E. Per-figure "go deeper".** Each figure carries its own action that makes
a one-figure prompt.
- For: precise; the student picks the figure they struggle with.
- Against: a round trip per figure; a tap on a figure that means "start an
  AI chore" is a surprise in the middle of studying. **Not the main path.**
  A figure that is wrong already goes through Fix gaps (the lecture check
  reports it), which is where a one-figure redraw belongs.

**F. The app upgrades figures itself, no AI.** What it can do, it already
does (above). It cannot invent a scene's moves or a curve's shape; those are
facts from slides. **Part of every option**, not one of its own.

**G. An AI inside the app.** One tap, no paste. No backend AI, a cost per
lecture, and the student's slides sent to a server. **Ruled out** for now.

## Is a button the right shape?

The act is "spend ten more minutes of AI to get the key figures in depth".
Its shapes:
- a tab in a menu (C): found by those who look; wrong moment;
- a stage in a flow (D): met at the right moment by everyone, skippable;
- an in-place prompt where the thing is (D's fallback on Diagrams): found
  where the student is looking at figures;
- an action on each figure (E): too granular for a round trip;
- automatic (B or G): no choice, but costs every lecture.

A stage plus an in-place fallback beats a button: the student never has to
know the act exists to meet it, and never meets it when it can't help.

## The critic, and what changed

An independent critic (Opus 5.5, playing the owner and a product designer)
broke D in three places:
1. **Offered after import, optional, it is skipped.** The student is already
   studying; going back to the chat for ten minutes is the task switch he
   skips, ten lectures a week.
2. **D split the kinds by what is hard for the AI, not by what the lecture
   rests on.** For his lectures (biology: respiration, ion and water balance,
   the nervous system) the figures the lecture rests on are exactly the hard
   kinds: air moving through the lungs, a loop, a pathway on both sides. D
   would give those plain boxes by default.
3. **It bolts a second follow-up beside Fix gaps** instead of joining it.

It also noted that moving 6 KB out of a 91 KB prompt is not where the gain
came from: the separate turn with full attention is.

(The owner, same day: he does not use the statistics or psychology lectures;
weigh options by his biology lectures. The earlier "curves and results
charts would be lost" reason is dropped.)

## Pick: H, "finish it in the same chat"

**This changes what he picked at 21:01** (the main prompt stops drawing
figures, keeping only slide pointers, and the Figures step draws them all).
In H the main prompt keeps drawing as today. He chose H afterwards, by
pressing "Test it, then build" (relayed 21:21Z), and the test below is why it
holds: on his biology lectures the main pass drew 6 to 19 figures and the
key-figures pass redrew only the 5 or 6 that move, so pointers alone would
have left most figures undrawn.

- **Every lecture** (the first reply): figures drawn as today, any kind, the
  few most illustrative. Nothing is ever left as only a pointer, and nothing
  in the main prompt is cut on one lecture's evidence.
- **The key figures** (the second reply, in the same chat): the making
  dialog does not close when the lecture comes back. The lecture is saved
  and can be studied at once, and the dialog's next step is the second
  reply: one Copy, built from the lecture just imported (its sections and
  figure ids), the few figures the lecture rests on drawn by importance in
  any kind (moving figures, loops, processes), redrawing first-pass figures
  in place. Then the figures come back into the same dialog. On by default;
  "Study now" leaves it.
- **Later**, if skipped: no Figures tab. The lecture check's one follow-up,
  **Finish this lecture**, carries both what the check found and the key
  figures not yet drawn, as one second turn in the chat. Fix gaps and
  Figures become one action.
- **Named by what the student gets**, not "Figures": the step reads as the
  lecture's second half ("2 of 2: the key figures, drawn to move"), and the
  follow-up as finishing the lecture.

Ruled out: A (empty lectures), B alone (boxes where his lectures need
movement), C (a tab nobody meets, wrong name), D (skipped after import,
split by the wrong rule, bolted beside Fix), E as the main path (a round trip
per figure), G (no AI in the app). Not a button: a step in the flow every
lecture goes through, and one finishing action after.

Before any prompt is cut, the critic's check: run the two-reply flow on two
more of his biology lectures on Opus 5.5 at high effort, and compare the
figures with and without the second reply.

Build order: (1) the making dialog's second half (a step after import,
building the figures prompt from the imported lecture, a paste zone for
the figures reply, "Study now"); (2) "Finish this lecture" joins the Fix
prompt and the figures prompt; (3) the Figures tab leaves Add material;
(4) Help, EXPECTATIONS, What's new; (5) the two-lecture check.

## The test (2026-12-20), and what was built

Run on two of his biology lectures, each in one chat with his slides on
Opus 5.5 at high effort, the figures prompt built from the imported lecture
(`LT=figures npm run lecture-tool`). Files in project files,
`figures/2026-12-20-two-replies/` (never in the repo).

| Lecture | Drawn by the first reply | Key-figures reply | Merged |
|---|---|---|---|
| Ion & Water | 19 figures, 6 drawn | 6 redrawn: 5 moving figures, 1 process | 0 added, 6 corrected, lecture check clean |
| Digestion | 10 figures, 6 drawn | 5 redrawn: 3 moving, 2 pathways | 5 corrected, lecture check clean |

It held: the second reply picked the figures a student must see move (the
countercurrent loop, glucose and fat uptake, protease activation) and left
flows the first reply already drew well. Stepping every moving figure in
the app found faults the at-rest check had missed, all fixed in the
build: things sitting on a place's name, a label under two places, an ion
that seemed to turn into another as places refilled (each thing now keeps
its own seat), long pathway names running off a phone, "What if aquaporins
is blocked". App check after: Ion & Water 40 screens, Digestion 22, 0
problems at any step; all 40 lectures with figures re-checked, 0 problems.

Left for later, from the fresh reviewer: a moving figure cannot show a
value across a place (the gradient down the loop of Henle), so the
countercurrent figure explains it in words; some captions are the AI's
content choices, judged per lecture.

Built as planned, steps 1 to 4. Add explanations asks for no figures.
