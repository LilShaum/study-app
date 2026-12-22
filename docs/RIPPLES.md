# Ripples: what else to check when something changes

The owner, 2026-11-22: "any time some part of the app is changes, all the
other parts of the app that relate to it need to be checked to see how they
need to be changed accordingly" (after the generator prompt went on
describing an order Learn had stopped using).

Before a change is committed:

1. **Grep for the old behaviour's words** (its label, the order it used, the
   number it assumed) across `src/`, `prompts/`, `docs/EXPECTATIONS.md` and
   `src/routes/HelpRoute.tsx`, and fix every place that still says it.
2. **Walk the row below for what changed**, and either change each place or
   say in the commit why it needs nothing.
3. Add a row when a new dependency is found.

| When this changes | Check these |
|---|---|
| How Learn orders a step, Read/Recall/Apply, Questions first, the section's first card | `prompts/generator.md` (Quality bar part 1, the `explain` and written-answer passages), Help's Learn text, EXPECTATIONS Learn, the simulator (`sim/`), What's new |
| How a card type is shown or marked (mcq, multi, flashcard, written, problem, definition, graphic) | `prompts/generator.md` Item types; every prompt builder in `src/lib/prompts/build*Prompt.ts` and `evenOptions.ts`; `courseHealth.ts` checks; `EditItemForm`; the practice test (`TestRoute`); Practice's kinds (`practiceChoice`, `makeKinds`); Help |
| How work is sized, reviewed, shown or shipped (the workflow, a check, a role) | `docs/WORKFLOW.md`, the `scope-check`, `taste-review`, `interface-craft` and `app-check` skills, `docs/LESSONS.md`, CLAUDE.md (rule lines and the skill table), the root `REVIEW.md`, arborous-design's Checking a change, `scripts/app-check.mjs` / `screenshots.mjs` / `compare-shots.mjs` / `preview.mjs` |
| How the owner's feedback is taken in, or a standing rule they state | `.claude/skills/owner-feedback/SKILL.md`, `docs/FEEDBACK.md` (an entry per point), where the rule lives: the area's skill, `.claude/rules/app-vision.md` or `docs/WORKFLOW.md` (CLAUDE.md only if every session needs it), HANDOFF §7, ASKS (the ask), the skill for the area (`arborous-design` for anything a student sees) |
| Options: how many, their order, None/All | `McqCard`, `TestRoute`, `optionOrder`, `courseHealth`, `evenOptions`, `buildFixPrompt`, `EditItemForm`, the generator prompt |
| Reminders: their kinds, wording, timing, or the push tables | `lib/scheduling/reminderPlan.ts` and its test, `lib/data/push.ts`, `RemindersField`, the first run's remind page, `supabase/functions/arborous-push` (redeploy through the Supabase connector), `docs/supabase.sql`, the `kind` check on `arborous_reminders`, Help's Reminders, EXPECTATIONS Reminders, docs/proposals/notifications.md |
| A kind of fact a figure can hold (amounts, order, links, signs) or an act on one (order, odd one out, Cut and send, Push a part) | `docs/proposals/figure-foundation.md`, `prompts/generator.md` (Tables of amounts; pathways; a link's `effect`), `lib/figures/amounts.ts` / `trace.ts` / `signs.ts` / `pathways.ts` (joined across figures) and `questions.ts`, `buildSessionItems.ts` (where joined questions go), the practice test's task list (`practiceTest.ts`), `McqCard` (which asks go to `FigureTaskCard`), `FigureTaskCard` (and `FillTableView` for tables: rows with a `why`, `docs/proposals/fill-tables.md`), the buttons under a drawn figure (`DrawnDiagram`), Help, What's new |
| How a graph over time is drawn or read (its curve, turns, cycle), or what a figure shows under a question | `lib/figures/reading.ts` and its tests, `ProcessView`, `SketchView` (`lib/figures/modes.ts` handles), `FigureQuestion` (what a still figure shows), the lecture check `graph-words-mismatch`, EXPECTATIONS figures paragraph, `docs/proposals/figure-foundation.md` §16, What's new |
| A way to study (Today, Learn, Practice, the practice test, the adaptive quiz) | the library, lecture and class pages; Help; EXPECTATIONS; `.claude/rules/app-vision.md`'s line for it (and CLAUDE.md's short one); `docs/proposals/ecosystem.md`; the simulator if it schedules |
| A field in the course file | `src/schema/course.ts`, `parseCourse`, the generator prompt's output contract, `EditItemForm`, sync (`syncMerge`), share and export, Fix and Add prompts |
| How the AI hands back its work | `NewCourseDialog`, `AddToCourseDialog`, `ClassEvenOutDialog`, `lib/prompts/handBack.ts`, every prompt builder, Help |
| Where a setting lives, or a new setting (name, theme, reminders, account, backups) | `SettingsRoute` and its tests, the foot of every page (`RootLayout`), Help's "Your data" section, the first run's lines that say where to change things, EXPECTATIONS Settings and Your page, What's new |
| The tree's drawing, its numbers or its leaves | `growTree` and its contract tests (leaves on the wood), `CourseTree` and its tests, the numbers' styles in `index.css` (one marked ink, nothing drawn when hidden), Help's The tree, the first run (grow, fade, find), EXPECTATIONS lecture page; check zoomed, both themes |
| Anything a student reads | Help, the first run (`Onboarding`), What's new, tests that match the copy, `node scripts/ui-dashes.mjs` |
| The generator prompt's rules, or what a lecture must contain | `docs/rubric.md` (its targets), `src/lib/checks/rubric.ts` and its test, `.claude/skills/generate-lecture`, `courseHealth.ts` (a fault the app can see), `buildFixPrompt` |
| How a mechanism is laid out or drawn (`molecule2d`, `mechanismLayout`, `MechanismView`) | `molecule2d.test.ts`, `mechanismLayout.test.ts`, the generator prompt's mechanism passage and schema line, `scripts/__fixtures__/mechanisms.study.json` (old files with places must still load), EXPECTATIONS Diagrams, docs/proposals/mechanisms.md |
| The memory model or scheduling | the simulator (re-baseline in the same PR: `npm run sim:baseline` and a `sim/FINDINGS.md` entry), Today, Review, the adaptive quiz's planner, Progress's forecast |
| What the adaptive quiz asks next, or what moves it (`adaptivePick`, `quizTune`) | the simulator's `-adaptive` scenarios (re-baseline, `sim/FINDINGS.md`), `store/adaptiveSitting` (what a reload must bring back), `AdaptiveBar` and `AdaptiveParts`, the end screen, Help's Adaptive quiz, EXPECTATIONS, docs/proposals/adaptive-score.md |
| A lecture's idea plan (`ideas`, `builds_on`, a card's `idea`) or how it orders study | `learnSteps`, `buildSessionItems` (`withTeachingOrder`), `adaptivePick`, Today's plan, `lib/checks/ideaPlan.ts`, the generator prompt's plan passage, `scripts/__fixtures__/ideas.study.json`, `sim/course.ts` (the simulated course should carry a plan), EXPECTATIONS Learn |
| Any living document (EXPECTATIONS, the rubric, the simulator's baseline, the simulate skill, a grading brief, HANDOFF, README, RIPPLES) | updated in the same PR as what it describes; `scripts/freshness.mjs` lists what each one watches, so a new kind of change adds its path there |
