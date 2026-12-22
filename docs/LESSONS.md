# Lessons

What went wrong while building Arborous or making its courses, why, and the
rule that came of it. The owner's idea (2026-12-15): Claude learns from its
own misses the way a team keeps a running list, instead of repeating them.

**Read this before starting any work** (the session-start hook prints the
rules). **Add an entry after any correction from the owner**, any miss he
had to catch, or anything a check caught that a person would have shipped:
newest first, dated, a few lines each. Keep his reason and his words, and
say where the rule now lives (a check, a skill, CLAUDE.md), because a lesson
kept only as a sentence gets repeated. Claude Duet and every thread read and
write the same file. No course content and nothing private here: the repo
is public. The full retrospective of the December finals, with private
context, stays in the project's `WORKING-WITH-ARSHAUM.md`.

Each entry: **Rule** in one line, then what happened, why, and where it is
enforced.

---

### 2026-12-21 · Rule: judge a thing in every state a tap can leave it in, against its own words
- **What happened:** going through every kind of figure at phone width found
  a graph that showed the opposite of the sentence under it (tapping
  Concurrent flow redrew the axis as % of the start, so blood shot up to 325%
  while the words said the two level off), and figures asking a question
  with the answer printed under it, only faded. `app-check` had passed them
  all: nothing overlapped.
- **Why:** the check looks for touching labels and small words, and figures
  were looked at as they open, not in the state a tap leaves them in.
- **Enforced by:** tests for both (`processLayout.test.ts`,
  `GraphicCard.test.tsx`); for the rest, tap every control of a figure and
  read its caption against what is drawn.

### 2026-12-21 · Rule: a check that always fails checks nothing
- **What happened:** he worried the hard-question rules were in the prompt
  and ignored. In a lecture already marked checked, 8 of 22 hard questions
  rested on one passage. The script meant to stop that failed every real
  lecture 8 to 21 times for drawings the app makes itself, so its failures
  were skimmed past, and it never looked at hard questions at all.
- **Why:** the checks on hard questions ran only on a file with a plan, and
  nobody asked why the script never came back clean.
- **Enforced by:** `scripts/audit-course.mjs` (the hard-question block, the
  false failures gone), step 4 of `course-file-check`: a file with a ✗ is
  not handed over.

### 2026-12-21 · Rule: a rule that keeps being broken becomes a check
- **What happened:** the decisions list, What's new, the prompt changelog,
  updating the documents a change describes and copy without habit em
  dashes were all written rules, some several times over, and each was
  still skipped (PR 94 merged with no decisions list; the keeper's documents
  drifted for weeks). Lint skips had piled up to 31, most with no reason.
- **Why:** a sentence in a long file is read when someone remembers it. The
  owner sent Lauren Tan's talk "All Code Is Slop": when an agent keeps making
  a mistake, change the tooling so it can't.
- **Enforced by:** `scripts/pr-rules.mjs` (CI, on every PR and every edit
  of its description), `node scripts/ui-dashes.mjs --check` (CI), the
  `local/disable-needs-reason` lint rule and unused skips as errors
  (`eslint.config.js`); tests in `src/lib/checks/prRules.test.ts` and
  `lintRules.test.ts` show each one fails on the change it is for.

### 2026-12-21 · Rule: his example shows the fault, it is never the rule
- **What happened:** he named one reworded course term to show that key terms
  lose their link to the idea when reworded. The rule, the check and the count
  were built on that term, and the rest were never looked at. A sweep the same
  day found the pattern in CLAUDE.md, the full rules, three skills, CHECKLIST
  and the titles in this log.
- **Why:** the example was the easiest part of what he said to act on and to
  measure, and nothing asked for the cause behind it.
- **Enforced by:** `owner-feedback` step 6 (rule written without the example,
  tried on cases he never named, measured on all of them); REVIEW.md, "One
  example made into the rule". Neither can fail by itself: a person or a
  reviewer has to read for it.

### 2026-12-21 · Rule: a new rule goes where the work is, not into CLAUDE.md
- **What happened:** CLAUDE.md grew from 344 to 497 lines in five days, and
  its own parts came to disagree: "Merging" said Claude merges an approved
  idea while "Plan first" still said the owner does. Anthropic's guide asks
  for under 200 lines, because a longer file is followed less well.
- **Why:** `owner-feedback`, WORKFLOW and CLAUDE.md itself all said to put
  every correction in CLAUDE.md, so nothing ever went anywhere else.
- **Enforced by:** `src/lib/checks/rulesFile.test.ts` (CI fails past 230
  lines). The full entry goes in `docs/WORKFLOW.md`,
  `.claude/rules/app-vision.md` or a skill; CLAUDE.md gets a line or two.

### 2026-12-20 · Rule: a check opens a screen the way a student does, by tapping
- **What happened:** the Flashcards deck he approved on Dec 6 could only be
  reached by typing its address: every Flashcards button opened a plain
  Practice sitting. `app-check` passed for two weeks because it opened each
  way to study by its address, never by the button a student taps. The
  grading walk found it by tapping.
- **Why:** a check that skips the path a student takes proves the screen,
  not that anyone can get there.
- **Enforced by:** `scripts/app-check.mjs` opens every way to study by
  tapping from the lecture or Practice page and fails when a button lands
  anywhere else (both Flashcards buttons must reach the deck).

### 2026-12-20 · Rule: anything that moves or changes is checked at every step, not only at rest
- **What happened:** the moving figures (scenes) passed the label check on
  every lecture, but only in their first frame. Stepping through them in
  the two-replies test found ions sitting on a place's name, a stair label
  under two places, and an ion that seemed to turn into another as the
  places refilled. A fresh reviewer, never the check, saw the last.
- **Why:** app-check shot each figure once, at rest; a scene's later steps
  were never drawn.
- **Enforced by:** `scripts/app-check.mjs` now presses Start and measures
  labels at every step of a scene, with reduced motion so each frame is
  settled; `scene.test.ts` checks no thing sits on a name at any step and
  each thing keeps its seat (`sceneLayout` slots).

### 2026-12-20 · Rule: the documents a run rests on are dated before it starts
- **What happened:** the Fable grading run was set going on a brief and
  documents nobody had checked against the app; the simulator's baseline was
  four weeks old (32 changes to what it measures since), the old grading
  brief had 62. He: "it's ridiculous that that wasn't even checked for."
- **Why:** documents were updated when someone remembered, and no step
  before a costly run asked whether they were current.
- **Rule:** every PR updates the documents of the area it changes; a regular
  sweep dates each living document against the changes since; no expensive
  run starts until its brief, rubric and documents read current.
- **Enforced:** `scripts/freshness.mjs`; CLAUDE.md "The keeper"; the
  `docs/RIPPLES.md` row "Any living document"; the gatekeeper checks it.

### 2026-12-20 · Rule: every change passes the gate before it merges or reaches him
- **What happened:** six PRs merged in 25 minutes. Two each added a
  What's new line to the same day; each passed its checks alone, and
  together they stopped the deploy. A plan he approved ("Build it all")
  reversed his own Dec 7 ask ("write the source quote first, then the card
  from it") without saying so, and a draft of the asks list still asked him
  six things he had answered that afternoon.
- **Why:** each thread checked its own work against its own task. Nobody
  read every change against all of his asks, the visions, the other
  threads' work and the reasons behind what was already built.
- **Enforced by:** CLAUDE.md "Everything passes the gate"; `docs/REVIEW.md`
  part 3, run by the gatekeeper thread; `scripts/gate-history.mjs` (what a
  change undoes and why it was there).

### 2026-12-20 · Rule: every ask has one path, one owner and one finish
- **What happened:** on one call the owner met most of the ways work goes
  wrong between him and the threads: relays that dropped his words, two ask
  lists with no single owner (ASKS.md stale from Dec 17 to Dec 20), a
  figures button built from his spitball instead of a design, a Fable
  grading run started without checking its rubric against the latest app,
  a long study walk run on the most expensive model, and decision cards he
  could not find.
- **Why:** each piece (asks list, review list, plans, cards) existed, but
  nobody owned the path between them, so each hand-off lost something.
- **Where it is enforced:** CLAUDE.md "How an ask travels" and the spend
  check under "Models"; `docs/WORKFLOW.md` "Between Duet and this project"
  (lanes, one check per hand-off, plan first or just build, his standing
  yes); `docs/REVIEW.md` (feature page updated, bugs that shipped twice,
  three fix rounds at most); EXPECTATIONS entries are the feature pages.

### 2026-12-20 · Rule: check a reason against how he uses the app now
- **What happened:** the figures thread reversed his own pick (the main
  prompt stops drawing figures) on the grounds that "statistics and
  psychology lectures would lose their curves and charts". He uses neither.
  Other reasons in the project had expired the same way: finals-week limits
  (don't make him re-import, keep usage for questions while he studies),
  a biology course whose final is over, a problem-solving build list made
  for stats.
- **Why:** a reason is written once and then reused after the facts under it
  change. "Built for any class" became a weight for classes he is not taking,
  instead of a check that a feature does not break on them.
- **Rule:** before a reason goes into a recommendation, check it against his
  current classes, deadlines and use. A class he is not using can show that a
  design would break, never outweigh what he does use. A reason tied to a
  date or an exam is re-checked once that date passes.
- **Enforced:** CLAUDE.md ("Reasons are checked against his use now");
  docs/REVIEW.md asks the reviewer to check each stated reason.

### 2026-12-20 · Rule: a change to a shared part is checked on everything that uses it, not only the case being worked on
- **What happened:** "no labels on top of each other" had been logged since
  12-06 and checked one lecture at a time. Running `app-check --only
  figures` on all 44 different lecture files in the project found two
  overlaps (a chart's value on its title, a graph's unit under a phase
  name), hand-drawn figures fitted to a phone with 6 to 9px words in 13
  files, and a slider label the 12-18 fix had made wrong ("Drag along the
  axis" on a time in billions of years). The 12-18 change had been checked
  only on Respiration.
- **Why:** a layout rule changed for one lecture can break another; he
  meets every lecture, not the test one.
- **Enforced by:** `app-check` skill: a change to how figures are laid out
  is re-checked on every lecture with drawn figures in the project, not one;
  hand-drawn figures are kept at a readable size by the app
  (`HandDrawnFigure`), so a file cannot bring the fault back.

### 2026-12-18 · Rule: a new prompt is proved by one real run, imported in the app, before it is called done
- **What happened:** the figure step's prompt shipped with its tests green.
  Its first real run (Respiration, Opus 5.5, his slides) came back with
  `difficulty` as numbers and bare page numbers, because the prompt quoted
  the generator's `graphic` rules, which point to a "Pass 3" it did not
  carry: the app refused the whole reply. The same run showed a still graph
  shrunk to 5px text, a cause chain wider than a phone, and a path name
  under the moving dots.
- **Why:** he would have pasted the reply and got an error, the opposite of
  "check, then deliver once"; and none of it shows in unit tests.
- **Enforced by:** `buildFiguresPrompt.test.ts` (every field a figure
  carries, in the app's form); `app-check` now flags words cut off at a
  figure's edge or under 10px; `scene.test.ts` (a path's name off the
  things' row). A prompt that quotes another prompt's rules carries what
  those rules point to.

### 2026-12-17 · Rule: anything that sends him to a place is looked up, never guessed
- **What happened:** the figures options page said the bird's air-flow
  figure was Part 1 slide 23; it is slide 26. The number came from the PDF
  page and a guess at the stacking, not from the slide map.
- **Why:** he follows along in his slides; a wrong slide number sends him
  hunting and makes the page untrustworthy.
- **Enforced by:** every slide number on an owner page comes from the
  lecture's slide map (`respiration_slide_map.py` style) or `source_pages`,
  never counted by hand; CLAUDE.md "Slide numbers, never PDF page numbers".

### 2026-12-17 · Rule: nothing is "checked" until it has been seen in the app
- **What happened:** the first run of `scripts/app-check.mjs` on the
  Respiration lecture, a file already delivered as checked, found four
  figures with labels jammed together or cut off ("valve closesmouth
  closes", the CO₂ transport arrows, an axis title run into "In"). The rule
  against overlapping labels had been in the prompt and the file check
  since 2026-12-06.
- **Why:** the check was a sentence ("screenshot every figure"), done by
  eye on a few, and a first measuring threshold missed labels that touch
  without overlapping much.
- **Enforced by:** the `app-check` skill and script (every figure turned,
  labels measured), step 5 of `course-file-check`.

### 2026-12-15 · Rule: a rule in a prompt is not a check
- **What happened:** the question-quality rules from PSYC 351 were in the
  generator prompt and in every Duet pack; trick answers, page numbers,
  stand-in terms and giveaway stems still came out.
- **Why:** an 88 KB prompt does not guarantee any one line is followed.
- **Enforced by:** `scripts/audit-course.mjs`, the `course-file-check`
  skill, and an independent reviewer before delivery.

### 2026-12-15 · Rule: check, then deliver once
- **What happened:** the lab file reached him about ten times in two hours
  ("I don't want to import it for the millionth fucking time").
- **Why:** each worker shipped its own increment, then checked.
- **Enforced by:** `course-file-check` step 6; CLAUDE.md "Check, then
  deliver once".

### 2026-12-15 · Rule: "covered" needs a list of every source item
- **What happened:** coverage of eight screenshots was claimed after acting
  on one ("did u even look at all the screenshots?").
- **Why:** a summary was trusted instead of the sources.
- **Enforced by:** `course-file-check` step 2 (the coverage table).

### 2026-12-15 · Rule: his constraints are the spec, time first
- **What happened:** a 90-minute plan before a 7 PM exam ("WHEN I SAY MY
  CONSTRAINTS, TIME IS ONE OF THEM"); padded times given as estimates.
- **Why:** "high effort" was read as the goal; the clock was not checked.
- **Enforced by:** CLAUDE.md "His constraints are the spec"; every brief
  opens with deadline, time, size cap and what he has done.

### 2026-12-15 · Rule: carry his test, not only his verb
- **What happened:** "small nuances folded into bigger questions" was passed
  on without his criterion (a key topic, likely asked, one item jogs
  others): "I don't want a genie situation".
- **Why:** a paraphrase kept the action and dropped the reason.
- **Enforced by:** briefs attach his own message ids; CLAUDE.md "Read his
  long messages like a poet's".

### 2026-12-14 · Rule: the app is checked, never guessed
- **What happened:** Duet's packs told written answers to "use the figure
  above" (the app shows none there), and missed 31 tasks the app adds by
  itself; counts were made by hand (27 against 25).
- **Why:** content was built against an imagined app.
- **Enforced by:** counts from the app's own parser; `app-check` walks the
  real app.

### 2026-12-06 · Rule: show pictures of what shipped, not claims
- **What happened:** he could not tell what was live from what was only in
  a gallery, having never been shown.
- **Why:** "live" was said from the merge, not from the site.
- **Enforced by:** `app-check --url` on the live site after a merge;
  before/after pictures with every change.
