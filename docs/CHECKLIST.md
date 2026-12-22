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

### The big picture

1. Keep the owner's goals and the whole app in view: every change serves
   what the app is for (CLAUDE.md, top) and how a student will actually use
   it, not just the task in front of you. (2026-12-11: "always have the
   goals in mind and the bigger picture in mind and how students will use
   it")
2. What exists is the floor, not the goal. Never ship something worse than
   the current version or a proof of concept; say what is wrong with it,
   fix that, and build up from it. (2026-12-11: "they shouldnt be our
   peak/goal, they should be our base")
3. Judge every feature or idea on two measures: how high-yield it is
   across subjects, and how useful, illustrative and eye-opening it is.
   Something niche but very useful in its subject (organic chemistry's
   mechanisms) stays, with its niche named. Tweaks aim at whichever measure
   is weak, beyond bug fixes; what is low on both and cannot be improved
   gets cut. (2026-12-11)
4. Look for the small, nuanced issues on purpose, since one of them can
   ruin a feature that is otherwise right. (2026-12-11: "taking the time
   to notice nuanced issues that may be small but can ruin things")

### Understanding the ask

5. A question gets an answer, not a build. Thinking out loud is feedback
   against a path, never its spec. (CLAUDE.md, 2026-12-06)
6. If the ask could mean two things, ask one short question first.
7. The owner's examples paint the picture; they are almost never the spec.
   Build for the goal behind them and go beyond, never exactly the example.
   The fix, the check and the count cover every case the reason behind the
   example covers. (2026-12-11: "my examples are not instructions on what to
   do"; WORKFLOW, "His feedback becomes a general rule", 2026-12-21)
8. A big ask gets a change a returning student notices at a glance. An ask
   made before gets a new approach. (FEEDBACK, 2026-11-27; `scope-check`)
9. A correction never becomes a blanket rule; weigh each case.
   (2026-12-11: "another blanket like this is dangerous")
10. Everything the owner said before still applies: reread the ask's entry
   in ASKS and FEEDBACK before building. (2026-12-11: "dont forget
   everything I spend so much time telling you")

### Design and UX

11. Studying gets easier, especially with ADHD; no cheap tricks like
   Duolingo's. (CLAUDE.md, 2026-11-27)
12. Every way to study has one clear use. (CLAUDE.md, 2026-10-21)
13. Phone first: 390 px wide, light and dark, zoomed, scrolled to the
   bottom, several taps in a row. (FEEDBACK, 2026-11-25)
14. Judged by a fresh reviewer who saw only the screenshots, as a student
    with a real limit: short on time, tired, or easily distracted. (FEEDBACK, 2026-11-27; `taste-review`)
15. One look across the app: no screen reads as a different app.
    (FEEDBACK, 2026-12-06: round answers "look out of place")
16. Elegant, not bolted on: how a thing works should be clear from how it
    looks, feels, where it sits and how it is presented, adding to the
    premium feel. Never an abrasive always-there button with unclear,
    "artsy" explainer text full of em dashes (CI: `ui-dashes.mjs --check`). For any fix, find the root
    cause and the cleanest structural change, not another rule or check.
    (2026-12-11)

### Diagrams and teaching

17. Teach, then test: slide order, the connections the teacher would make,
    useful even to a student who missed the lecture. (CLAUDE.md, 2026-10-26)
18. An interactive diagram illustrates a concept that is hard the first
    time, then tests it. Playing with it changes what the student
    understands: they change something and see what follows from it. A task
    that only copies a value or a position teaches nothing. (2026-12-11; FEEDBACK, 2026-11-29)
19. Diagrams work in any course: tried on at least three subjects, one with
    no maths. (FEEDBACK, 2026-11-29)
20. For lectures, work out why each slide is there. Never skip a slide
    because it is a picture or an aside, and never add notes of your own
    that override the generator prompt. (2026-12-11)
21. Every file in a class uses one title format, checked before handing
    over. (2026-12-11)

### Process and verification

22. No shortcuts: check every item, not a sample, or say exactly what was
    not checked. (2026-12-11)
23. Look before answering: check the real state and give the clear-cut
    answer, no excuses. (2026-12-11)
24. When the owner is asked to judge, show the whole flow in both themes,
    and look at every screenshot before sending. (FEEDBACK, 2026-12-06)
25. A change is not done until what relates to it changes too: the prompt,
    Help, EXPECTATIONS, tests (`docs/RIPPLES.md`). (CLAUDE.md, 2026-11-22)
26. The main session builds anything a student sees in the app; helper agents
    only do scripts, data and tests. (FEEDBACK, 2026-11-25) They may also
    write course files, checked afterwards. (WORKFLOW, 2026-12-21)

### Recording what the owner asks

27. Every ask goes in `docs/ASKS.md` at once, in their words; every piece
    of feedback is broken down in `docs/FEEDBACK.md` before building.
    (CLAUDE.md, 2026-11-25)

## The self-check loop

Run it before saying anything is done.

1. Reread the owner's words for the ask and list each expectation.
2. Run the checks: `npm run build`, `npm run lint`, `npm test` (CI also runs
   `npm run knip` and checks `npm run codemap` is current).
3. In the app: `node scripts/app-check.mjs` (the `app-check` skill: every
   way to study on a phone, light and dark, every figure), and
   `node scripts/compare-shots.mjs <before> <after>` for before and after.
   Look at every picture.
4. Run `taste-review`: a fresh reviewer sees the screenshots only.
5. Lecture files: the `course-file-check` skill. Read every card (the
   rubric's judged part on every gradable item, never a sample), check titles
   match across the class, run the rubric's measured part (`docs/rubric.md`)
   and `scripts/audit-course.mjs`, and account for every slide.
6. Score each checklist line that applies, and each expectation: pass,
   fail or not checked, with the evidence. For a new feature or idea, say
   where it stands on yield across subjects and on teaching value, and
   whether it beats what it replaces.
7. Fix every fail and go back to step 2. After three rounds, stop and
   report.
8. Report the result first, then a short **Self-check** list that names
   anything not checked.
