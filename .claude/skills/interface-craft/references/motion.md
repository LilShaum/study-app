# Motion numbers

Values to use instead of guessing. Mostly from Emil Kowalski's animation
standards (MIT, `sources.md`), adjusted where Arborous already decided.

## Curves

Put these in `src/styles/index.css` as custom properties when a change
touches motion, and use them instead of new literals:

```css
--ease-out:    cubic-bezier(0.23, 1, 0.32, 1);    /* arrive: sheets, reveals, results */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);   /* move on screen: reorder, grow in place */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);    /* iOS-like sheet */
```

The app's existing `cubic-bezier(0.2, 0.8, 0.3, 1)` / `(0.2, 0.7, 0.3, 1)`
are ease-outs in the same family; keep them where they are, and use one
token for new work so motion stays one voice.

| What changes | Curve |
|---|---|
| Something arrives or opens | ease-out |
| Something moves or resizes on screen | ease-in-out |
| Colour, underline, ink on hover/press | `ease`, short |
| Something leaves for good, or falls | ease-in (only here) |
| Continuous (a progress line filling) | linear |

## Durations

| Element | Time |
|---|---|
| Press feedback | 100 to 160ms |
| Marking an answer, next card | under 150ms, no travel |
| Small popover, a fold opening | 150 to 250ms |
| Sheet, dialog | 250 to 450ms |
| Confirming beat after something that matters | hold 300 to 600ms |
| First run, finishing a lecture, a leaf growing | longer is fine, but the student can act while it plays |

Most UI motion stays under 300ms. A faster version of the same motion
feels more responsive; slow it 2 to 5 times in DevTools to judge its shape.

## Techniques for the owner's rules

- **Grow the same element.** Animate the element's own size/position
  (FLIP: measure first and last, animate the `transform` between) or the
  View Transitions API with a shared `view-transition-name`. Height of a
  revealed reason: animate `grid-template-rows: 0fr → 1fr` or a measured
  height; this is the one accepted non-transform case.
- **Blur crossfade.** Both states stacked; outgoing `opacity 1→0, filter
  blur(0→2px)`, incoming the reverse, same duration (~150 to 200ms). Keep
  blur under ~4px on a phone (Safari pays for it).
- **Mask reveal.** `clip-path: inset(0 100% 0 0)` → `inset(0 0 0 0)` for a
  left-to-right wipe (`inset(0 0 100% 0)` for top-down), ease-out.
- **Rubber band.** Past the edge, move by `overflow * 0.3` or a
  diminishing curve such as `max * (1 - 1 / (overflow / max + 1))`; on
  release, spring back (spring with low bounce, ~0.1 to 0.2). Capture the
  pointer once a drag starts; dismiss on a fast flick (velocity about
  0.11px/ms), not only on distance.
- **Dim the rest.** Lower the background's contrast with an overlay in a
  paper tone at ~40 to 60% (never black glass, never a blur).
- **Press feedback.** `:active { transform: scale(0.97) }` with a 120 to
  160ms ease-out transition, gated so it doesn't fire on scroll.
- **Entrance without JS.** `@starting-style` gives a CSS transition a
  starting state, so repeated entrances stay interruptible.

## Reduced motion

Keep opacity and colour changes that explain a state; drop translation,
scale, blur and stagger. Zero the delays too, not just durations (the
house test checks this).
