# How a change gets made

Written 2026-11-27 for the owner and for every session. The owner: "I am
not a software developer nor a manager so I dont know if there are already
well known systems in place for how apps like this get developed and
tested and split across different teams so I fully want you to be able to
help guide me". This is the standard way small product teams work, fitted
to one owner and Claude.

## The roles

A product team splits the work so that nobody judges their own work alone.
Here the roles are played by the owner, the session and its agents:

| Role | Who | Does | Never |
|---|---|---|---|
| **Product owner** | you | Says what and why. Tries the preview on your phone. Says yes to merge. | Has to say how, or check the code. |
| **Lead designer-engineer** | the session (Opus 5.5) | Sizes the ask, plans, designs and builds everything a student sees or feels. | Grades its own work as the only check. |
| **Builders** | agents on Sonnet 5.5 | Scripts, tests, data, searches, mechanical edits to an exact spec. | Touch a screen, a word or a motion. |
| **Design critic** | a fresh Opus agent (`taste-review`) | Reviews the screenshots as a student, never having seen the code or the plan. | Edits anything. |
| **Code reviewer** | `code-review` (and `security-review` where it applies) | Finds bugs in the diff. | Decides the design. |
| **Acceptance** | the session, with `scope-check` | Proves the change is the size you asked for, with before/after pictures. | Counts lines changed as proof. |
| **Automated checks** | GitHub, on every pull request | Build, lint, tests and the dead-code check run by themselves. | Get skipped to make a change pass. |

## The life of a change

1. **Ask.** You say what you want, however you like. It goes into
   `docs/ASKS.md` in your words at once; feedback on something built is
   broken down into `docs/FEEDBACK.md` (`owner-feedback`).
2. **Size it** (`scope-check`): macro, meso or micro, and whether you have
   asked it before. For a big ask, a short contract: what a student will
   notice, what goes, the cheap version not to build.
3. **Plan** (big or unclear asks, ideas, new features and UI changes;
   see "Plan first or just build" below): options argued in
   `docs/proposals/`, one picked with the reason (CLAUDE.md, "Plans for
   reimagining").
4. **Build on a branch**, never on `main`. One pull request per ask, big
   enough to deliver the whole ask.
5. **Check, in this order**: the automated checks (on every pull request
   these include a walk of the built app in a real browser on a
   real-sized made-up lecture: every page opened, a quiz and a practice
   test taken to the end); the app check
   (`app-check` skill: every way to study walked on a phone, both themes,
   every figure turned, on a real lecture) and screenshots of every
   screen it touches; the before/after
   comparison (`scripts/compare-shots.mjs`); the fresh-eyes taste review;
   code review; the before-merge list in `docs/REVIEW.md` (decisions made
   alone listed, a fresh reviewer's pass); then the owner's own test
   (phone, zoomed, both themes, scrolled to the bottom, several taps).
6. **Show you**: a preview you can try on your phone
   (`scripts/preview.mjs`, published as one private link that each round
   replaces) and the review page with before/after pictures, each item
   standing alone, questions at the bottom.
7. **Merge** on your yes. The site deploys from `main` by itself.
8. **Confirm it is live** (the live site serves the change), add a line to
   What's new if a student would notice, and close the ask in ASKS.

A step is done when it is checked, not when it is written. "Done" for the
whole change means merged, live and checked on the live site.

## Between Duet and this project (2026-12-20)

The owner asked for one path from his words to "done", with clear
delegation, checks, plans with reasons, and efficiency that never costs
quality. Duet's doc "How your requests get worked through" is the design;
this is the Arborous part of it.

**Lanes.** Duet's main chat takes in everything he says (voice included),
routes it and brings him decisions. This project owns Arborous. The Duet
workshop owns his other apps and the rules shared across repos.

**Levels.** Work moves down one level at a time and results come back up
one level at a time: him, Duet's chat, this project's coordinator, a
thread, the thread's agents. Agents gather, test and review; they never
decide and never report to him.

**One check at each hand-off, not at every step.** A reviewer on every step
costs far more and finds no more; one check of finished work against a
clear finish line is what helps.

| Hand-off | The check |
|---|---|
| Duet to this project | The relay carries his own message, the finish line and what needs his yes. The ask goes on ASKS.md the same day with its id (A1, A2 …); the reply names the id. |
| Coordinator to a thread | Plan first or just build is decided (below); plan-first work has its plan and reasons before any code. |
| Thread back | The real-app check with screenshots, each ask checked against his words, `docs/REVIEW.md` with its fresh reviewer, at most three fix rounds (then say what still fails), then the gate (part 3). |
| Project back to Duet | One "For Duet:" line: the result first, the proof (live link, PR, pictures), what was not checked. |

**Plan first or just build.** A bug, or an ask with one obvious way to do
it: build, check in the real app, report. An idea or spitball, a new
feature, a UI change, or anything with more than one sensible design: his
goal in his words, two or three designs (at least one past his example), a
fresh critic arguing against them, then one recommendation (step 3 above,
written in `docs/proposals/`). Anything longer than a session, or on Fable:
a plan that opens with his deadline and time, then a finish line and a cost.

**His standing yes.** Inside a direction he has set, a recommended choice
that can be undone goes ahead and he is told after. A new direction or
design pick, a step that cannot be undone, or heavy usage waits for him
(CLAUDE.md, "How an ask travels" and "Merging"). Decisions that need him go to Duet's main chat
as "For Duet:" questions with a recommendation, so Duet can bundle them
into one card; never a pile of cards at once.

**Spend check** before a big run: CLAUDE.md, "Models", sent as a "For
Duet:" question like any other decision.

**One record.** `docs/ASKS.md` and its page are the list of his asks;
`docs/EXPECTATIONS.md` holds each feature's page: how it should work, his
words behind it, and what was decided. A PR that changes how a feature
behaves updates its entry; the fresh reviewer fails it otherwise. Duet
keeps only a one-line index pointing here.

**Lessons go to one home.** A rule about building Arborous goes in
CLAUDE.md with its entry in `docs/LESSONS.md`; a bug that ships twice
becomes a line in `docs/REVIEW.md` or a test. Once a month, rules whose
reason has expired are pruned.

## Why it is set up this way

- **Separate judges.** Whoever builds a screen reads it through what they
  meant. A critic who has not seen the plan sees what a student sees. That
  is why the design critic gets only screenshots.
- **Evidence of size.** A diff of 2,000 lines can still look the same to a
  student. Before/after pictures cannot hide that.
- **Preview before merge.** Feel (swiping, motion, a layout in the hand)
  can only be judged by trying it. Trying it before merge is cheaper than
  fixing it after.
- **Automatic checks on every pull request** catch a broken build or a
  failing test before you ever see it, at no cost to your usage.
- **Everything written in the repo** (asks, feedback, plans, this file),
  because each session starts without the last one's memory.
