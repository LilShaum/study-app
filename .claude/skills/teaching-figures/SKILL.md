---
name: teaching-figures
description: How to design, draw and check a figure in Arborous that teaches a hard idea and then tests it, on the paper look. Use whenever work touches a study figure (a scene, flow, cycle, mechanism, interactive or hand-drawn figure, its renderer, its prompt rules or its questions), when a figure looks plain, crowded or confusing, or when the owner asks for better, richer or more "real" diagrams, even if the word "figure" never comes up. Load with arborous-design; where they differ on the look, arborous-design wins.
---

# Teaching figures

A figure in Arborous earns its place when a student understands something from it that a sentence could not give them, and can then prove it in a question. Everything here serves those two jobs. The best figures already in the app, in any subject, are the floor, never the goal: a new figure must teach at least as well as they do, and be clear, labelled, with every value on its scale and true to the slide. (One illustration: the hand-built blood pressure loop in the owner's BIOL 365 files.)

## The one idea

**Draw the thing, not a diagram of the thing.** Pick the real structure, apparatus or scene whose working *is* the idea, and let the idea happen in it. (Illustrations only, never a list to pick from: air moving through a lung, a beam bending as its load grows, a river cutting its outer bank.) Boxes and arrows only say that something happens; a real thing shows how. When nothing physical moves (a regulation loop, a chain of causes, a statistics idea), keep the app's loop, flow, cycle or graph and make the change visible in it. Use a familiar object as an analogy only if the slides do.

## Where it applies

A lecture file cannot carry a free drawing that moves. Its scenes, processes and hand-added `interactive` figures do move, but the app draws them from data; its one free drawing (the `svg` fallback) is a still picture with no steps, blocks or figure questions. So this skill is for work on the app itself, a figure's renderer or one drawn by hand, and for judging what the generator makes. Never paste these rules into the generator prompt: the AI that makes lectures has no way to follow "draw the thing, then let it happen" until the lecture format can hold a drawing its steps play in.

Draw few. The owner's rule (2026-12-07, CLAUDE.md "Which figures are drawn"): only the figures many ideas rest on or the slides clearly stress, and only where the app draws them well; the rest point to the slide.

## Workflow

1. **Name the hard part.** Write the one sentence a student gets wrong about this idea, from the lecture or the owner's notes. That sentence decides what moves, what is lit and what the question asks.
2. **Start from the slide's own picture.** Open the slide, not its text: keep its orientation and layout so the student recognises it, and check every number on the existing figure against it. A figure already in the app can be wrong. **Drawing the thing never drops a quantity** the slide or the current figure shows: if the drawing cannot carry its value on a scale, keep the graph under the drawing, moving with it.
3. **Write the model first.** If the app already has a model for this kind (a scene's steps and blocks, a process's lines and phases), keep it and change only the drawing: stepping, blocking and the questions then keep working. Otherwise, a small pure model of the real behaviour (the steps, amounts, thresholds, what blocks what), in the course's own terms. The motion, the live readout, the caption and the questions all read from it, so they can never disagree. Never invent a number the slides lack.
4. **Choose the object** (see "The one idea" above) and list its parts, grouped: what stays, what moves, the one part to watch.
5. **Show, then ask.** The figure first plays or steps through the idea, then asks the student to predict, place, block or trace it. A question never names the answer in its stem or caption, and never asks about something the figure has neither shown nor given the student enough to work out. `references/patterns.md` lists the show-then-ask patterns and which hard idea each one fits.
6. **Draw on paper.** Ink on the page, one lit part, calm eased motion, readable at 390 px. `references/look.md` has the rules and why.
7. **Check it the way the owner looks at it**: on a phone, zoomed in, both themes, every step, every question. `references/checks.md` is the checklist; a figure is not done until each line passes.

## What good looks like, in one breath

One real thing; one part lit; every line ends on something; no label sits on another label or a line; the motion follows the model and can be stepped; the readout is true; the student is asked about what they just watched, and the question needs the figure to answer.

## References

- `references/patterns.md`: the techniques (cutaway, take apart, signal along a path, block a part, slow motion, step strip, live readout, focus and dim), what each teaches and the question that pairs with it. Read when choosing how a figure should behave.
- `references/look.md`: the paper look for figures: ink tones, line weights, the one accent, depth and overlaps, labels, motion and reduced motion. Read before drawing or restyling.
- `references/checks.md`: the check list with how to run each check. Read before calling a figure done.
