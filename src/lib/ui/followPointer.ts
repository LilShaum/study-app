/**
 * Follows one press until it lets go, wherever its element goes. Holding a
 * lecture on a phone turns the list into the arranging list under the
 * finger, so the element the press began on leaves the page mid-press. A
 * touch keeps reporting to the element it started on even once that is
 * gone (WebKit), and to the page (Chrome), so both are listened to. While
 * it is followed the page does not scroll under it: the press is moving
 * something, not the page.
 */
export type Follow = { move: (clientY: number) => void; end: () => void };

export function followPointer(origin: EventTarget, pointerId: number | null, on: Follow): () => void {
  let done = false;
  const targets: EventTarget[] = origin === window ? [window] : [origin, window];
  const pmove = (e: Event) => {
    const p = e as PointerEvent;
    if (pointerId === null || p.pointerId === pointerId) on.move(p.clientY);
  };
  const tmove = (e: Event) => {
    const t = e as TouchEvent;
    if (t.cancelable) t.preventDefault();
    const touch = t.touches[0];
    if (touch) on.move(touch.clientY);
  };
  const finish = (e: Event) => {
    if (e.type.startsWith('pointer') && pointerId !== null && (e as PointerEvent).pointerId !== pointerId) return;
    stop();
    on.end();
  };
  const stop = () => {
    if (done) return;
    done = true;
    for (const t of targets) {
      t.removeEventListener('pointermove', pmove);
      t.removeEventListener('pointerup', finish);
      t.removeEventListener('pointercancel', finish);
      t.removeEventListener('touchmove', tmove);
      t.removeEventListener('touchend', finish);
      t.removeEventListener('touchcancel', finish);
    }
  };
  for (const t of targets) {
    t.addEventListener('pointermove', pmove);
    t.addEventListener('pointerup', finish);
    t.addEventListener('pointercancel', finish);
    t.addEventListener('touchmove', tmove, { passive: false });
    t.addEventListener('touchend', finish);
    t.addEventListener('touchcancel', finish);
  }
  return stop;
}
