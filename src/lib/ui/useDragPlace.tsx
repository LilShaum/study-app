import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';

/**
 * Drag a name or a value onto its place, for the figure modes that put
 * things back (Rebuild it, Fill in the table). Tapping still works: a press
 * that moves less than SLOP is a tap and is left to the element's click.
 * A press that moves further lifts a copy under the finger, the place under
 * it lights, and letting go there puts the thing in it; letting go anywhere
 * else puts it back where it was.
 *
 * Places are found by their `data-drop` attribute, so the drawing that owns
 * them needs nothing but the attribute. A source needs `touch-action: none`
 * (the `touch-none` class), or the page scrolls instead of the drag starting.
 */
const SLOP = 8;

type Held = { item: string; label: string; x: number; y: number; over: string | null };

const placeAt = (x: number, y: number) => {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]');
  return el?.dataset.drop ?? null;
};

export function useDragPlace(onDrop: (place: string, item: string) => void, enabled = true) {
  const [held, setHeld] = useState<Held | null>(null);
  const dropRef = useRef(onDrop);
  useEffect(() => {
    dropRef.current = onDrop;
  }, [onDrop]);
  /** Set when a press became a drag, so the click that follows its release is not also a tap. */
  const dragged = useRef(false);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);

  const source = useCallback(
    (item: string, label: string) => ({
      onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
        if (!enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const id = e.pointerId;
        const from = { x: e.clientX, y: e.clientY };
        let moving = false;
        dragged.current = false;
        const move = (ev: PointerEvent) => {
          if (ev.pointerId !== id) return;
          if (!moving && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < SLOP) return;
          moving = true;
          dragged.current = true;
          setHeld({ item, label, x: ev.clientX, y: ev.clientY, over: placeAt(ev.clientX, ev.clientY) });
        };
        const end = (ev: PointerEvent) => {
          if (ev.pointerId !== id) return;
          stop();
          if (moving) {
            const place = ev.type === 'pointerup' ? placeAt(ev.clientX, ev.clientY) : null;
            setHeld(null);
            if (place) dropRef.current(place, item);
          }
        };
        const stop = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', end);
          window.removeEventListener('pointercancel', end);
          stopRef.current = null;
        };
        stopRef.current?.();
        stopRef.current = stop;
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
      },
      onClickCapture: (e: React.MouseEvent) => {
        if (dragged.current) {
          dragged.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      },
    }),
    [enabled],
  );

  // The copy under the finger: above it, so the finger does not hide what is carried.
  const ghost =
    held &&
    createPortal(
      <div
        aria-hidden
        className="pointer-events-none fixed z-50 max-w-[12rem] -translate-x-1/2 -translate-y-[130%] border-b-2 border-accent bg-surface px-1.5 pb-0.5 font-display text-body text-accent"
        style={{ left: held.x, top: held.y }}
      >
        {held.label}
      </div>,
      document.body,
    );

  return { source, ghost, over: held?.over ?? null, dragging: held?.item ?? null };
}
