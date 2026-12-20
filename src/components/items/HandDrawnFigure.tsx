import { useLayoutEffect, useRef, useState } from 'react';

/** The smallest a hand-drawn figure's words may be drawn, as the height of a line of them in px. */
const MIN_LINE = 13;

/**
 * A figure the lecture drew itself (`svg`, already made safe by the caller),
 * fitted to the page and never shrunk past reading. Fitted to a phone, a
 * drawing made wide or with small type came out with 6px words (a check of
 * every lecture's figures, 2026-12-20: the aphasia decision tree, the
 * p-value scale, the memory-systems tree). Where that happens it is drawn at
 * the size its words read and scrolls sideways instead, which the line under
 * it says.
 */
export function HandDrawnFigure({ svg, label, className }: { svg: string; label: string; className: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);

  useLayoutEffect(() => {
    const frame = box.current;
    const el = frame?.querySelector('svg');
    if (!frame || !el) return;
    el.style.width = '';
    el.style.maxWidth = '';
    el.style.maxHeight = '';
    el.style.height = '';
    const lines = [...el.querySelectorAll('text')].map((t) => t.getBoundingClientRect().height).filter((h) => h > 0.5);
    const drawn = el.getBoundingClientRect().width;
    const smallest = lines.length ? Math.min(...lines) : Infinity;
    if (!drawn || smallest >= MIN_LINE - 0.5) {
      setScrolls(false);
      return;
    }
    const width = Math.ceil((drawn * MIN_LINE) / smallest);
    Object.assign(el.style, { width: `${width}px`, maxWidth: 'none', maxHeight: 'none', height: 'auto' });
    setScrolls(width > frame.clientWidth + 1);
  }, [svg]);

  // A wide drawing opens on where it starts: its topmost words (a tree's
  // root sits in the middle, not at the left edge), centred in the frame.
  useLayoutEffect(() => {
    const frame = box.current;
    if (!scrolls || !frame) return;
    const texts = [...frame.querySelectorAll('svg text')].map((t) => t.getBoundingClientRect()).filter((r) => r.height > 0.5);
    if (!texts.length) return;
    const top = texts.reduce((a, b) => (b.top < a.top - 1 ? b : a));
    const at = top.left + top.width / 2 - frame.getBoundingClientRect().left + frame.scrollLeft;
    frame.scrollLeft = Math.max(0, at - frame.clientWidth / 2);
  }, [scrolls, svg]);

  return (
    <div>
      <div
        ref={box}
        data-scrolls={scrolls || undefined}
        className={scrolls ? 'figure-svg overflow-x-auto overscroll-x-contain py-1 text-text' : className}
        role="img"
        aria-label={label}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {scrolls && <p className="mt-1 text-micro text-text-3">Wider than the screen: scroll it sideways.</p>}
    </div>
  );
}
