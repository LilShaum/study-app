# The adaptive quiz: one score instead of a ladder of rules

2026-12-22. Asked by the owner: "how adaptive is the engine?", then
"looking into adaptive formulas to dictate when certain items appear rather
than constant or linear rates that do not 'adapt' to the user and their
performance". Built the same day; what it does for the student is in
EXPECTATIONS "Adaptive quiz", the numbers behind it in sim/FINDINGS.md.

## What was wrong

The engine was a ladder of rules, each with a fixed count (a miss back after
4, then 10; one check in four; a recheck after 25), changed twelve times
since November, one complaint at a time. Measured on the owner's nutrition
final, eight lectures, it hardly adapted:

- A lecture the student was weak in drew 17% of the new questions, one they
  were not weak in drew 13%.
- Two students weak in opposite lectures got new questions as alike (48%) as
  one student taking the quiz twice (49%).
- After 100 answers it had reached 11 of the plan's 38 key ideas. Picking at
  random reaches 18.
- After a miss, the same question always came back; a different question on
  the idea did 21% of the time.

## The score

After every answer, each card in scope gets one number, and the best is asked:

    gain x worth x fit x the student's say / the square root of the time it takes

- **Gain**: how much more likely the student is to know the card for being
  asked it now. It comes from two estimates per card: whether it is known
  (judged from the idea, the ideas linked to it, the section and the whole
  until it is asked), and how much of a right answer now would only be the
  answer just seen, which fades by the minute at a pace each student sets.
- **Worth**: the plan's weight (key, supporting, background, scene). What an
  idea builds on takes on part of its worth, so the way to a key idea is
  taken early.
- **Fit**: not the slide or idea just asked; a section or a kind of card past
  its fair share of the last ten gives way, one behind its share gains a
  little.
- **The student's say**: a lecture or section turned to less, more or off in
  the middle of the quiz (`store/quizTune`). It scales the score and the fair
  share together, or the mixing would cancel it.

No rule says "after n questions". A miss comes back when asking it would
teach something again.

## What it is not

The constants are modelling choices, checked by moving each and by students
they were not set on; they are not findings about people. Simulated students
only: nobody has sat an exam after it yet. The answer log records every
answer with its time, so a month of the owner's own answers can check the two
estimates (was a card judged 70% known answered right about 70% of the time?).

## Changing it

Change what the score means, not the pick around it. A complaint that a card
came "too soon" is about gain or fade; "too much of one lecture" is about
fit. A new fixed count is the old engine coming back.
`adaptivePick.test.ts` holds what a student would notice; `npm run sim` with
the `-adaptive` scenarios holds the long run.
