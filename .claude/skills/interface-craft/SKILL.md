---
name: interface-craft
description: General UI/UX craft rules for Arborous, each one checkable: motion (timing, easing, growing instead of swapping, rubber-banding), how fast things respond, confirming success, empty/loading/error/offline states, fewer choices and bigger targets, touch on a phone, reading and type, accessibility beyond contrast, dark mode, and how study screens should react to right and wrong answers. Use while designing or building anything a student sees or feels, and as the craft pass of taste-review before showing the owner. Load with arborous-design (the house look, which wins where they differ).
---

# Interface craft

`arborous-design` says what Arborous looks like. This says how any good
interface behaves: the rules designers apply without thinking that a
builder forgets. Every rule here changes a decision or can be checked on a
screen; if one never does, delete it.

Started from the owner's motion and interaction tips (2026-12-06, quoted
in §1 and §3), then widened from Emil Kowalski's animation standards, the
Vercel Web Interface Guidelines, Laws of UX, Nielsen Norman Group, WCAG
2.2 and Apple's HIG (`references/sources.md`). Exact numbers for motion
are in `references/motion.md`.

**How to use it.** Before building, read the sections the change touches
and design to them. Before showing, walk the touched screens against the
same sections and write each miss as Felt, Seen or Fine print, the way
`taste-review` §4 does. A rule that conflicts with something the owner
said (`docs/FEEDBACK.md`) loses to the owner.

## 1. Motion

The owner (2026-12-06): "Pause to confirm success … Expand the same
element, don't swap it out … Crossfade icons with a blur … Rubber band
past the edge … Reveal with mask … Stage the focus, if everything's loud,
nothing is, dim the rest. Frequency of use, the more you use it, the less
it should animate." Already a house rule: motion overlaps as in life,
nothing waits for the last animation (CLAUDE.md).

- **Every animation has a job**: show where something came from or went,
  show a state changed, confirm an action, or explain. "Looks nice" is a
  job only for something rare. Check: name the job of each moving thing.
- **The more often it happens, the less it moves.** Answering a question,
  flipping a card, going to the next card: near instant (under ~150ms, no
  travel). Opening a sheet or a dialog: a standard move. The first run,
  finishing a lecture, a leaf growing: may take its time. Anything done by
  keyboard shortcut does not animate.
- **Grow the same element; don't swap it.** When a choice becomes its
  result (an option becomes "right, because…", a row opens into its
  detail, a button becomes its outcome), the element the eye is on
  expands or changes in place. Never remove it and mount a new one
  elsewhere. Check: in a frame-by-frame, the student's point of focus
  never jumps or blinks.
- **Morph, don't flicker.** Two states of one icon or label crossfade with
  a slight blur (about 2px at the midpoint) so they read as one thing
  changing. A hard swap reads as a glitch.
- **Entrances wipe, not just fade**, where the thing is an arrival worth
  noticing (an explanation, a new section, a result): a mask or
  `clip-path` reveal in the reading direction. Small, frequent things just
  fade or appear.
- **Edges resist, never wall.** Dragging past the end of a sheet, a row, a
  slider or a card stack moves less the further it goes and springs back.
  A hard stop feels broken.
- **Dim the rest to stage focus.** When one thing needs attention (an open
  sheet, the result of an answer, a figure being explored), what is behind
  it quiets (lower contrast, never a blur or glass, which is not paper).
  One loud thing per screen.
- **Ease out to arrive, never ease in** (it delays the very moment the
  student is watching). Ease-in only for something leaving for good or
  falling under its own weight (a leaf). Moving on screen: ease-in-out.
  Use the curves in `references/motion.md`, not the browser's weak `ease`.
- **Nothing appears from nothing.** Start from about 95% scale and clear,
  not from zero, unless the thing really grows from a point (a bud).
  Popovers grow from what opened them.
- **Interruptible.** Anything the student can trigger again quickly (a
  toggle, a toast, the next card) uses transitions, which retarget
  mid-flight, not keyframes, which restart from zero. A tap during an
  animation is never ignored.
- **Stagger groups by 30 to 80ms, and never block taps while they play.**
- **Only `transform`, `opacity` and `clip-path` animate** (others make the
  phone redo layout and stutter). Never `transition: all`.
- **Reduced motion means gentler, not none**: keep fades and colour
  changes that explain a state, drop travel and scale (the house test
  `src/styles/motion.test.ts` checks the block exists).

## 2. Speed: respond before they wonder

- **Under 100ms, the tap shows it landed** (press state, the option
  marked). **Under 400ms, the result is there** (Doherty threshold); past
  that it feels broken. **Over 1s, show progress; over 10s, show what is
  happening and let them leave** (NN/g).
- **Don't flash a loader for fast work**: wait 150 to 300ms before showing
  one, then keep it at least 300 to 500ms so it doesn't flicker.
- **A loader that stands in for content has its shape** (a ruled skeleton
  of the lines to come), so nothing jumps when it arrives.
- **Act first, reconcile after**: when success is near certain (saving,
  sync, marking an answer), show the result at once and offer Undo if it
  fails, never a wait.
- **A busy button keeps its label** and says what it is doing ("Saving…",
  with the ellipsis character).

## 3. Confirming success so it is felt

The owner: "Pause to confirm success, don't just say saved, make them
actually feel it."

- **The thing itself shows the result.** The leaf grows, the row moves to
  its new place, the option inks in. A generic "Saved" toast is a last
  resort for results that have no visible home.
- **Hold the moment briefly** (a beat of 300 to 600ms) before moving on
  after something that matters: finishing a section, a hard question got
  right. Not after every tap (§1, frequency).
- **Name the outcome, not the action**: "3 sections strengthened",
  "Moved to Biology", not "Success" or "Done".
- **Proportionate.** The size of the confirmation matches what the student
  did. No confetti, sounds or praise for routine actions (house rule:
  nothing that rewards the app instead of the learning).
- iPhone web apps have no vibration API: never rely on haptics.

## 4. States nobody screenshots

Design all of these, not just the full happy screen (`taste-review`
gathers them; `app-making` §3 covers empty states and Undo).

- **Empty**: what will be here and the one action that fills it.
- **Sparse and dense**: one item, and the largest real lecture (long
  titles, 300 items, a 40-word answer). Nothing overflows, truncates
  meaning or pushes the main action off screen.
- **Error**: what happened in plain words, what to do next, and the
  student's work kept. Never a code, never blame. No dead ends: every
  screen offers a way on or back.
- **Offline**: the PWA says what still works rather than failing silently.
- **Interrupted**: coming back mid-sitting, after a reload or a week away,
  lands exactly where they were.

## 5. Fewer choices, bigger targets

- **Hick's law**: each extra option slows the choice. One obvious next
  action per screen; the rest under one quiet line. Give a good default
  rather than a question (Tesler: the app absorbs the complexity, not the
  student).
- **Fitts's law**: what is used most is biggest and closest to the thumb.
  Main actions in the bottom third on a phone; rare or destructive ones
  smaller and farther.
- **One thing stands out** (Von Restorff): if two things are emphasised,
  neither is. Check: squint at the screenshot; one element should win.
- **Progressive disclosure**: show what this step needs; the rest folds,
  but never something required (`arborous-design`).
- **Familiar beats clever** (Jakob's law): back is top left and the edge
  swipe works, pull-down and scroll behave as on every other app.
- **Chunk**: long lists break into groups the student recognises
  (sections, dates), not one run.

## 6. Touch on a phone

- **Targets 44px, with about 8px between neighbours**; a small mark gets a
  larger invisible hit area. No part of a control that looks tappable is
  dead.
- **Nothing depends on hover.** Hover-only labels and reveals do not exist
  on a phone; gate hover effects behind `(hover: hover)`.
- **Every gesture has a tap alternative** (WCAG 2.5.7), and the left
  screen edge is the system's back swipe: no custom swipe starts there.
- **Inputs are 16px or larger** (smaller makes iOS zoom in), with the
  right `inputmode` (numbers bring the number pad) and no blocked paste.
- **Sheets and dialogs contain their scroll** (`overscroll-behavior:
  contain`) so the page behind doesn't move; content clears the notch and
  home bar (safe-area insets) and uses `dvh`, not `vh`.
- `touch-action: manipulation` on controls, so a double tap never zooms.

## 7. Reading and type

- **Line length 45 to 75 characters** on a computer; a phone column is
  naturally shorter, never edge to edge with no margin.
- **Body line height about 1.5; headings tighter (1.1 to 1.25).**
- **Few sizes**: about four type sizes on a screen. Hierarchy comes from
  size, weight and colour (`text`, `text-2`, `text-3`), not from boxes.
- **Headings balance, paragraphs don't strand a word** (`text-wrap:
  balance` / `pretty`).
- **Numbers that change or line up use tabular figures** (`tabular-nums`)
  so they don't jitter.
- Curly quotes, the ellipsis character `…`, a non-breaking space between a
  number and its unit.

## 8. Accessibility beyond contrast

(Contrast and the focus ring are already tested: `contrast-report.mjs`,
`focus.test.ts`.)

- **Colour is never the only signal**: right and wrong also differ by a
  word or mark, so a colour-blind student can tell.
- **The focused thing is never hidden** under a pinned bar or sheet (WCAG
  2.4.11).
- **Results are announced**: an answer marked, a toast, an error go
  through a polite live region.
- **Zoomed to 200%** (or large text on), the screen still works: nothing
  clipped, the main action still reachable.
- Icon-only buttons have a name; headings run in order.

## 9. Dark mode

- **Designed, not inverted**: dark paper is not black, ink is not pure
  white (it glows), and the accent is a little less saturated than in
  light.
- **Depth without shadows**: shadows vanish on dark; separation comes from
  rules and a slightly lighter surface.
- **Figures and diagrams are checked in dark too**: drawn lines in
  `currentColor`, no white boxes behind pictures.
- The browser's own colour (`theme-color`, `color-scheme`) follows the
  theme, so the status bar and scrollbars match.

## 10. Study screens

How a learning app should react, from the same principles; this is where
Arborous lives.

- **Marking is instant and in place**: the chosen option shows right or
  wrong where it is, the right answer inks in beside it, the reason grows
  under it (§1). The student never hunts for the verdict.
- **Wrong is calm**: no shake, red flash, buzz or sad face. Wrong shows
  the right answer and why, in the same voice as right. A confident wrong
  answer gets more of the explanation, not more alarm.
- **Nothing interrupts a question**: no toasts, prompts or banners over a
  card while it is being answered; they wait for the gap between cards.
- **Progress is honest**: a bar or count says exactly what is done and
  left, never padded to feel closer (the goal-gradient effect is real, so
  faking it is a trick).
- **End well** (peak-end rule): the last screen of a sitting is short and
  says what is now stronger and what comes next, not a score to feel bad
  about.
- **Pick up where they left off** without asking, and without guilt.
- **Effort goes into thinking, not operating**: one question per phone
  screen, the answer controls in thumb reach, the next card one tap or
  keypress away, keyboard shortcuts on a computer.

## 11. Words, beyond arborous-design

- **A button names its result** ("Save the lecture", "Show the answer"),
  never "OK", "Continue" or "Submit".
- **One name per thing** across the app: once it is a "lecture", it is
  never also a "course" or a "deck" to the student.
- **Errors say how to get out** ("The file isn't a lecture. Make one from
  New lecture."), not only what failed.
- **Numerals for counts** ("3 sections"), sentence case for labels.
