# Simulator findings

A dated log of what the simulator has shown, what changed in it, and what
is still open. Newest first. Every entry says which assumptions it rests
on, because a result is only as good as the simulated student behind it.

The numbers are a model's output, not a forecast for any real student.
Trust the **direction** and rough **size** of a difference, and only when
it holds under both memory models (`fsrs` and `harsh`).

---

## 2026-12-22 · The adaptive quiz after Learn: a card missed then put right had vouched for its topic

**Why.** The owner: "shit i got right in the lectures come up". Replayed as
Learn eight hours ago, then 45 minutes of the quiz, then the exam four hours
later (two hidden memories, 30 students, his nutrition file). Cards right
first time were 0 to 1% of the questions. **Cards missed and then put right
were 54 to 88%**, with up to 59% of the cards still unseen.

**Why it happened.** Such a card counted as known when judging its topic, so
unseen cards beside it were judged known too. They were known 21 to 37% of
the time. Now it counts by its share of right answers, and is itself trusted
at 0.85 of one right first time (0.75 before; it was really 0.78 and 0.92).

| Learn covered | Exam, two traces | Exam, power law | Missed-then-right, share of questions |
|---|---|---|---|
| all of it | 79.6 to 79.3 | 83.9 to 83.7 | 98 to 97%, 100 to 99% |
| 70% | 70.0 to 71.0 | 68.8 to 74.5 | 80 to 43%, 88 to 44% |
| 40% | 60.3 to 61.6 | 56.5 to 62.8 | 54 to 22%, 59 to 16% |

With everything already met there is nothing to change: those are the cards
worth asking.

## 2026-12-22 · The adaptive quiz scores every card instead of counting: far ahead of the old one

**Why.** The owner asked how adaptive the quiz is. Hardly
(docs/proposals/adaptive-score.md). It had also been weak here since the day
it was built (2026-11-24, below: 19% where Today scored 47%), with most of
the gap "not found in this pass".

**This suite**, exam score, 3 seeds, the old engine run from the same commit:

| Scenario | Old | New |
|---|---|---|
| steady-30-adaptive (the quiz alone) | 16% | 45% |
| steady-30-learn-adaptive | 16% | 37% |
| steady-45-today-adaptive | 51% | 60% |
| steady-45-learn-adaptive | 22% | 56% |
| crammer-learn-adaptive | 24% | 52% |
| steady-30-adaptive, `harsh` memory | 11% | 15% |
| steady-45-learn-adaptive, `harsh` memory | 12% | 18% |

What was found: **the old quiz met every card once or twice and nothing
held** (1% of cards at 0.8 or better on exam morning, now 34%). The price is
breadth: alone, at 30 minutes a day, the new quiz never reaches half of a
12-section course (52% never studied; the old one 0%). There is time for
about two tries a card there, and half known well beats all of it forgotten.
With Learn in the day nothing is left unmet. The quiz alone is now about
level with Today at 30 minutes; it is still behind it at 45.

**One sitting on a real lecture file** (the owner's nutrition final, eight
lectures, 60 simulated students the settings were not chosen on, two
lectures weak, exam four hours later), for 60 and 120 minutes:

| Student's memory | Exam, 60 min | Exam, 120 min | Weak lectures, 120 min |
|---|---|---|---|
| two traces (nearest the engine's own view) | 66.6 to 71.3 | 76.8 to 83.5 | 66.0 to 81.7 |
| power-law forgetting | 60.3 to 61.9 | 63.5 to 65.9 | 37.9 to 43.1 |
| exponential forgetting | 56.5 to 56.4 | 56.4 to 56.1 | 22.6 to 22.3 |

**No gain under exponential forgetting**, where four hours wipe out most of
what one sitting can do. Under all three: key ideas reached in an hour 12 to
20, a miss followed by a different question on its idea about 40% to 85% of
the time, repeats of cards never missed 7 or 8 to under 1.

**Turning a lecture up or down** (`TUNE`), same file: less gives about a
third of its usual share, more about double, off none. At 0.3 and 2.5 less
was the same as off and more was four times.

**Tried and not kept.** Mixing kinds of card harder (squared) reached more
multiple choice and lost 3 to 4 points here. Judging old cards by tomorrow
instead of by the exam moved nothing.

**Not known.** Every student here is simulated. The first check on a real one
is the owner's own answer log: how often a card judged known is answered right.

## 2026-12-20 · Re-baselined after four weeks without one; the suite does not see the idea plan

**Why now.** The keeper's freshness check (`scripts/freshness.mjs`) found
`sim/baseline.json` last saved 2026-11-22, with 32 merged changes since to
the code it drives (scheduling, sessions, progress). Rule 4 of the simulate
skill was not kept by any of them.

**What moved** (3 seeds, against the 2026-11-22 baseline). Across the
standard scenarios: exam score down 1 to 3 points, and the share never
studied up 1 to 4 points (steady-30 45% vs 47%, never studied 53% vs 51%;
steady-60 up a point; the harsh student mostly flat). steady-45 with
Questions first dropped 3 points with never studied up 6, inside its ±4
spread. The same direction holds under both memory models. **Named the same day** by running
the suite just before and just after each suspect: PR 63 moved nothing in
the standard scenarios (the adaptive ones about a point, within spread);
**PR 93, the tell-apart card, accounts for all of it** (exam score down up to
3.6 points, never studied up as much as 6; lower in 33 of 48 scenarios, by a point or more in 23; harsh and
late-start students flat). Those cards are reviews of terms already met, so
they spend the day's time before new cards get any. The model does not credit
what telling two terms apart teaches, so this is the cost side only; whether
the card should stop taking time from new cards is for the thread that built
it. The adaptive-only scenarios
(steady-30-adaptive and the others without a "(±n)") had no baseline and now
have one.

**Still stale.** The simulated course (`sim/course.ts`) has no idea plan
(`ideas`, `builds_on`, a card's `idea`). The teaching order of PR 69, Today
by idea (PR 78) and a miss bringing back its foundations (PR 86) therefore
fall back to their old-lecture paths here, and the suite cannot say whether
they help. Giving the simulated course an idea plan is the next change to
the simulator.

---

## 2026-11-05 · A card to read at each section's start costs nothing measurable

The teacher's narration (docs/proposals/narration.md) opens each section in
Learn, and in Today's new material, with what the section builds to: one
more card to read per section. `SIM_OPENING=1` gives every synthetic section
a `builds_to`; the card takes `OPENING_SECONDS` (20 s, a guess) and, like
any reading card, primes nothing.

**Result** (5 seeds, exam score, without the card, then with it):

| Scenario | Without | With |
|---|---|---|
| steady-30 | 46% ±2 | 45% ±2 |
| steady-45 | 66% ±1 | 66% ±2 |
| busy-20 | 25% ±4 | 24% ±2 |
| crammer | 63% ±1 | 63% ±1 |
| steady-30-harsh | 17% ±1 | 17% ±0 |
| steady-45-harsh | 21% ±0 | 22% ±0 |

Every difference is inside the spread, under both memory models. This is
the cost side only: the simulated student has no understanding for the card
to add to, so it can only show what the time costs, and that is too small to
see. Whether reading it helps is the real lecture's question, not the
simulator's. Not re-baselined: the default run is unchanged, since
`SIM_OPENING` is off.

## 2026-11-03 · Saying how sure: it should change what is shown, not when

The owner asked for confidence on multiple choice, a confident wrong
answer to come back sooner (docs/proposals/understanding.md). Two schedule
rules were tried: an unsure right answer counted as Hard (a likely guess),
and a sure miss sent to the floor (back the next day) instead of halved.

**The student** (`SIM_CONFIDENCE`, `answerMcq` in engine.ts): each answer
is knowing it or guessing among four, at the same overall chance as
before. Calibrated marks a guess Not sure (10% slips); cautious also marks
40% of what it knew; never never marks, so sure is its every answer.
`SIM_CONFIDENCE_DOES` picks the rule. **Assumption changed, for this
experiment only**: a lucky guess is not a retrieval; the truth treats it
as an answer shown after a miss. Before that change a guess grew true
memory as a recall would, and flattered every schedule (the control fell
from 47% to 41% on steady-30 once guesses were honest).

**Result** (5 seeds, exam score, honest guesses):

| | control | calibrated, both | cautious, both | never marks, both | unsure-right as Hard | sure miss to floor |
|---|---|---|---|---|---|---|
| steady-30 | 41% | 40% | 40% | 41% | 41% | 41% |
| busy-20 | 21% | 22% | 20% | 21% | 20% | 22% |
| crammer | 60% | 58% | 57% | 60% | 58% | 59% |
| steady-30-harsh | 15% | 15% | 16% | 15% | 15% | 16% |
| crammer-harsh | 29% | 28% | 28% | 29% | 27% | 29% |
| steady-30-slow | 68% | 68% | 67% | 68% | 68% | 68% |

**Reading.** Counting a guess as Hard brings it back sooner and the time
comes out of new material: up to 3 points lost, nothing gained. The floor
for a sure miss is level everywhere, even for the student who never marks
and so has every miss counted sure. This student has no beliefs, so it
cannot show what the evidence does: confident errors are corrected more
but return more after a week (Butler, Fazio & Marsh 2011), and feedback
doubles the retention of right answers given unsure (Butler, Karpicke &
Roediger 2008).

**Then the whole suite** (3 seeds, every multiple-choice miss sure by
default, as the app would send it): 16 of 42 scenarios fell 1 or 2
points, 22 level, 4 rose; the extra reviews came out of new material. The
six-scenario run was too small to show it. The evidence is about
genuinely confident errors, and a default cannot tell those from a miss
nobody marked.

**Decision.** Not sure changes what is shown, not when: an unsure right
answer gets its why and its passage open, as a miss does. No schedule
rule: the floor is dropped too. Sure or unsure is logged with every
multiple-choice answer, so a real log can test whether sure misses return
more. The suite is level with the baseline (42 =); no re-baseline.

## 2026-11-03 · Graded flips: Hard helps, Easy does not

The plan (docs/proposals/practice.md, section 5) was Anki's four buttons on
every flip card, Missed · Hard · Got it · Easy, built only if a student who
grades well gains and one who calls a shaky recall Easy loses little. A
grade scales the growth of a right answer in the app's model (Hard ×0.5,
Easy ×2; a first right answer holds 1, 2 or 4 days): FSRS's shape, milder.

**The student who grades** (`SIM_GRADING`, `pressed` in engine.ts): feels
true recall plus noise (sd 0.15) plus a bias; Hard below 0.6, Easy above
0.9. Calibrated, over-confident (+0.2), under-confident (−0.2). And a
lenient one: a near miss (recall at least 0.3) called Got it half the time
with two buttons ("Got it is the kindest grade", docs/ASKS.md), Hard with
more. The app is told what was pressed; the truth follows what happened.
Every mode draws the same random numbers. All of it assumed, nothing fitted.

**Result** (flashcards' own exam score, 8 seeds; whole-course scores move
by 2 points at most):

| | two | three | three, over-confident | lenient, two | lenient, three |
|---|---|---|---|---|---|
| steady-30 | 41% | 43% | 41% | 39% | 40% |
| busy-20 | 18% | 19% | 17% | 15% | 16% |
| crammer | 61% | 65% | 63% | 52% | 58% |
| steady-30-harsh | 7% | 8% | 7% | 8% | 7% |
| crammer-harsh | 23% | 24% | 23% | 20% | 23% |
| steady-30-slow | 69% | 69% | 68% | 67% | 68% |

With four buttons (5 seeds) a calibrated student did no better than two
(steady-30 40%, crammer 65%, busy-20 16%), and an over-confident one lost
up to 3 points (crammer 59%, crammer-harsh 21%).

**Reading.** Easy carries nothing the model lacks: a card known cold is
reviewed late anyway, since growth is scaled by how much had faded. Hard
does carry something: a shaky recall comes back sooner. Leniency costs most
(the crammer 9 points of flashcards) and Hard wins back two thirds of it,
if a lenient student presses Hard where they would have pressed Got it
(an assumption about people, the one this rests on). Without Easy,
over-confidence lands on Got it, which is the app before. Direction holds
under fsrs, harsh and slow. Cost: about 8% more flashcard reviews.

**Decision.** Three buttons on flip cards: Missed it · Hard · Got it. No
Easy (the plan's own fallback). The grade is logged with the answer, so a
real log can test the assumption later. No re-baseline: without a grade
the app is as before, and the standard suite never grades.

## 2026-10-29 · Problems to work out: nothing moves, as expected

A `problem` item (a calculation, code, a proof) joined Learn, Today, Review
and Practice. The suite's synthetic lectures have none, so every scenario
is level with the baseline (=), which is the check that lectures without
problems study exactly as before: Learn's step size now counts a problem as
three cards and caps two a step, and neither touches a lecture without
them. No re-baseline.

In the simulator a problem is answered like a cold flashcard and takes 120
seconds (`SECONDS.problem`, Today's `CARD_SECONDS` the same guess). Its
student has no notion of a method shared by several problems, so it cannot
say whether two problems a step at the first meeting, the rest the next
sitting, beats more at once; that rule rests on the evidence (classroom
experiments on spaced and interleaved maths practice, docs/evidence.md).
Open: a course shape with problems, and a student whose method
carries from one problem to the next.

## 2026-10-26 — Learn: Read, Recall easy to hard, Apply: most of the loss back

The owner's next order (2026-10-26): "easy multiple choice … before writing
questions that are easy and then in apply it goes to the more conceptual
multiple choice and the annoying write the answer questions". In a step:
reading; then recall, an easy question, the flashcards, the typed terms;
then apply, the medium and hard questions and a card to write (`rankOf`).
Where nothing easy comes first, the terms are named after the questions.

**Result** (3 seeds, against the entry below, re-baselined): exam score
+2 to +7 in every everyday scenario (steady-30 +4, steady-30-half-scope +7,
crammer +3, late-start +2), never studied 2 to 9 points lower, `harsh` +1.
Against the order before both changes it is 1 to 3 points lower
(steady-30 48 → 47, half-scope 83 → 81, crammer 67 → 64). The typed terms
are back between the reading and the conceptual questions, so fewer
questions are held for the next sitting. On the biochem lecture, a term
named straight after reading: 6 (21 before both changes), all where the
questions only restate the definitions and the typed terms keep them
apart, or where no question uses the term.

---

## 2026-10-26 — Learn: multiple choice before the typed term, as the owner asked: lower here, kept

The owner (2026-10-26): reading definitions and naming each term straight
after "accomplish[es] no teaching and slows shit down"; multiple choice
"helps the user remember and apply what they just learned". Now in a step:
read, multiple choice, flashcards, the typed terms, writing last (ORDER in
lib/sessions/learnSteps), and a step with no question whose terms a later question
uses joins that step. On the biochem test lecture, a term named straight
after its reading went from 21 times to 4; spacing held (0 too close).

**Result** (3 seeds, against the previous baseline). Exam score 3 to 10
points lower in the everyday scenarios (steady-30 −5, steady-30-half-scope
−9, crammer −6), never studied 3 to 16 points higher, `harsh` within ±1.
Re-baselined, because this is the order the owner chose.

**Why, checked one step at a time.** The step merge is not it (the same
without it), nor which cards a term's first meeting holds (the same with
the typed term counted first). It is the order: a typed term is cheap
(25 s) and, straight after reading, mostly right; multiple choice costs
40 s and is right 60% of the time at first. Asked first, the questions are
no longer held behind the typed terms for the next sitting (190 at first
meetings on the spec-estimate lecture against 148), so a first pass costs
more per section and fewer sections are reached by the exam. The model
counts every card as one exam point and gives a question no credit for
teaching the term it uses, which is the owner's reason for the order.
**What to check with a real log:** first-try accuracy on typed terms asked
after the questions, against straight after reading; minutes per section
at first meeting.

---

## 2026-10-26 — Learn: explanations before the questions on them, not modelled

An `explain` card (a key idea in 2 to 4 sentences, as a tutor says it) is
read in the step of the terms it uses, before that step's questions, and a
card that shares most of its words never comes a step before it. The suite
is level (no change in any figure): no synthetic or fixture lecture has an
explanation, and the simulated student cannot learn from reading prose,
only from a definition read before its typed term. What it should change,
the first-time accuracy on questions about a mechanism or a reason, waits
on real answer logs: compare a lecture's MCQs answered after its
explanations with the same lecture before them. Reading time is guessed at
30 s (sim/student.ts, lib/scheduling/today.ts).

---

## 2026-10-26 — Learn: a written answer is outlined at its section's start

A section with a short or long answer of several points opens with it and
its points to read, and asks it at the section's end (the next sitting in a
one-step section). The suite is unchanged: no synthetic card has numbered
points. The case for it is the owner's (asked cold, a three-point answer
was "get it wrong on purpose and memorise it") and the delayed first test
(docs/evidence.md); the walk of a real lecture shows the outline 24 cards
before its ask, with the parts taught between.

---

## 2026-10-26 — Learn: worked example before its practice, written answers last; an artifact removed

**Change.** In Learn, a card that practises a worked example (most of its
words in the example) is asked after the example, never in an earlier step
(`lib/sessions/learnSteps.ts` PRACTISES); a short or long answer to write is asked
last in its section; and a long answer laid out as an example is asked as a
written question and scored (`lib/grading/answerPoints.ts` isWrittenExample). Found
by reading a real sitting: a calculation came a step before its formula and
both worked examples, and every long answer was only ever read.

**Assumption changed.** The first run moved the suite by 1 to 5 points
(held ≥0.8 −5 in steady-30-half-scope) with the rule on and not at all with
it off: the synthetic examples were written from the same 17 filler words
as the cards, so every card read as practising every example. Examples now
have their own filler (`EXAMPLE_FILLER` in sim/course.ts) and share words
with a card only through the terms both name. With that, the suite is
exactly the baseline.

**What it means.** The simulator cannot judge this change: its cards have no
relation to its examples, and its student does not learn from reading an
example. The case for it is the ordering principle Learn already holds (a
step never asks what it has not shown) and the delayed first test
(docs/evidence.md). On the owner's 16 real lectures the rule touches 483
of 1923 cards, and the sampled matches are true pairs (a study's questions
after its walkthrough, a calculation after its worked example).

## 2026-10-21 — A wrong pick that names another term is a mix-up: not modelled

**Change.** An MCQ answered with an option that is another term of the
lecture now records that term (`confusedWith`, as a typed answer naming the
wrong term already did), and Review asks it straight after the question
until the question is right on a later day (`lib/sessions/mixUps.ts`). Options are
also shuffled at every showing (`lib/sessions/optionOrder.ts`).

**Not simulated.** The simulated student cannot confuse two ideas (items
are independent), and its answers are not picks, so the suite cannot see
either change and is unchanged by them. The pairing rests on the same
evidence as the typed mix-ups (docs/evidence.md, interleaving of
confusable items). Revisit once real logs show how often a pick names
another term.

## 2026-10-19 — Mixed the default in an exam's last week (a decision, not a run)

The owner chose to make Mixed together the default close to an exam. It
applies over the last week (`PROTECT_FROM_DAYS`), the window the app
already uses for "close"; the 2026-10-18 run below modelled only the last
three evenings. In that model the order of a sitting matters only through
coverage and when each card is answered, so a longer window should not
turn level into worse; a run over the whole week (practice days 9 to 15,
with the last lecture released inside them) is open if it is ever in doubt.

## 2026-10-18 — A class's Practice with the lectures mixed: level over a finished sitting, every lecture reached in a short one; built as a choice

**Question.** The owner (a cognitive neuroscience test: vision, audition,
attention, movement, neuroanatomy) asked whether mixing lectures in one
sitting would help, above all with telling apart similar ideas from
different lectures (Parkinson's and Huntington's, the dorsal and ventral
streams). Until now a class's Practice ran one lecture after another.

**What the simulator can see, and what it cannot.** Its student's memory
of each card is independent of every other card and depends only on when
the card was last answered. There is no interference and no confusing two
ideas, so the gain mixing is proposed for **does not exist in this
student**. Order can only matter through (a) which cards a sitting cut
short reaches, and (b) minutes of difference in when each card is
answered. Every number below is about coverage and timing; none is about
telling ideas apart.

**Set-up** (`sim/class-practice.sim.ts`, new). Five synthetic lectures with
the counts of the owner's class (35 to 230 cards each; counts only), one
every three days, each learned through Learn on its day and reviewed for
20 minutes a day after. On the three evenings before the test, the class's
Practice for 15, 30 or 60 minutes, or to the end, instead. **One by one**:
each lecture's session in library order, then the next, as the app has
done. **Mixed**: the same lists through the store's `initMixed`
(`lib/sessions/mixLectures.ts`). Both arms build the same lists from the same
shuffles, and each answer is drawn per card, so a card answered at the same
recall gets the same outcome in both (common random numbers). 5 seeds; ± is
the spread of the paired difference. Everything before the practice days
is run once per student and seed and shared.

**Exam score, mixed − one by one (points):**

| Student | Cards | 15 min | 30 min | 60 min | to the end |
|---|---|---|---|---|---|
| fsrs | Due now | −0.3 ± 0.2 | −0.3 ± 0.4 | −0.8 ± 0.9 | −0.1 ± 0.1 |
| fsrs | Weakest first | −0.4 ± 0.7 | −0.6 ± 0.7 | +2.9 ± 0.9 | −1.1 ± 0.3 |
| fsrs | Everything | +0.4 ± 0.5 | +1.5 ± 0.6 | +3.6 ± 1.3 | +0.2 ± 0.3 |
| fsrs | Everything, questions | 0.0 ± 0.2 | +0.1 ± 0.2 | +0.5 ± 0.4 | 0.0 ± 0.1 |
| harsh | Due now | +0.1 ± 0.2 | +0.1 ± 0.5 | +0.1 ± 0.2 | −0.1 ± 0.0 |
| harsh | Weakest first | +0.1 ± 0.4 | +0.2 ± 0.6 | +0.7 ± 0.4 | −1.1 ± 0.1 |
| harsh | Everything | 0.0 ± 0.3 | +0.6 ± 0.3 | +1.4 ± 0.6 | −0.3 ± 0.2 |
| harsh | Everything, questions | +0.1 ± 0.3 | +0.2 ± 0.3 | −0.1 ± 0.4 | 0.0 ± 0.1 |
| slow | Due now | 0.0 ± 0.4 | +2.8 ± 0.5 | +4.6 ± 0.6 | 0.0 ± 0.0 |
| slow | Weakest first | +0.4 ± 0.3 | +5.3 ± 0.5 | +13.1 ± 0.6 | −0.1 ± 0.0 |
| slow | Everything | +0.7 ± 0.4 | +2.6 ± 0.4 | +8.1 ± 0.4 | 0.0 ± 0.0 |
| slow | Everything, questions | −0.1 ± 0.1 | −0.1 ± 0.2 | +0.2 ± 0.2 | 0.0 ± 0.0 |

"To the end" took 132 minutes an evening for Due now, about 300 for
Weakest first and Everything (every card of five lectures), 187 for
questions only: far longer than anyone sits.

**The weakest lecture's score, mixed − one by one (points), at 15 / 30 / 60
minutes:** fsrs Due now +2.1 / +4.4 / +8.2, Weakest first +3.1 / +6.9 /
+14.0, Everything +3.6 / +6.8 / +12.5; harsh +0.8 / +1.6 / +3.3,
+1.3 / +2.7 / +5.1, +1.5 / +2.7 / +5.1; slow +4.4 / +9.2 / +4.1,
+7.1 / +14.0 / +27.5, +5.9 / +11.0 / +19.3. **Lectures the three evenings
reached:** one by one 1 to 3 (4.2 once), mixed all 5 every time.

**Reading it.**

- **A finished sitting: level**, within 0.3 points, under all three
  students, except Weakest first, about 1 point lower under both fsrs and
  harsh (not slow). That one is timing, not mixing: both arms end with the
  same number of cards on a miss (fsrs 260 and 258, harsh 483 and 486), but
  mixing asks every lecture's faintest early in a five-hour evening, so
  those misses had 1.0 h (fsrs) and 0.5 h (harsh) longer to fade before the
  test (measured: 11.8 → 12.8 h, 11.6 → 12.1 h). One lecture's own Weakest
  first does the same. Reported, not acted on.
- **A sitting cut short: every lecture reached.** One by one starts each
  evening in the same first lecture of the library, so 15 to 30 minutes
  never get past it; mixed asks each lecture's most pressing cards first.
  The weakest lecture gains under all three students in every row. The
  total is level for Due now and questions only under fsrs and harsh (up
  for the slow student), and up for Everything (+0.4 to +3.6 fsrs, 0 to +1.4
  harsh) and for Weakest first at 60 minutes, because one by one spent the
  time on the lecture that sorts first, here one learned recently; that
  part depends on which lecture that is. Never lower beyond the noise.
- **Telling ideas apart: not measured, by construction.**

**Evidence** (`docs/evidence.md`, new entry, PubMed abstracts). Mixing
retrieval questions across concepts beat blocking them a month later in
real science classes (Sana & Yan 2022, 63% against 54%); mixing helps
alike categories and blocking helps unlike ones (Carvalho & Goldstone
2014); the gain comes from setting the two side by side (Birnbaum et al.
2013), and in one maths study entirely from the spacing (Foster et al.
2019); students judge mixing worse than it is (Samani & Pan 2021); for
words, blocks did better (Brunmair & Richter 2019, already in the file).

**Decision: built, as a choice; one at a time stays the default.** Neutral
in the simulator over a finished sitting, better spread over a short one
under both students, and supported by the evidence for alike material: the
bar for building it. Not the default, because the evidence is for alike
material, not every class, and against it for words. On the class
Practice page, when the cards chosen are in more than one lecture:
*Lectures: One at a time · Mixed together*. A mixed sitting holds exactly
the cards of the one-at-a-time sessions together (checked on the owner's
real class: 12, 637 and 670 cards for Due now, Weakest first and
Everything, both ways), so a mixed Review is as long as every lecture's
daily Review together; it can be left at any card and picked up with
Continue.

**For the owner.** The coverage result is an argument for making Mixed
together the default for Due now near an exam, when a sitting is likely to
be cut short. It rests on the simulated student, so it is left as your
call.

**Unchanged.** The standard suite at 3 seeds: every one of its 42 scenarios
equal to the baseline (the session store now records each card in its own
lecture, which for a session of one lecture is the same lecture). Not
re-baselined.

---

## 2026-10-15 — A short answer given away by the card before is spaced too: level to −2

Reading a whole Learn walk of the test lecture card by card (not the
counts) found two repeats the checks scored as fine: "what does a
competitive inhibitor do to Km and Vmax?" followed at once by "raises Km,
leaves Vmax: which mode?" (a fact turned round), and "what does an
uncompetitive inhibitor do?" → "both decrease" three cards after the
definition that says so. `revealsAnswer` skipped answers of one or two
words. `shortReveal` (lib/checks/contentChecks) now catches both, but only when the
earlier card is about the same thing: it names the answer and the later
question carries its traits, or it holds the whole later question. A
contrast ("what does a mixed inhibitor do…") is left alone. Four more pairs
on the test lecture, all real repeats.

Equal seeds against the code before: steady-30 48 vs 48, steady-60 85 vs
86, late-start-harsh 35 vs 36, busy-20 24 vs 26 on 8 seeds (±2–3),
busy-20-questions-first 25 vs 25. Level within noise; a 20-minute student
may lose a point or two to the extra short steps. Kept: the owner's rule is
one fact never back to back, and a card answered from the one before it
tests nothing. Re-baselined.

## 2026-10-13 (fresh eyes) — Review spaced like Learn; Keep going in exam week is one part: level

**Found with the new real-lecture harness** (`sim/lecture.sim.ts`, the
owner's five lectures, studied states): Review and Today's review part put a
term's cards side by side, so 2 to 11 review cards a sitting came within five
cards of one that printed their answer. Now `spaced()` (lib/sessions/learnSteps)
reorders the same cards: 0 to 2. Keep going during the exam-week parts
planned the whole day again (40-minute part, then 132 minutes); now one part.

**Result** (5 seeds, equal seeds, against the code before): steady-30 60→61,
busy-20 31→30, steady-30-half-scope 85→85, steady-30-harsh 19→20, late-start
69→69, late-start-harsh 41→41, crammer 79→78. Level, as expected: the
synthetic course's random wording never trips the same-fact rule, and the
simulated student presses no Keep going in parts. Baseline not re-saved.

**Assumption seen.** The harness uses the owner's measured seconds per card
(typed term 25 s, MCQ 41 s against the suite's 15 and 35). The suite's
student stops a sitting at its budget; the app's sitting runs to the end of
its list, so real sittings overshoot (re-asks are not planned). Open.

---

## 2026-10-13 (pace) — Sittings planned with real card times and the re-asks: the suite's scores drop 3–20 points, the app change is level

**App change.** A 30-minute Today took 39 minutes on the owner's lecture
(58 with Questions first), found by the fresh-eyes review: default seconds
per card were guesses about a quarter short of the owner's measured medians
(typed term 25 s, not 15; MCQ 40, not 35), and a missed first try comes
back in its step but was not in the plan. Defaults are now the owner's
medians (`CARD_SECONDS` in lib/scheduling/today.ts; a device's own times still take
over after 15 of a type), and new material is planned with the expected
re-asks: the measured share of first tries missed (`AGAIN_KEY` in
store/studyLog, pulled toward 30% until there are answers; at least 60%
with Questions first). On the owner's Endocrinology lecture a 30-minute
Today now runs 26–29 minutes (28 on day 0 with Questions first).

**Assumption changed.** The simulated student's seconds per card
(`SECONDS` in sim/student.ts) are now the same measured medians. Every
scenario's exam score drops (steady-30 60 → 48, steady-45 82 → 67,
late-start 69 → 57, steady-30-slow 88 → 72): the same minutes cover a
quarter fewer cards. **Earlier scores in this file were made with the faster
student and are optimistic for this owner.** Comparisons within an entry
still hold; absolute levels before this entry do not.

**The app change alone** (same slower student, 5 seeds, before → after):
steady-30 48 → 47, steady-45 67 → 67, busy-20 26 → 25, crammer 66 → 66,
half-scope 83 → 81, harsh 17 → 17, late-start 57 → 56, questions-first
45 → 44, slow 72 → 71. Level. The simulator stops at the budget, so the
point of the change (sittings that end on time) does not show in it.
Re-baselined.

---

## 2026-10-13 (personal rate) — The app fits the student's forgetting rate: a slow forgetter gains 8–11 points

**Why.** The fresh-eyes review found every sitting from day 3 is review at
30 min/day: a first right answer is due again after about 14 hours
(`FIRST_RIGHT_DAYS` 2, due below 0.75). The owner's backup had reviews a
week or more after first answers where the app expected about 8% and they
got 11 of 12. The personal-scale hook (`setPersonalScale`) existed but
nothing set it.

**Change.** `lib/scheduling/personalScale.ts` fits one number (how much slower or
faster this student forgets) from every logged review, shrunk toward 1 by
a log-normal prior (`PRIOR_SD` 0.3), held to [1/3, 4], ignoring answers
within an hour of the last; refitted at app start and every session start.
Each answer now logs the scale it was predicted with. **Simulator**: answers
are now logged in every scenario (so the app's fit runs; `SIM_NO_PERSONAL=1`
turns it off), and a third student, `slow` (fsrs with first learning and
lapses four times as long), with scenarios steady-30-slow, busy-20-slow,
late-start-slow. An assumption added, not a fit.

**Result** (5 seeds, equal, without → with; exam / held):

| | without | PRIOR_SD 0.5 | PRIOR_SD 0.3 (shipped) |
|---|---|---|---|
| steady-30 | 60 / 45 | 59 / 45 | 60 / 46 |
| steady-45 | 84 / 71 | 82 / 66 | 83 / 68 |
| busy-20 | 30 / 18 | 28 / 16 | 31 / 20 |
| steady-30-half-scope | 84 / 72 | 86 / 73 | 86 / 75 |
| steady-30-harsh | 19 / 2 | 20 / 4 | 20 / 3 |
| steady-30-slow | 80 / 82 | 89 / 90 | 88 / 88 |
| busy-20-slow | 43 / 39 | 50 / 46 | 52 / 46 |

The full suite at 3 seeds against the previous baseline: `fsrs` scenarios
within ±2 in exam score, "held" down 3 to 5 in steady-45, crammer and
crammer-split; `harsh` level to +3. **Not a clean win under both standard
students**: under `fsrs` the fit moves above 1 (that student gains more per
review than the app assumes), reviews thin out, and held at the exam dips.
Shipped because the fit only moves on the student's own answers, the
owner's answers point strongly one way, and the gain for a slow forgetter
is several times the cost. Watch it; recheck when there is a real log
(#63). Re-baselined.

---

## 2026-10-13 (late) — New material is only what was never answered: level

**Bug, found by the owner.** Learn counted a step done only when every card
in it was answered, so a step with answered typed terms and an unanswered
question was served whole as "new material", right after Review had asked
those terms (12 of 12 on feedback loops, then negative feedback typed
again). Reproduced on their Endocrinology lecture: 25 of 62 "new" cards in
a Today had been answered before. Now Learn and Today's new part serve only
cards never answered, and reading only for terms not yet asked; anything
answered is Review's (`newOnly` in buildSessionItems).

**Result** (5 seeds, same as the review-cap check): steady-30 60 / 46,
steady-45 84 / 70, busy-20 31 / 18, half-scope 85 / 73, 30-harsh 19 / 2,
45-harsh 24 / 3 (exam score / held). Level with the version before it.

---

## 2026-10-13 (night) — The review cap is taken out: it undid spaced review

**Checked** because the owner asked whether the day's changes had undone
the earlier, evidence-based scheduling. Each change had looked level
alone, but the baselines drifted the same way in the everyday scenarios.
Same five seeds for each (exam score / held ≥0.8):

| | steady-30 | steady-45 | busy-20 | half-scope | 30-harsh | 45-harsh |
|---|---|---|---|---|---|---|
| Before 2026-10-13 | 60 / 48 | 84 / 71 | 30 / 19 | 87 / 78 | 19 / 3 | 24 / 4 |
| With the review cap | 60 / 46 | 84 / 72 | 27 / 16 | 85 / 74 | 19 / 2 | 24 / 4 |
| Without it | 60 / 47 | 84 / 70 | 32 / 21 | 85 / 74 | 18 / 3 | 24 / 4 |

**Result.** The per-term cap on due cards (`perTermCap`) held due cards
back a day, past their point: it cost busy-20 3 to 5 points. Removed. The
first-meeting budget (`TERM_BUDGET`) stays, with a cost to watch:
half-scope 87 → 85 and held 78 → 74 against before (about twice the
spread), level elsewhere. Lesson: a cumulative check against the last
known-good code, on equal seeds, after a day of "level" changes.

---

## 2026-10-13 (evening) — Basics no longer fill the sitting: level, two "held" figures softer

**Change.** The owner spent every sitting on feedback loops (effector,
sensor, variable) and felt they answered the same question in different
formats. Measured on their lectures: Endocrinology's first 30-minute Today
was 50 of 79 cards on that one section, and 21 terms are defined in both
Cell Signaling and Endocrinology. Three changes:

- **A first meeting asks at most three cards on one term** (`TERM_BUDGET`,
  its typed name first); the rest, with any repeat that could not be
  spaced, form a **second look** (`_second`) that opens the next sitting
  instead of padding this one with one-card steps.
- **Review asks at most three due cards on one term a sitting**
  (`perTermCap`, by `mainTerms`); the rest stay due.
- **One term in two lectures is scored once** (lib/progress/linkedTerms: same name,
  definitions sharing most words), and a session adopts the other
  lecture's earlier record. Not simulated (one course).

**Result** (3 seeds, against the baseline above). Exam score within ±2
under both students. "Held ≥0.8" fell 3 to 4 points in steady-30-half-scope,
-half-scope-told, late-start and crammer-evening, about twice their spread:
the held-back cards come a day later. Watch it; re-baselined. On the
owner's lectures, Endocrinology's first sitting went from 50 to 44 cards on
feedback loops and Cell Signaling's reached its third section.

---

## 2026-10-13 (later) — A definition read counts as showing its answer: level

**Change.** Read on the owner's real lectures: an MCQ answered with the
term just typed from its definition ("Autocrine" after the autocrine
definition), or a flashcard whose answer rewords a definition read a card
earlier, is the definition again. `sameName` and a reworded-answer check in
lib/checks/contentChecks catch them, and Learn's spacing (`apart`) now counts each
definition read as showing its meaning, so those cards move a step on.

**Result** (3 seeds, against the baseline above). Every scenario within ±2
points of exam score under both students. Re-baselined. On the owner's five
lectures, cards within five of one that answers them went to 0 in four and
1 in the fifth.

---

## 2026-10-13 — Learn asks flashcards cold and keeps one fact's cards apart: level

**Change.** From the owner's first real study of a lecture
(docs/proposals/content-quality.md). A flashcard is no longer shown open on
a reading card before it is asked; the flip shows the answer anyway. Two
cards on one fact, or one whose answer the card before printed
(lib/checks/contentChecks, `answeredBy`), are never in one step or within five
cards: the later one moves to the next step. A definition that spells out
its own term is read but never asked as "name the term" (and leaves every
count, lib/progress/scored.ts).

**Result** (5 seeds, against the 2026-10-12 baseline). Level under both
students: every scenario within ±1 point except steady-30-cutoff +2,
steady-30-cutoff-no-date +3, crammer-evening +2; none lower than −1. The
synthetic course's random wording rarely trips the same-fact rule, so this
mostly measures dropping the reading card for flashcards: fewer cards for
the same readiness (the test lecture's Learn goes from 243 cards to 198, and
reading from 43% of them to 34%). Re-baselined.

**Assumption.** The simulated student primed by a reading card
(`SIM_NO_PREVIEW_PRIMING`) no longer matters for Learn: no reading cards are
made. A cold flashcard counts at FIRST_TIME.flashcard, and a miss with the
answer after counts as reading (2026-10-12).

---

## 2026-10-12 — The catch-up keeps misses put right by a retry; retrying at once costs new material

**Change.** A card missed and then got right by a retry minutes later in
the same sitting used to leave the catch-up (`catchUpDue` looked only at
the latest answer), so a student who crammed their misses lost the later
look. Now a miss in the latest sitting counts (`missedAt` on the record,
`missedThisSitting` in lib/scheduling/memory.ts). The owner asked for it before a
midterm. Fixed with it: a typed answer's mix-up (`confusedWith`) was
dropped by the card's next answer of any kind, so a confused pair was put
side by side in one session at most; it now stays until the term is got
right on a later day.

**Result** (5 seeds). New scenarios: `-evening` (Today, then Today again
four hours later for five minutes) and `-retry` (Today less ten minutes,
the misses straight away, then the catch-up). Old rule → new rule:
steady-30-evening 62→63%, steady-30-evening-harsh 18→18%, crammer-evening
76→76%; steady-30-retry 52→52%, steady-30-retry-harsh 17→17%,
crammer-retry 70→72%. Level to slightly ahead under both students. The
suite without catch-ups is unchanged.

**Also seen.** Retrying the misses at once, with the same daily minutes,
was 4 to 11 points behind using those minutes for Today
(steady-30-evening 63% against steady-30-retry 52%, crammer 76% against
72%): the misses come back in the catch-up anyway, and the minutes buy
new material. The retry stays, never as the lead button (2026-10-12).

---

## 2026-10-12 — Questions first in Learn: built as a switch. A failed first try now counts like reading

**Assumption changed.** A never-learned item answered wrong, with the
answer shown after, used to take the truth model's lapse stability (0.4
days under `fsrs`), and the right answer a few cards later then grew that
by almost nothing. So a first miss was nearly worthless, which the evidence
contradicts: a failed try followed by the answer teaches at least as well
as reading it (Kornell, Hays & Bjork 2009, docs/evidence.md). Now the next
right answer after such a miss counts as the first (`firstMiss` in
engine.ts), equal to reading, no bonus. `SIM_OLD_FIRST_MISS=1` restores the
old rule. No app change; the whole suite moves up because first-time MCQ
misses (40% of them) now teach: steady-30 57→60%, steady-45 79→85%,
crammer 71→77%, late-start 62→68%, busy-20 level, harsh +0 to +3.

**Question.** The owner found Learn's reading tiring: 43% of its cards on
the test course are reading cards, about three before a step's first
question. Questions first drops the cards that give answers (definitions,
flashcards shown open) so each card is asked first, with the answer and
passage after; examples and diagrams stay. `SIM_COLD` is the first-try
accuracy with nothing read: 0.15 for material never met, 0.5 for a
student who sat the lecture. 5 seeds:

| | read first | questions first, never met | questions first, met in lecture |
|---|---|---|---|
| steady-30 | 60% | 61% | 64% |
| steady-45 | 84% | 83% | 86% |
| busy-20 | 30% | 29% | 29% |
| crammer | 77% | 79% | 83% |
| steady-30-harsh | 19% | 19% | 20% |
| steady-45-harsh | 24% | 24% | 25% |

**Decision: a switch, read first by default.** Level for material never
met, ahead for material met before, under both students in direction.
The test course drops from 243 cards to 151. "Skip the reading" on the
step line turns it on for every lecture (store/learn.ts); "Read first"
turns it off. Default stays read first: the gain depends on having met the
material, which the app cannot know.

**Scenarios added:** six `-questions-first` (policy `questions-first`) and
steady-45-harsh. Re-baselined with the new assumption.

---

## 2026-10-12 — Cram: not built. Today's last three days come in three parts

**Question** (`docs/proposals/modes.md`, the owner's go-ahead to build Cram
if the simulator says it helps). A Cram mode for the last days: only the
exam's sections; first everything that would arrive at the exam below
EXAM_TARGET, weakest on the day first, for 40% of the sitting while
anything is new; then new material in Learn's steps without the worked
examples and diagrams; a miss back a few cards on. Built as a real session
mode and driven through the store, in the last three days, as one sitting
or three sittings three hours apart. Against Today as shipped, and Today
in three sittings set by hand (5 seeds):

| Last 3 days by | crammer | crammer, harsh | late-start | late-start, harsh |
|---|---|---|---|---|
| Today, one sitting | 69% | — | 58% | 33% |
| Cram, one sitting | 60% | 23% | 50% | 27% |
| Cram, three sittings | 63% | 26% | 54% | 31% |
| Today, three sittings | 71% | 32% | 60% | 36% |

**Decision: no Cram mode.** It loses 6–9 points under both students. It
drills the same weak cards again in every sitting, where the truth model
gives a review seconds or hours after the last one little growth, and it
leaves a quarter to a third of the exam never studied (26–36% against
7–8%). Today already times reviews for the exam (memory.ts, isDueFor) and
stops re-asking a card once it has been reviewed inside the window.

**What helped was the spacing.** So Today now plans the last three days
before an exam in three parts, three hours apart (lib/scheduling/today.ts,
partMinutes; only when the day is 30 minutes or more), says so on the
course page ("10 min · 1 of 3") and names the next sitting's time on the
finish screen. The default policy follows it: the student comes back for
the next part when the app plans parts. Whole suite, 5 seeds, against the
baseline: crammer 69→72%, steady-45 77→80%, steady-60 89→93%,
steady-45-cutoff-scope 86→90%, steady-30-half-scope 83→86%,
steady-45-cutoff-harsh 24→26%; late-start 58→62% and late-start-harsh
33→38% (new scenarios). No-date scenarios level, as they must be.
steady-30 level at 57% with never-studied +5 (10-minute parts).

**Assumptions.** Sim days start at 7pm, so the parts fall at 7pm, 10pm
and 1am, and sleep is not modelled. The gain rests on the truth model's
spacing within a day; a student who cannot come back the same day gets
one 10–40 minute part and the rest through "Keep going".

**Scenarios added:** crammer-harsh, late-start, late-start-harsh, and
crammer-split and late-start-split (the hand-set sittings, policy
`today-3-split`). The Cram door is gone with the mode. Re-baselined.

---

## 2026-10-12 — Learn: ask in the order it was read; a miss is not asked again at the section's end

**Change** (`docs/proposals/modes.md` step 1). Inside a step, everything is
read first and then asked in the order it was read, typed terms before
flashcards, questions last. Before, flashcards came straight after their
reading cards and the typed terms were rotated half-way round. First read,
first asked puts each ask as far from its reading as the step allows.
Karpicke & Roediger (2007): delaying the first test helped long-term
retention. In Learn, the passage from the notes now opens after every
answer, right or wrong, not only after a miss (Karpicke & Roediger 2010).

**Tried and dropped.** A first miss also asked once more at the end of its
section. 6 seeds: crammer 71→68% (held ≥0.8 −9), steady-30-cutoff 69→66%
with +5 never studied, under `fsrs`; level under `harsh`. Without it
(reorder only): crammer 69%, cutoff 68%, steady-30 57%, all within the
spread. It is also a second right answer in the first sitting, which
Vaughn et al. (2016) found buys nothing once Review relearns it. Not built.

**Result** (3 seeds, whole suite, reorder and passage). Within noise
everywhere under both students (largest: busy-20 −2 ±1, crammer −2 ±1,
quota −3, an old reference policy). Items are independent here and a
recall minutes after reading counts the same as one seconds after, so the
simulator cannot see the benefit; it shows the order costs nothing.
Passage reading time after an answer is not modelled. Re-baselined.

---

## 2026-10-11 — Learn: a miss comes back inside its own step, never straight after itself

**Change** (`docs/proposals/learn.md` C). A missed card came back three
cards on wherever that was, so it could land in the next step, or straight
after itself at the end of a step (three times in a row). Now it comes back
three cards on or as its step's last card, whichever is sooner, and is left
to the catch-up and Review when nothing in the step is left to put between.

**Result** (3 seeds, whole suite). Under `fsrs` level or up 1–3 points
(steady-30 55→57%, crammer 68→71%, busy-20 27→30%), with slightly less never
studied: re-asking a card the moment after it was missed spent time and
taught nothing. Under `harsh` within a point everywhere. Re-baselined.

---

## 2026-10-11 — Learn: teach a flashcard before asking it; steps of at most 12 cards

**Change** (`docs/proposals/learn.md` A and B, the owner's go-ahead). In
Learn, a flashcard never answered is first shown open ("read this, it comes
up in a moment"), then asked a few cards later in the same step; the
passage from the notes is open on Learn's reading cards. A step holds at
most 12 cards: fewer terms a step while one runs long, and what still does
not fit is asked in the next step, after its reading.

**Assumption added.** A flashcard read open shortly before it is asked is
primed the way a term just read is (`FIRST_TIME.primedRecall`, fading over
an hour, never below the cold rate). `SIM_NO_PREVIEW_PRIMING=1` turns that
off, so only the reading card's 10 seconds count.

**Result** (3 seeds, whole suite; 6 on the closest). With priming: within
noise everywhere, −1 to +2 on most scenarios under both students
(steady-30 54→55%, harsh 17→17%, crammer 66→68%). Cost only: within ±2
everywhere. The one to watch is busy-20 (20 minutes, days off): 30→28%
±2 at 6 seeds, the reading cards' time in a short sitting. Items are still
independent here, so the simulator cannot see the reason for the change
(questions no longer ask for what was never shown); it shows the change
costs little or nothing. Re-baselined with priming on.

---

## 2026-10-11 — Learn: a question waits for what it quotes

**Change.** In a Learn step, an item that names none of the section's
terms used to be spread through the steps by its position, so step 1 could
ask about material it never showed (a friend's report: "you learn 4 terms,
then the recall is not related to the 4 terms"). Now it joins the step of
the definition whose `source_excerpt` it overlaps most, and anything still
unmatched waits for a last step after every term is taught.

**Result** (6 seeds on the closest scenarios, 3 on the rest). Exam score
within a point everywhere, under both students (busy-20 29→30%, harsh
24→23%); held ≥0.8 moves ±3 at most, inside the spread. Expected: the
simulator treats items as independent, so it cannot see the benefit of
asking about what was just read; it can only show that the order costs
nothing. Re-baselined.

---

## 2026-10-02 — Several courses, one daily time: share by how soon each exam is

**Question.** A student with several courses has one amount of time a day.
The app had a time per course, so five courses at the default came to two
and a half hours. How should one budget be split?

**How** (`sim/several.sim.ts`, 3 seeds). Three courses (spec-estimate,
lectures released as in the suite, scope told, the last 3 days off the
exam), exams on days 12, 21 and 31; the Today button in each. Courses share
no cards, so a split that depends only on the calendar can be run one
course at a time with its share of each day — the same as running them
together. Mean exam score across the three:

| Daily | Student | equal | 1 / days left | last week ×3 | last week ×10 |
|---|---|---|---|---|---|
| 45 | fsrs | 42% | 48% | 45% | 48% |
| 45 | harsh | 17% | 21% | 18% | 21% |
| 60 | fsrs | 52% | 61% | 57% | 61% |
| 60 | harsh | 20% | 24% | 23% | 24% |
| 90 | fsrs | 69% | 81% | 79% | 80% |
| 90 | harsh | 24% | 29% | 26% | 30% |

**Decision: share by 1 / days left.** Better than equal everywhere, under
both students, and as good as the strongest last-week boost with no
threshold to choose. The per-exam scores also come out closer together
(60 min, fsrs: 39 / 46 / 70 equal, 70 / 55 / 59 shared), because an equal
split starves the first exam and over-feeds the last. A course with no
date counts as 30 days off; one with nothing to do gets no share. Built as
an opt-in "one daily time for all courses" on the library page.

**Not tried:** a split that reacts to what is due in each course (needs the
courses run side by side in one engine).

---

## 2026-10-02 — A catch-up later the same day: built; a personal forgetting rate: not yet

**Question.** The owner liked how Learn and Today adapt to them and asked to
lean into that, but only where it makes studying more effective. Two
candidates, tried as policies before any screen (3 seeds each):

1. `evening-misses`: the day's minutes less five in one sitting, then hours
   later five minutes on only the cards missed in it. Same total time.
2. `today-personal`: the Today button, with the app's memory model scaled
   each morning to this student's own review answers (maximum-likelihood fit
   of how much faster or slower they forget than the model assumes). Needs a
   hook in `lib/scheduling/memory.ts` (`setPersonalScale`, 1 everywhere in the app).

| Scenario | today-button | personal | evening, 6 h |
|---|---|---|---|
| steady-30 | 53% | 54% | 60% |
| steady-45 | 77% | 76% | 85% |
| busy-20 | 27% | 30% | 28% |
| crammer | 67% | 66% | 67% |
| steady-45-cutoff-scope | 84% | 85% | 92% |
| steady-30-harsh | 16% | 17% | 18% |
| steady-45-cutoff-scope-harsh | 24% | 25% | 25% |

**The gap is what does it.** The same five minutes on the misses at the end
of the first sitting (`evening-misses-0h`) gives nothing (53%, as the
baseline); 3 h gives 59%, 10 h 62% (steady-30). Both truth models give
little credit for an answer minutes after the last one, so the 0 h result
is partly built in, but the direction agrees with the spacing evidence.
Gains hold in direction under both students (fsrs +6 to +9, harsh +1 to +2),
so by rule 2 it is acted on.

**Through the app's own doors** (`evening-today`: Today, then Today again
for five minutes hours later) it first did *worse* at 6 h: a missed card
sat at the model's one-day floor and only came due about 7 h on, so the
second sitting found nothing to re-ask and spent its minutes on new
material. At 8 h it matched `evening-misses`. So the app now makes a missed
card due `CATCH_UP_HOURS` (3) after the miss (`catchUpDue`), and with that
the second sitting works from 3 h: steady-30 57%, busy-20 30%,
steady-45-cutoff-scope 92%, harsh 17% / 24%. A student who studies once a
day is unchanged (full suite within noise of the old baseline).

**Built.** Today's minutes are now what is left of the day's plan after
what was studied today (study log); once spent, Today is a five-minute
catch-up while anything is due, and "Done for today" otherwise, with the
time the misses are worth another look. The finish screen names that time.
"Keep going" still plans a full sitting. The simulator's study log is off,
so its students see the full plan each time, as before. **Re-baselined.**

**Not built: the personal forgetting rate.** Within noise almost
everywhere, slightly up under `harsh` and busy-20, slightly down in some
`fsrs` rows. Revisit once the owner's real log can say how far their
forgetting is from the model (`scripts/calibrate-log.mjs`).

---

## 2026-09-28 — A calibrator for real study logs, checked on known students

`scripts/calibrate-log.mjs` reads a backup file (or one course's study log)
and measures what the simulator assumes: seconds per card, first-answer
accuracy, how fast a missed card is forgotten (maximum-likelihood stability
under R = exp(−t/S), MCQ guessing allowed for), and whether the app's recall
predictions come true (real ≈ predicted^k).

Checked first on simulated students, whose forgetting is known
(`SIM_KEEP_LOG=1 npx vitest run --config vitest.sim.config.ts sim/calibrate.sim.ts`,
steady-30, one seed):

| | truth after a miss | fitted | predictions |
|---|---|---|---|
| `fsrs` | 10–17 h | 17 h | k = 0.8: remembers longer than the app thinks |
| `harsh` | 7 h | 7 h | k = 3: forgets faster |

Card times came back exactly. So the tool can tell the two students apart,
which is the question every "reviews come too late" finding below waits on.
**Next: run it on the owner's real log** once there are at least 30 answers
after a miss.

---

## 2026-09-27 — The exam-week choice: not built; Review sized by minutes

**Question.** Finding 3 below proposed letting the student choose, in the
last week, between learning what's left and holding on to what they know.
Tried as two policies before building a screen (3 seeds each):
`week-learn` holds Review to 20% for the final 7 days while anything on
the exam is unseen; `week-review` never caps Review. Against `today` (the
shipped rule: 40% in the final 4 days).

| Scenario | today | Learn what's left | Hold on |
|---|---|---|---|
| steady-30 | 52% | 48% | 51% |
| steady-45 | 76% | 74% | 72% |
| busy-20 | 28% | 23% | 28% |
| crammer | 67% | 62% | 63% |
| half-scope-told | 87% | 87% | 88% |
| 30-cutoff-scope | 63% | 57% | 61% |
| 45-cutoff-scope | 85% | 86% | 85% |
| 45-cutoff-scope-harsh | 24% | 20% | 21% |

**Decision: no choice.** "Learn what's left" is worse almost everywhere
(up to −6 with the scope told). "Hold on" only wins when the exam covers
less than the course **and the app was not told** (half-scope 79 → 88,
45-cutoff 79 → 85). The exam dialog now always stores the sections, so
that case is the one the setup already fixes. With the scope told, the
shipped rule matches or beats both options under `fsrs` and `harsh`.
Offering the choice would mostly offer a worse option. The two policies
stay in `engine.ts` for re-checking.

**Review sized by minutes.** A Review sitting was a fixed 50 cards; it is
now the student's minutes a day at their measured pace, most urgent first
(`fitMinutes`). The suite is unchanged within noise (the Today button,
the default policy, already sized its review block this way).

---

## 2026-09-26 — Audit: the suite could not see Review; late reviews are the ones after a miss

An independent audit of the learning logic (`docs/archive/audits/2026-10-fable-audit.md`).

**The simulator was blind to Review under its own default policy.** The
*In Review*, *Too early* and *Too late* columns counted answers only in a
session opened as Review. The suite's default policy is `today-button`,
whose reviews come through Today's opening block — so every `today-button`
row reported 0% in all three, and the "half of reviews come too late"
finding below rested on `follow-app` alone. Fixed: a review is now any
answer to a card in a review block, whichever door it came through.
Measured on the Today plan: 48–53% late under `fsrs`, 94–95% under
`harsh`, 61–69% for busy-20 and the crammer. The old finding stands.

**New column: what the late reviews are.** *Late: first / after miss /
mature* splits them by the item's state. Under `fsrs` (steady-30), 46 of
the 53 points are the **first review after a miss**, 7 are the first
review after learning, and mature items contribute nothing; under `harsh`
it is 82 of 95, and the crammer's 67 is 45 after a miss and 22 first
reviews (a week of new material at 90 min/day). So the open problem is not "reviews come too late" in general.
It is one case: the app floors a missed item at one day, and both
simulated students have forgotten it within hours. With one sitting a day,
nothing in the schedule can review it sooner than the next sitting.

**Earlier reviewing does not fix it, and its direction depends on the
student** (3 seeds, memory constants changed locally and not committed):

| Change | steady-30 | half-scope-told | 45-cutoff-scope | steady-30-harsh | 45-cutoff-scope-harsh |
|---|---|---|---|---|---|
| as shipped | 53% | 90% | 85% | 16% | 24% |
| due below 0.85 (was 0.75) | 50% | 85% | 83% | 18% | 26% |
| due below 0.6 | 51% | 87% | 79% | 16% | 23% |
| growth 2 (was 4) | 51% | 85% | 82% | 18% | 25% |
| a miss keeps 25% (was 50%) | 54% | 88% | 85% | 16% | 24% |

Reviewing earlier (a higher threshold, or slower growth in the app's
model) costs 2–5 points under `fsrs` and gains 1–2 under `harsh`; by rule
2 that is not acted on. Reviewing later costs under both. A harsher lapse
changes nothing: the floor of one day is what the next sitting sees. Under the `fsrs` student a right
answer at low recall grows memory a great deal, so a "late" review is not a
wasted one for them; under `harsh` it is. **What decides this is the real
after-miss forgetting rate, which the Phase 2 study log should measure
first** — a re-ask of a missed card later in the same sitting is the only
lever a daily schedule has, and neither simulated student gives an answer
minutes after the last one much credit.

**A shape check on the truth model.** Both truth models shared the app's
exponential forgetting curve, differing only in how stability moves, so
the close agreement of *App thinks* with the truth under `fsrs` was partly
built in. `MemoryModel.recall` now names the curve, and `fsrs-power` is the
same student with a power-law curve through the same 37% point. Under it
(`SIM_VARY=memory:fsrs-power`, 3 seeds): steady-30 56% (app 54%), steady-45
78% (76%), busy-20 29% (29%), crammer 67% (67%), half-scope-told 91% (92%),
45-cutoff-scope 85% (85%). The agreement survives the shape; the app's
estimate is not leaning on it.

**Two app fixes, measured.** (1) An item reviewed inside its exam window
came straight back as due (the window is a stretch of time; a review
inside it does not close it), so in the last day or two before an exam
Review never emptied and the finish screen said "these come back later
today". Now the exam review happens once. (2) Today skipped ahead to a later
section when the current section's next step did not fit the minutes
left. Together, over the suite: scores within noise everywhere (−1 to +3),
peak due 10–20% lower wherever an exam date is set (steady-30 318 → 282,
half-scope-told 241 → 189). **Re-baselined** in this commit.

**Still true, and worth saying plainly.** With the date set and the
sections not told, steady-45-cutoff scores 78% against 85% without a date
(and 85% with the sections told). The exam dialog stores no section list
when every section is ticked — the default — so a student who accepts it
and keeps adding lectures is in the "not told" case.

---

## 2026-09-26 — A readiness forecast: not yet

**What was tried** (`sim/experiments/forecast.ts`). A day-by-day projection
of exam morning with the app's memory model and Today's rules, as a range.
Checked in the simulator against the truth on the sections the app knew
about when it forecast (columns *Forecast* and *Unstudied said/true*).

1. **Fixed "forget twice as fast" range**: 25–97% on day 0. Useless.
2. **Fitted to the student's own answers** (one multiplier on the app's
   stabilities, from how often reviews came back right): 93–97% on day 10
   against a truth of 77–86% under `fsrs`, and 91–93% against 24% under
   `harsh`. The fit itself worked (pace 1.8 for `fsrs`, about 1.0 for
   `harsh` on the reviews it saw), but the app's model and a real student
   differ in how much each review *grows* memory, and one multiplier cannot
   carry that over a month. Expected-value updates made it no better.
3. **Coverage only** ("which sections you'll reach"): right for sections
   already added, but it assumes study every day (busy-20: said 1%
   unstudied, truth 48%) and cannot see lectures not yet added — most of
   what the question is about.

**Decision.** No forecast in Phase 1. A readiness number that fails its own
check is the one thing that would mislead a student where they trust the
app most. Revisit in Phase 2 with the study log: real card times and real
answer histories to fit a growth law, not only a scale.

**Kept.** The metrics stay in the report so any future forecast is scored
the same way.

---

## 2026-09-26 — The real Today button, checked against the plan

**What.** `today` session mode (`buildSessionItems`): due cards for Review's
share of the minutes, then whole Learn steps from where Learn left off.
New policy `today-button` presses it (and "Keep going" while time is
left); it is now the suite default. `today-button-once` stops after one.

**Caught before any screen was built.** The first version rebuilt the next
section from step 1 every day, redoing finished steps: 37% against the
policy's 53% at 30 min/day. Fixed by skipping steps whose questions have
all been answered. Then the sitting, planned in whole steps, ended ~15%
early; with "Keep going" it matches or beats the policy everywhere
(54/77/88% at 30/45/60 min against 53/76/86%). **So Today's finish screen
needs a Keep going button.**

**Scope, again.** 45 min/day with a 7-day exam cutoff: date set, sections
not told 78%; sections told 85%; no date 85%. An exam date without its
sections still costs points; with them it costs nothing. The setup has to
ask for both, and make the sections easy to get right.

---

## 2026-09-26 — The Today plan: review first, learn late

**Question.** Phase 1 was going to split every sitting between Review and
Learn, on the reasoning that time spent reviewing was starving new
material (finding 1 below). Before building it, the split was tried here.

**Changes to the simulator.** The course now grows as lectures are added
(the app only ever sees released sections, as with Add material).
`Scenario.tellsScope` passes the exam's sections to the app. `SIM_VARY`
re-runs the suite with one field varied. The suite's default policy is
now `today` (what the app will offer); `steady-30-follow-app` keeps the old
course-page behaviour for comparison.

**Changes to the app.** `lib/scheduling/exam.ts`: the exam date applies only to the
sections it covers and holds back while any of them is unstudied (except
in the last 7 days). Measured alone: within noise everywhere (0 to +2).
`lib/scheduling/today.ts`: the split below. `nextSectionToLearn` teaches exam sections
first while an exam with a scope is coming.

**Capping Review all month is much worse** (30 min/day, 3 seeds):

| Review cap | none | 40% | 50% | 60% | 70% |
|---|---|---|---|---|---|
| steady-30 | 50% | 28% | 27% | 30% | 38% |
| steady-30-cutoff | 60% | 33% | 34% | 37% | 44% |

Everything gets seen and almost none of it lasts: an item studied once is
gone by the exam unless it is reviewed. **Depth beats breadth when time is
short.** Finding 1 below was right that half the course goes unstudied, and
wrong about the cure.

**Capping Review only in the last days is better.** Learning something 1–4
days before the exam needs no reviews to survive to it. Tested caps of
30–50% from 4, 7 or 10 days out; best: 40% from 4 days (`REVIEW_CAP`,
`CAP_WITHIN_DAYS`). Full suite, 5 seeds, against the old course page:

| Scenario | Before | Today plan |
|---|---|---|
| steady-30 | 50% | 53% |
| steady-45 | 69% | 76% |
| steady-60 | 82% | 86% |
| crammer | 53% | 67% |
| steady-30-cutoff | 59% | 62% |
| steady-45-cutoff-harsh | 21% | 24% |
| busy-20 | 26% | 25% (noise) |
| steady-30-half-scope, scope **not** told | 87% | 81% |
| steady-30-half-scope, scope told | 87% | 88% |

Holds under `harsh`. The one loss is an exam on half the course that the
app was not told about: the last-days push goes into sections that are not
on it. **So the exam setup must ask which sections the exam covers.**

**Caveats.** The score is exam morning only. Material learned in the last
four days is likely gone soon after, which matters for a cumulative final;
not modelled. Held ≥0.8 drops in several scenarios while the expected
score rises: more items known a little, fewer known well.

---

## 2026-09-26 — Exams don't cover the last week's lectures

**Why.** The user pointed out that what is taught right before a test is
usually not on it. The first suite counted every section as examinable,
so sections reached late could have been blamed on the app unfairly — in
particular finding 3 below ("the exam-date rule costs coverage").

**Change.** `Scenario.scopeCutoffDays`: the exam covers only sections
released at least that many days before it. New scenarios
`steady-30-cutoff`, `steady-45-cutoff` (and `-no-date`, `-harsh` twins):
lectures every 3.2 days right up to the exam, cutoff 7 days. Old scenarios
unchanged.

| Scenario (cutoff 7 days) | Date set | No date |
|---|---|---|
| 30 min, fsrs | 59% (39% never studied) | 63% (29%) |
| 45 min, fsrs | 77% (18%) | 84% (0%) |
| 45 min, harsh | 20% | 21% |

**Finding 3 survives, corrected.** The sections the date rule leaves
unstudied are 7–10, taught 1½–3 weeks before the exam and on it — not the
last-minute ones. The rule over-protects early sections (94% vs 89%) while
in-scope sections go unopened. Under `harsh` the gap is within noise but
points the same way: the date never helps. So: **the exam-date rule as
built does not help, and under the realistic model costs 4–7 points.**

**What it means for the app.** Exam protection must not outrank learning
in-scope material that has never been seen. Phase 1's exam scope makes
"in scope" known; the Today plan and the exam-week choice (Phase 2) should
be tried here as policies before they are built.

---

## 2026-09-25 — First suite and baseline

**Setup.** Synthetic `spec-estimate` course (12 sections, about 560 scored
items), `fsrs` memory, 31 days to a midterm, a new section every 2.5 days,
the student does what the course page suggests (Review, then Learn).
5 seeds. Baseline saved in `sim/baseline.json`.

| Scenario | Exam score | Never studied |
|---|---|---|
| 20 min, some days off | 26% | 77% |
| 30 min every day | 50% | 50% |
| 45 min | 69% | 27% |
| 60 min | 82% | 12% |
| 30 min, exam covers sections 1–6 | 87% | 5% |

**Findings.**

1. **Time is the constraint, and the app never says so.** At 30 min/day,
   about 80% of study time goes to Review and half the course is never
   opened. What the app studies is fine (sections studied score around
   90%); what it does not reach scores the guessing floor. → Phase 1
   (Today plan and forecast).
2. **Exam scope matters most.** The same 30 minutes scores 87% on a
   six-section midterm and 50% on the whole course. → ask which sections
   the exam covers.
3. **The exam-date rule costs coverage mid-term.** *(Re-checked 2026-09-26
   with an exam cutoff: still true — see above.)* With the date set, peak
   due rises from 105 to 162 and 8 more points of the course go unstudied;
   the score is no better (50% vs 52%). Protecting old material for an exam
   while new lectures keep arriving crowds out learning. → Phase 2 (make
   that trade the student's choice in the last week).
4. **"New material first" is much worse** (37% vs 50%): everything gets
   seen, almost nothing is kept. Kept as `steady-30-quota` for reference.
5. **Half of all review answers come too late** (true recall below 0.5) —
   49% under `fsrs`, 95% under `harsh`. The app waits a day after a miss
   (its floor), and treats every item alike, where the simulated student
   forgets a missed item within hours and some items much faster than
   others. Not acted on yet: it depends heavily on the truth model. It is
   the first thing to check against real answer logs (Phase 2).
6. **The app's own estimate matches the truth under `fsrs`** (within a
   point) **but not under `harsh`** (24% vs 15%). A forecast built on it
   must be shown as a range, not a number.
7. **A course with more questions per term covers less in the same time**
   (old-prompt shape 58% vs spec-estimate 50%). Partly real, partly the
   metric: the score is averaged per item, and a course with more items
   per idea is not a harder exam. → open question below.

**Open questions for the simulator.**

- Score per *concept* (term) rather than per item, so course shapes can be
  compared fairly.
- Calibrate `fsrs` against real answers once the study log (Phase 2)
  exists: time per card, first-time accuracy, forgetting after a miss.
- Model the student's choices: stopping early when a session feels long,
  skipping Review when there is a lot due.
- Try the Phase 1 "Today" plan as a policy **before** building its UI.


## 2026-11-24 — The adaptive quiz against Today

The adaptive quiz (docs/proposals/zen.md, `buildSessionItems` 'adaptive')
as student policies, 3 seeds:

| Scenario | Exam score |
|---|---|
| steady-30 (Today) | 47% |
| steady-30-learn-review (Learn half the day, then Review) | 26% |
| steady-30-learn-adaptive (Learn half, then the quiz), first version | 19% |
| the same, new cards only from sections met, due first | 20% |
| steady-45 (Today) | 67% |
| steady-45-today-adaptive (Today 30 min, then the quiz 15) | 64% |

- **The first version drew new cards from sections never studied**, cold.
  Alone it reached everything and held almost nothing, and it kept Learn
  from teaching those sections (it counted them as started). Fixed: new
  cards only from sections already met.
- **Most of the gap in the Learn-then-quiz policy is the policy**: the same
  split with Review scores 26%. Half of every day on new material leaves
  reviews late; Today balances it better.
- **The quiz is a little below Review at the same split** (20% against
  26%), and below Today when used as extra time (64% against 67% for
  giving Today the same 15 minutes, which it spends partly on new
  material). Giving due cards all the slots they need moved it by one point
  only; the rest was not found in this pass (candidates: re-asking misses
  in the sitting, which the simulator has found buys nothing; asking MCQs
  with their options where Review asks some typed).
- **Decision**: Today stays the daily way in; the library's Review
  suggestion opens Today, not the quiz. The quiz stays as its own way to
  study, "for once a lot has been covered" (the owner, 2026-11-22), and the
  plan to retire Today's sitting in its favour (docs/proposals/ecosystem.md
  step 3) is off until a version of the quiz matches Today here.
