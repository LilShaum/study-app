# Fill-in tables

The owner asked twice (2026-12-07, 2026-12-11) for comparison tables to come
back as something you fill in, by typing or dragging, instead of vague
questions about them. On 2026-12-12 he also said a lecture's tables are
usually a summary to read, not a grid to memorise, and the app's own table
questions were taken out. An app-made fill-in (Duet's PR 30) was folded into
PR 70 and left out for that reason. This plan reconciles the two asks.

## What it is for

A table on a slide earns a fill-in only where it carries a contrast the
lecture teaches: Broca's against Wernicke's on speech and comprehension, the
three kinds of inhibition on what they are based on. Filling those rows back
in tests *which thing has which property*, the contrast an exam asks, and
the reason shown after turns the cell into a connection rather than a fact
to recite. Every other row is context and is only read.

## How to decide which rows

Counted on real lectures (PSYC 351, ASTR 201, BIOL 365, STAT 255, 2026-12-20):
every comparison table already carries `purpose: "know"`, so that mark cannot
tell a table to learn from a summary. Something per row is needed.

| Option | For | Against |
|---|---|---|
| A. The app fills any row that differs, from what every table has (PR 30) | No prompt change; works on every old lecture | It is exactly the grid memorising ruled out on 12-12: the row picked is whichever differs most, not what the slides stress |
| B. The generator writes a separate fill item with its own blanks | Full control | A new item kind duplicating the figure; heavier prompt; a bolt-on |
| **C. The generator marks the rows the slides stress with a one-line `why`; the app fills only those and shows the `why` after** | One optional field on a row the prompt already describes; the reason is narration the lecture lacked (CLAUDE.md, slides are a narrated lecture); the 12-12 rule holds, since a row without one is never asked | Lectures made before get no fill-ins until re-made |

**C wins**: it is the only one that respects both asks, the AI's effort goes
into the one sentence a student most needs (why they differ), and the app
keeps the work of making, marking and scheduling the task.

## Type or drag

Both, by when the student meets it (Learn's order, Recall easy to hard):

- **Learn** (first meeting): the stressed rows' values are set out; drag
  each into its cell, or tap a cell and pick from that row's values, which
  open under it.
- **Review, Practice, Today, the quiz**: a row of words (each cell three
  words or fewer) is written, graded like a written card: a typo is
  forgiven, a value from another cell never is. A row of sentences is still
  placed, since nobody types a sentence back word for word.

Right only when every cell is, so Review brings back a table half known.
The practice test leaves it out, like every task done on a figure.

## Pipeline

- Prompt (`prompts/generator.md`, Compare): `rows[].why` on stressed rows only.
- Schema (`schema/diagram.ts`): `why` kept, trimmed, empty dropped.
- App: `lib/figures/modes.ts` (`fillableRows`, `canFill`, `fillRows`,
  `typeable`, `markFill`), `lib/figures/questions.ts` (ask kind `fill`),
  `FillTableView`, `FigureTaskCard` (typed outside Learn); the read view
  shows a row's `why` under it.
