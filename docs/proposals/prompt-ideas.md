# The prompt rework: the plan goes into the file

For the owner, 2026-12-17. The decision for you is at the bottom.
The map this starts from: "How a lecture gets made" (flow chart artifact,
https://claude.ai/artifact/EStoobTKYpXosz9uVHpcda).

## What you asked for, and what you argued against

You asked (Dec 14, msg …QXxve; again Dec 17 on the call) for big changes to
how the prompt works, not more patches: hard questions that are hard because
of the thinking, the course's own terms, no giveaway stems or figures, order
that builds a picture, and a prompt that spends the AI's effort where it
matters. You pictured the prompt's note-reading step working out the
teacher's small and big goals and deciding from them what gets cards and how
many, and wondered whether that step exists or cards are made "willy nilly".
You floated a hierarchy of cards and a web of how they connect, and said
plainly: don't force it, don't bolt it on, fold it into a step that already
exists, and judge it as clean, efficient, effective.

You argued against: rules stacked on rules that the output then ignores
(the PSYC fixes were in the prompt and in every Duet pack, and the files
still missed them); a "mega compact" output that loses the angle-specific
hard questions; extra AI steps just for checking (Nov 27); and anything
built for one class or one example.

## How this was decided

- **What the prompt is for:** a file that teaches a student who missed the
  lecture, for any class, from any AI, in one reply the student pastes.
- **Who meets it:** the AI (one reply, 89 KB of rules), then the app (which
  can only use what is written in the file), then the student.
- **Evidence:**
  - The flow chart: Pass 1 and the weight table already are the planning
    step you described. Part of the plan reaches the file (what the lecture
    and each section build to, each figure's why, the term lists in
    `inventory`), but the ideas themselves, their weights and which cards
    serve which idea do not. The file has no field for an idea.
  - The Nov 22 prompt round (`prompt-rewrite.md`) found the same thing from
    the other side: across eight rounds of fixes, rules were skipped under
    load, and what stuck was something written per item (the quote, the
    counted option lengths). A step the model has to write beats a sentence
    it has to remember.
  - Your finals files: every BIOL lecture needed 10 to 15 hard questions
    added by hand (generation log, Dec 15), although the prompt defines hard
    well. Difficulty is a label the AI adds after writing the question, so
    nothing can tell a real "join" from a tagged recall question.
  - Learn has to guess which step a question belongs to by matching words
    between cards (`learnSteps.ts`), which is one root of "out of order".
    Another: every card names its slide, and Learn doesn't use it to order.
  - The whole 89 KB is sent every time. With Diagrams unticked, 15 KB of
    diagram rules still go (`makeKinds.ts` only adds "don't write graphics").
  - The final self-check covers four things and tells the AI not to re-read
    the draft against the rest (`generator.md` 1398–1414).
  - The prompt tells the AI the app looks each quote up on its slide. The
    app never sees the slides; that check is planned, not built
    (`generator.md` 47, `trust.md` step B).
  - The checks for your repeat flaws run only in this project
    (`audit-course.mjs`), and one is wrong: it fails any five-option
    question, which the prompt allows.

## The options

**A. Sharpen and trim the text.** Reword the rules that failed, cut repeats,
move the important ones up. This is what PRs 38 and 58 did.
For: cheap, no app change, no format change. Against: it is the route the
evidence says doesn't stick. It also leaves the plan invisible, so order and
"hard" stay guesses.

**B. The plan goes into the file.** The AI writes its plan first, as a short
list of the lecture's ideas (its Pass 2 inventory, grown into ideas), and
every card says which idea it serves. A hard question is built from two
passages: it quotes both and names both slides. Nothing else about the
reply changes: still one prompt, one reply, one file.
For: it is your "fold it into the note-reading step" idea, made concrete.
The AI already makes these decisions; writing them down costs little and
makes them stick (the Nov 22 lesson). The app can then check the things
rules couldn't, order by idea instead of word matching, and build more from
what is already generated (below). Against: about 5% more output per
lecture (estimated on Respiration: about 40 ideas and one short field on
264 items), a format change that every other prompt and check must learn,
and the AI can tag an idea wrong (so the app treats the fields as a guide
and falls back when they are missing or broken).

*Checked by an independent critic before this went to you.* It caught that
my first draft also had each card label "which side it tests" and a hard
card label "which ideas it joins". Those are tags written after the card,
the same "written then tagged" failure you named, and a recall question can
carry two tags. So both labels are gone. What stays is what shapes the card
as it is written: the idea it serves, and for a hard question two quoted
passages, which a script can verify.

**C. Two replies: a plan, then the cards.** The student sends the prompt,
gets an idea map back, then sends "write the cards".
For: the AI's full attention on planning, then on writing. Against: an
extra copy-and-paste for every lecture, on the one part of the app you
already dislike; it costs more usage, not less. It is also not needed to
get B's benefits, which come from the plan being written, not from it
being a separate reply.

**D. Send only the rules this lecture needs.** The app assembles the prompt
from parts: figure rules only with Diagrams ticked, problem rules only with
Problem sets, and so on.
For: less for the AI to wade through, no change to the output. Against:
alone it fixes attention a little and nothing else.

**E. An AI review pass in the prompt** (write the file, then critique and
rewrite it). Rejected: you ruled out an extra AI step for checking
(Nov 27), and it doubles the output.

## The pick: B, with D and the honest checks

B is the only option that touches the root causes: the plan, how hard is
built, and order. D comes with it because it is mechanical and safe. A
happens inside B: once the plan has a format, the long prose about weights
can shrink, so the prompt gets shorter, not longer.

Tested by your three measures:
- **Clean:** new fields are optional. Old lectures, files from other AIs
  and the Fix and More practice prompts keep working; the app falls back to
  today's behaviour when a card has no idea.
- **Efficient:** the weight table stops being prose the AI must remember and
  becomes a word it writes per idea. Figure, problem and example rules leave
  the prompt when their box is unticked (15 KB for figures alone). Net: a
  shorter prompt for most lectures, about 5% more output.
- **Effective:** each logged flaw gets a check that can fail (table below),
  and the order thread gets a real ordering key.

## What goes into the file

Agreed with the "Rebuild the order questions are taught in" thread, which
reached the same idea map from the ordering side and measured the cost of
not having it (about 55 cards on 9 real lectures ask about a term that is
only defined in a later section). On each section, its ideas in teaching
order:
```
"ideas": [
  { "id": "tidal-ventilation", "title": "one line, in the slides' terms",
    "weight": "key" | "supporting" | "background" | "scene",
    "slides": "slides 12–14",          // optional
    "builds_on": ["ventilation-rate"] }              // earlier ideas only, this section or before
]
```
and on every card, read cards included:
```
"idea": "tidal-ventilation",            // one idea; a card that joins two names the later one
```
Ids are a short name of the idea, not "i7": a name survives 250 cards and a
reply that is cut off and continued; a number drifts. An id the app doesn't
know is dropped, never the card.

A hard question is built from two places: its `source_page` names both
("slides 12, 31") and its `source_excerpt` quotes both passages. The AI has
to find both before writing, which is what makes the question a join, and
the grounding check can confirm each quote. Recall vs apply keeps coming from
the card's type and difficulty, as Learn already does.
One rule comes with it: a card's `idea` is the latest idea it relies on,
its wrong options included, and the card sits with that idea. The order
thread measured why this matters: on Respiration, Digestion and Ion and
Water, all 25 cards that name a term taught in a later section cite an
earlier slide than that term's definition, so ordering by slide fixes none
of them; the card itself reaches ahead. Slide order stays the order of
ideas, not of single cards, and the lecture check flags a card whose idea
comes before a term it names.

Agreed with the order thread on 2026-12-17: an idea lives in exactly one
section, where its slides are taught, and **every card is filed in the
section of its idea**, so the app never moves cards between sections.
Every item carries `idea`, reading cards (definitions, explanations,
examples, figures) included: each idea's reading opens its step in Learn.
The lecture check flags a card whose idea is unknown or listed in another
section.

Your hierarchy idea (definitions under explanations under angle-specific
hard questions) is already in the app as Learn's read, recall and apply, read
from each card's type. It doesn't need a new label; it needs to know which
idea each card is on, which this adds.

A scene-setting idea with no cards is listed with its weight, so
keep-vs-skip (your Dec 7 philosophers ask) is visible and checkable rather
than a silent drop.

## What the app does with it

| Your logged problem | What catches or fixes it |
|---|---|
| Too few real hard questions | Lecture check: a "hard" card quotes two passages from two places; the share of hard stays at least 1 in 4. The quotes can be checked against the slides, so the AI's word isn't taken for it |
| Key ideas asked from one angle only | Lecture check: a key idea with fewer than 3 cards, or only one kind of card, is listed |
| Off-test filler | Scene-setting ideas have no cards; a card on one is a warning |
| Everything marked key | A warning when key ideas outnumber about one per two slides; your teacher notes outrank the weights |
| Out of order | The order thread's engine: slide order first, ideas and `builds_on` to fix what slide order gets wrong |
| A guaranteed key-items deck (Dec 7) | One card per key idea of a unit, from its definition and flashcards, made by the app whatever was ticked |
| Missing a definition, then "why does this matter?" (your web idea) | After a missed definition is relearned, the quiz can bring up a card that builds on it. Later, and only if the quiz work wants it |
| Stand-in terms, page numbers, left/right, figure "above" | The source-free ones move from `audit-course.mjs` into the lecture check, so every student gets them |
| The quote check that doesn't exist | The prompt says what is true today; the real check stays the `trust.md` step B plan |

## Build order

1. Format: the optional fields, read and checked on import (with tests).
2. Prompt: Pass 1 to 3 rewritten around writing the idea list first; the
   weight table becomes the format; a hard question built from two quoted
   passages; the last self-check walks the idea list; the false quote claim
   fixed. Net shorter. Logged in `docs/prompt-changelog.md`.
3. The app assembles only the parts the ticks need (D).
4. Lecture check: the new idea checks, the source-free audit checks, and
   the audit script's five-option bug fixed.
5. Every prompt that quotes the spec (Fix, Even out, More practice, Add
   material, Explain more) and the Duet pack instructions updated; Help,
   EXPECTATIONS, RIPPLES, What's new.
6. Proof before it ships: one lecture you have already studied and logged
   flaws on (Respiration), generated with the old and the new prompt on
   Opus 5.5 at high effort, compared on what can be checked: hard questions
   whose two quotes are really on two slides, cards per key idea, cards that
   rely on a later idea, your repeat flaws, and length. One run each is a
   small sample, so it shows big differences only. That costs about two
   lectures' worth of your usage, so it waits for your yes.
7. The order thread then uses `idea` and `builds_on`; the key-items deck
   ships after the proof.

Estimate: steps 1 to 5 about a day of one thread's work; the proof run
about an hour of generating plus the comparison.

## Decision for you

Which foundation the rework is built on: B (recommended), A, or C. It is on
a card in the thread.
