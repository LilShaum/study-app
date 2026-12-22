---
name: course-file-check
description: The check every .study.json goes through before it reaches the owner, whoever made it (a thread, Duet, a fix pass). Use whenever a course file is generated, edited, merged, gap-filled or re-delivered, and before saying a file is "done", "covered", "checked" or "final".
---

# Checking a course file before he gets it

Why this exists (2026-12-15, the BIOL 365 final): files reached the owner
with flaws he had already logged (wrong slide pointers, reworded course
terms, answers given away, the right answer always the longest), with
coverage claimed from a summary ("did u even look at all the screenshots?"),
and re-delivered about ten times in two hours ("I don't want to import it for
the millionth time"). Every one of those rules was already in the generator
prompt. A rule in a prompt is not a check; this skill is the check.

Run the steps in order. Do not hand the file over until step 6.

## 1. Write down his constraints and state first

One block at the top of your notes, from his own messages (attach their ids):
- **Deadline** in his local time (UTC-7), and the time he has to study the file.
- **Size cap** and what "lean" means for this file (see `WORKING-WITH-ARSHAUM.md`,
  rule 9: each item likely to be asked, or it unlocks recall of others).
- **His state**: what he has already studied, what he will actually open, his device.
- **His criterion** for what goes in, in his words, not your paraphrase.

If the plan does not fit the deadline, cut scope. Never quietly extend time.

## 2. Coverage table, from every source item

List every source item: each slide or section, each line of an exam sheet or
study guide, each screenshot he sent, each sample-exam question form. For each,
where in the file it is covered (item ids) or "not covered, because …".
"Covered" is never claimed without this table. Keep it with the delivery.

## 3. Build in chains, in course order

A gap is filled next to what it builds on: core idea, then applied, with the
explanation pointing to the neighbouring idea. Definitions come before the
questions that use them. No one-and-done item tacked on at the end.

## 4. Run the scripts (never count by hand)

```
node scripts/audit-course.mjs <file> [source.txt] [--examples questions.txt]
```
A file with a **✗** is not handed over: send it back through Fix (or fix it)
and run again. If the student gave past questions, save them as plain text
(numbered, one option a line) and pass `--examples`: the lecture must use
their forms (blanks, NOT, a None option, five options) at least half as often.
The hard questions fail on their own (2026-12-21): resting on one passage, too
few of them, or the right answer longest among them. A script cannot tell a
real join from two quotes side by side (about one hard question in five on
four new lectures), so **read every hard question** and ask "could one passage alone answer it?", the ones the script
lists first; if so, build the join or mark it medium.
It checks the contract and his standing rules: page numbers and "left/right
graph" in student text, written answers that point at a figure "above" (the app
shows none there), plain stand-ins for course terms the slide doesn't use,
two-part stems (judge each: a recall pair is a flaw, an integrated cause-and-
effect or comparison is wanted), the right answer being the longest option, and
a question that names a term defined only in a later section (Learn would ask
it before the term is read: move it, or the definition, then re-run).
Then import the file through the app's own parser (`src/schema/parseCourse.ts`)
and get item counts, figure counts and minutes from the result, not from a list.
Read the app's lecture check on it too (`analyseCourseHealth`): for a file with
a plan (`ideas`) it holds the cards to the plan (key ideas asked too little,
"hard" questions from one slide, cards asking ahead of where their idea or
term is taught), and on any file it flags page numbers, left/right and a
figure "above". A finding there is what he will see on import.

Also remember what the app adds by itself: every figure drawn from a
`diagram` and not marked `purpose: "picture"` (no `purpose` counts too) gets
up to three questions or tasks of its own (`src/lib/figures/questions.ts`), so
count them in the time. Only a multiple-choice question with `on_figure` shows
its figure above it; on a flashcard, written answer or problem the figure is
not shown, so a stem that leans on it fails.

**Terms are read, not only scanned** (2026-12-21). The script knows a few
reworded terms; the fault is any of them. List every term the slides define,
stress or keep using, and read what the cards call each one, in questions,
options, explanations, recaps, titles and figure labels. A term replaced by
other words, plain or fancier, is put back (a gloss beside it is fine), because
rewording it breaks the link between the idea and its term. Report how many
terms were listed and how many cards reword one.

## 5. Look at it in the app

Run the `app-check` skill on the file (`node scripts/app-check.mjs --course
<file> --desktop`: he studies on his PC unless he says phone). It imports the
file, walks every mode, turns every figure in light and dark and flags labels
that touch or overlap. Then look at its figure sheets yourself: no caption or
phase note that states the answer, every value on its scale, nothing cut off.

## 6. Independent check, then deliver once

A second reviewer who did not write the items checks every new or changed
answer against the source itself (slide images, the manual), and the rules
above. Fix, re-run step 4, then deliver.

The delivery note, short:
- what changed, in his words of the topics;
- whether he must re-import (same title and ids keep his progress);
- what was checked against what, and **what was not** (a missing manual, unseen
  handwriting). Never "every answer checked" if a source was missing.

Re-deliver only for a real error, and batch fixes into one delivery.

Then add the file to the generation log, `/mnt/project-files/generation-log.md`
(never the repo): who made it with which model and effort, which prompt, the
conditions (rushed, usage low, a source missing) and every hand edit since. The
owner, 2026-12-14: learn from each file, noting the conditions it was made
under, so the prompt is judged by what it really produced.
