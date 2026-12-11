import { useState } from 'react';
import type { CompareDiagram } from '@/schema/diagram';
import type { AmountRow } from '@/lib/figures/amounts';
import { shuffle } from '@/lib/ui/shuffle';
import { ScaleView } from './AmountViews';

/**
 * Put a table's things in order of one amount, lowest first, then see them
 * on the scale (docs/proposals/figure-foundation.md §4d). Ordering is the
 * commitment; the scale is the answer, and it shows more than the order:
 * how far apart the things really are. Tap the things in order; tap one
 * already placed to take it back.
 */
export function OrderView({ diagram, row, rank, onDone }: { diagram: CompareDiagram; row: AmountRow; rank: number[]; onDone: (right: boolean) => void }) {
  const [pool] = useState(() => {
    let s = shuffle(rank);
    // Never start in the right order: that would be no question.
    for (let k = 0; k < 4 && s.every((c, i) => c === rank[i]); k++) s = shuffle(rank);
    return s;
  });
  const [order, setOrder] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const full = order.length === rank.length;
  const name = (i: number) => diagram.columns[i].label;
  const lowest = row.label.toLowerCase();

  if (checked) {
    const right = order.every((c, i) => c === rank[i]);
    return (
      <div>
        <p className={'mb-3 text-small font-semibold ' + (right ? 'text-success' : 'text-error')}>{right ? 'Right order.' : `The order is ${rank.map(name).join(', ')}.`}</p>
        <ScaleView diagram={diagram} row={row} yours={order} />
      </div>
    );
  }

  return (
    <div data-diagram className="w-full" role="group" aria-label={`Put in order of ${lowest}, lowest first`}>
      <ol className="mb-4 divide-y divide-border border-y border-border-strong">
        {rank.map((_, k) => {
          const c = order[k];
          return (
            <li key={k} className="flex min-h-[2.75rem] items-center gap-3 py-1">
              <span className="w-12 shrink-0 text-micro text-text-3">{k === 0 ? 'Lowest' : k === rank.length - 1 ? 'Highest' : `${k + 1}`}</span>
              {c != null ? (
                <button type="button" onClick={() => setOrder((o) => o.filter((x) => x !== c))} aria-label={`${name(c)}, placed ${k + 1}. Tap to take it back`} className="tap-safe font-display text-small font-semibold text-accent">
                  {name(c)}
                </button>
              ) : (
                <span className="text-small text-text-3">{k === order.length ? 'tap one below' : ''}</span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {pool
          .filter((c) => !order.includes(c))
          .map((c) => (
            <button key={c} type="button" onClick={() => setOrder((o) => [...o, c])} className="tap-safe font-display text-small text-accent underline decoration-accent/40 underline-offset-4">
              {name(c)}
            </button>
          ))}
      </div>
      {order.length > 0 && <p className="mt-2 text-micro text-text-3">Tap a placed name to take it back.</p>}
      <button
        type="button"
        disabled={!full}
        onClick={() => {
          setChecked(true);
          onDone(order.every((c, i) => c === rank[i]));
        }}
        className="press press-ink mt-4"
      >
        Check
      </button>
    </div>
  );
}
