import { useEffect, type RefObject } from 'react';
import { scrollBehavior } from '@/lib/ui/motion';

/**
 * Keeps a tall figure's buttons and note beside the part they are about. A
 * breath from motor neuron to exhaled air is fifteen parts, nearly two phone
 * screens: "Next part" and what the part does sat under all of it, so a
 * student tapped at the bottom and the figure changed off the top (seen
 * 2026-12-21). While something is being shown, the buttons and note stay at
 * the foot of the screen, and the part that just changed is brought into view
 * above them. On a figure that fits the screen neither does anything.
 *
 * @param changed The part that just changed, by id.
 * @returns The class for the block that holds the buttons and the note.
 */
export function useDock(root: RefObject<HTMLElement>, changed: string | undefined, active: boolean): string {
  useEffect(() => {
    if (!active || !changed) return;
    const el = root.current?.querySelector<HTMLElement>(`[data-part="${CSS.escape(changed)}"]`);
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    // The upper half of the screen: the note takes the lower.
    if (top < 60 || top > window.innerHeight * 0.5) window.scrollBy?.({ top: top - window.innerHeight * 0.3, behavior: scrollBehavior() });
  }, [root, active, changed]);

  // Clear of the bar of buttons a phone keeps at the foot of a study page (ThumbBar), where there is one.
  return active ? 'sticky bottom-0 z-10 paper-grain border-t border-border bg-bg pb-3 [body:has(.float-bar)_&]:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] wide:!bottom-0' : '';
}
