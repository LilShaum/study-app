import { useRef, useState } from 'react';
import { markSketch, sketchStart, type SketchPlan } from '@/lib/figures/modes';
import { niceScale, spreadLabels } from '@/lib/figures/processLayout';
import { smoothPath } from '@/lib/figures/reading';

/**
 * Sketch it first (lib/figures/modes): a graph over time with one measure
 * hidden. The student drags each point to
 * where they expect it (a touch anywhere in its column moves it), then the
 * real ones are drawn over theirs, the stretches they got the wrong way
 * round marked. Committing to a shape first is what makes the real one
 * teach: the gap between the two is the misconception.
 */

const W = 360;
const H = 220;
const L = 44;
const R = 14;
const T = 28;
const B = 46;

const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toString() : Number(v.toPrecision(3)).toString());

export function SketchView({ plan, onDone, after }: { plan: SketchPlan; onDone: (right: boolean) => void; after?: string }) {
  const [guess, setGuess] = useState<number[]>(() => sketchStart(plan));
  const [moved, setMoved] = useState<Set<number>>(() => new Set());
  const [marks, setMarks] = useState<boolean[] | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef<number | null>(null);

  const n = plan.points.length;
  const line = plan.shape === 'line';
  const x0 = plan.points[0].x;
  const x1 = plan.points[n - 1].x;
  const band = (W - L - R) / n;
  const xOf = (i: number) => (line ? L + ((plan.points[i].x - x0) / (x1 - x0 || 1)) * (W - L - R) : L + band * (i + 0.5));
  // Once checked, the scale opens to hold everything: the real line, the
  // student's, and the other measures that were held back until now.
  const view = marks
    ? niceScale(
        Math.min(...plan.points.map((p) => p.truth), ...(plan.whole ?? []).map((p) => p[1]), ...guess, ...(plan.context ?? []).flatMap((c) => c.points.map((p) => p[1])), line ? Infinity : Math.max(plan.lo, 0)),
        Math.max(...plan.points.map((p) => p.truth), ...(plan.whole ?? []).map((p) => p[1]), ...guess, ...(plan.context ?? []).flatMap((c) => c.points.map((p) => p[1]))),
      )
    : plan;
  const yOf = (v: number) => T + (1 - (v - view.lo) / (view.hi - view.lo)) * (H - T - B);
  const vOf = (y: number) => plan.lo + (1 - (y - T) / (H - T - B)) * (plan.hi - plan.lo);
  const xt = (t: number) => L + ((t - x0) / (x1 - x0 || 1)) * (W - L - R);
  // Times close together would print on top of each other ("3.53.7" on a
  // phone): a label is left off when it would touch the one before it, and
  // the last time is always shown, since the end of the line is a place to aim for.
  const labelled = new Set<number>();
  if (line) {
    const half = (i: number) => (plan.points[i].label.length * 6 + 6) / 2;
    let last = -1;
    for (let i = 0; i < n; i++) {
      if (last >= 0 && xOf(i) - half(i) < xOf(last) + half(last)) {
        if (i !== n - 1) continue;
        labelled.delete(last);
      }
      labelled.add(i);
      last = i;
    }
  }

  const toSvg = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const nearest = (x: number) => {
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(xOf(i) - x) < Math.abs(xOf(best) - x)) best = i;
    return best;
  };
  const set = (i: number, y: number) => {
    if (marks || (line && i === plan.given)) return;
    const v = Math.min(plan.hi, Math.max(plan.lo, vOf(y)));
    setGuess((g) => g.map((old, k) => (k === i ? v : old)));
    setMoved((m) => (m.has(i) ? m : new Set(m).add(i)));
  };

  const down = (e: React.PointerEvent) => {
    if (marks) return;
    const p = toSvg(e);
    const i = nearest(p.x);
    if (line && i === plan.given) return;
    dragging.current = i;
    svg.current?.setPointerCapture(e.pointerId);
    set(i, p.y);
  };
  const move = (e: React.PointerEvent) => {
    if (dragging.current == null) return;
    set(dragging.current, toSvg(e).y);
  };
  const up = () => {
    dragging.current = null;
  };

  const step = (i: number, by: number) => set(i, yOf(guess[i] + by * (plan.hi - plan.lo) * 0.05));

  const check = () => {
    const m = markSketch(plan, guess);
    setMarks(m);
    onDone(m.every(Boolean));
  };
  const toMove = line ? n - 1 : n;
  const ready = moved.size >= Math.min(toMove, 1);
  const wrongPair = new Set(marks ? plan.pairs.filter((_, k) => !marks[k]).map(([a, b]) => `${a}-${b}`) : []);
  const right = marks ? marks.filter(Boolean).length : 0;

  // The real line as the figure draws it: every point, smooth, not a zigzag through the handles.
  const truthPath = plan.whole ? smoothPath(plan.whole, xt, yOf) : plan.points.map((p, i) => `${i ? 'L' : 'M'}${xOf(i).toFixed(1)},${yOf(p.truth).toFixed(1)}`).join(' ');

  return (
    <div className="w-full">
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={line ? `Sketch of ${plan.name}` : 'Bars to set'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <defs>
          <clipPath id="sketch-plot">
            <rect x={L} y={T - 2} width={W - L - R} height={H - T - B + 4} />
          </clipPath>
        </defs>
        <text x={4} y={12} className="fill-text-3 font-display" fontSize={10}>
          {plan.axis}
        </text>
        {view.ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={yOf(t)} y2={yOf(t)} className="stroke-border" strokeWidth={0.75} />
            <text x={L - 5} y={yOf(t) + 3.5} textAnchor="end" className="fill-text-3" fontSize={10}>
              {fmt(t)}
            </text>
          </g>
        ))}
        {plan.points.map((p, i) =>
          line && labelled.has(i) ? (
            <text key={i} x={xOf(i)} y={H - B + 15} textAnchor="middle" className="fill-text-3" fontSize={10}>
              {p.label}
            </text>
          ) : null,
        )}
        {!line && <BarLabels plan={plan} band={band} />}

        {/* Context: the other measures on this scale, once the real line is drawn, their names kept apart. */}
        {line && marks && <Context plan={plan} xt={xt} yOf={yOf} part="lines" />}

        {/* The real ones, once checked: drawn in ink, the student's left beside them. */}
        {marks && line && <path d={truthPath} className="stroke-text results-wipe" strokeWidth={2.25} fill="none" />}
        {marks &&
          !line &&
          plan.points.map((p, i) => (
            <rect key={i} x={xOf(i) - band * 0.32} width={band * 0.3} y={Math.min(yOf(p.truth), yOf(Math.max(plan.lo, 0)))} height={Math.abs(yOf(Math.max(plan.lo, 0)) - yOf(p.truth))} className={(plan.groups?.of[i] ?? 0) % 2 ? 'fill-text-3 results-rise' : 'fill-text results-rise'} />
          ))}

        {/* The student's own. */}
        {line &&
          guess.slice(1).map((v, k) => {
            const a = k;
            const b = k + 1;
            const bad = wrongPair.has(`${a}-${b}`);
            return <line key={k} x1={xOf(a)} y1={yOf(guess[a])} x2={xOf(b)} y2={yOf(v)} className={bad ? 'stroke-error' : 'stroke-accent'} strokeWidth={2} strokeDasharray={marks ? '5 4' : undefined} />;
          })}
        {!line &&
          guess.map((v, i) => {
            const bad = plan.pairs.some(([a, b], k) => marks && !marks[k] && (a === i || b === i));
            const base = yOf(Math.max(plan.lo, 0));
            const x = marks ? xOf(i) + band * 0.02 : xOf(i) - band * 0.3;
            const w = marks ? band * 0.3 : band * 0.6;
            return <rect key={i} x={x} width={w} y={Math.min(yOf(v), base)} height={Math.abs(base - yOf(v))} className={(bad ? 'stroke-error' : 'stroke-accent') + ' fill-none'} strokeWidth={1.75} strokeDasharray={marks ? '4 3' : undefined} />;
          })}
        {line &&
          guess.map((v, i) => (
            <circle key={i} cx={xOf(i)} cy={yOf(v)} r={i === plan.given ? 4 : 6.5} className={i === plan.given ? 'fill-text' : marks ? 'fill-bg stroke-accent' : 'fill-accent'} strokeWidth={1.75} />
          ))}
        {!line && !marks && guess.map((v, i) => <line key={i} x1={xOf(i) - band * 0.3} x2={xOf(i) + band * 0.3} y1={yOf(v)} y2={yOf(v)} className="stroke-accent" strokeWidth={4} strokeLinecap="round" />)}
        {/* The lines' names last, over every line, the student's dashed one included (phone check, 2026-12-11). */}
        {line && marks && <Context plan={plan} xt={xt} yOf={yOf} part="names" />}
      </svg>

      {/* Keyboard and screen readers: each point stepped up or down. */}
      <div className="sr-only">
        {plan.points.map((p, i) =>
          line && i === plan.given ? null : (
            <span key={i}>
              <button type="button" onClick={() => step(i, 1)}>
                {p.label}: higher
              </button>
              <button type="button" onClick={() => step(i, -1)}>
                {p.label}: lower
              </button>
            </span>
          ),
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-micro text-text-3" aria-hidden>
        {marks ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-5 border-t-2 border-text" /> {line ? 'the real line' : 'the real bars'}
            </span>
            {right > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-5 border-t-2 border-dashed border-accent" /> yours
              </span>
            )}
            {wrongPair.size > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-5 border-t-2 border-dashed border-error" /> {right > 0 ? 'yours, the wrong way' : 'yours, all the wrong way'}
              </span>
            )}
          </>
        ) : (
          <span>{line ? `Starts at the dot. Drag each point to where you expect ${plan.name} to be.` : 'Drag each bar to the height you expect.'}</span>
        )}
      </div>

      {!marks ? (
        <button type="button" className="press press-ink mt-3" disabled={!ready} onClick={check}>
          Show the real {line ? 'line' : 'results'}
        </button>
      ) : (
        <div aria-live="polite" className="mt-3 text-small">
          <p className="font-semibold text-text">
            {right === plan.pairs.length
              ? line
                ? 'The right shape: every rise and fall where it is.'
                : 'The right pattern: every difference the right way round.'
              : `${right} of ${plan.pairs.length} ${line ? 'stretches' : 'differences'} the right way round.`}
          </p>
          {after && <p className="mt-1 text-text-2">{after}</p>}
        </div>
      )}
    </div>
  );
}

function BarLabels({ plan, band }: { plan: SketchPlan; band: number }) {
  // Each condition once, under its bars; the group under each bar when there are several.
  const groups = plan.groups;
  const multi = !!groups && groups.names.length > 1;
  const runs: { label: string; from: number; to: number }[] = [];
  plan.points.forEach((p, i) => {
    const last = runs[runs.length - 1];
    if (last && last.label === p.label && last.to === i - 1) last.to = i;
    else runs.push({ label: p.label, from: i, to: i });
  });
  const fit = (text: string, room: number) => (text.length * 5.2 > room ? text.slice(0, Math.max(3, Math.floor(room / 5.2) - 1)) + '…' : text);
  return (
    <>
      {runs.map((r) => (
        <text key={r.from} x={L + band * ((r.from + r.to + 1) / 2)} y={H - B + (multi ? 27 : 14)} textAnchor="middle" className="fill-text-2 font-display" fontSize={10}>
          {fit(r.label, band * (r.to - r.from + 1))}
        </text>
      ))}
      {multi &&
        plan.points.map((_, i) => (
          <text key={`g${i}`} x={L + band * (i + 0.5)} y={H - B + 13} textAnchor="middle" className="fill-text-3 italic" fontSize={9}>
            {fit(groups!.names[groups!.of[i]], band)}
          </text>
        ))}
    </>
  );
}

function Context({ plan, xt, yOf, part }: { plan: SketchPlan; xt: (t: number) => number; yOf: (v: number) => number; part: 'lines' | 'names' }) {
  // The other measures, dotted, and every line named at its end, the names kept apart, edged in the page colour
  // and drawn after every line, so no line, the student's dashed one included, cuts one.
  const ctx = plan.context ?? [];
  const last = plan.points[plan.points.length - 1];
  const names = [...ctx.map((c) => ({ label: c.label, y: c.points[c.points.length - 1][1] })), { label: plan.name ?? '', y: last.truth }];
  const at = spreadLabels(
    names.map((n) => Math.min(H - B - 2, Math.max(T + 4, yOf(n.y) - 5))),
    names.map(() => 12),
    T,
    H - B,
  );
  if (part === 'lines')
    return (
      <>
        {ctx.map((c) => (
          <path key={c.label} clipPath="url(#sketch-plot)" d={smoothPath(c.points, xt, yOf)} className="stroke-text-3" strokeWidth={1.25} fill="none" strokeDasharray="1.5 3" />
        ))}
      </>
    );
  return (
    <>
      {names.map((n, k) => (
        <text key={n.label + k} x={W - R - 2} y={at[k]} textAnchor="end" className={k === names.length - 1 ? 'fill-text font-display' : 'fill-text-3'} fontSize={k === names.length - 1 ? 10.5 : 9.5} paintOrder="stroke" stroke="var(--color-bg)" strokeWidth={3}>
          {n.label}
        </text>
      ))}
    </>
  );
}
