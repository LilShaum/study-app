# The figure look

Arborous is set like a printed book or a herbarium sheet (see arborous-design). A figure is a plate in that book: ink on paper, drawn by a careful hand.

## Ink and paper

- **Paper is the fill.** Every solid part is filled with the page colour, so a part in front hides what is behind it. No see-through outlines and no dashed hidden edges: they make the student guess what is in front.
- **Ink in three weights**, from `currentColor` and theme tokens only, never colour literals: a fine line for texture and background parts, a normal line for structure, a firm line for the part to watch. Both themes must pass `node scripts/contrast-report.mjs`.
- **Tone by depth.** Grounds and bases lightest, structure in the middle, the subject strongest. Tone is flat, one per part. Several tones inside one part are only for an amount that changes along it (a fluid getting saltier), with the value written on them; they are never shading.
- **One accent.** Exactly one part carries the accent at any moment: the thing the student should watch. Remember that blue also means "you can tap this" in Arborous, so a lit part that cannot be tapped uses a heavier line, or ochre (`--color-warning`) only where that figure does not already use it for something else, never blue. Use real colour only where colour is the content (oxygenated and deoxygenated blood, a stain, a colour channel), and then keep it muted.
- **No web furniture.** No gradients, glass, glows, drop shadows or emoji.

## Depth and overlap

- Draw back to front. Where one part wraps another (a membrane around a channel, a vessel around a valve), draw the wrapping part in two pieces: the far side before the inner part and the near side after it, so the inner part sits inside.
- Nothing passes through anything. A vessel, nerve or duct runs beside the structures and ends on a real connection, never in the air.
- Where two things cross in the picture, the closer one wins and covers the other. Fix a wrong crossing in the geometry, not by nudging until one screenshot looks right.

## Lines and labels

- **Every line ends on something:** a part's edge, another line or a small dot. A line that stops in the middle of nowhere reads as a mistake.
- **Patterns stop at an edge or fade away.** Ribs, rings, rows of dots and ruled lines never stop dead in the middle of a surface.
- **Labels never overlap** each other, a line or a moving part, at any step and at 390 px. Prefer a label set beside its part over a leader line; use a short leader only when there is no room, and end it on the part.
- **The course's own terms**, each in the slide's own word, in the course's order: a reworded term breaks the student's link between the idea and the word the exam will use. A label never gives away what a question is about to ask.

## Motion

- Ease everything; nothing snaps to the finger. Exponential follow or a real spring, slow enough to follow.
- Motion follows the model, so a slow-motion view states the real speed.
- The student can always step, pause and replay; an idle loop plays only when nobody is touching it and stops offscreen.
- With reduced motion on, the figure holds one clear still per step and still teaches.
- Keyboard and screen reader: the step control is reachable, and the live readout is announced in words.

## Composition

- One figure per idea. Centre it, let it fill most of its frame, and keep the same scale across a lecture's figures so sizes can be compared.
- Detail comes from real parts with a job (a valve's leaflets, a vessel's wall layers, the nodes of Ranvier), never from decoration. At 1x it reads as one clear thing; zoomed in, each region still holds something true.
