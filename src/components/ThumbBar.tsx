import { useEffect, useRef, type ReactNode } from 'react';

/**
 * The main thing to do on a screen, held at the bottom of a phone where the
 * thumb is, however far the page has scrolled (docs/proposals/design-update.md,
 * "The thumb bar"). Only on a screen with one main action: a bar on every
 * page would be chrome the book look does not have.
 *
 * While it shows it tells the page how tall it is (--pinned-bottom), so
 * messages rise above it instead of covering its button. Not on the wide
 * layout, where the action is in view beside everything else.
 */
export function ThumbBar({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    // The bar floats a little above the edge: count the gap under it too.
    const set = () => root.style.setProperty('--pinned-bottom', `${Math.max(el.offsetHeight, window.innerHeight - el.getBoundingClientRect().top)}px`);
    set();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null;
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--pinned-bottom');
    };
  }, []);
  return (
    <div
      ref={ref}
      className="float-bar paper-grain fixed inset-x-3 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 bg-bg px-4 py-2.5 wide:hidden"
    >
      <div className="mx-auto max-w-[44rem]">{children}</div>
    </div>
  );
}
