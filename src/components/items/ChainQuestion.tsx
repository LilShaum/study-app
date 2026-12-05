import type { ChainMcq } from '@/lib/figures/chains';

/**
 * A question that joins figures (lib/figures/chains): before the answer it
 * names the figures the steps are drawn on, so a student can picture them;
 * after, it walks the chain one step at a time, each with its figure, and
 * marks the step a wrong answer turned the wrong way. Seeing where the chain
 * broke is the lesson: "I had force of contraction right and lost it at
 * stroke volume", not only "B was right".
 */
export function ChainQuestion({ chain, revealed, right, chosen }: { chain: ChainMcq['chain']; revealed: boolean; right: string; chosen?: string }) {
  const parts = (s: string) => s.split(' → ');
  // The first place the chosen chain differs from the right one; the step into it is where it went wrong.
  let wrongStep = -1;
  if (revealed && chosen && chosen !== right) {
    const a = parts(right);
    const b = parts(chosen);
    const i = a.findIndex((x, k) => x !== b[k]);
    if (i > 0) wrongStep = i - 1;
  }

  if (!revealed) {
    return (
      <p className="mb-4 border-l-2 border-border-strong pl-3 text-small text-text-2">
        The steps are on {chain.figures.map((f, i) => (
          <span key={f}>
            {i > 0 && (i === chain.figures.length - 1 ? ' and ' : ', ')}
            <span className="italic">{f}</span>
          </span>
        ))}
        .
      </p>
    );
  }

  return (
    <ol className="mb-4 border-t border-border text-small">
      {chain.steps.map((s, i) => (
        <li key={i} className="border-b border-border py-2">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-text">
              {s.from} {s.sign > 0 ? 'raises' : 'lowers'} {s.to.toLowerCase()}
            </span>
            {i === wrongStep && <span className="font-semibold text-error">your answer turned here</span>}
          </span>
          <span className="block italic text-text-3">{s.figure}</span>
        </li>
      ))}
    </ol>
  );
}
