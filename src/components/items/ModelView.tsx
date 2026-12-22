import { textWidth } from '@/lib/figures/sceneLayout';
import { useId, useMemo, useState } from 'react';
import type { ModelDiagram, ModelInput, ModelPlot } from '@/schema/diagram';
import { evaluate, fillText, formatNumber, type Env } from '@/lib/figures/expr';
import { FigureAsk } from './FigureAsk';
import { RichText, SvgSymbols } from './RichText';

/**
 * A relationship between quantities, written by the generator in the safe
 * maths language: the student moves the inputs and the plot, the numbers and
 * what the slides say follows all move with them (docs/proposals/interactive.md,
 * "Move the inputs", "Find the threshold", "Compare two settings", "Place it
 * on a scale"). Any subject a lecture writes as a formula, with no app code
 * per figure: an interval's width, Frank–Starling, a Poisson, a projectile.
 */

const W = 340;
const L = 40;
const R = 12;
const T = 16;
const B = 30;
const PLOT_H = 196;

function envOf(diagram: ModelDiagram, values: Record<string, number>): Env {
  const env: Record<string, number> = { ...values };
  for (const d of diagram.define) env[d.name] = evaluate(d.is, env);
  return env;
}

function niceTicks(a: number, b: number, n: number): number[] {
  const span = b - a;
  if (!(span > 0) || !Number.isFinite(span)) return [a];
  const mag = 10 ** Math.floor(Math.log10(span / n));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) ?? 10 * mag;
  const out: number[] = [];
  for (let t = Math.ceil(a / step - 1e-9) * step; t <= b + 1e-9 && out.length < 12; t += step) out.push(+t.toFixed(10));
  return out;
}

const tickText = (t: number) => formatNumber(t, Math.abs(t) >= 100 || Number.isInteger(t) ? 0 : Math.abs(t) >= 1 ? 1 : 2).replace(/^(−?)0\./, '$1.');

type Sampled = { pts: [number, number, boolean][]; bars: boolean; dash: boolean; label?: string }[];

function sample(plot: ModelPlot, env: Env): { from: number; to: number; series: Sampled } {
  const from = evaluate(plot.x.from, env);
  const to = evaluate(plot.x.to, env);
  const series = plot.series.map((s) => {
    const n = s.bars ? Math.min(200, Math.max(1, Math.round(to - from))) : 200;
    const pts: [number, number, boolean][] = [];
    const sub: Record<string, number> = { ...env };
    for (let i = 0; i <= n; i++) {
      const x = s.bars ? from + i : from + ((to - from) * i) / n;
      sub[plot.x.name] = x;
      pts.push([x, evaluate(s.y, sub), s.shade ? !!evaluate(s.shade, sub) : false]);
    }
    return { pts, bars: s.bars, dash: s.dash, ...(s.label ? { label: s.label } : {}) };
  });
  return { from, to, series };
}

export function ModelView({
  diagram,
  title,
  still,
  keepFrom,
  hideNotes = false,
  onAsked,
}: {
  diagram: ModelDiagram;
  title: string;
  still: boolean;
  /** Keep the curve at these inputs, dashed, beside the live one: a question's case set against where it started. */
  keepFrom?: Record<string, number>;
  /** The lines under the plot hidden: a question is being asked, and they can state its answer. */
  hideNotes?: boolean;
  /** Its own question has been answered, so what the page says about the figure can show. */
  onAsked?: () => void;
}) {
  const start = useMemo(() => Object.fromEntries(diagram.inputs.map((i) => [i.id, i.value])), [diagram.inputs]);
  const [values, setValues] = useState<Record<string, number>>(start);
  const [kept, setKept] = useState<Sampled | null>(() => (keepFrom && diagram.plot ? sample(diagram.plot, envOf(diagram, keepFrom)).series : null));
  const [asked, setAsked] = useState(false);
  const env = useMemo(() => envOf(diagram, values), [diagram, values]);
  const set = (id: string, v: number) => setValues((cur) => ({ ...cur, [id]: v }));
  // A predict question comes first: the inputs wait until it is answered.
  const waiting = !!diagram.predict && !asked && !still;

  // The lines under the plot say what follows ("multiplies the rate per unit
  // weight by 0.56"), which is what the question asks, so they wait for the
  // answer; faded, they could still be read (2026-12-21). The one large value
  // is where the figure stands now, which the prediction starts from.
  const quiet = waiting || hideNotes;
  const readouts = diagram.readouts.filter((r) => (r.big || !quiet) && (!r.when || evaluate(r.when, env)));
  const outcome = diagram.outcomes.find((o) => evaluate(o.when, env));

  return (
    <div data-diagram role="group" aria-label={title} className="w-full">
      {diagram.predict && !still && (
        <FigureAsk
          question={diagram.predict.question}
          options={diagram.predict.options}
          answer={diagram.predict.answer}
          why={diagram.predict.why}
          moves={Object.entries(diagram.predict.set).some(([id, v]) => start[id] !== v)}
          onAnswer={() => {
            setAsked(true);
            onAsked?.();
            setValues((cur) => ({ ...cur, ...diagram.predict!.set }));
          }}
        />
      )}

      <div className={waiting ? 'opacity-40' : undefined} aria-hidden={waiting || undefined}>
        {diagram.plot && <Plot plot={diagram.plot} env={env} kept={kept} title={title} />}
        {diagram.scale && <Scale scale={diagram.scale} env={env} />}

        <div aria-live="polite" className="mt-2">
          {readouts.map((r, i) =>
            r.big ? (
              <p key={i} className="font-display text-title font-semibold tabular-nums text-text">
                <RichText text={fillText(r.text, env)} />
              </p>
            ) : (
              <p key={i} className="text-small tabular-nums text-text-2">
                <RichText text={fillText(r.text, env)} />
              </p>
            ),
          )}
          {/* What follows at these settings is about one case; a still figure under a question is not asking about it. */}
          {outcome && !still && !quiet && (
            <p className="mt-2 border-l-2 border-border-strong pl-3 text-small text-text">
              <RichText text={fillText(outcome.text, env)} />
            </p>
          )}
        </div>
      </div>

      {!still && (
        <fieldset disabled={waiting} className={'mt-3 space-y-3 ' + (waiting ? 'opacity-40' : '')}>
          <legend className="sr-only">Change the inputs</legend>
          {diagram.inputs.map((input) => (
            <InputControl key={input.id} input={input} value={values[input.id]} onChange={(v) => set(input.id, v)} />
          ))}
          {(diagram.compare || values !== start) && (
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {diagram.compare && diagram.plot && (
                <button
                  type="button"
                  className="tap-safe py-1 text-small text-accent hover:text-accent-hover"
                  onClick={() => setKept(kept ? null : sample(diagram.plot!, env).series)}
                >
                  {kept ? 'Let go of the kept curve' : 'Keep this curve to compare'}
                </button>
              )}
              {Object.keys(values).some((k) => values[k] !== start[k]) && (
                <button type="button" className="tap-safe py-1 text-small text-text-3 hover:text-text" onClick={() => setValues(start)}>
                  Back to the start
                </button>
              )}
            </div>
          )}
        </fieldset>
      )}
    </div>
  );
}

/** An input's name keeps its own case: set in capitals, b read as B and r_m as R_M, which are other quantities. */
function InputControl({ input, value, onChange }: { input: ModelInput; value: number; onChange: (v: number) => void }) {
  const id = useId();
  if ('options' in input) {
    return (
      <div role="radiogroup" aria-label={input.label}>
        <span className="font-display text-small text-text-2">
          <RichText text={input.label} />
        </span>
        <div className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1">
          {input.options.map((o) => (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={value === o.value}
              onClick={() => onChange(o.value)}
              className={'tap-safe py-1 font-display text-small text-accent hover:text-accent-hover ' + (value === o.value ? 'underline decoration-accent decoration-2 underline-offset-4' : '')}
            >
              <RichText text={o.label} />
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <label htmlFor={id} className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-display text-small text-text-2">
          <RichText text={input.label} />
        </span>
        <output htmlFor={id} className="font-display text-small tabular-nums text-text">
          {formatNumber(value, input.digits)}
          {input.unit ? ` ${input.unit}` : ''}
        </output>
      </span>
      <input
        id={id}
        type="range"
        min={input.min}
        max={input.max}
        step={input.step}
        value={value}
        data-drag
        onChange={(e) => onChange(Number(e.target.value))}
        className="curve-range mt-1 w-full"
      />
    </label>
  );
}

function Plot({ plot, env, kept, title }: { plot: ModelPlot; env: Env; kept: Sampled | null; title: string }) {
  const hatch = useId().replace(/:/g, '');
  const clip = `${hatch}c`;
  const { from: xa, to: xb, series } = sample(plot, env);
  if (!(xb > xa)) return null;
  const finite = (s: Sampled) => s.flatMap((d) => d.pts.map((p) => p[1]).filter(Number.isFinite));
  const all = [...finite(series), ...(kept ? finite(kept) : [])];
  const yFrom = plot.y.from !== undefined ? evaluate(plot.y.from, env) : Math.min(0, ...all);
  let yTo = plot.y.to !== undefined ? evaluate(plot.y.to, env) : Math.max(...all) * 1.08;
  if (!(yTo > yFrom)) yTo = yFrom + 1;
  const H = PLOT_H;
  const X = (x: number) => L + ((x - xa) / (xb - xa)) * (W - L - R);
  const Y = (y: number) => T + (1 - (y - yFrom) / (yTo - yFrom)) * (H - T - B);
  const yc = (y: number) => Math.max(T - 40, Math.min(H + 40, Y(y)));

  const line = (pts: [number, number, boolean][]) => {
    let d = '';
    let pen = false;
    for (const [x, y] of pts) {
      if (!Number.isFinite(y)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)},${yc(y).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const shaded = (pts: [number, number, boolean][]) => {
    const paths: string[] = [];
    let seg: [number, number][] = [];
    const flush = () => {
      if (seg.length > 1) {
        const base = Y(Math.max(yFrom, 0));
        paths.push(`M${X(seg[0][0]).toFixed(1)},${base} ${seg.map(([x, y]) => `L${X(x).toFixed(1)},${yc(y).toFixed(1)}`).join(' ')} L${X(seg[seg.length - 1][0]).toFixed(1)},${base}Z`);
      }
      seg = [];
    };
    for (const [x, y, on] of pts) {
      if (on && Number.isFinite(y)) seg.push([x, y]);
      else flush();
    }
    flush();
    return paths;
  };
  const bw = (d: Sampled[number]) => ((W - L - R) / Math.max(1, d.pts.length)) * 0.6;

  const marks = plot.marks.filter((m) => !m.when || evaluate(m.when, env));
  return (
    <figure className="mt-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none overflow-visible text-text" role="img" aria-label={title}>
        <defs>
          <pattern id={hatch} width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="4.5" stroke="currentColor" strokeWidth="1.4" className="text-text-2" />
          </pattern>
          <clipPath id={clip}>
            <rect x={L} y={T - 4} width={W - L - R} height={H - T - B + 4} />
          </clipPath>
        </defs>
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="currentColor" strokeWidth={1} />
        <line x1={L} x2={L} y1={T} y2={H - B} stroke="currentColor" strokeWidth={1} />
        {niceTicks(xa, xb, 5).map((t) => (
          <g key={`x${t}`}>
            <line x1={X(t)} x2={X(t)} y1={H - B} y2={H - B + 3} stroke="currentColor" />
            <text x={X(t)} y={H - B + 14} textAnchor="middle" className="fill-text-3 font-display text-[11px] tabular-nums">
              {tickText(t)}
            </text>
          </g>
        ))}
        {niceTicks(yFrom, yTo, 4).map((t) => (
          <g key={`y${t}`}>
            <line x1={L - 3} x2={L} y1={Y(t)} y2={Y(t)} stroke="currentColor" />
            <text x={L - 6} y={Y(t) + 4} textAnchor="end" className="fill-text-3 font-display text-[11px] tabular-nums">
              {tickText(t)}
            </text>
          </g>
        ))}
        <text x={W - R} y={H - 2} textAnchor="end" className="fill-text-2 font-display text-[12px] italic">
          <SvgSymbols text={plot.x.label} />
        </text>
        {plot.y.label && (
          <text x={L + 4} y={T - 4} className="fill-text-2 font-display text-[12px] italic">
            <SvgSymbols text={plot.y.label} />
          </text>
        )}

        <g clipPath={`url(#${clip})`}>
          {kept?.map((d, i) =>
            d.bars ? (
              d.pts.map(([x, y]) =>
                Number.isFinite(y) ? <rect key={`k${i}${x}`} x={X(x) - bw(d) / 2} y={Y(Math.max(y, yFrom))} width={bw(d)} height={Math.max(0, Y(yFrom) - Y(Math.max(y, yFrom)))} fill="none" stroke="currentColor" strokeDasharray="3 2" className="text-text-3" /> : null,
              )
            ) : (
              <path key={`k${i}`} d={line(d.pts)} fill="none" stroke="currentColor" strokeWidth={1.25} strokeDasharray="4 3" className="text-text-3" />
            ),
          )}
          {series.map((d, i) =>
            d.bars ? (
              <g key={i}>
                {d.pts.map(([x, y, on]) =>
                  Number.isFinite(y) ? (
                    <rect key={x} x={X(x) - bw(d) / 2} y={Y(Math.max(y, yFrom))} width={bw(d)} height={Math.max(0, Y(yFrom) - Y(Math.max(y, yFrom)))} fill={on ? `url(#${hatch})` : 'none'} stroke="currentColor" strokeWidth={1.25} />
                  ) : null,
                )}
              </g>
            ) : (
              <g key={i}>
                {shaded(d.pts).map((p, j) => (
                  <path key={j} d={p} fill={`url(#${hatch})`} stroke="none" />
                ))}
                <path d={line(d.pts)} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" strokeDasharray={d.dash ? '5 3' : undefined} />
              </g>
            ),
          )}
          {plot.lines.map((h, i) => {
            const y = evaluate(h.y, env);
            return Number.isFinite(y) ? <line key={`h${i}`} x1={L} x2={W - R} y1={Y(y)} y2={Y(y)} stroke="currentColor" strokeDasharray="3 3" className="text-text-2" /> : null;
          })}
          {marks.map((m, i) => {
            const x = evaluate(m.x, env);
            if (!(x >= xa && x <= xb)) return null;
            const y = m.y !== undefined ? evaluate(m.y, env) : undefined;
            return (
              <g key={`m${i}`} className="text-text-2">
                {y === undefined || !Number.isFinite(y) ? (
                  <line x1={X(x)} x2={X(x)} y1={T} y2={H - B} stroke="currentColor" strokeWidth={1.25} strokeDasharray={m.dash ? '3 3' : undefined} />
                ) : (
                  <>
                    <line x1={X(x)} x2={X(x)} y1={yc(y)} y2={H - B} stroke="currentColor" strokeDasharray="3 3" />
                    <circle cx={X(x)} cy={yc(y)} r={3.25} fill="currentColor" className="text-text" />
                  </>
                )}
              </g>
            );
          })}
        </g>

        {/* Labels outside the clip, so one near an edge is not cut. */}
        {seriesLabels(series, plot.series.length, (p) => [X(p[0]), yc(p[1])], [yFrom, yTo], plot.y.label ? textWidth(plot.y.label, 12) : 0).map((l) => (
          <text key={`l${l.i}`} x={l.x} y={l.y} textAnchor="middle" className="fill-text-2 font-display text-[11px]" paintOrder="stroke" stroke="var(--color-bg)" strokeWidth={3}>
            <SvgSymbols text={l.text} />
          </text>
        ))}
        {plot.lines.map((h, i) => {
          const y = evaluate(h.y, env);
          return h.label && Number.isFinite(y) ? (
            <text key={`hl${i}`} x={W - R} y={Y(y) - 4} textAnchor="end" className="fill-text-2 font-display text-[11px] tabular-nums" paintOrder="stroke" stroke="var(--color-bg)" strokeWidth={3}>
              <SvgSymbols text={fillText(h.label, env)} />
            </text>
          ) : null;
        })}
        {marks.map((m, i) => {
          const x = evaluate(m.x, env);
          if (!m.label || !(x >= xa && x <= xb)) return null;
          const y = m.y !== undefined ? evaluate(m.y, env) : undefined;
          const right = X(x) > W - 90;
          return (
            <text key={`ml${i}`} x={X(x) + (right ? -5 : 5)} y={y !== undefined && Number.isFinite(y) ? yc(y) - 7 : T + 9} textAnchor={right ? 'end' : 'start'} className="fill-text-2 font-display text-[11px] tabular-nums" paintOrder="stroke" stroke="var(--color-bg)" strokeWidth={3}>
              <SvgSymbols text={fillText(m.label, env)} />
            </text>
          );
        })}
      </svg>
      {plot.series.some((s) => s.label) && plot.series.length >= 2 && (
        <figcaption className="mt-1 flex flex-wrap gap-x-4 text-micro text-text-3">
          {plot.series.map((s, i) =>
            s.label ? (
              <span key={i}>
                <span className={'mr-1.5 inline-block w-5 border-t align-middle ' + (s.dash ? 'border-dashed border-text-2' : 'border-text')} />
                <span><RichText text={s.label} /></span>
              </span>
            ) : null,
          )}
          {kept && (
            <span>
              <span className="mr-1.5 inline-block w-5 border-t border-dashed border-text-3 align-middle" />
              Kept
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}

function Scale({ scale, env }: { scale: NonNullable<ModelDiagram['scale']>; env: Env }) {
  const v = evaluate(scale.value, env);
  const n = scale.bands.length;
  const f = (x: number) => (scale.log ? Math.log10(Math.max(x, 1e-12)) : x);
  const toX = (p: number) => {
    let lo = scale.min;
    for (let i = 0; i < n; i++) {
      const hi = scale.bands[i].up_to;
      if (p <= hi || i === n - 1) {
        const k = Math.max(0, Math.min(1, (f(Math.max(p, scale.min)) - f(lo)) / (f(hi) - f(lo) || 1)));
        return 16 + ((i + k) / n) * 308;
      }
      lo = hi;
    }
    return 324;
  };
  const at = scale.bands.findIndex((b) => v <= b.up_to);
  const on = at === -1 ? n - 1 : at;
  return (
    <div className="mt-3">
      {scale.label && (
        <p className="font-display text-small text-text-2">
          <RichText text={scale.label} />
        </p>
      )}
      <svg viewBox="0 0 340 62" className="w-full text-text" role="img" aria-label={`${scale.label ?? 'Scale'}: ${scale.bands[on].label}`}>
        {scale.bands.map((b, i) => {
          const x0 = toX(i ? scale.bands[i - 1].up_to : scale.min);
          const x1 = toX(b.up_to);
          return (
            <g key={i}>
              <line x1={x0} x2={x1} y1={32} y2={32} stroke="currentColor" strokeWidth={i === on ? 3 : 1} className={i === on ? 'text-text' : 'text-text-3'} />
              <text x={(x0 + x1) / 2} y={22} textAnchor="middle" className={'font-display text-[11px] ' + (i === on ? 'fill-text font-semibold' : 'fill-text-3')}>
                <SvgSymbols text={b.label} />
              </text>
              {i < n - 1 && (
                <>
                  <line x1={x1} x2={x1} y1={27} y2={37} stroke="currentColor" className="text-text-3" />
                  <text x={x1} y={50} textAnchor="middle" className="fill-text-3 font-display text-[10px] tabular-nums">
                    {tickText(b.up_to)}
                  </text>
                </>
              )}
            </g>
          );
        })}
        {Number.isFinite(v) && <path d={`M${toX(v)},38 l-5,9 h10 Z`} fill="currentColor" className="text-text" />}
      </svg>
    </div>
  );
}

/**
 * Where each curve's name sits on it, beside the legend under the plot: kept
 * inside the drawing, clear of the y-axis title, and left out where it would
 * land on another curve's name (the legend still names it). Two curves that
 * match, as a chosen curve and the normal one do at first, put both names in
 * one spot ("Chosen curve" on "Normal curve…", figure step run, 12-18).
 */
function seriesLabels(
  series: Sampled,
  count: number,
  at: (p: [number, number, boolean]) => [number, number],
  [yFrom, yTo]: [number, number],
  titleWidth: number,
): { i: number; text: string; x: number; y: number }[] {
  if (count < 2) return [];
  const placed: { i: number; text: string; x: number; y: number; w: number }[] = [];
  series.forEach((d, i) => {
    if (!d.label) return;
    const ok = d.pts.filter((p) => Number.isFinite(p[1]) && p[1] <= yTo && p[1] >= yFrom);
    const p = ok[Math.floor(ok.length * 0.85)];
    if (!p) return;
    const w = textWidth(d.label, 11) + 4;
    const [px, py] = at(p);
    const x = Math.min(W - R - w / 2, Math.max(L + w / 2, px));
    // Under the curve where above it would meet the y-axis title.
    let y = py - 6;
    if (y - 11 < T && x - w / 2 < L + 4 + titleWidth) y = py + 15;
    if (placed.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - y) < 13)) return;
    placed.push({ i, text: d.label, x, y, w });
  });
  return placed;
}
