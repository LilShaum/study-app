---
name: generate-lecture
description: Make an Arborous lecture (.study.json) from a student's slides or notes and fix it the way a student would, through the app's own prompts and checks, then grade it and turn what it shows into prompt changes. Use whenever the owner sends slides or notes to turn into a course, a lecture needs fixing or re-delivering, or a before-and-after test of the generator prompt is asked for.
---

# Making and fixing a lecture

The owner, 2026-11-27, makes courses through this project, so each one also
tests the prompt. On 2026-12-15 he got files "checked" that still had flaws
he had logged, and re-imported one about ten times ("I don't want to import
it for the millionth fucking time"). On 2026-12-20 he asked for one skill
for the whole loop: make it, find what is wrong, fix it, prove it, deliver
once. This is that loop. The rubric is `docs/rubric.md`; the check before
delivery is the `course-file-check` skill; the app walk is `app-check`.
What he wants from a lecture, in his words, is `.claude/rules/app-vision.md`:
read it first.

## Never in the repo, never a copy of the prompt

- Slides, notes and lectures stay in `/mnt/project-files/lectures/<class>/`
  (or the scratchpad), never under the repo, never in a commit.
  `docs/rubric-log.md` takes numbers and ids only.
- **No prompt rule is written into this skill or into a brief.** The prompt
  is always built from the repo's code at the commit that is live (`git
  log -1 origin/main`), with the tool below. A rule copied into a skill
  drifts from the prompt the app hands out, and then the file tests a
  prompt no student has (the Duet packs of 2026-12-15 did this). Note the
  commit in the generation log.

## The tool

Every step runs through the app's own code, so what you see is what a
student gets. Paths are files outside the repo.

```
LT=prompt NOTES=notes.md OUT=prompt.md [KINDS=mcq,flashcard] [STUDIES=1] npm run lecture-tool
LT=check FILES=a.study.json[,b.study.json] npm run lecture-tool
LT=fix COURSE=lecture.study.json OUT=fix-prompt.md npm run lecture-tool
LT=merge COURSE=lecture.study.json REPLY=reply.txt OUT=fixed.study.json npm run lecture-tool
```

`check` prints the app's lecture check (what he sees on import) and the
numbers a before-and-after compares: items by kind, hard share, right
answer longest, ideas and key ideas with their recap and explain, and
stand-in words for the course's terms.

## 1. Constraints and source first

Before anything, write down his deadline (his time, UTC-7), the time he has,
the size cap, what he has already studied, and which lectures the exam
covers; generate only what was asked (`course-file-check` step 1). Then
profile the source (`docs/rubric.md` §1): `pdftotext -layout`, and a few
slides as images (`pdftoppm -png -r 60 -f N -l N`), because text alone hides
the figures.

## 2. Make it the way the app does

- `notes.md` is what the student would type in the app's box: their
  teacher notes, example questions, title and class. Build the prompt with
  `LT=prompt` and the kinds and studies setting the student would tick.
- Run it in a fresh session (an agent with `model: opus`, `effort: high`,
  the model and effort named, CLAUDE.md "Models") that gets the prompt file
  as the student's message and the PDFs as attachments, and is told not to
  open anything else. Ask it to write the start and end time, and what in
  the prompt was unclear: that list is prompt feedback, read it.
- Keep the raw reply untouched as `raw.study.json`: it is what gets scored.
  The thread asks the owner before a run unless the run was already asked
  for: one lecture costs about 30 minutes of his usage.

## 3. Find what is wrong

1. `LT=check` on the raw file. Every finding is what he would see.
2. `node scripts/audit-course.mjs raw.study.json slides.txt`, with
   `--examples questions.txt` when the student gave past questions. Any ✗
   goes back in step 4.
3. The rubric's measured part and the judged part on every gradable item,
   never a sample (`docs/rubric.md` §2–3; report how many were read),
   with the slides open. Write every 0 down with its item id and what the
   slide says.
4. Read what no script catches: a stem a student cannot answer cold, a
   wrong option nobody who studied would pick, a key idea missing, any of
   the course's terms reworded (`course-file-check` step 4). The
   lecture check cannot read meaning; you can.

## 4. Fix it the way a student would

The student's way is the app's Fix: it sends back what the check found.
Do the same, so the repair tests the Fix prompt too.

1. `LT=fix COURSE=raw.study.json OUT=fix.md`. Send `fix.md` to the **same**
   agent that made the file, or a fresh one with the PDFs (as a student
   whose chat is gone would).
2. Save its whole reply, verdict and all, and `LT=merge` it: that is the
   app's Apply.
3. `LT=check` again. One Fix round, two at most. What survives two rounds
   is a prompt or a check fault: log it (step 7), and fix the file by hand
   only if he needs it now, saying so in the log.

Never fix by hand what Fix can fix: a hand fix hides the fault from the
prompt and from every student without this project.

## 5. Prove it

Run `course-file-check` (coverage table, independent answer check) and
`app-check` on the fixed file, light and dark, and look at the pictures.

## 6. Deliver once

Give him the file from `/mnt/project-files/` with a short note: what it
covers, whether to re-import (same title and ids keep progress), what was
checked and what was not, and what the check still says and why it stays.
If the raw file had faults, say what Fix changed.

## 7. Log it and change the prompt

- `/mnt/project-files/generation-log.md`: model, effort, prompt commit,
  conditions, Fix rounds, every hand edit.
- `docs/rubric-log.md`: the scorecard.
- A fault that survived Fix becomes a prompt change only by
  `docs/rubric.md` §4 (general, smallest, where the rule already lives), and
  a rule that did not hold in the prompt gets a check in
  `src/lib/checks/` that Fix acts on (2026-12-20: a fault outlived three
  rewordings of its prompt rule and went only with a check). The change and
  the check are for the kind of fault, measured on every case in the file,
  never for the one card or term where it was noticed (2026-12-21).
- A before-and-after test reruns the same notes on both prompts (the old one
  built from main, the new from the branch), each in a fresh agent, and
  compares them with `LT=check FILES=old,new`.
