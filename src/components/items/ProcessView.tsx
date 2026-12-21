import { useRef, useState } from 'react';
import type { ProcessDiagram } from '@/schema/diagram';
import type { ProcessTrace } from '@/schema/figureKinds';
import { formatNumber } from '@/lib/figures/expr';
import { dragLabel, drawn, panels, spreadLabels, valueAt, wrap } from '@/lib/figures/processLayout';
import { cycleOf, smoothPath } from '@/lib/figures/reading';
import { RichText } from './RichText';

/**
 * A process over time: several traces on one time axis, read together at
 * the moment the student drags to, with the phase named and what the
 * lecture says happens in it (docs/proposals/interactive.md, "Scrub through
 * time", "Change the history"). The cardiac cycle's pressures and valves,
 * an action potential and its currents, a reaction's concentrations, a
 * projectile's height and speed: any subject, as traces and phases.
 *
 * Measures are drawn against each other, not each in its own strip: one
 * scale for the same unit, change from the start where their sizes differ,
 * a panel each only for different units (lib/figures/processLayout.ts has
 * the reasoning). Each line is named at its end, where the eye arrives.
 */

const W = 360;
const L = 38;
const GUTTER = 108; // names at the lines' ends
const PR = W - GUTTER;
const TOP = 30;
const GAP = 30;
const LABEL_CH = 14; // at 11px, what fits beside a line's dash
const LINE_H = 12;
const DASH = ['', '6 4', '1.5 3', '9 3 2 3'];

/** Decimals a trace's values need: the lecture's, or as many as its data has (up to 2). */
const decimals = (tr: ProcessTrace) => tr.digits || Math.min(2, Math.max(0, ...tr.points.map((p) => (String(p[1]).split('.')[1] ?? '').length)));
const signed = (pct: number) => `${Math.round(pct) > 0 ? '+' : Math.round(pct) < 0 ? '−' : '±'}${Math.abs(Math.round(pct))}%`;

export function ProcessView({
  diagram,
  title,
  still,
  at,
  hidePhases = false,
  hideNotes = false,
}: {
  diagram: ProcessDiagram;
  title: string;
  still: boolean;
  /** Open at this moment instead of the figure's own start. */
  at?: number;
  /** Phases unnamed and the reading hidden: the question asks which phase it is. */
  hidePhases?: boolean;
  /** The reading under the figure hidden, phase names kept: a question written about the figure, before its answer. */
  hideNotes?: boolean;
}) {
  const { time } = diagram;
  const [t, setT] = useState(at ?? diagram.start);
  const [variantId, setVariantId] = useState(diagram.variants[0]?.id);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const variant = diagram.variants.find((v) => v.id === variantId);
  const traces = diagram.traces.map((tr) => ({ ...tr, points: variant?.traces[tr.id] ?? tr.points }));
  const phases = variant?.phases ?? diagram.phases;
  // Every case the student can switch to, so the axis stays put when they do.
  const cases = (diagram.variants.length ? diagram.variants : [{ traces: {} as Record<string, [number, number][]> }]).map((v) => diagram.traces.map((tr) => ({ ...tr, points: v.traces[tr.id] ?? tr.points })));
  const groups = panels(traces, time.from, time.unit, cases);
  const heights = groups.map((g) => (g.traces.length > 1 ? 168 : groups.length === 1 ? 150 : 76));
  // The phases' names take the top line, so the first panel's unit sits
  // under them, never beside: "relative" ran into "CO₂" (every-lecture check, 12-20).
  const top0 = TOP + (phases.length && !hidePhases ? 14 : 0);
  // A line running up into the phase row stops short of the first panel's unit where it would cross it.
  const unitEnd = 4 + (groups[0]?.unitLabel?.length ?? 0) * 5.6 + 3;
  const lineTop = (x: number) => (x <= unitEnd ? top0 - 6 : top0 - 26);
  const tops = heights.map((_, i) => top0 + heights.slice(0, i).reduce((a, b) => a + b + GAP, 0));
  const plotBottom = tops[tops.length - 1] + heights[heights.length - 1];
  const H = plotBottom + (time.unit ? 36 : 22);
  const X = (x: number) => L + ((x - time.from) / (time.to - time.from)) * (PR - L);
  // A still figure with no moment asked (a question written about the figure
  // as a whole) shows no moment: no cursor, no phase in bold, no reading of
  // the start. Those pointed at step 1 under a question about point 3, and
  // the student had to guess which was being asked (the owner, 2026-12-11:
  // "the writing above and below the graph as well as where the curser is
  // on the graph itself are all giving mixed signals").
  const moment = !still || at != null;
  const phase = !moment ? undefined : (phases.find((p) => t >= p.from && t < p.to) ?? (t >= time.to && phases.length ? phases[phases.length - 1] : undefined));

  // A wave that repeats: one whole cycle the plot shows, marked and read out
  // (lib/figures/reading), so the student reads how long one takes off a
  // cycle that is really drawn, never one that runs past the plot's edge.
  const cycled = hidePhases || !moment ? undefined : traces.map((tr) => ({ tr, c: cycleOf(tr.points) })).find((x) => x.c);

  const scrub = (clientX: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    setT(Math.max(time.from, Math.min(time.to, time.from + ((px - L) / (PR - L)) * (time.to - time.from))));
  };
  const step = (time.to - time.from) / 200;
  // The time read out to about a twentieth of the span: "16.0 years", not "16.00".
  const shown = (time.to - time.from) / 20;
  const digits = shown >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(shown)));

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
              {i > 0 && <line x1={x0} x2={x0} y1={lineTop(x0)} y2={plotBottom} stroke="currentColor" strokeWidth={0.75} strokeDasharray="2 3" className="text-text-3" />}
              {fits && (
                <text x={Math.min(PR - 2, Math.max(L + 2, (x0 + x1) / 2))} y={12} textAnchor="middle" className={'font-display text-[11px] ' + (on ? 'fill-text font-semibold' : 'fill-text-3')}>
                  {label}
                </text>
              )}
            </g>
          );
        })}
        {groups.map((g, gi) => {
          const y0 = tops[gi];
          const y1 = y0 + heights[gi];
          const Y = (v: number) => y1 - ((v - g.lo) / (g.hi - g.lo)) * (y1 - y0);
          const tickDigits = Math.max(0, -Math.floor(Math.log10(Math.abs((g.ticks[1] ?? g.hi) - g.ticks[0]) || 1)));
          const many = g.traces.length > 1;
          const ends = g.traces.map((tr) => Y(drawn(g, tr, tr.points[tr.points.length - 1][1], time.from)));
          const names = g.traces.map((tr) => {
            const last = drawn(g, tr, tr.points[tr.points.length - 1][1], time.from);
            // How much each changed, on its name, so the comparison needs no arithmetic.
            const first = tr.points[0][1];
            const end = tr.points[tr.points.length - 1][1];
            const diff = end - first;
            const by =
              g.mode === 'change'
                ? signed(last - 100)
                : many && Math.abs(diff) >= (g.hi - g.lo) / 100
                  ? `${diff > 0 ? '+' : '−'}${formatNumber(Math.abs(diff), decimals(tr))}${tr.unit ? ` ${tr.unit}` : ''}`
                  : '';
            return wrap(by ? `${tr.label} ${by}` : tr.label, many ? LABEL_CH : LABEL_CH + 3);
          });
          const spots = spreadLabels(ends, names.map((n) => n.length * LINE_H), y0 - 8, y1 + 8);
          const nameX = PR + (many ? 26 : 8);
          return (
            <g key={gi}>
              <text x={4} y={y0 - 12} className="fill-text-3 font-display text-[10.5px] italic">
                {g.unitLabel}
              </text>
              {g.ticks.map((v) => {
                const base = g.mode === 'change' && v === 100;
                return (
                  <g key={v}>
                    <line x1={L} x2={PR} y1={Y(v)} y2={Y(v)} stroke="currentColor" strokeWidth={base ? 1 : 0.5} strokeDasharray={base ? '' : '2 3'} className={base ? 'text-text-2' : 'text-text-3'} />
                    {/* The lowest number of the last panel would sit under the time handle. */}
                    {!(gi === groups.length - 1 && Math.abs(Y(v) - plotBottom) < 1 && !still) && (
                      <text x={L - 5} y={Y(v) + 3.5} textAnchor="end" className="fill-text-3 font-display text-[10px] tabular-nums">
                        {formatNumber(v, tickDigits)}
                      </text>
                    )}
                  </g>
                );
              })}
              {g.traces.map((tr, k) => {
                const v = drawn(g, tr, valueAt(tr.points, t), time.from);
                const endX = X(tr.points[tr.points.length - 1][0]);
                // The name's first line sits level with the line's end, or as near as the other names allow.
                const nameY = spots[k] - ((names[k].length - 1) * LINE_H) / 2;
                return (
                  <g key={tr.id}>
                    <path
                      d={smoothPath(tr.points, X, (v) => Y(drawn(g, tr, v, time.from)))}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.8}
                      strokeDasharray={many ? DASH[k % DASH.length] : ''}
                      strokeLinejoin="round"
                      strokeLinecap={many && k ? 'butt' : 'round'}
                    />
                    {Math.abs(nameY - ends[k]) > 10 && <line x1={endX + 3} y1={ends[k]} x2={PR + 6} y2={nameY} stroke="currentColor" strokeWidth={0.6} className="text-text-3" />}
                    {/* The line's own dash beside its name, so the two match at a glance. */}
                    {many && <line x1={PR + 8} x2={PR + 22} y1={nameY} y2={nameY} stroke="currentColor" strokeWidth={1.8} strokeDasharray={DASH[k % DASH.length]} />}
                    <text x={nameX} y={nameY + 3.5} className="fill-text font-display text-[11px]">
                      {names[k].map((line, i) => (
                        <tspan key={i} x={nameX} dy={i ? LINE_H : 0}>
                          {line}
                        </tspan>
                      ))}
                    </text>
                    {moment && <circle cx={X(t)} cy={Y(v)} r={3.25} fill="currentColor" />}
                  </g>
                );
              })}
            </g>
          );
        })}
        {cycled?.c &&
          [cycled.c.from, cycled.c.to].map((x) => (
            <line key={x} x1={X(x)} x2={X(x)} y1={top0 - 4} y2={plotBottom} stroke="currentColor" strokeWidth={0.75} strokeDasharray="3 3" className="text-text-3" />
          ))}
        {cycled?.c && (
          <g className="text-text-3">
            <line x1={X(cycled.c.from)} x2={X(cycled.c.to)} y1={top0 - 4} y2={top0 - 4} stroke="currentColor" strokeWidth={0.75} />
            <text x={(X(cycled.c.from) + X(cycled.c.to)) / 2} y={top0 - 8} textAnchor="middle" className="fill-text-2 font-display text-[10px] tabular-nums">
              one cycle
            </text>
          </g>
        )}
        {moment && <line x1={X(t)} x2={X(t)} y1={lineTop(X(t))} y2={plotBottom} stroke="currentColor" strokeWidth={1.25} className="text-accent" />}
        <line x1={L} x2={PR} y1={plotBottom} y2={plotBottom} stroke="currentColor" />
        {time.ticks.filter((g, i, all) => i === 0 || X(g) - X(all[i - 1]) >= 22).map((g) => (
          <text key={g} x={X(g)} y={plotBottom + 14} textAnchor="middle" className="fill-text-3 font-display text-[10px] tabular-nums">
            {formatNumber(g, Number.isInteger(g) ? 0 : 2)}
          </text>
        ))}
        {time.unit && (
          <text x={(L + PR) / 2} y={plotBottom + 30} textAnchor="middle" className="fill-text-3 font-display text-[10.5px] italic">
            {time.unit}
          </text>
        )}
        {!still && <path d={`M${X(t) - 6},${plotBottom} l6,-8 l6,8 Z`} fill="currentColor" className="text-accent" />}
      </svg>

      {!still && (
        <label className="mt-2 block">
          {/* Labelled like every slider in a figure, so the handle reads as a control (fresh-eyes review, 2026-12-04). */}
          <span className="flex items-baseline justify-between gap-3">
            <span className="mark text-text-3">{dragLabel(time.unit)}</span>
            <span className="font-display text-small tabular-nums text-text">
              {formatNumber(t, digits)}
              {time.unit ? ` ${time.unit}` : ''}
            </span>
          </span>
          <input type="range" min={time.from} max={time.to} step={step} value={t} onChange={(e) => setT(Number(e.target.value))} className="curve-range w-full" />
        </label>
      )}

      <div aria-live="polite" className="mt-2" hidden={hidePhases || hideNotes || !moment}>
        {phase && <p className="font-display text-title font-semibold text-text">{phase.name}</p>}
        {phase?.note && (
          <p className="mt-0.5 text-small text-text">
            <RichText text={phase.note} />
          </p>
        )}
        <ul className={'mt-1 text-small tabular-nums text-text-2 ' + (traces.length > 2 ? '' : 'flex flex-wrap gap-x-3')}>
          {groups.flatMap((g) =>
            g.traces.map((tr) => {
              const v = valueAt(tr.points, t);
              const first = valueAt(tr.points, time.from);
              const change =
                t > time.from && g.mode === 'change'
                  ? ` (${signed(drawn(g, tr, v, time.from) - 100)} since ${formatNumber(time.from, 0)})`
                  : t > time.from && g.mode === 'shared' && Math.abs(v - first) >= (g.hi - g.lo) / 100
                    ? ` (${v > first ? '+' : '−'}${formatNumber(Math.abs(v - first), decimals(tr))} since ${formatNumber(time.from, 0)})`
                    : '';
              return (
                <li key={tr.id}>
                  {tr.label} <span className="text-text">{formatNumber(v, decimals(tr))}{tr.unit ? ` ${tr.unit}` : ''}</span>
                  {change}
                </li>
              );
            }),
          )}
        </ul>
        {cycled?.c && (
          <p className="mt-1 text-small text-text-2">
            {cycled.tr.label} repeats: one cycle, {cycled.c.kind} to {cycled.c.kind}, takes about{' '}
            <span className="tabular-nums text-text">
              {formatNumber(cycled.c.period, cycled.c.period >= 10 ? 0 : 1)}
              {time.unit ? ` ${time.unit}` : ''}
            </span>
            , and it swings about{' '}
            <span className="tabular-nums text-text">
              {formatNumber(cycled.c.swing, decimals(cycled.tr))}
              {cycled.tr.unit ? ` ${cycled.tr.unit}` : ''}
            </span>{' '}
            either side of its middle.
          </p>
        )}
        {variant?.note && <p className="mt-2 border-l-2 border-border-strong pl-3 text-small text-text">{variant.note}</p>}
      </div>
    </div>
  );
}

