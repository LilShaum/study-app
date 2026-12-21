import { useState } from 'react';
import type { Diagram } from '@/schema/diagram';

/**
 * A figure that opens with a question of its own ("What happens to the curve
 * when pH falls?") was printed under a passage that answers it. What the page
 * says about such a figure waits until its question is answered, then sits
 * under the drawing, so nothing above moves (2026-12-21).
 */
export function useHeldNotes(id: string, diagram: Diagram | undefined | null): { asks: boolean; held: boolean; onAsked: () => void } {
  const [answered, setAnswered] = useState<string | null>(null);
  const asks = diagram?.kind === 'model' && !!diagram.predict;
  return { asks, held: asks && answered !== id, onAsked: () => setAnswered(id) };
}
