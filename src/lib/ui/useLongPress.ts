import { useCallback, useRef, type DragEvent, type MouseEvent, type PointerEvent } from 'react';

/** How long a press is held before it counts: long enough not to fire on a slow tap. */
export const HOLD_MS = 450;

/** Where the press was when the hold took, so what it picked up can follow it. */
export interface Held {
  clientY: number;
  pointerId: number | null;
  /** The element the press began on: a touch keeps reporting to it. */
  origin: EventTarget;
}

/**
 * Hold to pick up something a tap opens, on a phone (the owner, 2026-12-06:
 * "press and hold and then be able to drag" on a phone; on a computer the
 * Arrange button, as before). A finger held still for HOLD_MS calls `onHold`
 * and the click it would end in is swallowed, so the lecture does not open
 * as well. A finger that moves first is scrolling. A mouse is left alone:
 * no hold, and a right click is the browser's own. Android's long press
 * arrives as `contextmenu` from a touch, and counts.
 */
export function useLongPress(onHold: (held: Held) => void) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number; id: number; origin: EventTarget } | null>(null);
  const fired = useRef(false);
  const touchy = useRef(false);

  const clear = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  }, []);

  const hold = useCallback(() => {
    const s = start.current;
    if (!s) return;
    fired.current = true;
    clear();
    // A small tick where a phone allows it: the hold took.
    navigator.vibrate?.(8);
    onHold({ clientY: s.y, pointerId: s.id, origin: s.origin });
  }, [clear, onHold]);

  return {
    onPointerDown: (e: PointerEvent) => {
      touchy.current = e.pointerType !== 'mouse';
      fired.current = false;
      if (!touchy.current) return;
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, origin: e.target };
      timer.current = window.setTimeout(hold, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      const s = start.current;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onContextMenu: (e: MouseEvent) => {
      // A right click with a mouse: the browser's menu, as anywhere.
      if (!touchy.current) return;
      e.preventDefault();
      if (!fired.current && start.current) hold();
    },
    // No link preview dragged out of the row under a finger.
    onDragStart: (e: DragEvent) => {
      if (touchy.current) e.preventDefault();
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
