---
name: arborous-design
description: Arborous's design language and how to check a UI change against it — the book/herbarium look, the copy rules, phone-first layout, both themes. Use before changing anything a student sees in Arborous (a screen, a component, a label, a toast, Help text, an icon, the tree, a diagram style), when adding a feature that needs UI, and before shipping any UI change. Load it together with the general app-making skill and interface-craft (how good interfaces behave: motion, speed, states, touch, type, answer feedback); where they differ, this one wins for Arborous.
---

# Arborous design

Arborous is set like a printed book, or a herbarium sheet. Several passes
went into getting away from the look of a generic web app; every UI change
should move further from it, never back. `docs/HANDOFF.md` §2–3 has the
reasoning; this is the working version.

## The look

- **Type.** Fraunces throughout (a book is set in its text face). Labels in
  small caps with `.mark`. Display sizes only for page titles.
- **Structure, not boxes.** Lists are ruled (`border-y border-border`), not
  cards. The library is a contents page: roman numerals, figures in a
  right-hand column, dot leaders. A course's facts are a specimen label
  (`SpecimenLabel.tsx`), ruled fields, not a sentence of statistics.
- **No web furniture.** No cards in a grid, rounded filled boxes, pills,
  gradients, glass, decorative shadows or emoji. A selected filter or choice
  is underscored (`text-accent underline decoration-accent decoration-2
  underline-offset-4`), never filled. See `IndexLine` in `LibraryRoute.tsx`
  and the minute choices in `ExamDialog.tsx`.
- **Buttons: ink and margin, with two rounded held objects** (the owner,
  2026-12-06: chose look A after "the buttons are all rectangles", then
  liked look B's round bar and flashcard but not round answers: "they look
  out of place"). `press-ink` is a solid ink block, softly rounded, for the
  one action that moves the student on; one per screen. `press` is an
  underlined italic word with no box, for every other action. `press-quiet`
  is a plain word. The flashcard is a `cue-card` (rounded, lifted) with its
  verdicts as `grade` soft keys; the thumb bar is a `float-bar`. Answer
  options stay ruled and square, the picked letter filled with ink.
  Checkboxes are inked squares (global style). Anything rounded that wears
  `paper-grain` gets the grain clipped to its corners (done globally).
- **Blue (the accent) means it can be tapped** (the owner, 2026-11-26: "the
  blue could indicate that they are a "hyperlink" like they are
  clickable … If they are static on touch then make them plain"). Links,
  the picked choice, the touched branch's number: blue. A word that only
  reports a state (fading, due) is never blue; give it weight or words if
  it needs to stand out. Things in the same state look the
  same; any difference must be one the student has been taught (the owner,
  2026-11-25, Testing 1 and 3, the tree's numbers).
- **Colour.** Only theme tokens (`text-text`, `text-text-2`, `text-text-3`,
  `text-accent`, `border-border`…), never literals. Both themes must pass
  `node scripts/contrast-report.mjs`.
- **The tree** follows the contract at the top of `src/lib/tree/growTree.ts`: no
  primitives, no mirror symmetry, three line weights, `currentColor`,
  deterministic per course. Vary continuous traits; never named species (they
  were tried and could not be told apart).
- **Motion** is small and means something (leaves falling and budding), and
  everything respects `prefers-reduced-motion`. Timing, curves and the
  owner's motion rules (grow in place, blur crossfade, rubber band, dim
  the rest) are in `interface-craft` §1.
- **Icons** are hand-set paths in `src/components/iconPaths.ts`, same stroke
  weights as the drawing. No icon library.

## The words

- Plain, short, concrete; like a careful person wrote it. No buzzwords, no
  slogans, no "AI" tone.
- **Em dashes only on purpose.** AI writing reaches for them by habit, and
  a screen full of them reads as generated. Default to a period, comma or
  colon; keep a dash where it genuinely reads better or does a design job
  (a placeholder, a deliberate aside). `node scripts/ui-dashes.mjs` lists
  every one in the UI so each can be judged (the prompts in
  `src/lib/prompts/build*Prompt.ts` are left out: only the AI reads them).
- Name a control by what the student does ("upload a file instead"), never
  by the data model ("open a saved reply", "Subjects" for tags).
- The reason to come back is when knowledge will fade, never a streak or
  guilt.

## Screens a student works through

Lessons the owner taught on New lecture (2026-11-25), meant for every
screen, not that one:

- **A step's heading is the student's whole task in that step**, written
  as what they do ("Give the AI the prompt and your slides, in one
  message"), including anything they must not miss. Reading only the
  headings should be enough to get through. A heading never repeats its
  button: the button names its action ("Copy the prompt"), the heading the
  task it belongs to.
- **Anything required lives in the heading or a control's label**, never
  only in a sentence, a grey note or a fold.
- **On screen: what to do. In Help: why and how it works.** No explainer
  lines under controls, no "Why …?" folds. If a control needs a sentence
  to be understood, redesign the control (its label, grouping, position),
  don't caption it.
- **"It looks ugly" means redesign it, never remove it.** Keep every
  function the owner asked for; change how it looks and where it sits.
- **An overhaul covers the whole screen**, old parts included: walk every
  element top to bottom and ask whether it still earns its place and
  reads clearly, not only the parts added last.
- **A control nobody finds is a design fault, not a reason to remove it.**
  First list why a student would miss it (it reads as text, its edge looks
  like a layout fault, nothing hints that it moves, a more obvious control
  is beside it), then answer each reason with the control's own look and
  motion, in the book's style. "Intuitive" never means simpler or duller,
  and never a line telling the student what to do.
- **A material covers its whole surface.** If a page, sheet or dialog is
  paper (the grain), it is paper top to bottom at every scroll position;
  grain that stops partway reads as a fault. Check long surfaces at their
  bottom, not only their first screen (the owner, 2026-11-25).
- **Which surfaces are paper, and why** (decided 2026-11-25, Testing 10).
  The grain is the paper itself, so anything that is a piece of paper
  carries it, and nothing else has a fill at all:
  - *Paper, grain on:* the page (the shell), every leaf laid over it (a
    sheet, a dialog, the first run), every band pinned over the page that
    the page scrolls under (the thumb bar, a sticky row, the status-bar
    cover, the glossary's held letter), and every slip or card set on it
    (a flashcard, a toast, the resume note, the editor). Put `.paper-grain`
    on the CONTENT of anything that scrolls, never on the scrolling box: a
    `::before` on a scroll container covers only its first screen.
  - *Not paper, no fill:* ink and rules. A note set in the text is a rule
    at its side (`border-l-2`), never a box filled with flat colour: a flat
    patch on grained paper reads as a hole in it. No translucent or blurred
    bars (glass is not paper).
  - *Controls drawn small* (a key cap, the glyph of a phone's button) may
    keep a plain fill: they are marks, too small for grain to show.
- **When a way of doing something is replaced, remove what the old way
  needed.** A leftover screen that does nothing new, opened by a stray tap,
  is clutter and a trap. A tap on empty space or a picture never opens a
  new layer.
- **Settings are not page content.** Anything the student sets once (their
  name, theme, reminders, account) lives in a settings place they open,
  not as open fields on a page that also displays it.

## Layout and behaviour

- **Phone first.** Design at 390px. The main action stays in thumb reach
  (the pinned Start bar on the course page). Tap targets come from
  `tap-safe` (44px on touch).
- With real data, filters and headers must still leave content on the first
  phone screen. Long lists of choices fold behind one line.
- Every page has a visible "← Library" (or "← Back") at the top left.
  Anything that opens can close. Anything destructive has Undo (a toast with
  an action), never a browser `confirm`.
- Every screen sets a tab title (`useTabTitle` in `RootLayout.tsx`).

## How it responds (the owner, 2026-12-06)

- **One way forward on a screen.** Two controls that do one job, or one
  label for two jobs (a card's Next and the bar's Next; the page's ← Back
  and a pause's ← Back), read as a mistake. Before adding a button, look at
  everything else on that screen at every width. A button that moves on
  without counting anything says so (Skip), quietly.
- **Hick's law:** every extra choice slows a student down. Cut, fold or
  decide for them before adding.
- **Fitts's law:** big and close beats tiny and far. The action used most
  sits in thumb reach at the bottom, at least 44px.
- **Doherty threshold:** a tap answers in under 400 ms, visibly.
- **Stage the focus:** when one thing matters (a verdict, a sheet), the
  rest steps back. If everything is loud, nothing is.
- **Grow, don't swap:** an element that opens grows from where it was, so
  the eye keeps it; a success is felt (a short settle), not only a word.
- **Frequency of use:** the more often something is used (Next, Check, a
  flashcard grade), the less it animates. Motion is for rare moments.

## Feedback from the owner

When the owner comments on something a student sees, take it in with the
`owner-feedback` skill first (`docs/FEEDBACK.md`): their words like
"intuitive", "elegant", "clean" or "not AI slop" are each turned into what
the student would see, how to check it and the cheap reading to avoid,
before anything is redrawn.

## Checking a change

1. `npm run build`, then `node scripts/screenshots.mjs <outDir>` (outside the
   repo, e.g. the scratchpad). It shoots every route at phone and desktop
   size, populated and brand-new, both themes, with real touch media.
2. Open the screenshots of every screen the change touches and look: phone
   first, then desktop, light and dark.
3. For a state the script doesn't create, drive the built app with
   Playwright (`npx vite preview --port 4173`, base path `/study-app/`; seed
   `localStorage` keys `arborous:courses` and `arborous:onboarding` =
   `{"state":{"onboarded":true}}`).
4. `node scripts/contrast-report.mjs` if a colour or token changed.
   Walk the touched screens against the sections of `interface-craft`
   that apply (motion, speed, states, touch, type, dark, study screens).
5. Look at hidden and resting states zoomed in, in dark mode as well as
   light: dark paper shows specks (a hidden label's dot, a stroke's round
   cap) that light paper hides (the owner found them, 2026-11-25).
6. For a big change, compare before and after
   (`node scripts/compare-shots.mjs <before> <after>`, the `scope-check`
   skill): the screens it names should read "reworked". Then the
   `taste-review` skill: a fresh-eyes critic, then fix every Felt item
   before the owner sees it. Give the owner a preview to try on their
   phone (`node scripts/preview.mjs <scratch>/preview`, published as a
   private artifact, the same link each round).
7. After shipping, confirm the live site serves it (grep the live JS for a
   string from the change), then report what you looked at.

## Checking what a student is asked

Screens are half of it. A change to Learn, Today, Review or a prompt is
checked by reading a whole sitting the way a student meets it, not single
cards. The owner's first real study found the same fact asked twice in a
row, answers printed on the card before, and terms whose definition spelled
them out, all of which every screenshot had missed
(docs/proposals/content-quality.md).

1. Print the walk: `AUDIT_COURSE=<lecture.study.json> npx vitest run
   src/lib/sessions/sessionAudit.test.ts --reporter=verbose` (a real lecture stays
   outside the repo; the test lectures in `scripts/__fixtures__` are printed
   with `AUDIT_PRINT=1`).
2. Read it start to finish and note, for the main ideas: every card on each
   and the gap between them; any card answered by one before it (marked
   `!`); any definition that names its own term; whether each key idea is
   asked from more than one side (name it, tell it apart, use it, explain
   it) or only reworded; and how much is reading against asking.
3. Anything wrong in the order is a rule for `lib/sessions/learnSteps.ts` or
   `lib/checks/contentChecks.ts`, with a test in `sessionAudit.test.ts`. Anything
   wrong in the content is a rule in `prompts/generator.md` (Quality bar, so
   all four prompts carry it) and, where the app can see it, a course check
   with a Fix request.

