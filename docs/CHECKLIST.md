# Before you say it's done

The owner, 2026-12-11: "one thing I just wish my claude was better at … is
like actually working until it makes a good result and knowing when the
result is good … I have to do a lot of long messages and constant reminders
and push backs and telling it to try again". Every rule below was already
somewhere in this repo; sessions skipped them. This page is the short
version every session reads. The long versions stay where they are
(`docs/FEEDBACK.md`, `docs/EXPECTATIONS.md`, the skills).

A Stop hook (`.claude/hooks/stop-check.mjs`) sends a turn that changed
files back once if its report has no **Self-check** list.

**Working from a copy of the repo in a subfolder** (a Claude Duet thread,
or any session that did not start in this folder): the hooks and skills in
`.claude/` do not load there. Read this page and the skills you need
(`.claude/skills/<name>/SKILL.md`) yourself, and run the loop yourself.

## The checklist

Each line is the owner's rule, with where it came from.

### Understanding the ask

1. A question gets an answer, not a build. Thinking out loud is feedback
   against a path, never its spec. (CLAUDE.md, 2026-12-06)
2. If the ask could mean two things, ask one short question first.
3. Build for the kind of thing the example stands for, not the example.
   (FEEDBACK, 2026-11-29: diagrams made "specifically for stats")
4. A big ask gets a change a returning student notices at a glance. An ask
   made before gets a new approach. (FEEDBACK, 2026-11-27; `scope-check`)
5. A correction never becomes a blanket rule; weigh each case.
   (2026-12-11: "another blanket like this is dangerous")
6. Everything the owner said before still applies: reread the ask's entry
   in ASKS and FEEDBACK before building. (2026-12-11: "dont forget
   everything I spend so much time telling you")

### Design and UX

7. Studying gets easier, especially with ADHD; no cheap tricks like
   Duolingo's. (CLAUDE.md, 2026-11-27)
8. Every way to study has one clear use. (CLAUDE.md, 2026-10-21)
9. Phone first: 390 px wide, light and dark, zoomed, scrolled to the
   bottom, several taps in a row. (FEEDBACK, 2026-11-25)
10. Judged by a fresh reviewer who saw only the screenshots, as a student
    with ADHD and 15 minutes. (FEEDBACK, 2026-11-27; `taste-review`)
11. One look across the app: no screen reads as a different app.
    (FEEDBACK, 2026-12-06: round answers "look out of place")

### Diagrams and teaching

12. Teach, then test: slide order, the connections the teacher would make,
    useful even to a student who missed the lecture. (CLAUDE.md, 2026-10-26)
13. An interactive diagram illustrates a concept that is hard the first
    time, then tests it. Playing with it changes what the student
    understands (damage it, watch it fail). Not "move dots to match the
    bar". (2026-12-11; FEEDBACK, 2026-11-29)
14. Diagrams work in any course: tried on at least three subjects, one with
    no maths. (FEEDBACK, 2026-11-29)
15. For lectures, work out why each slide is there. Never skip a slide
    because it is a picture or an aside, and never add notes of your own
    that override the generator prompt. (2026-12-11)
16. Every file in a class uses one title format, checked before handing
    over. (2026-12-11)

### Process and verification

17. No shortcuts: check every item, not a sample, or say exactly what was
    not checked. (2026-12-11)
18. Look before answering: check the real state and give the clear-cut
    answer, no excuses. (2026-12-11)
19. When the owner is asked to judge, show the whole flow in both themes,
    and look at every screenshot before sending. (FEEDBACK, 2026-12-06)
20. A change is not done until what relates to it changes too: the prompt,
    Help, EXPECTATIONS, tests (`docs/RIPPLES.md`). (CLAUDE.md, 2026-11-22)
21. The main session builds anything a student sees; helper agents only do
    scripts, data and tests. (FEEDBACK, 2026-11-25)

### Recording what the owner asks

22. Every ask goes in `docs/ASKS.md` at once, in their words; every piece
    of feedback is broken down in `docs/FEEDBACK.md` before building.
    (CLAUDE.md, 2026-11-25)

## The self-check loop

Run it before saying anything is done.

1. Reread the owner's words for the ask and list each expectation.
2. Run the checks: `npm run build`, `npx eslint src`, `npx vitest run`.
3. Screens: `node scripts/screenshots.mjs <dir>` (every phone screen, both
   themes) and `node scripts/compare-shots.mjs <before> <after>` for before
   and after. Look at every picture.
4. Run `taste-review`: a fresh reviewer sees the screenshots only.
5. Lecture files: read every card, check titles match across the class,
   run the rubric's measured part (`docs/rubric.md`), and account for every
   slide.
6. Score each checklist line that applies, and each expectation: pass,
   fail or not checked, with the evidence.
7. Fix every fail and go back to step 2. After three rounds, stop and
   report.
8. Report the result first, then a short **Self-check** list that names
   anything not checked.
