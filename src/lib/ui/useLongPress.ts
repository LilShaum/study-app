import { useCallback, useRef, type DragEvent, type MouseEvent, type PointerEvent } from 'react';

/** How long a press is held before it counts: long enough not to fire on a slow tap. */
export const HOLD_MS = 480;

/**
 * Hold to act on something that a tap opens (the owner, 2026-12-06: arrange
 * lectures by holding one, "integrated and hidden away but still intuitive
 * to find"). A hold of HOLD_MS that has not moved (a scroll moves) calls
 * `onHold`, and the click it would end in is swallowed, so the lecture does
 * not open as well. A right click or the menu key, and a long press on
 * Android (both arrive as `contextmenu`), do the same. With a mouse, pressing
 * and dragging the row does it too: on a computer that is how a thing is
 * picked up to move, and a still hold is not what a hand on a mouse tries
 * first (the owner, 2026-12-06, on a PC: "I tried it every way I intuitively
 * thought and it didnt work"). A touch that moves is a scroll, so not there.
 * The browser's own link drag is stopped, or it would take the press over.
 * Spread the result on the element a tap opens.
 */
export function useLongPress(onHold: () => void) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const mouse = useRef(false);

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
      mouse.current = e.pointerType === 'mouse';
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(hold, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      const s = start.current;
      if (!s) return;
      const moved = Math.hypot(e.clientX - s.x, e.clientY - s.y);
      // A mouse dragging the row picks it up; a slip of a few pixels in a
      // click does not. A finger that moves is scrolling.
      if (mouse.current) {
        if (moved > 12) hold();
      } else if (moved > 8) clear();
    },
    onDragStart: (e: DragEvent) => e.preventDefault(),
    onPointerUp: clear,
    onPointerCancel: clear,
    // A mouse still pressed as it leaves the row is dragging it off.
    onPointerLeave: () => (mouse.current && start.current ? hold() : clear()),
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
