---
name: app-check
description: Proves an Arborous change or course file in the real app before anyone says "done", "fixed", "live", "covered" or "checked" - imports the course, walks every way to study at phone size in light and dark with several taps in each, turns every figure, flags errors, sideways scrolling and touching figure labels, and leaves pictures to look at. Use before handing over any .study.json, before showing the owner anything a student sees, before opening or merging a PR that changes the app, and after a merge to check the live site.
---

# Prove it in the app

Why this exists (the owner, through December 2026): the biggest cause of
misses was Claude saying "done" without looking at the app. Files reached him
"checked" with figure labels on top of each other, stems that gave the figure
away and page numbers he had already logged; changes were called live that he
had never been shown ("Always show pictures of what shipped, not claims",
12-06). His own test is a phone, zoomed in, light and dark, scrolled to the
bottom, several taps in a row (CLAUDE.md, 2026-11-25). This skill is that
test, run by a script, then looked at.

On 2026-12-17 its first run on his Respiration lecture, a file already
delivered as checked, found four figures with labels jammed together or cut
off ("valve closesmouth closes", the CO₂ transport arrows, an axis title run
into "In"). A rule saying "no overlapping labels" had been in the prompt and
the file check for two weeks.

## 1. Run it

```
npm run build
node scripts/app-check.mjs --course <file.study.json> --out <scratch>/app-check
```

- `--course`: the real file being delivered, or a real lecture from the
  project files for an app change (the made-up test course hides what real
  courses do; without `--course` it uses that test course).
- `--desktop`: also at 1280 px, for a course he will study on his PC.
- `--finish`: also take a quiz and a practice test to the end (light theme).
  Every pull request runs this on the made-up biochem lecture in CI
  (`.github/workflows/checks.yml`, job `app-walk`); that is the floor, and
  it never replaces a run on the real lecture being changed.
- `--only learn,quiz,figures`: re-run only the screens that failed.
- `--taps 8`: walk further into each mode when the change is deeper in.

It writes, outside the repo: every screenshot; `sheet-light.png` and
`sheet-dark.png` (every screen, each walk tap by tap); `figures-light.png`
and `figures-dark.png` (every figure, turned one by one); `report.md` (every
problem it found). It exits 1 when it found any.

What it walks: Library, the lecture, figures, glossary, progress, Browse;
then Learn, Today, Multiple choice (`quiz`), the Flashcards deck from the
lecture page (`flashcards`) and from the Practice page (`deck`), the
adaptive quiz, Practice and the practice test, each opened by tapping its
button from the page a student is on (never by its address: on 2026-12-20
both Flashcards buttons opened the wrong sitting and an address-only check
passed), then tapped through (an answer picked, some wrong so the feedback
and explanation show, then Next). What it flags on every screen: errors, a
page wider than the phone, figure labels that touch or overlap, a part's
name wider than its place, a figure's
words cut off at its edge or drawn under 10px, a button that opens the wrong
way to study, a mode with no way forward or that does not move when tapped.
A way the lecture offers no button for (no flashcards, no flashcards row)
is listed under "Not walked", not as a problem.
A figure that moves (a scene) is also played with reduced motion and
measured at every step; a step with a problem gets its own picture
(`…-figure-NN-step-K.png`), since a scene clean at rest can put a thing on a
name three steps in.

## 2. Look at the pictures (the script does not judge)

Open the sheets with the Read tool and actually look, light and dark:

- **Every figure**: labels readable and apart, nothing cut off at the
  edge, every value on its scale, the figure as good as the best
  already in the app (his floor: `.claude/rules/app-vision.md`,
  "What he has had to correct again and again"), and no
  caption, title or note that states what the question asks.
- **A change to how figures are laid out** (any figure view, its layout
  code, the gallery engine) is checked with `--only figures` on every
  lecture in `/mnt/project-files` that has drawn figures, deduplicated, not
  only the one it was made for: the 12-18 fix for Respiration broke a slider
  label on an astronomy lecture (LESSONS 2026-12-20). A figure that scrolls
  sideways on purpose (`data-scrolls`) is not counted as cut off.
- **Every walk**: the screen after each tap is the one a student expects;
  feedback after a wrong answer explains why; nothing reads as a bug.
- **The course's words**: the slide's own terms, slide numbers (never PDF
  pages), stems that make you think rather than trick you.
- **The bottom of long screens**, and anything the report flagged.

Open any single shot full size where the sheet is too small to judge.

## 3. Fix, re-run what failed, then show him

A flagged problem is fixed or explained, never ignored: say which, in the
delivery. Re-run with `--only` for what failed, not the whole walk.

Then the proof goes with the work:
- a PR or delivery note says what was walked (course, sizes, themes), what
  the report found and what was done about each, and what was **not**
  checked (a mode the change does not reach, a figure kind the course has
  none of);
- anything a student sees also goes to a fresh-eyes critic with these
  pictures (`taste-review`), and its findings go with the work;
- he gets pictures of what changed (before and after, `compare-shots.mjs`,
  or a preview with `preview.mjs`), never only a claim.

After a merge, run it against the live site before saying "live":
`--url https://lilshaum.github.io/study-app/` (once the deploy has finished).

## What this does not replace

- `course-file-check`: coverage, scripted content checks, an independent
  answer check. This skill is its step 5.
- `taste-review`: whether a student would like it. This skill gives it the
  pictures.
- His own look. Say what you saw; he is the judge.
