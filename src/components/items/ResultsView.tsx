import { useId } from "react";
import type { ResultsDiagram } from "@/schema/diagram";
import { resultsScale } from "@/lib/figures/results";
import { formatNumber } from "@/lib/figures/expr";
import { RichText } from "./RichText";

/**
 * A study's results, redrawn from the slide's chart (lib/figures/results):
 * one measure across conditions, a bar (or a point on a line) for each
 * group, in the book's ink. What the study found and what it means sit
 * under the chart, and the models the lecture weighed against it after
 * that: question, result, meaning, as the study guide asks a student to
 * know a study.
 *
 * Groups are told apart by how they are drawn (solid, hatched, open,
 * dotted), never by colour, since blue means "tap me" in this app and the
 * figure must read in both themes and in print. Nothing on it is tapped:
 * the pattern is the lesson, not a bar's height, so values are printed only
 * when the slide printed them (`exact`).
 *
 * `hidden`: the axes and labels without the data, for a question that asks
 * the student to predict the pattern first. `grow`: the data arrive
 * (bars rise, lines draw), once, when the prediction is answered.
 */

const W = 340;
const L = 34;
const R = 6;
const TOP = 10;
const PLOT = 150;
const LINE_H = 12;

/** Breaks a condition's label into lines that fit its share of the axis. */
function wrap(label: string, width: number): string[] {
  const per = Math.max(4, Math.floor(width / 5.6));
  const lines: string[] = [];
  let cur = "";
  for (const word of label.split(/\s+/)) {
    if (!cur) cur = word;
    else if ((cur + " " + word).length <= per) cur += " " + word;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > 3)
    return [
      ...lines.slice(0, 2),
      lines
        .slice(2)
        .join(" ")
        .slice(0, per - 1) + "…",
    ];
  return lines;
}

const DASH = ["", "5 3", "1.5 2.5", "6 2 1.5 2"];

function Swatch({ i, line, pid }: { i: number; line: boolean; pid: string }) {
  return (
    <svg
      viewBox="0 0 22 12"
      className="h-3 w-[22px] shrink-0 text-text"
      aria-hidden
    >
      {line ? (
        <>
          <line
            x1={1}
            x2={21}
            y1={6}
            y2={6}
            stroke="currentColor"
            strokeWidth={1.6}
            strokeDasharray={DASH[i]}
          />
          <Marker i={i} x={11} y={6} />
        </>
      ) : (
        <rect x={5} y={1} width={12} height={10} {...barPaint(i, pid)} />
      )}
    </svg>
  );
}

function barPaint(i: number, pid: string) {
  if (i === 0)
    return { fill: "currentColor", stroke: "currentColor", strokeWidth: 1 };
  if (i === 1)
    return {
      fill: `url(#${pid}-hatch)`,
      stroke: "currentColor",
      strokeWidth: 1.2,
    };
  if (i === 2)
    return { fill: "none", stroke: "currentColor", strokeWidth: 1.4 };
  return {
    fill: `url(#${pid}-dots)`,
    stroke: "currentColor",
    strokeWidth: 1.2,
  };
}

function Marker({
  i,
  x,
  y,
  big = false,
}: {
  i: number;
  x: number;
  y: number;
  big?: boolean;
}) {
  const r = big ? 4.5 : 3.2;
  const open = i % 2 === 1;
  const paint = {
    fill: open ? "var(--color-bg)" : "currentColor",
    stroke: "currentColor",
    strokeWidth: 1.4,
  };
  return i < 2 ? (
    <circle cx={x} cy={y} r={r} {...paint} />
  ) : (
    <rect x={x - r} y={y - r} width={2 * r} height={2 * r} {...paint} />
  );
}

export function ResultsView({
  diagram,
  title,
  still,
  hidden = false,
  grow = false,
}: {
  diagram: ResultsDiagram;
  title: string;
  still: boolean;
  hidden?: boolean;
  grow?: boolean;
}) {
  const pid = useId().replace(/:/g, "");
  const { conditions, series, line } = diagram;
  const scale = resultsScale(diagram);
  const band = (W - L - R) / conditions.length;
  const labelLines = conditions.map((c) => wrap(c, band - 4));
  const labelRows = Math.max(...labelLines.map((l) => l.length));
  const H = TOP + PLOT + 8 + labelRows * LINE_H + 4;
  const Y = (v: number) =>
    TOP + PLOT - ((v - scale.min) / (scale.max - scale.min)) * PLOT;
  const base = Y(Math.max(scale.min, Math.min(scale.max, 0)));
  const cx = (c: number) => L + band * (c + 0.5);
  // Bars of one condition sit together, a gap between conditions.
  const groupW = Math.min(band * 0.78, series.length * 34);
  const barW = groupW / series.length;
  const barX = (s: number, c: number) => cx(c) - groupW / 2 + s * barW;
  const digits = Math.min(
    2,
    Math.max(
      0,
      ...series
        .flatMap((s) => s.values)
        .map((v) =>
          v == null || Number.isInteger(v)
            ? 0
            : (String(v).split(".")[1]?.length ?? 0),
        ),
    ),
  );
  const many = series.length > 1;
  // Printed values only where the slide printed them, and only where they fit over their bar.
  const printValues =
    diagram.exact && (line ? series.length === 1 : barW >= 16);

  return (
    <div data-diagram role="group" aria-label={title} className="w-full">
      {diagram.method && !still && (
        <p className="mb-3 text-small text-text-2">
          <span className="mark mr-1.5 text-text-3">Method</span>
          <RichText text={diagram.method} />
        </p>
      )}

      {many && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Groups">
          {series.map((s, i) => (
            <li
              key={i}
              className="flex items-center gap-1.5 font-display text-small text-text"
            >
              <Swatch i={i} line={line} pid={pid} />
              {s.label}
            </li>
          ))}
        </ul>
      )}

      <p className="font-display text-[13px] italic text-text-2">
        {diagram.measure}
        {diagram.unit && diagram.unit !== "%"
          ? ` (${diagram.unit})`
          : diagram.unit === "%"
            ? " (%)"
            : ""}
        {diagram.higher && (
          <span className="not-italic text-text-3">
            {" "}
            · higher means {diagram.higher}
          </span>
        )}
      </p>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 w-full select-none overflow-visible text-text"
        role="img"
        aria-label={
          hidden
            ? `${diagram.measure}: the results are hidden until you predict them`
            : `${diagram.measure} by ${conditions.join(", ")}`
        }
      >
        <defs>
          <pattern
            id={`${pid}-hatch`}
            width={4}
            height={4}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={4}
              stroke="currentColor"
              strokeWidth={1.3}
            />
          </pattern>
          <pattern
            id={`${pid}-dots`}
            width={4}
            height={4}
            patternUnits="userSpaceOnUse"
          >
            <circle cx={2} cy={2} r={0.8} fill="currentColor" />
          </pattern>
          {/* Lines arrive by a wipe, left to right, the way a pen would draw them. */}
          {grow && line && (
            <clipPath id={`${pid}-wipe`}>
              <rect
                x={L - 8}
                y={0}
                width={W - L + 16}
                height={H}
                className="results-wipe"
              />
            </clipPath>
          )}
        </defs>

        {/* The value axis: its ticks as faint rules, the baseline in ink. */}
        {scale.ticks.map((t) => (
          <g key={t}>
            <line
              x1={L}
              x2={W - R}
              y1={Y(t)}
              y2={Y(t)}
              stroke="currentColor"
              strokeWidth={0.5}
              className="text-border"
            />
            <text
              x={L - 5}
              y={Y(t) + 3}
              textAnchor="end"
              className="fill-text-3 font-display text-[10px] tabular-nums"
            >
              {formatNumber(
                t,
                Math.abs(t) < 10 && !Number.isInteger(t) ? 1 : 0,
              )}
            </text>
          </g>
        ))}
        <line
          x1={L}
          x2={W - R}
          y1={base}
          y2={base}
          stroke="currentColor"
          strokeWidth={1}
        />

        {!hidden &&
          line &&
          series.map((s, si) => {
            const pts = s.values.map((v, c) =>
              v == null ? null : ([cx(c), Y(v)] as const),
            );
            const d = pts.reduce(
              (acc, p, i) =>
                p
                  ? acc +
                    `${acc && pts[i - 1] ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`
                  : acc,
              "",
            );
            return (
              <g key={si} clipPath={grow ? `url(#${pid}-wipe)` : undefined}>
                <path
                  d={d}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                  strokeDasharray={DASH[si] || undefined}
                />
                {pts.map((p, c) =>
                  p ? (
                    <g key={c}>
                      <Marker i={si} x={p[0]} y={p[1]} />
                      {printValues && (
                        <text
                          x={p[0]}
                          y={p[1] - 7}
                          textAnchor="middle"
                          className="fill-text-2 font-display text-[10px] tabular-nums"
                        >
                          {formatNumber(s.values[c]!, digits)}
                        </text>
                      )}
                    </g>
                  ) : null,
                )}
              </g>
            );
          })}

        {!hidden &&
          !line &&
          series.map((s, si) =>
            s.values.map((v, c) => {
              if (v == null) return null;
              const y = Y(v);
              const delay = (c * series.length + si) * 70;
              return (
                <g key={`${si}-${c}`}>
                  <rect
                    x={barX(si, c) + 0.75}
                    y={Math.min(y, base)}
                    width={barW - 1.5}
                    height={Math.max(0.75, Math.abs(base - y))}
                    {...barPaint(si, pid)}
                    className={
                      grow
                        ? "results-rise" + (v < 0 ? " results-rise--down" : "")
                        : undefined
                    }
                    style={grow ? { animationDelay: `${delay}ms` } : undefined}
                  />
                  {printValues && (
                    <text
                      x={barX(si, c) + barW / 2}
                      y={v < 0 ? Math.max(y, base) + 11 : Math.min(y, base) - 4}
                      textAnchor="middle"
                      className={
                        "fill-text-2 font-display text-[10px] tabular-nums" +
                        (grow ? " results-dot" : "")
                      }
                      style={
                        grow
                          ? { animationDelay: `${delay + 380}ms` }
                          : undefined
                      }
                    >
                      {formatNumber(v, digits)}
                    </text>
                  )}
                </g>
              );
            }),
          )}

        {hidden && (
          <text
            x={(L + W - R) / 2}
            y={TOP + PLOT / 2}
            textAnchor="middle"
            className="fill-text-3 font-display text-[13px] italic"
          >
            ?
          </text>
        )}

        {/* Each condition's name under its place on the axis. */}
        {labelLines.map((lines, c) => (
          <text
            key={c}
            x={cx(c)}
            y={TOP + PLOT + 8 + LINE_H - 2}
            textAnchor="middle"
            className="fill-text font-display text-[11px]"
          >
            {lines.map((ln, k) => (
              <tspan key={k} x={cx(c)} dy={k === 0 ? 0 : LINE_H}>
                {ln}
              </tspan>
            ))}
          </text>
        ))}
      </svg>

      {!hidden && (diagram.finding || diagram.means) && !still && (
        <div className="mt-3 border-l-2 border-border-strong pl-3">
          {diagram.finding && (
            <p className="font-display text-body text-text">
              <RichText text={diagram.finding} />
            </p>
          )}
          {diagram.means && (
            <p className="mt-1 text-body text-text-2">
              <span className="mark mr-1.5 text-text-3">So</span>
              <RichText text={diagram.means} />
            </p>
          )}
        </div>
      )}

      {!hidden && !still && diagram.accounts.length > 0 && (
        <dl className="mt-3 border-t border-border text-small">
          {diagram.accounts.map((a) => (
            <div key={a.label} className="border-b border-border py-1.5">
              <dt className="flex items-baseline justify-between gap-3 font-display font-semibold text-text">
                <span>{a.label}</span>
                <span
                  className={
                    "mark shrink-0 " + (a.fits ? "text-text" : "text-text-3")
                  }
                >
                  {a.fits ? "Fits" : "Does not fit"}
                </span>
              </dt>
              {a.because && (
                <dd className="mt-0.5 text-text-2">
                  <RichText text={a.because} />
                </dd>
              )}
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
