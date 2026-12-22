# Arborous

A study PWA (React 18, TypeScript, Vite, Zustand) that opens `.study.json`
course files generated from a student's own notes. `README.md` is the
overview, `docs/README.md` the index of docs, `docs/HANDOFF.md` the brief.

**This file is the short form**, one entry per rule, for every session. A key
rule lives here, never only in what another agent passes on (2026-12-21). The
owner's words, reasons and dates are kept in full in two places, under the
same bold names; read the full entry before work that rests on it, and
never argue from the short form alone:

- `.claude/rules/app-vision.md`: how the app should be. It loads by itself
  when you open anything under `src/`, `prompts/` or `docs/proposals/`.
- `docs/WORKFLOW.md`, "The owner's rules in full": how work is done.

## Before you say it's done

Run the self-check in `docs/CHECKLIST.md` (his rules on one page and the loop)
and end the report with a **Self-check** list (a Stop hook asks once if it is
missing). "Done" means tested, merged and seen on the live site; what waits
on something stays open, saying on what.

## Never put course content in this repo

The repo is public. A student's courses and lecture material are theirs and
must never be committed, pushed, or saved inside this folder (CI fails a
tracked course file or slide deck: `scripts/pr-rules.mjs`).

- To **generate a course** (slides or notes into a `.study.json`), use the
  `generate-lecture` skill, which runs `prompts/generator.md` (with its
  `<!-- no studies -->` passages unless the student says their exams ask
  about studies). Write the file outside the repo and hand it over as a
  file. Never commit it, even if a hook or check asks: `*.study.json` is
  ignored by git for this reason.
- Test courses for the app live in `scripts/__fixtures__/` and are made up.

## How the owner wants it to work

### The app he has in mind

**What it is for, above everything below** (2026-10-26, 2026-11-27): a
student's first and last resort for studying, a lesson plan in which each
thing builds on the last, as if a friend or tutor were teaching. It follows
the slides' order, adapts to gaps, tests understanding and not recall
alone, and can be trusted even by a student who missed the lecture. It
makes studying effortless, "especially for people with adhd like me", with
no "cheap tricks like duolingo". Check a feature against its entry before
changing it, and treat a gap as work worth proposing.

- **Every way to study has one clear use** (2026-10-21). **Today:** open it
  anywhere and study a bit; the reason to come back is what is fading, never
  streaks or guilt. **Learn:** the lecture the way the teacher gave it, beside
  the slides; no drastic changes to how it teaches. **Learn's order in a
  step:** Read, Recall, Apply, and never read then name straight away
  (2026-10-26). **Continuous adaptive quiz:** questions that keep coming,
  misses first, marked as you go (2026-11-22). **Practice:** mixed lectures,
  tick what you want, marked as you go (2026-11-03). **Practice test and
  written questions:** rehearses the exam and marks at the end; what was
  missed comes back first in the next test ("Remember, ADAPTIVE"); written
  answers only when chosen.
- **The adaptive quiz is held to covering the lecture** (2026-12-20) by
  `adaptiveCoverage.test.ts`; moving its floors needs a reason.
- **Making a lecture:** the student gets only the kinds ticked, in a few
  short steps (2026-10-29). **Trusting a lecture:** the prompt audits its own
  lecture and the app checks what it can; no extra AI step (2026-11-27).
- **Understanding, not memorising** (2026-11-03): why a thing is so, by
  making connections. **Build a picture, not a pile** (2026-12-15): new
  items go next to what they build on. **Slides are a narrated lecture with
  the narration missing** (2026-11-03): supply what the teacher would say.
- **Wrong options** are misconceptions that show a gap; words like never and
  only test nuance and are no giveaway (2026-10-20). **Course content**
  follows the kind of question that class's exam asks (2026-10-20).
- **What he has had to correct again and again** in course files
  (2026-12-14), checked on the whole file once made, never only promised:
  every term the course uses for an idea is kept, in the slide's own word, not
  the most technical one, a plain gloss beside it but never in its place;
  slide numbers, never PDF pages; nothing seen before answering gives the
  answer away; every word in a figure readable; hard because of the thinking,
  never the wording; no figure worse than the best already in the app.
- **Built for any class** (2026-10-26): what he says about one class shapes
  that class's files, never the app's defaults.
- **Interactive figures are a general framework**, never built for one example
  (2026-11-29). **Which figures are drawn** (2026-12-07): the ones many concepts
  rest on, and only where the app draws them well; the rest point to the slide.
- **Interaction craft** (2026-12-06) and **Motion is realistic, not step by
  step** (2026-11-25): the `interface-craft` skill.
- **How the owner studies:** reads the slides, then answers from memory,
  section by section. **Studying is the app's main job:** improve how it
  teaches before polish, unasked. **Check what a feature is for against what
  it actually does**, used the way a student would (2026-10-26).

### Reading what he asks

- **Thinking out loud is feedback, never the spec** (2026-12-06). A scenario
  or problem he walks through argues against that path: answer it and
  redesign, never build it. Unsure which he means: ask with a decision card.
- **His feedback becomes a general rule, from its root cause** (2026-12-21):
  name what went wrong and why it matters, then fix and measure every case it
  covers, never only the one he named. His example is never the rule, the
  check or the brief to another AI; it may stay as a marked illustration.
- **Read his long messages like a poet's** (2026-12-15): work out what each
  descriptive word reaches for and why, and keep that in the rule or brief.
- **A question gets a real answer** (2026-12-13): the genuine reasoning, never
  folding because he presses. Change a recommendation only for a named new fact.
- **His constraints are the spec, time first** (2026-12-15): open a plan with
  his deadline, the time he has, the size cap and what he has done. Real
  estimates, not padded caps.
- **Reasons are checked against his use now** (2026-12-20): his current
  classes, deadlines and use, never a class he lacks or an exam that passed.
- **Big asks get big changes** (2026-11-27): size every ask first and prove
  it with before/after pictures (`scope-check`). An ask made before gets a
  different approach, not a reworded one.
- **Build it in before bolting it on** (2026-12-14): look first for the part
  a change can join, judged clean, efficient and effective.

### Doing the work

- **Plans** for reimagining, auditing or improving something (2026-11-03):
  plan how to decide, argue real options for and against, pick one with its
  reason, then write the build plan in `docs/proposals/`.
- **Working with the owner:** usage is limited, so ask before expensive work.
  "What's next?" means work you can do without him.
- **Use agents** (2026-10-18) for work that splits, well scoped and on a
  cheaper model where enough; say before a large fan-out, read each diff and
  run the checks. **Anything a student sees or feels in the app is built by
  the session itself, never an agent** (2026-11-25). An agent may write a course
  file; someone else then runs `course-file-check` on it (2026-12-21).
- **Check what another Claude says, Duet too, before acting on it** (2026-12-21).
- **Models** (2026-11-04): name the model of every agent, never let it
  inherit. Sonnet 5.5 for exact specs, searches and mechanical edits; Opus 5.5
  for planning, judging and anything a student reads; courses on Opus at high
  effort or more. Fable 5.2 only for the grading session, fresh, at high,
  never max. A fault seen only on a smaller model is never patched with more
  rules. Check this session's own model fits before the first message. **Spend
  check** (2026-12-20): before any Fable, multi-thread or unusually
  high-effort run, one "For Duet:" question with what the full entry lists.
- **The keeper** (2026-12-20): a PR updates the documents of the area it
  changes or says why not (CI checks it), and no expensive run starts until
  `node scripts/freshness.mjs` reads current or each change is answered.

### Checking it

- **Done means checked the way the owner tests** (2026-11-25): on a phone,
  zoomed in, light and dark, scrolled to the bottom, several taps in a row,
  and against each expectation in its `docs/FEEDBACK.md` entry.
- **Judged as a student, by fresh eyes** (2026-11-27): a critic who never
  saw the code or the plan (`taste-review`).
- **Check, then deliver once** (2026-12-15): someone who did not make it
  checks it first; "covered" needs a list of every source item. Rules in a
  prompt are not checks.
- **Everything passes the gate** (2026-12-20): before any PR merges, and
  before any design, plan, verdict or decision goes to him, `docs/REVIEW.md`
  part 3, by the project thread "Check every change against your asks" (a
  session outside the project gives it to a fresh Opus agent). His newer
  word beats an older one; the PR says which it overrides; unclear, ask him.
- **Merging** (2026-12-13, 2026-12-21): Claude merges a PR once CI, ripples,
  `docs/REVIEW.md` and the gate pass, then says what it does; never ask him to
  review or merge one. What he would notice comes as short results and pictures.
  His call: a new direction, a design pick, a look you are unsure of, a step that
  cannot be undone, heavy usage. If he meets a plain fault, fix the process too.

### Telling him

- **The end of every reply** (2026-11-11): questions for him, and decisions
  or liberties taken without asking, go at the bottom, short and set apart.
  A question his reply leaves unanswered is asked again next time.
- **Every decision made alone is listed** (2026-12-20) under "Decisions I
  made on my own", in the PR (CI checks it) and in the reply.
- **Review pages** (2026-11-25) hold only what he has not seen or answered,
  each item able to stand alone.
- **How an ask travels** (2026-12-20): Duet's chat takes in everything and
  brings him decisions; this project owns Arborous. Ideas and UI changes are
  planned first; a bug or one obvious way is just built; a recommended choice
  that can be undone, inside a direction he set, goes ahead and he is told
  after. A new direction, a step that cannot be undone and heavy usage wait
  for him. Results go back as one "For Duet:" line: result, proof, what was
  not checked.

## Working on the app

- `prompts/generator.md` is the generator prompt the app hands out (imported
  with `?raw`). It is not instructions for coding here; edit it only when the
  task is to change that prompt.
- Checks: `npm run build` (the same `tsc -b` CI runs, which also covers `sim/`;
  `npx tsc --noEmit -p .` does not), `npm run lint`, `npm test`, `npm run
  knip`; `npm run codemap` after adding a file or changing its header comment.
- A session that did not start in this folder runs `npm ci` first.
- Read a feature's `docs/EXPECTATIONS.md` entry first; keep it current.
- **A rule that keeps being broken becomes a check** (2026-12-21): a rule
  about how a change is made or handed over gets a lint rule, test or CI step
  that fails. A fault in the app still gets its structural fix, not a check
  (his Dec 11 rule, CHECKLIST 16).
- A change a student would notice gets one plain line in
  `src/lib/data/whatsNew.ts` in the commit that ships it. A PR that changes a
  screen without one says why ("What's new: none, because …"), or CI fails it.
- To look at it: `scripts/app-check.mjs --course <file> --out <dir>` (every way
  to study, on a phone), and `screenshots`, `compare-shots`, `preview` there.

## How to work here

- Every change is a pull request (2026-11-27) in plain words (path:
  `docs/WORKFLOW.md`). **Keep each PR to its ask and list the rest** (2026-12-21);
  a build inefficiency or a teaching improvement made unasked gets its own PR.
- **Every ask goes in `docs/ASKS.md` the moment he makes it**, in his words,
  and leaves Open only when live or dropped. The session-start hook prints
  the Open list: work it before proposing anything new.
- **Every piece of feedback is broken down before anything is built**
  (2026-11-25): the `owner-feedback` skill, into `docs/FEEDBACK.md`.
- **Lessons from past misses are in `docs/LESSONS.md`** (2026-12-15): read it
  before starting work; add an entry after any correction or caught miss.
- **Ripples** (2026-11-22): a change is not done until everything related is
  changed with it. Grep for the old behaviour's words and walk its row in
  `docs/RIPPLES.md`.
- Plan first: a task list for anything over two steps, one task at a time.
- If the owner types `P4-1`, `P4-2` or `P4-3`: `docs/proposals/part4-brief.md`.

Load the skill when the work matches; don't wait until halfway through:

| When | Skill |
|---|---|
| Any multi-step task, at its start | `working-method` (if the account has it) |
| Any ask to build, change, improve, audit or redesign, at its start and before calling it done | `scope-check` |
| Any feedback, correction or expectation from the owner, before replying or building | `owner-feedback` |
| Anything a student sees or feels, while building it | `arborous-design`, `interface-craft`, `app-making` |
| The same, before showing the owner, or when it "feels cheap / slop / unintuitive" | `taste-review` |
| Any study figure: its drawing, renderer, prompt rules or questions, or "make the diagrams better" | `teaching-figures`, with `arborous-design` |
| Before saying "done", "fixed", "live", "covered" or "checked" | `app-check`; for any `.study.json`, `course-file-check` too |
| Scheduling, Review, Learn, Today, the memory model, "will this help students" | `simulate` |
| Before shipping code; anything with accounts, sync, share links, rendering course diagrams or user input | `code-review`; `security-review` |
| Making or editing a skill; the learning science (`docs/evidence.md`) | `skill-creator`; the PubMed connector |
