import { useCallback, useRef, type MouseEvent, type PointerEvent } from 'react';

/** How long a press is held before it counts: long enough not to fire on a slow tap. */
export const HOLD_MS = 480;

/**
 * Hold to act on something that a tap opens (the owner, 2026-12-06: arrange
 * lectures by holding one, "integrated and hidden away but still intuitive
 * to find"). A hold of HOLD_MS that has not moved (a scroll moves) calls
 * `onHold`, and the click it would end in is swallowed, so the lecture does
 * not open as well. A right click or the menu key, and a long press on
 * Android (both arrive as `contextmenu`), do the same. Spread the result on
 * the element a tap opens.
 */
export function useLongPress(onHold: () => void) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);

  const clear = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  }, []);

  const hold = useCallback(() => {
    fired.current = true;
    clear();
    // A small tick where a phone allows it: the hold took.
    navigator.vibrate?.(8);
    onHold();
  }, [clear, onHold]);

  return {
    onPointerDown: (e: PointerEvent) => {
      // The main mouse button only; a touch or a pen counts whatever it reports.
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(hold, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      const s = start.current;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      if (!fired.current) hold();
    },
    onClickCapture: (e: MouseEvent) => {
      if (fired.current) {
        e.preventDefault();
        e.stopPropagation();
        fired.current = false;
      }
    },
  };
}
