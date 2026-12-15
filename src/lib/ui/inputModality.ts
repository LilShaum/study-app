/**
 * Whether the student last used a pointer (finger, mouse) or the keyboard,
 * as `data-input` on <html>, for the one style that needs it.
 *
 * A text field matches :focus-visible on a tap as well as from the keyboard,
 * so the global focus ring boxed every answer line in blue the moment it was
 * tapped (the owner, 2026-12-06 and 12-14: "is that blue just native
 * selection visual or is it something you added?"). After a tap the line
 * itself shows focus (it thickens in the accent); after a key press the ring
 * is back, so a keyboard user always sees where they are.
 */
export function watchInputModality(root: HTMLElement = document.documentElement): void {
  root.dataset.input = 'keyboard';
  const set = (mode: 'pointer' | 'keyboard') => () => {
    if (root.dataset.input !== mode) root.dataset.input = mode;
  };
  window.addEventListener('pointerdown', set('pointer'), { capture: true, passive: true });
  window.addEventListener('keydown', set('keyboard'), { capture: true, passive: true });
}
