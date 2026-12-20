import { pushedAt } from '@/lib/figures/loop';

/**
 * A loop's answer to a push, drawn over time (lib/figures/loop): the pushed
 * part's line leaves where it was and comes back, runs away, or, with the
 * loop cut, stays where the push left it. The line with the loop whole stays
 * behind, faint, once it is cut, so the two can be told apart. Only a shape:
 * the caption says so, and the axis has no numbers.
 */

const W = 300;
const H = 96;
const PAD = 10;

export function LoopTrace({ part, line, whole, cut }: { part: string; line: number[]; whole: number[]; cut: boolean }) {
  // The trace fills the box the way it went: a push down puts where it was near the top.
  const steps = Math.max(line.length, whole.length);
  const all = cut ? [...line, ...whole, 0] : [...line, 0];
  const hi = Math.max(...all);
  const lo = Math.min(...all);
  const y = (v: number) => PAD + ((hi - v) / (hi - lo || 1)) * (H - 2 * PAD);
  const path = (xs: number[]) => xs.map((v, t) => `${t ? 'L' : 'M'}${((t / (steps - 1)) * W).toFixed(1)},${y(v).toFixed(1)}`).join(' ');

  const x0 = (pushedAt / (steps - 1)) * W;
  return (
    <figure className="my-4" aria-hidden>
      <figcaption className="mb-1 font-display text-small text-text-2">{part} over time</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible">
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="currentColor" strokeWidth={1} strokeDasharray="1 3" className="text-text-3" />
        <line x1={x0} x2={x0} y1={4} y2={H - 4} stroke="currentColor" strokeWidth={1} className="text-border-strong" />
        {cut && <path d={path(whole)} fill="none" stroke="currentColor" strokeWidth={1.5} strokeDasharray="4 4" className="text-text-3" />}
        <path
          key={line.join()}
          d={path(line)}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.25}
          strokeLinejoin="round"
          className={'loop-trace ' + (cut ? 'text-error' : 'text-accent')}
          pathLength={1}
         
        />
      </svg>
      <div className="relative mt-1 h-4 text-micro text-text-3">
        <span className="absolute -translate-x-1/2" style={{ left: `${(x0 / W) * 100}%` }}>
          pushed
        </span>
        <span className="absolute right-0">time →</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-micro text-text-3">
        <span>
          <span className="mr-1.5 inline-block w-4 border-t border-dotted border-text-3 align-middle" />
          where it was
        </span>
        {cut && (
          <span>
            <span className="mr-1.5 inline-block w-4 border-t-2 border-dashed border-text-3 align-middle" />
            with the loop whole
          </span>
        )}
        <span>which way it goes, not how far or how fast</span>
      </div>
    </figure>
  );
}
