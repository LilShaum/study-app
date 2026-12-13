import { useEffect, useRef } from 'react';
import type { InteractiveDiagram } from '@/schema/diagram';
import { RENDER } from '@/lib/figures/gallery/engine.js';
import './InteractiveFigure.css';

/**
 * A hand-built interactive figure (schema/diagram InteractiveDiagram), drawn
 * by the figure gallery's engine into a box the engine owns. React only hands
 * it a fresh, empty root; the engine builds the drawing and its controls and
 * keeps its own state, exactly as on the gallery page.
 *
 * `still`: shown as a picture (a question's thumbnail), so it can't be used.
 */
export function InteractiveFigure({ diagram, title, still = false }: { diagram: InteractiveDiagram; title: string; still?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.replaceChildren();
    try {
      // A copy: renderers keep the spec, and the course must not change under them.
      RENDER[diagram.spec.kind](root, structuredClone(diagram.spec));
    } catch {
      // A spec the engine can't read: say so in its place, not a broken half-drawing.
      const p = document.createElement('p');
      p.className = 'ifig-failed';
      p.textContent = 'This figure couldn\u2019t be drawn.';
      root.replaceChildren(p);
    }
    return () => root.replaceChildren();
  }, [diagram]);

  return (
    <div className="ifig" data-still={still || undefined} aria-label={title} role="group">
      <div ref={ref} aria-hidden={still || undefined} />
    </div>
  );
}
