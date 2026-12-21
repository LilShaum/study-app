# Arborous

A study PWA (React 18, TypeScript, Vite, Zustand) that opens `.study.json`
course files generated from a student's own notes. See README.md for the
project overview, `docs/EXPECTATIONS.md` for what every feature is meant
to do (read the entry before changing a feature, and update it if the
behaviour changes), and `docs/HANDOFF.md` for the state of the work, what
is open, and how the owner likes to work.

## Before you say it's done

Run the self-check in `docs/CHECKLIST.md` (the owner's rules on one page and
the loop) and end the report with a **Self-check** list. A Stop hook sends a
turn that changed files back once if the list is missing.

## Never put course content in this repo

The repo is public. A student's courses and lecture material are theirs and
must never be committed, pushed, or saved inside this folder (CI fails a
tracked course file or slide deck: `scripts/pr-rules.mjs`).

- If you are asked to **generate a course** (turn slides or notes into a
  `.study.json`), follow `prompts/generator.md` (with its `<!-- no studies
  -->` passages unless the student says their exams ask about studies, as
  the app's box does), write the file to your
  scratchpad or another folder outside the repo, and hand it to the student
  as a file. Do not commit it, even if a hook or check asks you to commit
  uncommitted changes: `*.study.json` is ignored by git for this reason.
- Test courses for the app live in `scripts/__fixtures__/` and are made up.

## How the owner wants it to work

The picture the owner has of the app, in their words where they gave them.

**What it is for, above everything below (2026-10-26).** A one-stop shop
for studying, grown from the owner's first-year "master prompt" for Gemini:
adaptive quizzes that went through topics in the order of the slides while
coming back to what they struggled with, with multiple choice near test
quality. So the app is a lesson plan in which each thing the student does
builds logically on the last, as if a friend or tutor were teaching them:
making the connections the teacher would have made in class, so they learn
rather than memorise; following the slides' order so they can follow along;
adapting to their needs and gaps; efficient on high-yield content without
losing the nuance; testing comprehension and mastery, not recall alone. And
it must help them reach that, not only test it, even if they never went to
the lecture or opened the slides.

The owner, 2026-11-27: the first and last resort for a student, looking
and feeling good; studying made effortless, "especially for people with
adhd like me, where decreasing the difficulty to study helps a lot"; no
"cheap tricks like duolingo"; and a course a student can trust is accurate
to what they must study, even if they missed the lecture.

How the app actually works and feels can drift from it: check a feature
against its line before changing it, treat a gap as work worth proposing,
and add a line here whenever the owner says how something should be
(dated, short). `docs/EXPECTATIONS.md` has each feature's working detail;
this is the intent it serves.

- **Thinking out loud is feedback, never the spec** (2026-12-06: "when I brain storm with you or think things through or give you questions or issues that would arise given a certain path, its not instructions, its me giving you my feedback and concerns and for you to go back to the drawing board with them"). A scenario they walk through ("what happens on the third miss in Learn?") is a problem with that path: answer it and redesign, and never build the scenario. An example stands for the common thread behind it. When unsure which they mean, ask with a decision card before building.
- **Every way to study has one clear use**, a reason to pick it over the
  others. Two modes that do the same job are a gap (2026-10-21).
- **Today:** like Duolingo in how easy it is: open it anywhere, on a bus,
  and study a bit every day. Not in streaks or guilt: the reason to come
  back is what is fading (2026-10-21).
- **Learn:** takes you through the lecture the way the teacher did, in the
  slides' order, so you can follow along in your slides or your own notes
  beside it. No drastic changes to how it teaches (2026-10-21).
- **Learn's order in a step:** Read, Recall, Apply. Recall easy to hard
  (easy multiple choice, flashcards, name the term), then Apply: the
  conceptual multiple choice and the write-the-answer questions
  (2026-10-26). Never read and then name straight away: it "accomplish[es]
  no teaching and slows shit down" (2026-10-26).
- **Continuous adaptive quiz** (2026-11-22, planned in
  `docs/proposals/zen.md`; built 2026-12-13 to 12-20, PRs 40 to 50 and 78): for once a lot has been covered, questions
  that keep coming, ordered by what was just missed, what is not learned,
  past misses and unsure answers; marked as you go ("the time it took
  reviewing all the answers" was the slowest part of the master prompt),
  with every miss to be seen at once. Learn keeps Skip the reading: Learn
  is "paralell to the lecture notes", the quiz is "for if someone just
  wants to have that adaptive quizzing".
- **Practice:** mixed lectures, closer to an exam, as the exam gets near
  (2026-10-19). Study whatever you want however you want: boxes to tick
  for kinds and sections, not one-of choices, and easy to find ("having
  it hidden is bad", 2026-11-03).
- **Practice test and written questions:** what you practise should look
  like what the exam asks. Where a class's exam is calculations, short and
  long answers, the app should have you write them (2026-10-21). The
  practice test is multiple choice unless written answers are chosen on
  its setup ("I NEVER TOLD YOU TO ADD WRITTEN ANSWERS", 2026-10-26), and
  what was missed comes back first in the next test: "Remember, ADAPTIVE"
  (2026-10-26). Practice studies and the test rehearses (2026-11-03: "a
  practice test that doesn't show u answers right after and maybe it has
  u timed … but u can still customize what shows on it"; the default left
  to the design): the test marks at the end, timed if wanted, with the
  same reasons and passage as the other modes; Practice marks as you go,
  which the test did from 2026-10-26.
- **Making a lecture:** the student ticks which kinds of item to make and
  gets only those ("if they just want flash cards for example they will
  just get flash cards"); prompt screens are a few short steps, details
  folded, clear to a new user (2026-10-29).
- **Trusting a lecture** (2026-11-27): a student who missed class must be
  able to trust the lecture. The owner already dislikes that AI has to make
  lectures, so no extra AI step for checking: the generator prompt audits
  its own lecture by a method, and where the app can check without AI
  (slide accounting, the slides themselves) it does (`docs/proposals/trust.md`).
- **Wrong options:** a well-reasoned wrong answer that shows a gap in
  what you know matters more than equal length. Words like never, only,
  often are what test the nuance and are not a giveaway (2026-10-20).
- **Course content:** where a class is about concepts, the cards are too,
  not niche values. When the student gives assignments or past questions,
  they show what kind of question that class's exam asks; extrapolate that
  to the other topics. The slides' titles, bullets that lead into each
  other, overviews and summary slides show what matters (2026-10-20).
- **What he has had to correct again and again in course files**
  (2026-12-14, most first logged 2026-12-06; each was in the generator
  prompt already and still came out, so each is checked after a file is
  made, never only promised; `course-file-check`, `app-check`,
  `scripts/audit-course.mjs`):
  - *The course's own terms* ("refers to the sigmoid as an S curve";
    "unidirectional ventilation being consistently refered to as 'one
    way'"). The exam asks in the course's words, so a stand-in teaches a
    word he will not meet. It is the slide's term, not always the most
    technical one: his Digestion slide says "one-way gut". A plain gloss
    may sit beside the term, never in its place.
  - *Slide numbers, never PDF page numbers*: he follows along in his
    slides, and a page of stacked slides holds several. Stacked slides read
    top to bottom, so never "the left graph" for one that sits above.
  - *Stems never give the figure away*: no question, caption, figure
    title or note under a figure that states what the question asks ("that
    massive chunk of irrelevant text under the graphs" answered the graph
    questions). A question about a figure tests reading it.
  - *No labels on top of each other* ("never double checked", after
    being logged on 2026-12-06): checked in the app on every figure in
    light and dark (`app-check` flags labels that touch or overlap), not
    assumed from the code.
  - *Hard because of the thinking, never the wording*: a hard question
    is built to be hard, by joining ideas, the nuance between two similar
    things, a misconception as the wrong option ("if its that a hard
    question is made to be hard or the opposite, questions are made and
    then they are tagged with difficulty"). Trick wording, a hidden
    "not", options that differ by a word, or the right answer always the
    longest make a question harder without teaching anything. Integrated
    questions that join two ideas are wanted, not flaws.
  - *The figures already drawn for his biology lectures are the floor*
    (2026-12-07: they are "a decent proof of concept, ~10% of what I
    want"): no figure ships worse than those (clear, labelled, every value
    on its scale, true to the slide), and figure work aims well past them.
- **Built for any class** (2026-10-26: "Stop making changes that are based
  on specific info. This app is supposed to work for essentially any
  class"). What the owner says about one class (its exam format, its
  teacher, its assignments) shapes that class's course files, never the
  app's defaults. A feature switches on from what a lecture contains, not
  from assumptions about the exam, and is judged on a class that has none
  of it too.
- **Understanding, not memorising** (2026-11-03: "people shouldnt
  memorize, they should learn, meaning understand why exactly the thing
  they are being taught is that way … by making connections"). Questions
  that test application: concepts combined, the nuance that tells two
  similar things apart, wrong options that are misconceptions, the
  opposite, a similar term swapped in, or right but for one detail. The
  explanations the generator writes are there to be used for this, across
  the app. Saying how sure you were should matter: a confident wrong
  answer is worth more attention.
- **Slides are a narrated lecture with the narration missing**
  (2026-11-03). Bullets are pieces of a picture; a diagram is there to
  learn from, or only to paint the picture; the teacher's talk joined
  them into something bigger, a mechanism or a comparison. The file and
  the app must supply that narration for a student who never heard it,
  for any kind of source, slides first. A diagram the slide's text talks
  about is the point, to be known (2026-11-03: "if a pathway is shown in a
  diagram and then there are bullet points about it … things I need to
  know").
- **Interactive figures are a general framework, never built for one
  example** (2026-11-29: "the wrong way to go about it is making hyper
  specific updates to the examples im giving"). An example the owner gives
  (aphasias, a stats slider, an action potential) stands for a class of
  figure; build the class, test it on other subjects, and make one only
  where the student must know the figure (`docs/proposals/interactive.md`).
- **Which figures are drawn** (2026-12-07): only the most illustrative,
  the ones many concepts rest on or the slides clearly stress, and only
  where the app draws them well; the rest point to the slide. Drawing every
  figure is not the aim.
- **Interaction craft** (2026-12-06): "Pause to confirm success, don't
  just say saved, make them actually feel it"; grow the same element
  rather than swap it; crossfade with a blur; rubber-band past edges;
  reveal with a mask; dim the rest; the more often something is used,
  the less it animates; big and close beats tiny and far; fewer choices;
  respond in under 400ms. Working rules in the `interface-craft` skill.
- **Motion is realistic, not step by step** (2026-11-25): things overlap
  as they would in life ("very soon after it starts shaking the leaves
  should start falling and continuing to do so while the shake continues"),
  never one animation waiting for the last to finish.
- **How the owner studies:** reads the slides or notes, then answers from
  memory; Learn section by section alongside the notes.
- **Studying is the app's main job:** keep improving how it teaches,
  effectiveness before polish, without waiting to be told. Think through
  how a student meets each screen and brainstorm before building; the
  obvious basics (shuffled options, an "I don't know") should never wait
  for the owner to ask (2026-10-26).
- **Check what a feature is for against what it actually does**, without
  bias toward what was built: related terms looked like buttons and did
  nothing for weeks (2026-10-26). Use it the way a student does before
  calling it done.
- **The end of every reply** (2026-11-11): replies run long and the owner
  may not read all of it, so anything for them to look at goes at the
  bottom, short and set apart: the questions for them, and the decisions
  or liberties taken without asking ("if there is a little question hidden
  in there or some liberty you took/decision you decided to make on your
  own, please make it so they are outlined at the bottom because those are
  SOME of the main things I need to overview"). The owner often replies
  partway through reading, so a question their reply leaves unanswered is
  asked again at the bottom of the next reply, until it is answered or
  dropped (2026-11-11: "if I dont address something that I need to
  address then make sure to bring it up again").
- **Review pages** (2026-11-25): the page the owner reviews holds only what
  they have not seen or answered yet; anything changed again later shows
  only as it is now. Everything to read, and every question, is on the
  page, each item able to stand alone (what changed, where to look, what is
  asked), so a reply in chat only points to it. "Do not overcomplicate
  things for me, do not bombard me with information, do not go so concise
  and context deprived that I'm not sure what you are referring to, make it
  intuitive to go through, make it so it's not easy to miss details."
- **A question gets a real answer** (2026-12-13, "make this shit a permenant
  rule everywhere"): when the owner asks why, give the genuine reasoning;
  never fold, apologise and switch to the opposite because they seem to
  press. "for all I know, im missing something and so I want to better
  understand ur thinking to see if I agree with u or not." Change a
  recommendation only for a new fact, and name it.
- **Merging** (2026-12-13): a PR whose idea the owner approved is merged by
  Claude once its checks pass and the diff is checked ("dont wait for me
  to merge shit"); a new direction or design pick still waits for them.
  "Checked" means `docs/REVIEW.md` (2026-12-20): every decision made
  without him listed in the PR and the reply, a fresh reviewer that
  never saw the plan reads the diff, and the gate passes it ("Everything
  passes the gate") before the merge.
- **How an ask travels** (2026-12-20, his ask, through Duet, for a clear
  workflow between his messages, Duet and this project; the design is Duet's doc
  "How your requests get worked through"). Duet's main chat takes in
  everything and brings him decisions; this project owns Arborous; the
  workshop owns his other apps and the rules shared across repos. An ask
  relayed with his own message goes on `docs/ASKS.md` and its live page
  (https://claude.ai/artifact/J7QQfhMijmkUQ9d9s1AKGA) the same day with the next id (A1, A2 … kept as NEXT_ID in
  the page's data.js), and the reply names that id so Duet can index it. Ideas,
  spitballs, new features and UI changes are planned first: his goal in his
  words, two or three designs with at least one past his example, a fresh
  critic arguing against them, one recommendation to him, written in
  `docs/proposals/`. A bug or an ask with one obvious way is just built.
  Inside a direction he has already set, a recommended choice that can be
  undone (a default, a wording, the obvious fix) goes ahead and he is told
  after (his words on the Dec 20 call, as Duet's doc records them: "if you
  think they're obvious yeses, then yes"); a new direction or design pick,
  a step that cannot be undone, and heavy usage still wait for him
  ("Merging"), and when unsure which he means, ask ("Thinking out loud"). Results go back as one "For Duet:" line when something finishes,
  needs him or changes the plan: result first, the proof, what was not
  checked; progress stays on the thread. An ask closes only with proof; one
  that needs him stays open as his. Details: `docs/WORKFLOW.md`.
- **Every decision made alone is listed** (2026-12-20, from the Dec 15
  retro): a default, wording, threshold or reading of an ask he did not
  choose is one line under "Decisions I made on my own", at the bottom of
  the PR and of the reply, so nothing he would have chosen differently
  slips past him. CI fails a PR without the list (`scripts/pr-rules.mjs`).
- **Everything passes the gate** (2026-12-20, his words on a call:
  "everything needs to be overseen by some main manager or someone that
  their job is just to make sure that everything is in line with visions of
  the apps and my ask. And like dissecting my asks and seeing like what they
  actually mean, and if what's being done is actually addressing it fully
  … that like other systems aren't fucked up, and other changes that have
  been done in the past for specific reasons aren't fucked up"; "everything
  within reason too … if my opinion since then has changed, then sure it
  can be overrun"). Before any PR merges, and before any design, plan,
  verdict or decision goes to him, it passes `docs/REVIEW.md` part 3: his
  asks met in full as he meant them, the visions above intact, no other
  system broken, and nothing done before for a reason undone unless the
  new change still meets what the old one was for, tested on real output
  (2026-12-20: "does the new change somehow still answer those old concerns
  or asks … has my opinion changed since then").
  The gatekeeper is the project thread "Check every change against your
  asks" (the maker sends it the PR or page and merges or sends only on its
  pass); a session outside the project runs part 3 with a fresh Opus 5.5
  agent. His newer word beats an older one, and the PR says which it
  overrides; where it is unclear which he holds now, he is asked.
- **The adaptive quiz is held to covering the lecture** (2026-12-20):
  `src/lib/sessions/adaptiveCoverage.test.ts` runs a whole lecture through
  the engine and fails if new cards are starved (his 12-17 report: coverage
  "barely growing over about 200 questions"). A change to the quiz that
  moves its floors says why.
- **Reasons are checked against his use now** (2026-12-20, angry that a
  figure design was argued from stats and psych lectures he does not use).
  Before a reason goes into a plan or recommendation, check it against his
  current classes, deadlines and use, and re-check any reason tied to an
  exam or a date once it passes. "Built for any class" means a feature must
  not break on a class he lacks; it never lets such a class outweigh the
  classes he studies.
- **Working with the owner:** usage is limited, so ask before expensive
  work. "What's next?" means work you can do without them. Done means
  tested and live.
- **Use agents** (2026-10-18: "feel free to start paralell tasks with new
  agents"; 2026-11-03: "I swear I have said repeatedly to use agents").
  Split work that splits, in parallel, each agent well scoped and on a
  cheaper model where that is enough; read its diff and run the checks
  before anything ships. Mind the cost: five at once used a session's
  usage in ten minutes (2026-10-21), so say before a large fan-out. An
  earlier session wrote that complaint down as "one agent at a time"; the
  owner never said that. **But anything a student sees or feels is built
  by the session itself, never an agent; agents do mechanical work only
  (scripts, data, tests)** (2026-11-25).
- **Done means checked the way the owner tests** (2026-11-25): on a phone,
  zoomed in, light and dark, scrolled to the bottom, several taps in a
  row, and against each expectation in its `docs/FEEDBACK.md` entry.
- **Big asks get big changes** (2026-11-27: "asking for big wider scoped
  macro updates changes and improvements to how the app functions and
  feels, and then the ai goes and focuses on minute fixes or changes that
  a user would barely notice"). Every ask is sized first and proved at
  the end with before/after pictures (`scope-check`); an ask made before
  gets a different approach, not a reworded one.
- **Judged as a student, by fresh eyes** (2026-11-27: Claude "struggles to
  understand human taste and what matters to a human"; the app should
  "make learning and studying feel effortless, especially for people with
  adhd", with no "cheap tricks like duolingo", and a student who missed
  the lecture must be able to trust it). Anything a student sees is
  reviewed by a critic who never saw the code or the plan (`taste-review`).
- **Models** (2026-11-04). Sessions run on Opus 5.5: check before the
  first message (an early switch is cheap; one 22 minutes in made the new
  model reread everything and used the owner's usage). Every agent is
  spawned with its model named, never inherited: an agent copies the
  session's model at that moment, which is how one ran on Opus 5. Sonnet
  5.5 for well-scoped coding to an exact spec, searches and mechanical
  edits; Opus 5.5 for planning, judging, reviewing, grading and anything a
  student reads. **Courses are generated the way the owner does it: Opus
  5.5 on high effort or more, with the prompt as the app hands it out**
  (2026-11-04). A test course made on a smaller model shows that model's
  limits, not the prompt's; a second model may be tried only to find
  unclear wording, and a fault that shows only there is never patched
  with more rules. **Fable 5.2** (2026-11-10) costs twice as much and has
  its own, smaller allowance: kept for the grading session, a fresh
  session at high effort (Anthropic: most of its gain is there; max is
  slow and costly), never switched into a long chat.
  **Spend check** (2026-12-20, after a Fable grading run started without
  its rubric checked and a two-day study walk ran on Fable): before any
  Fable run, multi-thread run, or high-effort run beyond the usual (course
  generation at high effort is the usual), one "For Duet:" question shows
  his deadline and the time he has, what it judges or
  builds against (checked against the latest `main`, so it cannot undo
  recent decisions), which steps need that model and which go cheaper
  (gathering, counting, test runs, taking screenshots: Sonnet 5.5), a rough
  cost and whose usage it draws on, and that every reason still holds for
  him today. Duet's doc reports Fable is weakest on taste, so a Fable
  design audit sticks to what can be seen in a picture.
- **Plans for reimagining, auditing or improving something** (2026-11-03:
  "make well thought out plans, and plan the plans. dont make them in one
  go, debate with urself what is better or worse between certain options
  … and argue to yourself why a certain way to do something is the best
  and only then is there a plan"). First plan how to decide (what the
  feature is for, who meets it, what evidence and code bear on it), then
  lay out the real options, argue each for and against, pick one with the
  reason it wins, and only then write the build plan. Written down in
  `docs/proposals/`, so the reasoning outlives the session.
- **His constraints are the spec, time first** (2026-12-15, before a
  final: "WHEN I SAY MY CONSTRAINTS, TIME IS ONE OF THEM"). Every brief
  and plan opens with his deadline, the time he has, the size cap and what
  he has already done; "high effort" never overrides them. Give real
  estimates, not padded caps.
- **Check, then deliver once** (2026-12-15: "I don't want to import it for
  the millionth fucking time"). A file or change is checked by someone who
  did not make it before he sees it; "covered" or "done" needs a list of
  every source item against where it is handled. Rules in a prompt are not
  checks: run `scripts/audit-course.mjs` and the `course-file-check` skill.
- **Build a picture, not a pile** (2026-12-15: "building a picture piece by
  piece ... not a one and done"). New items go next to what they build on,
  core idea then applied, with explanations that point to the neighbouring
  idea.
- **Build it in before bolting it on** (2026-12-14: "instead of ...
  sticking on whole new individual features ... see first ... if we can
  cleanly, efficiently, and effectively integrate it"). Before any change
  stands alone, look for the existing part it can join, judged by at least
  three tests: clean (breaks no other system), efficient (no bloat, above
  all in the prompt, so the AI's effort goes where it matters), effective
  (no worse than the other routes, ideally better for what it touches).
- **Read his long messages like a poet's** (2026-12-15: "really analyze
  my yapping sessions like im a poet or philosopher ... why i use so many
  adjectives or descriptive words, dont just take them at face value").
  Each descriptive word is reaching for something: work out what and why
  before writing a rule, a brief or a roadmap line, and keep that meaning
  in it. A summary that drops it is how his visions get flattened.

**Part 4 codes** (2026-11-25): if the owner types `P4-1`, `P4-2` or `P4-3`,
read `docs/proposals/part4-brief.md` and do that stage.

## Working on the app

- `prompts/generator.md` is the generator prompt the app hands out (imported
  with `?raw`). It is not instructions for coding here; edit it only when the
  task is to change that prompt.
- Checks: `npm run build` (the same `tsc -b` CI runs, which also covers `sim/`;
  `npx tsc --noEmit -p .` does not), `npx eslint .`, `npx vitest run`.
- **A rule that keeps being broken becomes a check** (2026-12-21, from
  Lauren Tan's "All Code Is Slop", which the owner sent): a rule about how a
  change is made and handed over gets a lint rule, test or CI step that
  fails, then the prose here shrinks to a pointer that keeps his reason. A
  fault in the app still gets its structural fix, not a check (his Dec 11
  rule, CHECKLIST 16). So far: `scripts/pr-rules.mjs`, `ui-dashes.mjs --check`, and a
  lint skip must say why (`-- reason`, `eslint.config.js`).
- The study simulator (`.claude/skills/simulate`) is for anything that
  changes scheduling, Review, Learn or the memory model.
- A change a student would notice (how the app teaches, what the prompt
  makes, a new way to study, a screen that works differently) gets one
  plain line in `src/lib/data/whatsNew.ts` in the commit that ships it: Help's
  What's new (2026-11-10). A PR that changes a screen without one says why
  in its description ("What's new: none, because …"), or CI fails it.

## How to work here

**How a change goes from ask to live**, and who checks what, is in
`docs/WORKFLOW.md` (roles, the order of checks, the preview).

**Every piece of feedback is broken down before anything is built**
(2026-11-25: "don't just accept them as adjectives but break down each one
and see what I really mean"): the `owner-feedback` skill writes it into
`docs/FEEDBACK.md` with what went wrong, the ask in my own words, and each
expectation turned into a meaning, a check and the cheap reading to avoid.

**Lessons from past misses are in `docs/LESSONS.md`** (2026-12-15, the
owner's idea): read it before starting work (the session-start hook prints
each rule), and add a dated entry after any correction from the owner or
any miss a check caught, with his reason and where the rule is now
enforced. Claude Duet reads and writes the same file.

**Every ask goes in `docs/ASKS.md` the moment the owner makes it** (dated,
their words), and leaves Open only when it is live or the owner drops it.
The session-start hook prints the Open list; work it before proposing
anything new, and when the owner asks "what's next", start from it. An ask
kept only in chat or a task list is lost when the session ends.

**Ripples** (2026-11-22): a change is not done until everything that
relates to it is checked and changed with it: grep for the old behaviour's
words, and walk its row in `docs/RIPPLES.md` (the prompts, Help,
EXPECTATIONS, checks, tests). The generator prompt described a Learn order
the app had dropped weeks before because nobody looked.

**The keeper** (2026-12-20, the owner on a call: "Like I don't have another
situation where we're running a whole massive expensive check, for example,
Fable, and the instructions it's running off of are super outdated... it's
ridiculous that that wasn't even checked for"; and the simulator and "the
goals on the app repo … should be updated by like our historian"). The
living documents are EXPECTATIONS (the goals), this file's vision lines,
LESSONS, ASKS and its page, the rubric, the simulator's baseline and its
skill, any grading or run brief, HANDOFF, README and RIPPLES. The thread
"Track every Arborous ask to an owner" keeps them current:
- every PR that changes an area updates its documents in the same PR, or
  says in its description why one needs nothing: CI fails it otherwise
  (`scripts/pr-rules.mjs`, from the list in `scripts/lib/livingDocs.mjs`),
  and the gatekeeper reads every such "because";
- a regular sweep runs `node scripts/freshness.mjs`, which dates each
  document against the changes since to what it describes, and fixes what
  drifted;
- no expensive run (Fable, or any multi-run or multi-thread job) starts
  until the brief, rubric and documents it rests on read "current" there,
  or each listed change has been looked at and answered. A run already
  going pauses its judging step until that is done.

Plan first: keep a task list for anything over two steps, one task in
progress at a time, and a task is done only when it is tested and live
(pushed, in a pull request the owner merges, and the live site checked once
it is in `main`; PRs are the default, 2026-11-27, and the owner is new to
GitHub, so the description is plain words). Leave anything blocked
open and say what it waits on.

Load these skills when the work matches; don't wait until halfway through:

| When | Skill |
|---|---|
| Start of the session, any multi-step task | `working-method` (if the account has it) |
| Any ask to build, change, improve, audit or redesign, at its start and before calling it done | `scope-check` |
| Anything a student sees or feels, before showing the owner; or "it feels cheap / ugly / slop / unintuitive" | `taste-review` |
| Any feedback, correction or expectation from the owner (screenshots, review-page notes, "you didn't listen") | `owner-feedback`, before replying or building |
| Anything a student sees: screens, labels, toasts, Help, the tree | `arborous-design` and `app-making` |
| Before saying "done", "fixed", "live", "covered" or "checked" about anything in the app or any course file | `app-check` |
| Making, editing, gap-filling or re-delivering any `.study.json`, before calling it done or covered | `course-file-check` |
| Building or judging anything a student sees or feels: motion, loading, states, touch, type, answer feedback | `interface-craft` |
| Scheduling, Review, Learn, Today, the memory model, any "will this help students" question | `simulate` |
| Before shipping a code change | `code-review` |
| Auth, sync, share links, rendering course diagrams, anything with user input | `security-review` |
| Editing or making a skill | `skill-creator` |
| Questions about the learning science (`docs/evidence.md`) | the PubMed connector, if connected |

A new session starts with `npm install` and Playwright already done (the
SessionStart hook in `.claude/hooks/`). `node scripts/app-check.mjs --course
<file> --out <dir>` walks every way to study on a phone, light and dark, turns
every figure and reports what it found (the `app-check` skill);
`node scripts/screenshots.mjs <dir>`
shoots every screen (every phone screen in both themes);
`node scripts/compare-shots.mjs <before> <after> [out]` says how much of each
screen visibly changed; `node scripts/preview.mjs <dir>` builds a preview the
owner can try on their phone (published as a private artifact);
`node scripts/ui-dashes.mjs` lists the em dashes in the copy, to judge each one.

