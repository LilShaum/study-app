import { useMemo, useState } from 'react';
import type { CompareDiagram } from '@/schema/diagram';
import { fmt, lower, meetings, middle, showAmount, ticks, timesOf, type AmountRow, type Axis, type Trend } from '@/lib/figures/amounts';

/**
 * Other ways to see a table's amounts, inside the same figure
 * (docs/proposals/figure-foundation.md §4c). A table says 0.5–2 and 80–120;
 * only a scale shows that one is a hundred times the other. A table lists
 * temperatures; only the pattern shows which planet is out of line.
 */

const pctOf = (lo: number, hi: number, log: boolean) => (v: number) =>
  Math.max(0, Math.min(1, log ? (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) : (v - lo) / (hi - lo || 1)));

function domain(a: AmountRow) {
  const lo = Math.min(...a.values.map((v) => v.lo));
  const hi = Math.max(...a.values.map((v) => v.hi));
  const t = ticks(a.log ? lo : Math.min(0, lo), hi, a.log);
  return { t, lo: t[0], hi: t[t.length - 1] };
}

const tickText = (v: number) => (v >= 1e4 || (v > 0 && v < 1e-3) ? v.toExponential(0).replace('e+', 'e') : fmt(v));

/**
 * Each thing on one line of the same scale, lowest first: a dot for a value,
 * a bar for a range. Logarithmic when the values span a hundredfold, said in
 * words under it. `mark` rings the answer; `yours` writes where the student
 * put each one, after an ordering, beside the line it belongs on.
 */
export function ScaleView({ diagram, row, mark, yours }: { diagram: CompareDiagram; row: AmountRow; mark?: number; yours?: number[] }) {
  const { t, lo, hi } = useMemo(() => domain(row), [row]);
  const at = pctOf(lo, hi, row.log);
  const lanes = row.values.map((v, i) => ({ i, v, m: middle(v, row.log) })).sort((a, b) => a.m - b.m);
  return (
    <div data-diagram className="w-full" role="img" aria-label={`${row.label} on a scale: ${lanes.map((l) => `${diagram.columns[l.i].label} ${showAmount(l.v)}`).join(', ')}`}>
      <div className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] gap-x-3">
        {lanes.map(({ i, v }, k) => {
          const a = at(v.lo);
          const b = at(v.hi);
          const placedAt = yours ? yours.indexOf(i) : -1;
          const ok = yours ? placedAt === k : true;
          const tone = mark === i ? 'bg-success' : yours && !ok ? 'bg-error' : 'bg-accent';
          return (
            <div key={i} className="contents">
              <div className="flex min-h-[2.75rem] flex-col justify-center border-b border-border py-1.5">
                <span className={'font-display text-small font-semibold leading-snug ' + (mark === i ? 'text-success' : 'text-text')}>{diagram.columns[i].label}</span>
                {yours && (
                  <span className={'text-micro ' + (ok ? 'text-text-3' : 'text-error')}>
                    {ok ? '✓ ' : ''}you put it {ordinal(placedAt + 1)}
                  </span>
                )}
              </div>
              <div className="relative min-h-[2.75rem] border-b border-border">
                {/* the scale's tick lines, faint, so a bar reads against them */}
                {t.map((tv) => (
                  <span key={tv} aria-hidden className="absolute inset-y-0 w-px bg-border" style={{ left: `${at(tv) * 100}%` }} />
                ))}
                <span
                  aria-hidden
                  className={'absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full ' + tone}
                  style={{ left: `calc(${a * 100}% - 5px)`, width: `calc(${(b - a) * 100}% + 10px)` }}
                />
                <span
                  className="absolute top-0.5 whitespace-nowrap text-micro text-text-2"
                  style={b > 0.62 ? { right: `calc(${(1 - a) * 100}% + 8px)` } : { left: `calc(${b * 100}% + 8px)` }}
                >
                  {showAmount(v)}
                </span>
              </div>
            </div>
          );
        })}
        <div />
        <div className="relative h-5">
          {t.map((tv, k) => (
            <span
              key={tv}
              className="absolute top-1 text-micro tabular-nums text-text-3"
              style={k === t.length - 1 ? { right: 0 } : k === 0 ? { left: 0 } : { left: `${at(tv) * 100}%`, transform: 'translateX(-50%)' }}
            >
              {tickText(tv)}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-1 text-micro text-text-3">
        {row.label}
        {row.unit ? ` (${row.unit})` : ''}
        {row.log ? ' · each mark is ten times the last' : ''}
      </p>
    </div>
  );
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/**
 * One amount against the axis: the things as points, joined in the axis's
 * order so the pattern is a line the eye follows, the one out of line ringed.
 * A clean power law is drawn through them, dashed.
 */
export function TrendView({ diagram, trend, showOdd = true }: { diagram: CompareDiagram; trend: Trend; showOdd?: boolean }) {
  const W = 320;
  const n = diagram.columns.length;
  // Things in order with no amount to place them by: past five, the names go under the axis, slanted, where they cannot meet.
  const slant = !trend.axis.row && n > 5;
  const B = slant ? 74 : 34;
  const H = 176 + B;
  const L = 44;
  const R = 14;
  const T = 16;
  const y = useMemo(() => domain(trend.y), [trend.y]);
  const x = useMemo(() => (trend.axis.row ? domain(trend.axis.row) : null), [trend.axis.row]);
  const py = (v: number) => T + (1 - pctOf(y.lo, y.hi, trend.y.log)(v)) * (H - T - B);
  const px = (i: number) => {
    if (x && trend.axis.row) return L + pctOf(x.lo, x.hi, trend.axis.row.log)(middle(trend.axis.row.values[i], trend.axis.row.log)) * (W - L - R);
    const k = trend.along.indexOf(i);
    return L + 18 + (k / Math.max(1, n - 1)) * (W - L - R - 36);
  };
  const pts = trend.along.map((i) => ({ i, x: px(i), y: py(middle(trend.y.values[i], trend.y.log)) }));
  const odd = showOdd ? trend.odd?.col : undefined;
  const law = trend.law && x && trend.axis.row ? lawLine(trend, px, py) : null;

  return (
    <div data-diagram className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${trend.y.label} against ${lower(trend.axis.label)}: ${pts.map((p) => `${diagram.columns[p.i].label} ${showAmount(trend.y.values[p.i])}`).join(', ')}`}>
        {/* y ticks */}
        {y.t.map((tv) => (
          <g key={tv}>
            <line x1={L} x2={W - R} y1={py(tv)} y2={py(tv)} className="stroke-border" strokeWidth={1} />
            <text x={L - 6} y={py(tv) + 3.5} textAnchor="end" className="fill-text-3 tabular-nums" fontSize={10}>
              {tickText(tv)}
            </text>
          </g>
        ))}
        {/* x: ticks of the axis amount, or the things' names in the axis's order */}
        {x
          ? x.t.map((tv) => (
              <text key={tv} x={L + pctOf(x.lo, x.hi, trend.axis.row!.log)(tv) * (W - L - R)} y={H - B + 14} textAnchor="middle" className="fill-text-3 tabular-nums" fontSize={10}>
                {tickText(tv)}
              </text>
            ))
          : null}
        {law && <path d={law} fill="none" className="stroke-text-3" strokeWidth={1.25} strokeDasharray="4 4" />}
        {!x && <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" className="stroke-text-3" strokeWidth={1.25} />}
        {pts.map((p) => {
          const v = trend.y.values[p.i];
          const isOdd = odd === p.i;
          const a = x && trend.axis.row ? trend.axis.row.values[p.i] : null;
          const toX = (v2: number) => L + pctOf(x!.lo, x!.hi, trend.axis.row!.log)(v2) * (W - L - R);
          // Names sit above the point on the side away from the line: up-left when it rises, up-right when it falls.
          const left = trend.dir === 'rises' ? p.x > L + 30 : p.x > W - 50;
          // On a line, a name goes on the open side: above a peak, below a dip.
          const k = pts.indexOf(p);
          const near = [pts[k - 1], pts[k + 1]].filter(Boolean).map((q) => q.y);
          const up = near.length ? p.y <= near.reduce((s, v) => s + v, 0) / near.length : true;
          return (
            <g key={p.i}>
              {v.lo !== v.hi && <line x1={p.x} x2={p.x} y1={py(v.lo)} y2={py(v.hi)} className={isOdd ? 'stroke-warning' : 'stroke-accent'} strokeWidth={3} strokeLinecap="round" opacity={0.45} />}
              {a && a.lo !== a.hi && <line x1={toX(a.lo)} x2={toX(a.hi)} y1={p.y} y2={p.y} className={isOdd ? 'stroke-warning' : 'stroke-accent'} strokeWidth={3} strokeLinecap="round" opacity={0.45} />}
              <circle cx={p.x} cy={p.y} r={isOdd ? 6 : 4.5} className={isOdd ? 'fill-warning' : 'fill-accent'} />
              {isOdd && <circle cx={p.x} cy={p.y} r={10} fill="none" className="stroke-warning" strokeWidth={1.5} />}
              {slant ? (
                <text x={p.x} y={H - B + 12} transform={`rotate(-40 ${p.x} ${H - B + 12})`} textAnchor="end" className={isOdd ? 'fill-text font-semibold' : 'fill-text-2'} fontSize={11}>
                  {diagram.columns[p.i].label}
                </text>
              ) : (
              <text
                x={x ? (left ? p.x - (isOdd ? 14 : 9) : p.x + (isOdd ? 14 : 9)) : p.x}
                y={x ? p.y - 7 : up ? p.y - (isOdd ? 15 : 10) : p.y + (isOdd ? 24 : 19)}
                textAnchor={x ? (left ? 'end' : 'start') : p.x > W - 40 ? 'end' : p.x < L + 24 ? 'start' : 'middle'} className={isOdd ? 'fill-text font-semibold' : 'fill-text-2'} fontSize={11}>
                {diagram.columns[p.i].label}
              </text>
              )}
            </g>
          );
        })}
      </svg>
      <p className="-mt-1 text-micro text-text-3">
        {trend.y.label}
        {trend.y.unit ? ` (${trend.y.unit})` : ''} against {lower(trend.axis.label)}
        {trend.axis.row ? (trend.axis.row.unit ? ` (${trend.axis.row.unit})` : '') : ', in order'}
        {trend.y.log || trend.axis.row?.log ? ' · each mark is ten times the last' : ''}
      </p>
    </div>
  );
}

function lawLine(t: Trend, px: (i: number) => number, py: (v: number) => number): string | null {
  const ax = t.axis.row!;
  const xs = ax.values.map((v) => middle(v, ax.log));
  const ys = t.y.values.map((v) => middle(v, t.y.log));
  const p = t.law!.power;
  const k = Math.exp(xs.reduce((s, xv, i) => s + Math.log(ys[i] / xv ** p), 0) / xs.length);
  // px places columns; the curve runs between the two extremes on the same scale.
  const a = Math.min(...xs);
  const b = Math.max(...xs);
  const first = xs.indexOf(a);
  const last = xs.indexOf(b);
  const x0 = px(first);
  const x1 = px(last);
  const steps = 24;
  const out: string[] = [];
  for (let s = 0; s <= steps; s++) {
    const f = s / steps;
    const xv = ax.log ? 10 ** (Math.log10(a) + f * (Math.log10(b) - Math.log10(a))) : a + f * (b - a);
    const sx = x0 + f * (x1 - x0);
    out.push(`${s ? 'L' : 'M'}${sx.toFixed(1)},${py(k * xv ** p).toFixed(1)}`);
  }
  return out.join(' ');
}

/**
 * Every amount row at once, along the table's order (lib/figures/amounts
 * together): the things down the side in order, one column of bars for each
 * amount, so a glance down reads each amount and a glance across reads one
 * thing whole. Where the area is greatest the speed is least; that is seen
 * here, not in one row on its own. Tap a thing to read all the table says
 * about it. The bars are the table's own numbers, nothing worked out.
 */
export function TogetherView({ diagram, along, rows, axis }: { diagram: CompareDiagram; along: number[]; rows: AmountRow[]; axis: Axis }) {
  const [picked, setPicked] = useState<number | null>(null);
  const scales = useMemo(() => rows.map((r) => ({ r, ...domain(r) })), [rows]);
  const cols = { gridTemplateColumns: `minmax(0, 6.5rem) repeat(${rows.length}, minmax(0, 1fr))` };
  const met = useMemo(() => meetings(diagram, rows), [diagram, rows]);
  const first = along[0];
  return (
    <div data-diagram className="w-full">
      {met.map((m) => (
        <p key={m} className="mb-1 font-display text-small text-text">
          {m}
        </p>
      ))}
      <div className="mt-3 grid items-end gap-x-5 border-b border-border-strong pb-1.5" style={cols}>
        <span className="text-micro leading-snug text-text-3">{axis.row ? `by ${lower(axis.label)}` : lower(axis.label)}</span>
        {scales.map(({ r }) => (
          <span key={r.row} className="text-micro leading-snug text-text-2">
            {r.label}
            {r.unit ? ` (${unitText(r.unit)})` : ''}
            {r.log && <span className="block text-text-3">×10 a line</span>}
          </span>
        ))}
      </div>
      {along.map((i) => (
        <button
          key={i}
          type="button"
          aria-pressed={picked === i}
          onClick={() => setPicked((p) => (p === i ? null : i))}
          className={
            'tap-safe grid w-full items-center gap-x-5 border-b border-border py-1.5 text-left transition-opacity duration-150 motion-reduce:transition-none ' +
            (picked != null && picked !== i ? 'opacity-50' : '')
          }
          style={cols}
        >
          <span className={'font-display text-small font-semibold leading-snug ' + (picked === i ? 'text-text underline decoration-accent decoration-2 underline-offset-4' : 'text-accent')}>
            {diagram.columns[i].label}
          </span>
          {scales.map(({ r, t, lo, hi }) => {
            const at = pctOf(lo, hi, r.log);
            const v = r.values[i];
            return (
              <span key={r.row} className="relative block h-5" aria-label={`${r.label} ${showAmount(v)}`}>
                {r.log && t.map((tv) => <span key={tv} aria-hidden className="absolute inset-y-0 w-px bg-border-strong opacity-60" style={{ left: `${at(tv) * 100}%` }} />)}
                <span aria-hidden className={'absolute left-0 top-1/2 h-2.5 -translate-y-1/2 rounded-r-sm ' + (picked === i ? 'bg-text' : 'bg-accent')} style={{ width: `max(3px, ${at(middle(v, r.log)) * 100}%)` }} />
              </span>
            );
          })}
        </button>
      ))}
      <div aria-live="polite" className="mt-3">
        {picked == null ? (
          <p className="text-small text-text-2">Read down a column to see how each one changes; tap a name to read all it says there.</p>
        ) : (
          <div>
            <p className="font-display text-body font-semibold text-text">{diagram.columns[picked].label}</p>
            <dl className="mt-1 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 text-small">
              {diagram.rows.map((row, r) => {
                const amount = rows.find((a) => a.row === r);
                const k = amount ? timesOf(amount, picked, first) : null;
                return (
                  <div key={r} className="contents">
                    <dt className="max-w-[9rem] text-text-2">{row.label}</dt>
                    <dd className="text-text">
                      {row.values[picked] || '—'}
                      {k != null && <span className="text-text-3">{` · ${k >= 10 ? `${fmt(k)} ×` : `1/${fmt(1 / k)} of`} ${diagram.columns[first].label}`}</span>}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
/** A unit as the slide wrote it: "cm^2" back to "cm²". */
const unitText = (u: string) => u.replace(/\^(-?\d+)/g, (_, d: string) => [...d].map((c) => SUP[c]).join(''));
