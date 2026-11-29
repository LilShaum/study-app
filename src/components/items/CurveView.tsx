import { useCallback, useId, useMemo, useRef, useState } from 'react';
import type { CurveDiagram } from '@/schema/diagram';
import { normalCdf, normalPdf, tCdf, tPdf } from '@/lib/distributions';

/**
 * A normal or t curve with an area shaded under it, whose cutoffs the student
 * moves (drag on the drawing, or the slider) and watches the area and its
 * probability change: the picture behind every table question, so the
 * table's numbers stop being numbers. The shading is hatched like a printed
 * figure rather than filled, in the colour that means "you can move this".
 */

const W = 340;
const H = 168;
const PAD_X = 12;
const BASE = 132; // the axis
const TOP = 14;

const fmt = (v: number, d = 2) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : v.toFixed(d));
const prob = (p: number) => (p < 0.0001 ? '< 0.0001' : p.toFixed(4));

export function CurveView({ diagram, title, still }: { diagram: CurveDiagram; title: string; still: boolean }) {
  const { dist, mean, sd, df, variable, compare_z, choose_side } = diagram;
  const [shade, setShade] = useState(diagram.shade);
  const [at, setAt] = useState<[number, number]>(diagram.at);
  // Switching sides keeps the same distance from the mean, so the cut stays where the student put it.
  const symmetric = diagram.symmetric || (choose_side && (shade === 'between' || shade === 'outside'));
  const pickSide = (next: CurveDiagram['shade']) => {
    const d = Math.abs((shade === 'left' ? at[0] : at[1]) - mean) || 1.96 * sd;
    setAt(next === 'left' ? [mean - d, mean - d] : next === 'right' ? [mean + d, mean + d] : [mean - d, mean + d]);
    setShade(next);
  };
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef<0 | 1 | null>(null);
  const hatch = useId().replace(/:/g, '');
  const two = shade === 'between' || shade === 'outside';

  // Everything is drawn in standard units (z or t) and labelled in the variable's own.
  const toStd = useCallback((x: number) => (x - mean) / sd, [mean, sd]);
  const fromStd = useCallback((z: number) => mean + z * sd, [mean, sd]);
  const pdf = useCallback((z: number) => (dist === 't' ? tPdf(z, df) : normalPdf(z)), [dist, df]);
  const cdf = useCallback((z: number) => (dist === 't' ? tCdf(z, df) : normalCdf(z)), [dist, df]);

  const span = 4;
  const sx = (z: number) => PAD_X + ((z + span) / (2 * span)) * (W - 2 * PAD_X);
  const peak = Math.max(normalPdf(0), pdf(0));
  const sy = (y: number) => BASE - (y / peak) * (BASE - TOP);
  const zFromPx = (px: number) => Math.max(-span, Math.min(span, ((px - PAD_X) / (W - 2 * PAD_X)) * 2 * span - span));

  const path = useCallback(
    (f: (z: number) => number, from = -span, to = span, close = false) => {
      const n = Math.max(2, Math.round(((to - from) / (2 * span)) * 160));
      let d = '';
      for (let i = 0; i <= n; i++) {
        const z = from + ((to - from) * i) / n;
        d += `${i ? 'L' : 'M'}${sx(z).toFixed(1)},${sy(f(z)).toFixed(1)}`;
      }
      return close ? `${d}L${sx(to).toFixed(1)},${BASE}L${sx(from).toFixed(1)},${BASE}Z` : d;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pdf, peak],
  );

  const [a, b] = [toStd(at[0]), toStd(at[1])];
  const regions: [number, number][] =
    shade === 'left' ? [[-span, a]] : shade === 'right' ? [[a, span]] : shade === 'between' ? [[a, b]] : [[-span, a], [b, span]];
  const p = shade === 'left' ? cdf(a) : shade === 'right' ? 1 - cdf(a) : shade === 'between' ? cdf(b) - cdf(a) : cdf(a) + 1 - cdf(b);

  const V = variable;
  // z to two places, as the table gives it; t to three, as the T table does;
  // a raw x as written (5, not 5.00).
  const show = (x: number) =>
    V === 'Z' ? fmt(x) : V === 'T' ? fmt(x, 3) : String(Math.round(x * 100) / 100);
  const statement =
    shade === 'left'
      ? `P(${V} < ${show(at[0])})`
      : shade === 'right'
        ? `P(${V} > ${show(at[0])})`
        : shade === 'between'
          ? `P(${show(at[0])} < ${V} < ${show(at[1])})`
          : symmetric && mean === 0
            ? `P(|${V}| > ${show(at[1])})`
            : `P(${V} < ${show(at[0])} or ${V} > ${show(at[1])})`;

  const move = (which: 0 | 1, z: number) => {
    const x = Math.round(fromStd(z) * 100) / 100;
    setAt((cur) => {
      if (!two) return [x, x];
      if (symmetric) {
        const d = Math.abs(x - mean);
        return [mean - d, mean + d];
      }
      return which === 0 ? [Math.min(x, cur[1]), cur[1]] : [cur[0], Math.max(x, cur[0])];
    });
  };

  const pointerZ = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return zFromPx(((e.clientX - r.left) / r.width) * W);
  };

  const ticks = useMemo(() => Array.from({ length: 2 * 3 + 1 }, (_, i) => i - 3), []);
  const standard = mean === 0 && sd === 1;

  return (
    <div data-diagram role="group" aria-label={title} className="w-full">
      <p className="font-display text-title font-semibold tabular-nums text-text" aria-live="polite">
        {statement} = {prob(p)}
      </p>
      {!standard && (
        <p className="mt-0.5 text-small tabular-nums text-text-2">
          {two
            ? `z = ±${fmt(Math.abs(toStd(at[1])))}`
            : `z = (${show(at[0])} − ${show(mean)}) / ${show(sd)} = ${fmt(a)}`}
        </p>
      )}

      {choose_side && !still && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1" role="radiogroup" aria-label="Shade">
          {(
            [
              ['left', 'Left tail'],
              ['right', 'Right tail'],
              ['outside', 'Both tails'],
              ['between', 'Middle'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={shade === k}
              onClick={() => pickSide(k)}
              className={'tap-safe py-1 font-display text-small text-accent hover:text-accent-hover ' + (shade === k ? 'underline decoration-accent decoration-2 underline-offset-4' : '')}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className={'mt-3 w-full select-none overflow-visible text-text ' + (still ? '' : 'cursor-ew-resize touch-none')}
        aria-hidden
        onPointerDown={
          still
            ? undefined
            : (e) => {
                const z = pointerZ(e);
                dragging.current = two && !symmetric ? (Math.abs(z - a) <= Math.abs(z - b) ? 0 : 1) : 1;
                (e.target as Element).setPointerCapture?.(e.pointerId);
                move(dragging.current, z);
              }
        }
        onPointerMove={still ? undefined : (e) => dragging.current != null && move(dragging.current, pointerZ(e))}
        onPointerUp={() => (dragging.current = null)}
        onPointerCancel={() => (dragging.current = null)}
      >
        <defs>
          <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="var(--color-accent)" strokeWidth="1.4" />
          </pattern>
        </defs>
        {regions.map(([from, to], i) =>
          to > from ? <path key={i} d={path(pdf, from, to, true)} fill={`url(#${hatch})`} stroke="none" /> : null,
        )}
        {compare_z && <path d={path(normalPdf)} fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray="4 3" opacity={0.55} />}
        <path d={path(pdf)} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" />
        <line x1={PAD_X} x2={W - PAD_X} y1={BASE} y2={BASE} stroke="currentColor" strokeWidth={1} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={BASE} y2={BASE + 4} stroke="currentColor" strokeWidth={1} />
            <text x={sx(t)} y={BASE + 16} textAnchor="middle" className="fill-text-3 font-display text-[10px] tabular-nums">
              {standard ? t : show(fromStd(t))}
            </text>
          </g>
        ))}
        {(two ? [a, b] : [a]).map((z, i) => (
          <g key={i} className="text-accent">
            <line x1={sx(z)} x2={sx(z)} y1={sy(pdf(z)) - 10} y2={BASE} stroke="currentColor" strokeWidth={1.75} />
            {!still && <path d={`M${sx(z) - 6},${BASE + 22} L${sx(z)},${BASE + 26} L${sx(z) + 6},${BASE + 22}`} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />}
            <text x={sx(z)} y={sy(pdf(z)) - 14} textAnchor="middle" className="fill-accent font-display text-[11px] tabular-nums">
              {show(two ? (i === 0 ? at[0] : at[1]) : at[0])}
            </text>
          </g>
        ))}
      </svg>

      {!still && (
        <label className="mt-2 block">
          <span className="sr-only">Move the cutoff</span>
          <input
            type="range"
            min={-span}
            max={span}
            step={0.01}
            value={two ? b : a}
            onChange={(e) => move(1, Number(e.target.value))}
            className="curve-range w-full"
          />
        </label>
      )}
      {compare_z && !still && (
        <p className="mt-1 text-micro text-text-3">
          <span className="mr-1.5 inline-block w-5 border-t border-dashed border-text-2 align-middle" />
          the standard normal, for comparison
        </p>
      )}
    </div>
  );
}
