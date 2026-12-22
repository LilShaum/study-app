import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CompareDiagram, Diagram, DiagramLink, DiagramPart, FlowDiagram } from '@/schema/diagram';
import { asDecisionTree, crossesParts, drawsAsRing, flowRows, isWaypoint, laneShape, linkShape, polyShape, labelLines, placeLabels, ringPositions, whatIfEffect, type LinkShape, type Rect, type WhatIfEffect } from '@/lib/lecture/diagram';
import { TreeView } from './TreeView';
import { CurveView } from './CurveView';
import { ModelView } from './ModelView';
import { ProcessView } from './ProcessView';
import { MechanismFigure } from './MechanismFigure';
import { ResultsView } from './ResultsView';
import { ScaleView, TogetherView, TrendView } from './AmountViews';
import { amountRows, together, trends } from '@/lib/figures/amounts';
import { canTrace } from '@/lib/figures/trace';
import { asDrawn, bareLabel } from '@/lib/figures/sides';
import { TraceView } from './TraceView';
import { canPush } from '@/lib/figures/signs';
import { PushView } from './PushView';
import { InteractiveFigure } from './InteractiveFigure';
import { SceneView } from './SceneView';
import { RichText } from './RichText';
import { useDock } from './useDock';

/**
 * A diagram the app draws from the generator's description
 * (docs/proposals/diagrams.md): in the book's type, in both themes, at the
 * width it is given. What a teacher does at the board, it does here:
 *
 * - **Step through it**: one part at a time, in the order written, its note
 *   beside the drawing; what is still to come stays faint.
 * - **Tap a part** for what it is or does.
 * - **Push a part** (a figure whose links say raises or lowers): push one
 *   up or down and watch which way each part goes (PushView).
 * - **What if …?**: a failure the lecture teaches (a part damaged, a link
 *   cut), with what fails drawn dashed and what is affected marked,
 *   and the consequence in words.
 *
 * Parts are set as HTML (so they wrap, take the book's face and can be
 * tapped) and the lines are drawn over them in SVG once the parts are
 * measured, so nothing is placed by guesswork.
 */

type Box = { x: number; y: number; w: number; h: number };

/**
 * Where a figure opens when a question is asked on it (lib/figures/questions):
 * a what-if already tried, a process stopped at a moment with its phases
 * unnamed.
 */
export type DiagramFocus = { /** A results chart: data hidden until predicted, then rising in. */ hideData?: boolean; grow?: boolean; /** A results chart: the study it reports, by its citation. */ study?: string; whatIf?: number; at?: number; hidePhases?: boolean; /** The text under a figure (a process's reading, a mechanism step's note) waits for the answer: it can state it. */ hideNotes?: boolean; /** A model: keep the curve at these inputs, dashed, beside the live one. */ keepFrom?: Record<string, number>; /** A table: the answer's column and the rows that pinned it, marked once answered. */ mark?: { col: number; rows: number[] }; /** A table: only these rows, for a question that reads just them, so they sit together on a phone instead of screens apart. */ rows?: number[]; /** A table seen through one of its lenses (lib/figures/amounts): an amount row on a scale, or a pattern against the axis. */ lens?: { view: 'scale'; row: number; mark?: number; yours?: number[] } | { view: 'trend'; row: number; showOdd?: boolean } };

export function DrawnDiagram({ diagram, title, still = false, focus, onAsked }: { diagram: Diagram; title: string; still?: boolean; focus?: DiagramFocus; /** The figure's own question has been answered (useHeldNotes). */ onAsked?: () => void }) {
  if (diagram.kind === 'interactive') return <InteractiveFigure diagram={diagram} title={title} still={still} />;
  if (diagram.kind === 'scene') return <SceneView diagram={diagram} title={title} still={still} />;
  if (diagram.kind === 'compare') return <CompareLenses diagram={diagram} title={title} still={still} focus={focus} />;
  if (diagram.kind === 'curve') return <CurveView diagram={diagram} title={title} still={still} />;
  if (diagram.kind === 'model') return <ModelView diagram={diagram} title={title} still={still} keepFrom={focus?.keepFrom} hideNotes={focus?.hideNotes} onAsked={onAsked} />;
  if (diagram.kind === 'mechanism') return <MechanismFigure diagram={diagram} title={title} still={still} hideNotes={focus?.hideNotes} />;
  if (diagram.kind === 'results') return <ResultsView diagram={diagram} title={title} still={still} hidden={focus?.hideData} grow={focus?.grow} study={focus?.study} />;
  if (diagram.kind === 'process') return <ProcessView diagram={diagram} title={title} still={still} at={focus?.at} hidePhases={focus?.hidePhases} hideNotes={focus?.hideNotes} />;
  const tree = asDecisionTree(diagram);
  if (tree) {
    return <TreeView diagram={diagram} tree={tree} title={title} still={still} />;
  }
  return <FlowView diagram={diagram} title={title} still={still} whatIf={focus?.whatIf} />;
}

/* ------------------------------------------------------------------ */
/* Flow and cycle                                                      */
/* ------------------------------------------------------------------ */


function FlowView({ diagram: given, title, still, whatIf }: { diagram: FlowDiagram; title: string; still: boolean; whatIf?: number }) {
  // A pathway that crosses the midline is drawn on both sides (lib/figures/sides).
  const diagram = useMemo(() => asDrawn(given), [given]);
  const [selected, setSelected] = useState<string | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const [whatIfAt, setWhatIfAt] = useState<number | null>(whatIf != null && diagram.what_ifs[whatIf] ? whatIf : null);
  const [tracing, setTracing] = useState(false);
  const traceable = useMemo(() => !still && canTrace(diagram), [diagram, still]);
  const [pushing, setPushing] = useState(false);
  const pushable = useMemo(() => !still && canPush(diagram), [diagram, still]);

  const partsById = useMemo(() => new Map(diagram.parts.map((p) => [p.id, p])), [diagram.parts]);
  const effect = useMemo(
    () => (whatIfAt == null ? null : whatIfEffect(diagram, diagram.what_ifs[whatIfAt])),
    [diagram, whatIfAt],
  );
  const ring = drawsAsRing(diagram);
  const root = useRef<HTMLDivElement>(null);

  const stepping = step != null;
  const current = stepping ? diagram.parts[step] : selected ? partsById.get(selected) : undefined;
  const reached = useMemo(() => (stepping ? new Set(diagram.parts.slice(0, step + 1).map((p) => p.id)) : null), [diagram.parts, step, stepping]);

  const tapPart = (id: string) => {
    if (still) return;
    if (stepping) {
      setStep(diagram.parts.findIndex((p) => p.id === id));
      return;
    }
    setSelected((s) => (s === id ? null : id));
  };

  const stateOf = (id: string): PartState => {
    if (effect?.brokenParts.has(id)) return 'broken';
    if (effect?.affected.has(id)) return 'affected';
    if (stepping) return id === current?.id ? 'current' : reached!.has(id) ? 'reached' : 'ahead';
    if (selected === id) return 'current';
    return 'rest';
  };

  // What just changed: the part stepped to, or where the what-if breaks it.
  const changed = effect ? (diagram.parts.find((p) => effect.brokenParts.has(p.id))?.id ?? diagram.links.find((l) => effect.brokenLinks.has(l.id))?.from) : stepping ? current?.id : undefined;
  const dock = useDock(root, changed, !still && (stepping || !!effect || !!current));

  if (tracing || pushing) {
    return (
      <div>
        {tracing ? <TraceView diagram={diagram} title={title} /> : <PushView diagram={diagram} title={title} />}
        <button
          type="button"
          className="press mt-3"
          onClick={() => {
            setTracing(false);
            setPushing(false);
          }}
        >
          ← Back to the figure
        </button>
      </div>
    );
  }

  return (
    <div ref={root} data-diagram className="w-full" role="group" aria-label={title}>
      <Measured
        parts={diagram.parts}
        links={diagram.links}
        ring={ring}
        diagram={diagram}
        renderPart={(p) => <PartButton key={p.id} part={p} state={stateOf(p.id)} still={still} onTap={() => tapPart(p.id)} />}
        linkState={(l) => linkState(l, effect, reached, still)}
      />

      {effect && (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-micro text-text-3" aria-hidden>
          {/* Only the marks this case draws, named for what they mean. */}
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 border-t-2 border-dashed border-error" /> fails
          </span>
          {effect.affected.size > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-5 border-t-2 border-warning" /> affected
            </span>
          )}
        </p>
      )}
      {!still && (
        <>
          <div data-dock className={dock}>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {stepping ? (
              <>
                <button type="button" className="press" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, (s ?? 0) - 1))}>
                  ← Back
                </button>
                {step < diagram.parts.length - 1 ? (
                  <button type="button" className="press press-ink" onClick={() => setStep((s) => (s ?? 0) + 1)}>
                    Next part
                  </button>
                ) : (
                  <button type="button" className="press press-ink" onClick={() => setStep(null)}>
                    Done
                  </button>
                )}
                <span className="text-micro text-text-3">
                  {step + 1} of {diagram.parts.length}
                </span>
              </>
            ) : (
              <button
                type="button"
                className="press"
                onClick={() => {
                  setWhatIfAt(null);
                  setSelected(null);
                  setStep(0);
                }}
              >
                Step through it
              </button>
            )}
            {!stepping && traceable && (
              <button
                type="button"
                className="press"
                onClick={() => {
                  setWhatIfAt(null);
                  setSelected(null);
                  setTracing(true);
                }}
              >
                Cut and send
              </button>
            )}
            {!stepping && pushable && (
              <button
                type="button"
                className="press"
                onClick={() => {
                  setWhatIfAt(null);
                  setSelected(null);
                  setPushing(true);
                }}
              >
                Push a part
              </button>
            )}
          </div>

          <div aria-live="polite">
            {effect && whatIfAt != null ? (
              <Note heading={diagram.what_ifs[whatIfAt].name ?? diagram.what_ifs[whatIfAt].ask} tone="what-if">
                {diagram.what_ifs[whatIfAt].then}
              </Note>
            ) : current ? (
              <Note heading={stepping ? `${step + 1}. ${current.label}` : current.label}>{current.note}</Note>
            ) : null}
          </div>
          </div>

          {diagram.what_ifs.length > 0 && (
            <div className="mt-5 border-t border-border pt-3">
              <p className="mark text-text-3">What if</p>
              <ul className="mt-1">
                {diagram.what_ifs.map((w, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      aria-pressed={whatIfAt === i}
                      onClick={() => {
                        setStep(null);
                        setSelected(null);
                        setWhatIfAt((at) => (at === i ? null : i));
                      }}
                      className={
                        'tap-safe py-1.5 text-left text-small text-accent hover:text-accent-hover ' +
                        (whatIfAt === i ? 'underline decoration-accent decoration-2 underline-offset-4' : '')
                      }
                    >
                      {w.ask}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

type PartState = 'rest' | 'current' | 'reached' | 'ahead' | 'broken' | 'affected';
export type LinkStyle = 'rest' | 'on' | 'faint' | 'broken' | 'affected' | 'lost' | 'can';

function linkState(l: DiagramLink, effect: WhatIfEffect | null, reached: Set<string> | null, still: boolean): LinkStyle {
  // A still figure shows a case only when one is set (a question's answer), never a step.
  if (effect) {
    if (effect.brokenLinks.has(l.id)) return 'broken';
    if (effect.affected.has(l.to) && (effect.affected.has(l.from) || effect.brokenParts.has(l.from) || effect.brokenLinks.has(l.id))) return 'affected';
    if (effect.affected.has(l.from)) return 'affected';
    return 'rest';
  }
  if (still) return 'rest';
  if (reached) return reached.has(l.from) && reached.has(l.to) ? 'on' : 'faint';
  return 'rest';
}

const PART_CLASS: Record<PartState, string> = {
  // Blue: a part can be tapped, as everything blue in the app can.
  rest: 'border-border-strong text-accent hover:text-accent-hover',
  current: 'border-accent text-text',
  reached: 'border-text-3 text-text',
  ahead: 'border-border text-text-3 opacity-50',
  broken: 'border-dashed border-error text-error',
  affected: 'border-warning text-warning',
};

/** How wide a name's words are drawn. Not scrollWidth: a small name's wider tap area counts in that, and "Magnetic field" was broken in half for it. Words only a screen reader gets (", rises" on a pushed part) are clipped, but would still count. */
function wordsWidth(node: HTMLElement): number {
  let [left, right] = [Infinity, -Infinity];
  const words = document.createRange();
  if (!words.getBoundingClientRect) return 0; // jsdom has no layout
  const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    if (texts.currentNode.parentElement?.closest('.sr-only')) continue;
    words.selectNodeContents(texts.currentNode);
    const box = words.getBoundingClientRect();
    if (box.width) [left, right] = [Math.min(left, box.left), Math.max(right, box.right)];
  }
  return Math.max(0, right - left);
}

/** What a crowded row does to its names, one step more each time they still do not fit: smaller, then a long word hyphenated where a book would, then broken anywhere as a last resort. */
const SQUEEZE = [
  ' [&_[data-part]]:text-xs',
  ' [&_[data-part]]:hyphens-auto [&_[data-part]]:[hyphenate-limit-chars:8_3_3]',
  ' [&_[data-part]]:[overflow-wrap:anywhere]',
];

/** Two long names either side of a slash may part at it: "Chemoreceptors/mechanoreceptors". */
const breakable = (label: string) => label.replace(/(\p{L}{6,})\/(?=\p{L}{6,})/gu, '$1/\u200b');

function PartButton({ part, state, still, onTap }: { part: DiagramPart; state: PartState; still: boolean; onTap: () => void }) {
  const cls =
    // A label on a plate: the words, ruled once underneath, as a herbarium
    // sheet names its parts (the owner's pick, 2026-11-29; outlined boxes
    // read as a stock flowchart).
    'max-w-[11rem] border-b-2 px-1 pb-1 pt-0.5 text-center font-display text-small leading-snug ' +
    'transition-[color,border-color,opacity,box-shadow] duration-150 motion-reduce:transition-none ' +
    // Still, nothing can be tapped, so nothing is blue.
    (still && state === 'rest' ? 'border-border-strong text-text' : PART_CLASS[state]);
  if (still) {
    return (
      <span data-part={part.id} className={cls}>
        <RichText text={breakable(bareLabel(part))} />
      </span>
    );
  }
  return (
    <button type="button" data-part={part.id} aria-pressed={state === 'current'} onClick={onTap} className={cls + ' tap-safe'}>
      <RichText text={breakable(bareLabel(part))} />
    </button>
  );
}

function Note({ heading, tone, children }: { heading: string; tone?: 'what-if'; children?: string }) {
  return (
    <div className={'mt-4 border-l-2 pl-3 ' + (tone === 'what-if' ? 'border-warning' : 'border-border-strong')}>
      <p className="font-display text-small font-semibold text-text">
        <RichText text={heading} />
      </p>
      {children && (
        <p className="mt-0.5 text-small text-text-2">
          <RichText text={children} />
        </p>
      )}
    </div>
  );
}

/**
 * Lays the parts out (rows down the page, or a ring), measures where each
 * landed, and draws the links between the measured boxes.
 */
export function Measured({
  parts,
  links,
  ring,
  diagram,
  renderPart,
  linkState: styleOf,
  version,
  onLinkTap,
  linkTappable,
  linkName,
}: {
  parts: DiagramPart[];
  links: DiagramLink[];
  ring: boolean;
  diagram: FlowDiagram;
  renderPart: (p: DiagramPart) => ReactNode;
  linkState: (l: DiagramLink) => LinkStyle;
  /** Changes whenever the parts' contents do, so they are measured again (a pathway being rebuilt). */
  version?: string;
  /** Links that can be tapped (cut and send: a tract or nerve drawn as an arrow), with the name a screen reader says. */
  onLinkTap?: (l: DiagramLink) => void;
  /** Only these links take a tap, when not every one does (a loop's own arrows). */
  linkTappable?: (l: DiagramLink) => boolean;
  linkName?: (l: DiagramLink) => string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [labelSizes, setLabelSizes] = useState<Record<string, { w: number; h: number }[]>>({});
  const probe = useRef<SVGTextElement>(null);

  const { slots, waypoints, backLinks } = useMemo(
    () => (ring ? { slots: [] as string[][], waypoints: new Map<string, string[]>(), backLinks: new Set<string>() } : flowRows(diagram)),
    [diagram, ring],
  );
  const byId = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const hasRail = backLinks.size > 0;
  // Three labelled arrows or more between two rows need the room to set their
  // words: squeezed, the last one landed on the buttons under the figure.
  const rowGap = useMemo(() => {
    const into = slots.map((row) => links.filter((l) => l.label && !backLinks.has(l.id) && row.includes(l.to)).length);
    return 44 + 14 * Math.min(3, Math.max(0, Math.max(0, ...into) - 2));
  }, [slots, links, backLinks]);

  // A row whose words are too long for the screen ("Procarboxypeptidase"
  // three across, 12-20) sets them smaller, and only if that is not enough
  // breaks the longest word (SQUEEZE): never off the edge or into a neighbour.
  const [tight, setTight] = useState<Record<number, number>>({});
  // The window width the smaller rows were found at: a wider window (a phone
  // turned, a window grown) or the book face arriving lets them try full size again.
  const tightFor = useRef(0);
  const fontsIn = useRef(false);
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window !== 'undefined' && window.innerWidth !== tightFor.current) {
      const wider = window.innerWidth > tightFor.current;
      tightFor.current = window.innerWidth;
      if (wider) setTight((t) => (Object.keys(t).length ? {} : t));
    }
    // Each row that does not fit, with the step past the one it was seen at: several measures can land before one redraw, and must not each add a step.
    const over: [row: number, step: number][] = [];
    el.querySelectorAll<HTMLElement>('[data-row]').forEach((row) => {
      // A name is squeezed before its row spills over, so each name is asked too:
      // "Chymotrypsinogen" ran into the name beside it in a row that just fitted (2026-12-21).
      const squeezed = [...row.querySelectorAll<HTMLElement>('[data-part]')].some((n) => wordsWidth(n) > n.clientWidth + 1);
      if (squeezed || row.scrollWidth > row.clientWidth + 1) over.push([Number(row.dataset.row), Math.min(SQUEEZE.length, Number(row.dataset.squeeze) + 1)]);
    });
    // Next frame, so a row set smaller is measured again once it has redrawn.
    if (over.length) {
      requestAnimationFrame(() =>
        setTight((t) => {
          const grow = over.filter(([r, step]) => (t[r] ?? 0) < step);
          // Already as small as it goes: the same state, so nothing redraws in a loop.
          if (!grow.length) return t;
          const next = { ...t };
          for (const [r, step] of grow) next[r] = step;
          return next;
        }),
      );
    }
    const next: Record<string, Box> = {};
    el.querySelectorAll<HTMLElement>('[data-part]').forEach((node) => {
      const id = node.dataset.part!;
      const at = offsetIn(node, el);
      next[id] = { x: at.x, y: at.y, w: node.offsetWidth, h: node.offsetHeight };
    });
    setBoxes(next);
    setSize({ w: el.offsetWidth, h: el.offsetHeight });
    setLabelSizes(Object.fromEntries(links.filter((l) => l.label).map((l) => [l.id, labelWays(l.label!).map((w) => labelSize(w, probe.current))])));
  }, [links]);

  useLayoutEffect(() => {
    measure();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    // Fraunces arriving late changes every label's width.
    // Once only: rows set smaller before it came are measured afresh.
    void document.fonts?.ready.then(() => {
      if (fontsIn.current) return measure();
      fontsIn.current = true;
      setTight((t) => (Object.keys(t).length ? {} : t));
      measure();
    });
    return () => ro.disconnect();
  }, [measure, parts, ring, version, tight]);

  // A ring's radius follows the width it is given, so once the width is
  // known the parts move and must be measured again where they landed.
  // Parts linked both ways also draw a line outside the ring, which needs room.
  const anyTwoWay = links.some((l) => links.some((o) => o.from === l.to && o.to === l.from));
  const ringLayout = ring ? ringPositions(parts.length, size.w, anyTwoWay) : null;
  useLayoutEffect(() => {
    if (ring) measure();
  }, [ring, size.w, measure]);

  // Every line first, then every label, each kept off the parts, the lines
  // and the labels placed before it (lib/lecture/diagram placeLabels).
  const rightEdge = Math.max(0, ...Object.values(boxes).map((x) => x.x + x.w));
  const center = ringLayout ? { x: size.w / 2, y: ringLayout.height / 2 } : null;
  const backOrder = links.filter((l) => backLinks.has(l.id)).map((l) => l.id);
  const partBoxes = Object.entries(boxes)
    .filter(([id]) => !isWaypoint(id))
    .map(([, b]) => b);
  // Each row's top and bottom, for lines that must keep to the gaps between rows.
  const rowOf = new Map(slots.flatMap((row, r) => row.map((id) => [id, r] as const)));
  // A pathway drawn on both sides (lib/figures/sides): the midline runs between the two halves.
  const sided = parts.some((p) => p.side);
  const midline = (() => {
    if (!sided) return null;
    const lefts = parts.filter((p) => p.side === 'left').map((p) => boxes[p.id]).filter(Boolean);
    const rights = parts.filter((p) => p.side === 'right').map((p) => boxes[p.id]).filter(Boolean);
    if (!lefts.length || !rights.length) return null;
    const a = Math.max(...lefts.map((b) => b.x + b.w));
    const b = Math.min(...rights.map((x) => x.x));
    return a < b ? (a + b) / 2 : size.w / 2;
  })();
  const rowSpan = slots.map((row) => {
    const bs = row.map((id) => boxes[id]).filter(Boolean);
    return bs.length ? { top: Math.min(...bs.map((x) => x.y)), bottom: Math.max(...bs.map((x) => x.y + x.h)) } : null;
  });
  const drawn = links.flatMap((l) => {
    const a = boxes[l.from];
    const b = boxes[l.to];
    if (!a || !b) return [];
    // Each link back up the page gets its own lane, so two never share a line.
    const lane = backOrder.indexOf(l.id);
    let shape = linkShape(a, b, {
      rail: lane >= 0 ? rightEdge + 14 + lane * 9 : null,
      center,
      twoWay: !!center && links.some((o) => o.from === l.to && o.to === l.from),
      via: (waypoints.get(l.id) ?? [])
        .map((w) => boxes[w])
        .filter(Boolean)
        .map((w) => ({ x: w.x + w.w / 2, y: w.y + w.h / 2 })),
    });
    // A line down the page that would cut through another part keeps to the gaps instead.
    const ra = rowOf.get(l.from);
    const rb = rowOf.get(l.to);
    const others = partBoxes.filter((x) => x !== a && x !== b);
    if (!center && lane < 0 && ra != null && rb != null && rb > ra && rowSpan[ra] && rowSpan[rb] && crossesParts(shape.line, others)) {
      const via = (waypoints.get(l.id) ?? []).flatMap((w) => {
        const box = boxes[w];
        const span = rowSpan[rowOf.get(w) ?? -1];
        return box && span ? [{ x: box.x + box.w / 2, top: span.top, bottom: span.bottom }] : [];
      });
      shape = laneShape(a, b, { from: rowSpan[ra]!, to: rowSpan[rb]! }, via);
    }
    // A line back up the side runs level into its part's row; where another
    // part sits in the way (the feedback line struck through "Pons",
    // 2026-12-17), it leaves from below and comes in from above instead.
    if (lane >= 0 && ra != null && rb != null && rowSpan[ra] && rowSpan[rb] && crossesParts(shape.line, others)) {
      const r = rightEdge + 14 + lane * 9;
      const below = rowSpan[ra]!.bottom + 8 + lane * 6;
      const above = rowSpan[rb]!.top - 10 - lane * 6;
      const ax = a.x + a.w / 2;
      const bx = b.x + b.w / 2;
      const outLevel = !crossesParts(polyShape([{ x: a.x + a.w + 3, y: a.y + a.h / 2 }, { x: r, y: a.y + a.h / 2 }]).line, others);
      const inLevel = !crossesParts(polyShape([{ x: r, y: b.y + b.h / 2 }, { x: b.x + b.w + 3, y: b.y + b.h / 2 }]).line, others);
      shape = polyShape(
        [
          ...(outLevel ? [{ x: a.x + a.w + 3, y: a.y + a.h / 2 }, { x: r, y: a.y + a.h / 2 }] : [{ x: ax, y: a.y + a.h + 3 }, { x: ax, y: below }, { x: r, y: below }]),
          ...(inLevel ? [{ x: r, y: b.y + b.h / 2 }, { x: b.x + b.w + 3, y: b.y + b.h / 2 }] : [{ x: r, y: above }, { x: bx, y: above }, { x: bx, y: b.y - 3 }]),
        ],
        { x: -1, y: 0 },
      );
    }
    return [{ link: l, shape }];
  });
  const labelAt = placeLabels(
    drawn
      .filter((x) => x.link.label)
      .map((x) => ({
        id: x.link.id,
        shape: x.shape,
        sizes: labelSizes[x.link.id] ?? labelWays(x.link.label!).map((w) => labelSize(w, null)),
      })),
    partBoxes,
    { w: size.w, h: ringLayout ? ringLayout.height : size.h },
    drawn.map((x) => x.shape.line),
  );

  // The ring keeps room round it for labels that may go there; once they are
  // placed, the drawing starts and ends a little past whatever reaches furthest.
  const reach = [
    ...partBoxes.flatMap((b) => [b.y, b.y + b.h]),
    ...[...labelAt.values()].flatMap((l) => [l.rect.y, l.rect.y + l.rect.h]),
    ...drawn.flatMap((x) => x.shape.line.map((p) => p.y)),
  ];
  const lift = ringLayout && partBoxes.length ? Math.max(0, Math.min(...reach) - 12) : 0;
  // The drawing is pulled up by `lift`, so its height still runs from its own top.
  const ringHeight = ringLayout ? (partBoxes.length ? Math.min(ringLayout.height, Math.max(...reach) + 12) : ringLayout.height) : 0;

  return (
    <div ref={ref} className="relative w-full" style={ringLayout ? { height: ringHeight, marginTop: -lift } : undefined}>
      {ringLayout ? (
        parts.map((p, i) => (
          <div
            key={p.id}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 justify-center [&_[data-part]]:hyphens-auto [&_[data-part]]:[hyphenate-limit-chars:12_4_4]"
            style={{ left: ringLayout.points[i].x, top: ringLayout.points[i].y, width: ringLayout.slot }}
          >
            {renderPart(p)}
          </div>
        ))
      ) : (
        <div className="flex flex-col gap-y-11 py-1" style={{ rowGap, ...(hasRail ? { paddingRight: 20 + backLinks.size * 9 } : {}) }}>
          {sided && (
            // Which half is which, once, so each part's name need not say it.
            <div aria-hidden className="-mb-8 flex justify-between px-1 mark text-text-3">
              <span>Body’s left</span>
              <span>Body’s right</span>
            </div>
          )}
          {slots.map((row, r) => (
            // One row never wraps: a second line would put parts under parts
            // and send the arrows through them. The parts narrow instead.
            <div
              key={r}
              data-row={r}
              data-squeeze={tight[r] ?? 0}
              className={
                'flex flex-nowrap items-center justify-center ' +
                (sided ? 'gap-x-8' : tight[r] ? 'gap-x-1.5' : 'gap-x-3') +
                SQUEEZE.slice(0, tight[r] ?? 0).join('')
              }
            >
              {row.map((id) =>
                isWaypoint(id) ? (
                  // Room for a line passing through this row on its way down.
                  <span key={id} data-part={id} aria-hidden className="h-6 w-3 shrink-0" />
                ) : (
                  renderPart(byId.get(id)!)
                ),
              )}
            </div>
          ))}
        </div>
      )}

      <svg className="pointer-events-none absolute inset-0 overflow-visible" width={size.w} height={size.h} aria-hidden={!onLinkTap}>
        <text ref={probe} className="diagram-link-label" visibility="hidden" />
        {midline != null && <line x1={midline} x2={midline} y1={0} y2={size.h} stroke="currentColor" strokeWidth={0.75} strokeDasharray="2 4" className="text-text-3" />}
        {drawn.map(({ link, shape }) => (
          <LinkPath key={link.id} link={link} shape={shape} label={labelAt.get(link.id)} style={styleOf(link)} onTap={onLinkTap && (linkTappable?.(link) ?? true) ? () => onLinkTap(link) : undefined} name={linkName?.(link)} />
        ))}
      </svg>
    </div>
  );
}

/**
 * Where a part sits inside the drawing, in the drawing's own pixels. Read
 * from the screen (so a part placed with a transform is where it looks) and
 * divided by the drawing's own scale, so a drawing shrunk into a grid tile
 * still lines its arrows up.
 */
function offsetIn(node: HTMLElement, root: HTMLElement): { x: number; y: number } {
  const a = node.getBoundingClientRect();
  const b = root.getBoundingClientRect();
  const k = root.offsetWidth ? b.width / root.offsetWidth || 1 : 1;
  return { x: (a.left - b.left) / k, y: (a.top - b.top) / k };
}

const LINK_CLASS: Record<LinkStyle, string> = {
  rest: 'text-text-3',
  on: 'text-text',
  faint: 'text-text-3 opacity-30',
  broken: 'text-error',
  affected: 'text-warning',
  // The way a lost signal ran until it met a cut (TraceView).
  lost: 'text-error',
  // Can be tapped (a loop's arrows, to cut one): blue, as everything tappable is.
  can: 'text-accent',
};

function LinkPath({
  link,
  shape,
  label,
  style,
  onTap,
  name,
}: {
  link: DiagramLink;
  shape: LinkShape;
  label?: { rect: Rect; pick: number; onLine?: boolean };
  style: LinkStyle;
  onTap?: () => void;
  name?: string;
}) {
  const { end, dir } = shape;
  const n = { x: -dir.y, y: dir.x };
  const head =
    link.kind === 'blocks'
      ? `M${end.x + n.x * 6},${end.y + n.y * 6} L${end.x - n.x * 6},${end.y - n.y * 6}`
      : `M${end.x - dir.x * 7 + n.x * 4},${end.y - dir.y * 7 + n.y * 4} L${end.x},${end.y} L${end.x - dir.x * 7 - n.x * 4},${end.y - dir.y * 7 - n.y * 4}`;

  return (
    <g className={LINK_CLASS[style] + ' transition-opacity duration-150 motion-reduce:transition-none'}>
      {onTap && (
        // A wide, unseen band along the line, so a thumb can cut it.
        <path
          d={shape.d}
          fill="none"
          stroke="transparent"
          strokeWidth={14}
          pointerEvents="stroke"
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label={name ? `Cut ${name}` : undefined}
          aria-pressed={style === 'broken'}
          onClick={onTap}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onTap();
            }
          }}
        />
      )}
      <path
        d={shape.d}
        fill="none"
        stroke="currentColor"
        strokeWidth={style === 'rest' || style === 'faint' ? 1.25 : 1.75}
        strokeDasharray={style === 'broken' ? '5 4' : undefined}
      />
      <path d={head} fill="none" stroke="currentColor" strokeWidth={link.kind === 'blocks' ? 2.25 : 1.5} strokeLinecap="round" strokeLinejoin="round" />
      {link.label && label?.onLine && (
        // Set on its own line: the line breaks for the words.
        <rect x={label.rect.x} y={label.rect.y} width={label.rect.w} height={label.rect.h} fill="var(--color-bg)" />
      )}
      {link.label && label && (
        <text x={label.rect.x + label.rect.w / 2} y={label.rect.y + label.rect.h / 2} textAnchor="middle" fill="currentColor" className="diagram-link-label">
          {labelWays(link.label)[label.pick].map((line, i, all) => (
            // Centred as a block on the place found for it.
            <tspan key={i} x={label.rect.x + label.rect.w / 2} dy={i === 0 ? `${0.35 - (all.length - 1) * 0.575}em` : '1.15em'}>
              {line}
            </tspan>
          ))}
        </text>
      )}
    </g>
  );
}

/** The ways a label may be set, tried in order: whole (or in two lines when long), then on shorter lines. */
const labelWays = (text: string) => {
  const ways = [labelLines(text), labelLines(text, 8)];
  return ways[1].length === ways[0].length ? ways.slice(0, 1) : ways;
};

/**
 * How much room a label's words take, read from the label's own type (the
 * probe carries its class). Where the page cannot measure text (a test
 * runner), an estimate a little wider than the face's average letter.
 */
let measurer: CanvasRenderingContext2D | null | undefined;
function labelSize(lines: string[], probe: SVGTextElement | null): { w: number; h: number } {
  const style = probe && typeof getComputedStyle === 'function' ? getComputedStyle(probe) : null;
  const px = (style && parseFloat(style.fontSize)) || 12;
  if (measurer === undefined) {
    measurer = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent) ? null : document.createElement('canvas').getContext('2d');
  }
  if (measurer && style) {
    measurer.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return {
      w: Math.ceil(Math.max(...lines.map((l) => measurer!.measureText(l).width))),
      h: Math.ceil(px * 1.15 * lines.length),
    };
  }
  return {
    w: Math.ceil(Math.max(...lines.map((l) => l.length)) * px * 0.56),
    h: Math.ceil(px * 1.15 * lines.length),
  };
}

/* ------------------------------------------------------------------ */
/* Compare                                                             */
/* ------------------------------------------------------------------ */

/**
 * A table, and when its rows hold amounts, the other ways to see them
 * (docs/proposals/figure-foundation.md §4c): each amount on a scale, and
 * the pattern against the axis the lecture named. A toggle on the same
 * figure, never a figure of its own, so a lecture gets no more figures for it.
 */
function CompareLenses({ diagram, title, still, focus }: { diagram: CompareDiagram; title: string; still: boolean; focus?: DiagramFocus }) {
  const amounts = useMemo(() => amountRows(diagram), [diagram]);
  const pattern = useMemo(() => trends(diagram), [diagram]);
  const all = useMemo(() => together(diagram), [diagram]);
  const scalable = diagram.columns.length >= 3 ? amounts : [];
  // A long list in order (five things or more) opens all together, where it reads best; the table is one tap away.
  const [view, setView] = useState<'table' | 'scale' | 'trend' | 'together'>(all && !still && diagram.columns.length > 4 ? 'together' : 'table');
  const [row, setRow] = useState(0);
  const lens = focus?.lens;
  if (lens?.view === 'scale') {
    const a = amounts.find((x) => x.row === lens.row);
    if (a) return <ScaleView diagram={diagram} row={a} mark={lens.mark} yours={lens.yours} />;
  }
  if (lens?.view === 'trend') {
    const t = pattern.find((x) => x.y.row === lens.row);
    if (t) return <TrendView diagram={diagram} trend={t} showOdd={lens.showOdd} />;
  }
  if (still || scalable.length === 0) return <CompareView diagram={diagram} title={title} still={still} mark={focus?.mark} only={focus?.rows} />;

  const views: { id: typeof view; label: string }[] = [
    { id: 'table', label: 'Table' },
    { id: 'scale', label: 'On a scale' },
    ...(pattern.length ? [{ id: 'trend' as const, label: 'The pattern' }] : []),
    ...(all ? [{ id: 'together' as const, label: 'All together' }] : []),
  ];
  const choices = view === 'scale' ? scalable.map((a) => ({ key: a.row, label: a.label })) : view === 'trend' ? pattern.map((t) => ({ key: t.y.row, label: t.y.label })) : [];
  const picked = choices.find((c) => c.key === row)?.key ?? choices[0]?.key;
  const pick = 'tap-safe px-0.5 text-small';
  const on = 'text-accent underline decoration-accent decoration-2 underline-offset-4';
  return (
    <div className="w-full">
      <div role="radiogroup" aria-label="How to see the table" className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        {views.map((v) => (
          <button key={v.id} type="button" role="radio" aria-checked={view === v.id} onClick={() => setView(v.id)} className={`${pick} ${view === v.id ? on : 'text-text-2 hover:text-text'}`}>
            {v.label}
          </button>
        ))}
      </div>
      {choices.length > 1 && (
        <div role="radiogroup" aria-label="Which row" className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-micro">
          {choices.map((c) => (
            <button key={c.key} type="button" role="radio" aria-checked={picked === c.key} onClick={() => setRow(c.key)} className={`tap-safe px-0.5 ${picked === c.key ? 'font-semibold text-text' : 'text-text-3 hover:text-text'}`}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      {view === 'table' ? (
        <CompareView diagram={diagram} title={title} still={still} mark={focus?.mark} />
      ) : view === 'together' && all ? (
        <TogetherView diagram={diagram} along={all.along} rows={all.rows} axis={all.axis} />
      ) : view === 'scale' ? (
        <ScaleView diagram={diagram} row={scalable.find((a) => a.row === picked) ?? scalable[0]} />
      ) : (
        <TrendView diagram={diagram} trend={pattern.find((t) => t.y.row === picked) ?? pattern[0]} />
      )}
    </div>
  );
}

/**
 * Two to four things set against each other on the same rows. Pick one to
 * read it alone; the rows where they differ are the ones in full ink, and
 * the rows they share step back, since the difference is what is asked.
 */
function CompareView({ diagram, title, still, mark, only }: { diagram: CompareDiagram; title: string; still: boolean; mark?: { col: number; rows: number[] }; only?: number[] }) {
  const [focus, setFocus] = useState<number | null>(null);
  const n = diagram.columns.length;
  const differs = diagram.rows.map((r) => new Set(r.values.map((v) => v.trim().toLowerCase())).size > 1);
  const same = n === 2 ? 'the same in both' : 'the same in all';
  // A question that reads only some rows shows only those, in the table's own order.
  const shownRows = diagram.rows.map((row, r) => ({ row, r })).filter(({ r }) => !only?.length || only.includes(r));
  // Side by side when the columns fit a phone: three always, four only when every value shown is short.
  // More than four (a table in order, up to eight) are listed, never squeezed side by side.
  const grid = n <= 3 || (n === 4 && shownRows.every(({ row }) => row.values.every((v) => v.length <= 28)));
  const cols = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };
  const shown = focus == null ? null : focus;

  // The column names, once, at the top. Tapping one reads that column alone; tapping it again brings the others back.
  const head = (
    <div className={grid ? 'grid items-end gap-x-3 border-b border-border-strong pb-2' : 'flex flex-wrap gap-x-4 gap-y-1 border-b border-border-strong pb-2'} style={grid ? cols : undefined}>
      {diagram.columns.map((c, i) =>
        still ? (
          <span key={c.id} className={'font-display text-small font-semibold leading-snug ' + (mark?.col === i ? 'text-success underline decoration-2 underline-offset-4' : 'text-text')}>
            {c.label}
          </span>
        ) : (
          <button
            key={c.id}
            type="button"
            aria-pressed={focus === i}
            onClick={() => setFocus((f) => (f === i ? null : i))}
            className={
              'tap-safe py-1 text-left font-display text-small font-semibold leading-snug text-accent hover:text-accent-hover ' +
              (focus === i ? 'underline decoration-accent decoration-2 underline-offset-4' : focus != null ? 'opacity-60' : '')
            }
          >
            {c.label}
          </button>
        ),
      )}
    </div>
  );

  return (
    <div data-diagram className="w-full" role="group" aria-label={title}>
      {head}
      <dl className="divide-y divide-border">
        {shownRows.map(({ row, r }) => (
          <div key={r} className="py-2.5">
            <dt className={'mark ' + (mark?.rows.includes(r) ? 'text-text' : 'text-text-3')}>
              {mark?.rows.includes(r) && <span aria-hidden>→ </span>}
              {row.label}
              {!differs[r] && <span className="normal-case tracking-normal"> · {same}</span>}
            </dt>
            {shown != null ? (
              <dd className="mt-1 text-small text-text">{row.values[shown] || '—'}</dd>
            ) : !differs[r] ? (
              <dd className="mt-1 text-small text-text-2">{row.values[0] || '—'}</dd>
            ) : grid ? (
              <dd className="mt-1 grid gap-x-3 text-small leading-snug text-text" style={cols}>
                {diagram.columns.map((c, i) => (
                  <span key={c.id} className={mark?.col === i && mark.rows.includes(r) ? 'font-semibold text-success' : undefined}>{row.values[i] || '—'}</span>
                ))}
              </dd>
            ) : (
              <dd className="mt-1 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 text-small">
                {diagram.columns.map((c, i) => (
                  <Fragment key={c.id}>
                    <span className="max-w-[9rem] font-semibold text-text-2">{c.label}</span>
                    <span className={mark?.col === i && mark.rows.includes(r) ? 'font-semibold text-success' : 'text-text'}>{row.values[i] || '—'}</span>
                  </Fragment>
                ))}
              </dd>
            )}
            {/* A stressed row's reason, read with the table (docs/proposals/fill-tables.md); kept off a question's still figure, where it could answer it. */}
            {!still && row.why && <p className="mt-1.5 border-l-2 border-border pl-3 text-small leading-snug text-text-2">{row.why}</p>}
          </div>
        ))}
      </dl>
    </div>
  );
}
