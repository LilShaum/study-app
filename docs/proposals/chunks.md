# What the AI writes, and what the app makes from it

The owner, 2026-12-14 (msg cmsg_012TKv62U96CBtffxTL3wvD2QXxveToSMLHZYczUzyPVrx),
in his words where they matter:

- the AI "generates general shit and the app is what acts as the harness or
  shell that can take this shit and repurpose it", so "there needs to be a
  balance found between the ai generating things exactly as they will be used
  on the app 1 to 1 vs the ai generating less things where each is more built
  out so the app can take each fewer thing and build multiple items from it";
  "it cant be on either end of the extreme" (hard multiple choice needs its
  own wording; one output per card is "too innefficient");
- "use different bits from two or more to make one item", to raise the
  "yield" of each generated chunk;
- new kinds of card may come from this, but only where they "fill some type
  of niche", "not forced because it can be made from chunks";
- above all, change is built into what exists, judged by three tests: clean,
  efficient ("reducing meaningless load on the ai so it can generate better
  files by spending more effort on where it matters"), effective.

Not a spec: it is his picture of the system, and a worry that it does not
work that way. The rants check (2026-12-18) marked it partly missed. This
note answers it with what the app does now, measured, and the picks.

## How to decide

What it is for: a student gets more, and better, studying out of each
lecture, and the AI spends its effort on the cards only it can write. Who
meets it: the AI writing the file (its effort and length), and the student
in every mode. Evidence: the Respiration file made on 2026-12-20
(`prompt-rework/proof2`, 228 KB, 199 items), the session code, and his
past corrections. A pick wins only if it passes his three tests.

## What the app already makes from one chunk

| The AI writes | The app makes from it |
|---|---|
| a `definition` | a card to read, a typed "name the term" question, its mixed-up partner beside it in Review (`pairConfusions`), the glossary |
| an `mcq` | the multiple choice; once answered right, a typed version in Review |
| a figure (`graphic`, `purpose: know`) | the figure, plus sketch, phase and label tasks asked on it (`lib/figures/questions`), and questions joining figures across slides (`chainQuestions`) |
| a flashcard with numbered points | a written answer ticked point by point |
| an `example` laid out as steps | a written answer, asked, not shown |
| a key idea's `recap` in the plan (new, PR 62) | the Key ideas deck |
| the plan (`ideas`, `builds_on`) | Learn's order, the adaptive quiz's order, the lecture check |
| every `explanation`, `distractor_rationale` | the feedback after an answer, in every mode |

So the app is already the "harness" he pictured, and the balance sits
nearer the compact end for terms and figures and at one-to-one for the
cards that need their own wording, as he said they must.

## Where the bytes go (Respiration, 2026-12-20)

| Field | Share |
|---|---|
| `source_excerpt` (the quote) | 19% |
| options of multiple choice | 11% |
| the plan (`ideas`) | 9% |
| `distractor_rationale` | 8% |
| explanations (`text`, `explanation`) | 11% |
| bookkeeping: `tags`, `difficulty`, `id`, `idea`, `source_page` | 11% |

Quotes are not repeated (195 different in 199 items): each card quotes its
own passage, which is what makes it checkable. The cost worth cutting is
the bookkeeping: `tags` (2%) now mostly repeat the section or the `idea`
(26 cards tagged "lung-volumes", the section's own subject).

## The questions, the options, the picks

### 1. Move the balance?

- **A. Leave it.** For: it already sits where his reasoning puts it. Against:
  nothing measured says it is wrong.
- **B. More compact**: drop kinds the app could make (a flashcard from a
  definition). Against: a definition and a flashcard ask different things
  (name it, say it); the owner logged that a term gets both "only if
  justified" (2026-12-07), and that is the AI's call, card by card.
- **C. More one-to-one**: the AI writes the figure tasks itself. Against:
  more length for what the app does well from the figure's data.

**Pick A**, with one later cut: topic `tags` now mostly say what `idea`
says. They are still read (progress by topic, `computeCourseStats`; the
check that a figure has questions on it, `courseGaps`; the Add prompt's tag
list), so the cut is: move those three to read `idea` when a lecture has a
plan, then stop asking for topic tags in planned lectures, keeping the
marks the app needs (`short-answer`, `long-answer`, `study:`). About 2% of
every reply. Clean only once the readers move, so it follows PR 62.

### 2. Cards made from two chunks

Candidates, each judged by whether it fills a gap a student has, not
whether it can be made:

- **Tell two terms apart** from two definitions the plan files under ideas
  that build on each other, or that `related_terms` links: "Which is
  tidal ventilation, not unidirectional?", the two definitions as options.
  Gap: today the mixed-up partner only follows a confusion the student
  already made; this asks before the mistake. Risk: two definitions that
  are not confusable make a trivial card, so only pairs the AI linked.
- **What does this build on?** from `builds_on`: given an idea, pick the
  earlier one it needs. Gap: the connections he asks for ("making
  connections", 2026-11-03). Risk: it tests the plan's wording, a meta
  question, not biology; an exam never asks it.
- **Recap from its cards**: the Key ideas card built from the idea's
  definitions and explain instead of a written recap. Against: tried in
  thought, it reads as a pile of sentences, not the idea's points.

**Pick the first only**, after PR 62 merges, as a Review addition (asked
once both terms are met), measured with the simulator. The second fails
his "not forced" test; the third is what `recap` already does better.

### 3. Micro goals not saved in the file

Pass 1 has the AI work out the teacher's goal for each slide, figure and
bullet (micro) and for the run of slides (macro). The macro goal is saved
(a section's `builds_to`, the plan's ideas); the micro goals are not.
Options: save one line per slide (about 80 slides, 5 to 8 KB more, read by
nothing in the app), or keep them in the AI's thinking, where they already
shape which cards are made. **Pick: keep them out**, because an idea's
`title` is the goal the cards are written to, and a field no part of the
app reads is the bloat he warns about. Revisit if a feature needs them.

## What waits for the owner

Only question 2's pick is a new thing a student sees; it is built after he
says yes. The tags cut is a prompt and code change with no visible effect,
done after PR 62 merges, with a changelog entry.
