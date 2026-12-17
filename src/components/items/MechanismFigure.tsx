import { useState } from 'react';
import type { MechanismDiagram } from '@/lib/figures/mechanism';
import { MechanismView, PushArrows } from './MechanismView';

/**
 * A mechanism where it is read or browsed: stepped through with its arrows,
 * and, where the figure is live, "Push the arrows yourself" to draw them.
 * The study modes ask it as a question instead (lib/figures/questions).
 */
export function MechanismFigure({ diagram, title, still, hideNotes = false }: { diagram: MechanismDiagram; title: string; still: boolean; hideNotes?: boolean }) {
  const [trying, setTrying] = useState(false);
  if (still) return <MechanismView diagram={diagram} title={title} hideNotes={hideNotes} />;
  return (
    <div>
      {trying ? <PushArrows key="try" diagram={diagram} title={title} /> : <MechanismView diagram={diagram} title={title} />}
      <button type="button" onClick={() => setTrying(!trying)} className="tap-safe mt-2 text-small text-accent hover:text-accent-hover">
        {trying ? 'Watch it step by step' : 'Push the arrows yourself'}
      </button>
    </div>
  );
}
