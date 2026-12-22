---
paths:
  - "src/**"
  - "prompts/**"
  - "docs/proposals/**"
  - "docs/EXPECTATIONS.md"
  - "docs/FEEDBACK.md"
  - ".claude/skills/**"
---

# The app the owner has in mind, in full

The full entry behind each line of CLAUDE.md, "The app he has in mind":
his words, his reason and the date. Claude Code loads this file by itself
when a session opens anything under `src/`, `prompts/` or `docs/proposals/`,
or `docs/EXPECTATIONS.md`. Read it yourself before making or checking a
lecture, before a review or the gate, and in a session that did not start
in this folder. A new line about the app goes here, dated, in his words.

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
  `scripts/audit-course.mjs`). Each line is the general rule; the case that
  showed it is an illustration, never the list of what to check:
  - *The course's own terms are kept, all of them.* Any term the course
    defines, stresses or keeps using for an idea is the word a student reads
    everywhere: questions, options, explanations, recaps, titles, figure
    labels. Rewording one "removes the user from making that connection of
    those new concepts to that term" (2026-12-21), and the exam asks in the
    course's words. It is the slide's own word, plain or technical, never a
    more technical one put in its place. A plain gloss may sit beside the
    term, never replace it. Checked by listing every such term from the
    slides and reading what the cards call each one, never by searching for
    swaps seen before. (Illustration only: "unidirectional" written as "one
    way", "sigmoid" as "S curve"; and the other way round, a slide that
    itself says "one-way gut" keeps "one-way".)
  - *Slide numbers, never PDF page numbers, and every pointer true.*
    Anything that sends him to a place (a number, a side, "above") matches
    what he has open, because he follows along in his slides and a wrong
    pointer costs him his place. (Illustration: a PDF page of stacked slides
    holds several and reads top to bottom, so "the left graph" was wrong for
    one that sits above.)
  - *Nothing gives the answer away before he answers*: not the stem, a
    title, caption, note, label or option, nor the card just before it. A
    question tests the thinking it names; one about a figure tests reading
    the figure. (Illustration: "that massive chunk of irrelevant text under
    the graphs" answered the graph questions.)
  - *Every word in a figure can be read*, in every state a student can put
    it in, light and dark, at phone width: no labels on top of each other,
    none cut off or too small. Seen in the app on every figure (`app-check`),
    not assumed from the code ("never double checked", after being logged on
    2026-12-06).
  - *Hard because of the thinking, never the wording*: a hard question
    is built to be hard, by joining ideas, the nuance between two similar
    things, a misconception as the wrong option ("if its that a hard
    question is made to be hard or the opposite, questions are made and
    then they are tagged with difficulty"). Trick wording, a hidden
    "not", options that differ by a word, or the right answer always the
    longest make a question harder without teaching anything. Integrated
    questions that join two ideas are wanted, not flaws.
  - *The best figures already in the app are the floor, in any subject*
    (2026-12-07, of the ones drawn for his biology lectures: "a decent
    proof of concept, ~10% of what I want"): no figure ships worse than
    those (clear, labelled, every value on its scale, true to the slide),
    and figure work aims well past them.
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
- **The adaptive quiz is held to covering the lecture** (2026-12-20):
  `src/lib/sessions/adaptiveCoverage.test.ts` runs a whole lecture through
  the engine and fails if new cards are starved (his 12-17 report: coverage
  "barely growing over about 200 questions"). A change to the quiz that
  moves its floors says why.
- **Build a picture, not a pile** (2026-12-15: "building a picture piece by
  piece ... not a one and done"). New items go next to what they build on,
  core idea then applied, with explanations that point to the neighbouring
  idea.
