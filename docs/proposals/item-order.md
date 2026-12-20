# The order questions are taught in (2026-12-17)

The owner, 2026-12-14: the order of questions "never felt right". In
Respiration, Learn asked a tidal ventilation question a section before the
section that defines it. He asked whether the modes share one logic, whether
the order is only the file's order, and whether scheduling knows topics.
His "web" of linked items was a brainstorm to weigh, not a spec.

The picture, the measurements and the three designs are on the page he saw:
https://claude.ai/artifact/UwBkybmMT6Wa7cVvxXzEb2. He picked design B
(2026-12-17, through Duet). This file keeps the reasoning and what was built.

## How it was decided

What ordering is for: each card meets a student who has already read what it
rests on, in the order of the slides, so they can follow along. Who meets it:
every mode that brings in new cards (Learn, Today's new part, the adaptive
quiz, Practice "in order").

Evidence, from `sim/order-audit.sim.ts` on 9 real lectures:

- Learn cut each section's terms into steps by file order, then placed each
  question by matching its words to term names, then about ten rules moved
  cards about. Nothing looked across sections.
- About 90 of 825 cards asked about a term before it was read (55 because it
  is defined in a later section). 160 cards (16%) were held to the next
  sitting.
- 6 of 473 terms were never shown at all. That was a plain bug, fixed on its
  own in PR 63.
- Slide order does not fix it. On the 3 lectures with a slide on every card,
  all 25 cross-section cards cite an earlier slide than the definition: the
  card reaches ahead. Only how a card is filed can fix that.

## The options

**A. Patch the word guesser.** It works on old files and needs no prompt
change. But paraphrases still slip past ("tidally", a symbol), the 830 lines
grow, and there is still no sense of topic. It is a small fix for a big ask.

**B. The lecture writes down its plan of ideas.** The prompt already has the
AI plan each idea (its weight, what it builds on, which cards serve it), and
then the plan is lost. B keeps it: each section lists its `ideas`, and each
card names its `idea`, the latest idea it relies on (wrong options count
too). Against B: the AI can tag a card wrong, and a lecture needs
regenerating to benefit.

**C. A web of every card**, where each card lists the cards it depends on.
It is the most detailed, but it means hundreds of links per lecture with no
cheap way to check them. It adds the most to the prompt, which fails the
owner's "efficient" test.

**B wins on the three tests.**

- Clean: it records a fact the AI already works out, and old files keep
  today's behaviour.
- Efficient: a few words per card, for a decision the prompt already asks for.
- Effective: it fixes the cause in every mode at once, and it gives the
  topic-aware scheduling A cannot.

His web lives in B at the level of ideas, where an AI can be right.

## What each mode does with the plan

The field's shape is shared with the prompt work
(`docs/proposals/prompt-ideas.md`). The app reads it loosely until that
schema lands.

- **Learn** (`learnSteps.ts` `ideaSteps`) teaches a planned section idea by
  idea, in the plan's order.
  - Each card goes with its idea. A card naming no idea goes with the card
    before it.
  - Small ideas share a step until it asks something and has about six
    cards. An idea is never split here, though a long step is still cut
    after its reading.
  - An idea with nothing to ask but its terms is read with the step before.
  - Each step is still read, then recall easy to hard, then apply.
  - Three term rules are off for planned sections: placing by words, the
    per-term budget, and the join for steps with no question. The plan
    already covers what they guessed. Spacing twins apart, the limits on
    written answers and problems, and reading-ahead still apply.
- **One teaching order** (`buildSessionItems.ts` `withTeachingOrder`). Every
  card gets `_rank`, its place in Learn's walk of the whole lecture, and
  `_idea`, its idea. A lecture without a plan uses its Learn step as the
  idea.
  - Practice "in order" now follows `_rank`, the order Learn teaches in,
    rather than the file's order.
  - The adaptive quiz's new cards come from this order too.
- **Adaptive quiz** (`adaptivePick.ts`) works per idea instead of per
  section.
  - An idea's apply questions wait until it has been met, where the idea has
    an easier card.
  - A new card waits until what its idea builds on has been met, if the
    sitting has cards for that idea.
  - An idea got right every time (twice or more) draws less, and one with a
    miss draws more. This is his topic-aware ask: strong on a topic, its
    unseen cards need not rush in.
- **After a miss on an idea, what it builds on comes back** (2026-12-20).
  The quiz asks one question on each of up to two ideas it builds on in the
  gap before the miss is re-asked, so the re-ask is the "one card that
  builds on it"; not an idea got right, sure, in the 10 answers before.
  Today puts one studied card on each such idea just before a due card got
  wrong last time (at most 4 a sitting). Learn is unchanged: it taught those
  ideas just before, in the lecture's order.
- **Learn on old lectures** keeps the word matching, unchanged. The order audit on the
  9 real lectures gives the same numbers before and after this change.

## Not built yet

These wait for a real lecture made with the plan. The prompt work's proof
run is on Respiration, old prompt against new.

- Review's due cards are still scheduled per card: holding a due card back
  a day costs points in the simulator (sim/FINDINGS.md), so being strong on
  an idea does not delay a due card. Today (2026-12-20) uses the plan where
  it helps without that cost: due cards on one idea are kept 3 apart, and a
  held-back card on an idea got right every time (twice or more) is left to
  Learn and the quiz unless it is a written answer or a problem.
- A lecture check that flags a card naming a term from a later idea.
- Whether flashcards carry facts found nowhere else (it decides whether a
  strong student can skip them).

`scripts/__fixtures__/ideas.study.json` is a made-up lecture with a plan on
its first three sections, for tests and app-check.
