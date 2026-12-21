import { useEffect, type RefObject } from 'react';
import { scrollBehavior } from '@/lib/ui/motion';

/** Room for the page's own bar at the top. */
const HEADER = 60;

/** The nearest ancestor that scrolls up and down on its own, or null for the page. */
function scroller(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return null;
}

/**
 * Keeps a tall figure's buttons and note beside the part they are about. A
 * breath from motor neuron to exhaled air is fifteen parts, nearly two phone
 * screens: "Next part" and what the part does sat under all of it, so a
 * student tapped at the bottom and the figure changed off the top (seen
 * 2026-12-21). While something is being shown, the buttons and note stay at
 * the foot of the screen, and the part that just changed is brought into view
 * above them. A part already in view, clear of the buttons, moves nothing: a
 * page that shifts takes the button out from under the thumb.
 *
 * @param changed The part that just changed, by id.
 * @returns The class for the block that holds the buttons and the note.
 */
export function useDock(root: RefObject<HTMLElement>, changed: string | undefined, active: boolean): string {
  useEffect(() => {
    if (!active || !changed) return;
    const el = root.current?.querySelector<HTMLElement>(`[data-part="${CSS.escape(changed)}"]`);
    if (!el) return;
    const part = el.getBoundingClientRect();
    // What scrolls: the page, or the dialog the figure is open in.
    const box = scroller(el);
    const view = box?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
    const foot = Math.min(view.bottom, root.current?.querySelector('[data-dock]')?.getBoundingClientRect().top ?? view.bottom);
    if (part.top >= view.top + HEADER && part.bottom <= foot - 8) return;
    (box ?? window).scrollBy?.({ top: part.top - view.top - (view.bottom - view.top) * 0.3, behavior: scrollBehavior() });
  }, [root, active, changed]);

  // Clear of the bar of buttons a phone keeps at the foot of a study page (ThumbBar), where there is one.
  return active ? 'sticky bottom-0 z-10 paper-grain border-t border-border bg-bg pb-3 [body:has(.float-bar)_&]:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] wide:!bottom-0 sm:[[role=dialog]_&]:!-bottom-4' : '';
}
