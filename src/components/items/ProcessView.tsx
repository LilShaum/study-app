import { useRef, useState } from 'react';
import type { ProcessDiagram } from '@/schema/diagram';
import { formatNumber } from '@/lib/figures/expr';
import { RichText } from './RichText';

/**
 * A process over time: several traces on one time axis, read together at
 * the moment the student drags to, with the phase named and what the
 * lecture says happens in it (docs/proposals/interactive.md, "Scrub through
 * time", "Change the history"). The cardiac cycle's pressures and valves,
 * an action potential and its currents, a reaction's concentrations, a
 * projectile's height and speed: any subject, as traces and phases.
 */

const W = 340;
const L = 44;
const R = 10;
const TOP = 24;

function interp(pts: [number, number][], x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [a, b] = [pts[i - 1], pts[i]];
      return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    }
  }
  return pts[pts.length - 1][1];
}

export function ProcessView({
  diagram,
  title,
  still,
  at,
  hidePhases = false,
}: {
  diagram: ProcessDiagram;
  title: string;
  still: boolean;
  /** Open at this moment instead of the figure's own start. */
  at?: number;
  /** Phases unnamed and the reading hidden: the question asks which phase it is. */
  hidePhases?: boolean;
}) {
  const { time } = diagram;
  const [t, setT] = useState(at ?? diagram.start);
  const [variantId, setVariantId] = useState(diagram.variants[0]?.id);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const variant = diagram.variants.find((v) => v.id === variantId);
  const traces = diagram.traces.map((tr) => ({ ...tr, points: variant?.traces[tr.id] ?? tr.points }));
  const phases = variant?.phases ?? diagram.phases;
  // Each row: its label, then its plot, then a gap, so one row's ticks never meet the next's.
  const plotH = traces.length > 2 ? 44 : 56;
  const rowH = 16 + plotH + 12;
  const H = TOP + traces.length * rowH + 14;
  const X = (x: number) => L + ((x - time.from) / (time.to - time.from)) * (W - L - R);
  const phase = phases.find((p) => t >= p.from && t < p.to) ?? (t >= time.to && phases.length ? phases[phases.length - 1] : undefined);

  const scrub = (clientX: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    setT(Math.max(time.from, Math.min(time.to, time.from + ((px - L) / (W - L - R)) * (time.to - time.from))));
  };
  const step = (time.to - time.from) / 200;
  const digits = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));

  return (
    <div data-diagram role="group" aria-label={title} className="w-full">
      {diagram.variants.length > 0 && !still && (
        <div role="radiogroup" aria-label="Which case" className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
          {diagram.variants.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={v.id === variantId}
              onClick={() => setVariantId(v.id)}
              className={'tap-safe py-1 font-display text-small text-accent hover:text-accent-hover ' + (v.id === variantId ? 'underline decoration-accent decoration-2 underline-offset-4' : '')}
            >
              {v.label}
            </button>
          ))}
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className={'w-full select-none overflow-visible text-text ' + (still ? '' : 'cursor-ew-resize touch-none')}
        aria-hidden
        data-drag
        onPointerDown={
          still
            ? undefined
            : (e) => {
                dragging.current = true;
                (e.target as Element).setPointerCapture?.(e.pointerId);
                scrub(e.clientX);
              }
        }
        onPointerMove={still ? undefined : (e) => dragging.current && scrub(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {phases.map((p, i) => {
          const x0 = X(p.from);
          const x1 = X(p.to);
          const on = p === phase;
          const label = p.short ?? p.name;
          // A label wider than its phase is left off unless it is the current one.
          const fits = !hidePhases && (label.length * 6 <= x1 - x0 || on);
          return (
            <g key={i}>
              {i > 0 && <line x1={x0} x2={x0} y1={TOP - 6} y2={H - 22} stroke="currentColor" strokeWidth={0.75} strokeDasharray="2 3" className="text-text-3" />}
              {fits && (
                <text x={Math.min(W - R - 2, Math.max(L + 2, (x0 + x1) / 2))} y={12} textAnchor="middle" className={'font-display text-[11px] ' + (on ? 'fill-text font-semibold' : 'fill-text-3')}>
                  {label}
                </text>
              )}
            </g>
          );
        })}
        {traces.map((tr, k) => {
          const y0 = TOP + k * rowH + 16;
          const y1 = y0 + plotH;
          const Y = (v: number) => y1 - ((v - tr.min) / (tr.max - tr.min)) * (y1 - y0);
          const v = interp(tr.points, t);
          return (
            <g key={tr.id}>
              {/* The ends, and zero where it falls inside: a resting −70 read against −90 alone looked like −90. */}
              {[tr.min, ...(tr.min < 0 && tr.max > 0 && Y(0) - Y(tr.max) > 16 && Y(tr.min) - Y(0) > 16 ? [0] : []), tr.max].map((g) => (
                <text key={g} x={L - 6} y={Y(g) + 3} textAnchor="end" className="fill-text-3 font-display text-[10px] tabular-nums">
                  {formatNumber(g, tr.digits)}
                </text>
              ))}
              <path d={tr.points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('')} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
              <text x={L} y={y0 - 6} className="fill-text-2 font-display text-[11px] italic" paintOrder="stroke" stroke="var(--color-bg)" strokeWidth={3}>
                {tr.label}
                {tr.unit ? ` (${tr.unit})` : ''}
              </text>
              <circle cx={X(t)} cy={Y(v)} r={3.25} fill="currentColor" />
            </g>
          );
        })}
        <line x1={X(t)} x2={X(t)} y1={TOP - 8} y2={H - 22} stroke="currentColor" strokeWidth={1.25} className="text-accent" />
        <line x1={L} x2={W - R} y1={H - 22} y2={H - 22} stroke="currentColor" />
        {time.ticks.map((g, i, all) => (
          <text key={g} x={X(g)} y={H - 8} textAnchor={i === all.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'} className="fill-text-3 font-display text-[10px] tabular-nums">
            {formatNumber(g, Number.isInteger(g) ? 0 : 2)}
            {i === all.length - 1 && time.unit ? ` ${time.unit}` : ''}
          </text>
        ))}
        {!still && <path d={`M${X(t) - 6},${H - 22} l6,-8 l6,8 Z`} fill="currentColor" className="text-accent" />}
      </svg>

      {!still && (
        <label className="mt-2 block">
          {/* Labelled like every slider in a figure, so the handle reads as a control (fresh-eyes review, 2026-12-04). */}
          <span className="flex items-baseline justify-between gap-3">
            <span className="mark text-text-3">Drag through time</span>
            <span className="font-display text-small tabular-nums text-text">
              {formatNumber(t, digits)}
              {time.unit ? ` ${time.unit}` : ''}
            </span>
          </span>
          <input type="range" min={time.from} max={time.to} step={step} value={t} onChange={(e) => setT(Number(e.target.value))} className="curve-range w-full" />
        </label>
      )}

      <div aria-live="polite" className="mt-2" hidden={hidePhases}>
        {phase && <p className="font-display text-title font-semibold text-text">{phase.name}</p>}
        {phase?.note && (
          <p className="mt-0.5 text-small text-text">
            <RichText text={phase.note} />
          </p>
        )}
        <p className="mt-1 text-small tabular-nums text-text-2">
          {traces.map((tr) => `${tr.label} ${formatNumber(interp(tr.points, t), tr.digits)}${tr.unit ? ` ${tr.unit}` : ''}`).join(' · ')}
        </p>
        {variant?.note && <p className="mt-2 border-l-2 border-border-strong pl-3 text-small text-text">{variant.note}</p>}
      </div>
    </div>
  );
}
