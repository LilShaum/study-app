import { useEffect, useMemo, useState } from 'react';
import type { DiagramLink, DiagramPart, FlowDiagram } from '@/schema/diagram';
import { drawsAsRing } from '@/lib/lecture/diagram';
import { arrives, ends, routeOf, send, starts, targets } from '@/lib/figures/trace';
import { lower } from '@/lib/figures/amounts';
import { asDrawn, bareLabel } from '@/lib/figures/sides';
import { Measured, type LinkStyle } from './DrawnDiagram';

/**
 * Send something through a pathway and cut parts of it, to see where it
 * stops (lib/figures/trace). Exploring, the student
 * taps parts to cut them and sends every start at once; the signal spreads a
 * step at a time and stops where a cut stands. Asked, one cut is set, the
 * student says which starts still get through, then sends to see.
 * Nothing here was written for this figure: any pathway with two starts or
 * more gets it.
 */
type Look = 'rest' | 'on' | 'cut' | 'stopped' | 'off' | 'end' | 'lost';

const LOOK: Record<Look, string> = {
  // Blue while it can be tapped to cut, as everything blue in the app can.
  rest: 'border-border-strong text-accent hover:text-accent-hover',
  on: 'border-text text-text',
  end: 'border-success text-text',
  cut: 'border-dashed border-error text-error',
  stopped: 'border-solid border-error text-error',
  off: 'border-border text-text-3 opacity-50',
  // On the way a lost signal ran, up to the cut it met: the picture says what the line under it says.
  lost: 'border-error text-text',
};

const STEP_MS = 420;

export function TraceView({
  diagram: given,
  title,
  cut: fixed,
  onDone,
}: {
  diagram: FlowDiagram;
  title: string;
  /** Asked: the parts that are cut. Exploring when absent. */
  cut?: string[];
  onDone?: (right: boolean) => void;
}) {
  const asking = fixed != null;
  // A pathway that crosses the midline is cut on its two sides (lib/figures/sides).
  const diagram = useMemo(() => asDrawn(given), [given]);
  const ss = useMemo(() => starts(diagram), [diagram]);
  const es = useMemo(() => new Set(ends(diagram)), [diagram]);
  // What is said to get through: the starts, or the ends of a pathway with one start that branches.
  const aim = useMemo(() => targets(diagram), [diagram]);
  const ts = aim.ids;
  const byId = useMemo(() => new Map(diagram.parts.map((p) => [p.id, p])), [diagram.parts]);
  const [cuts, setCuts] = useState<Set<string>>(() => new Set(fixed ?? []));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState<number | null>(null);
  const sent = useMemo(() => (shown == null ? null : send(diagram, ss, cuts)), [diagram, ss, cuts, shown]);
  const done = sent != null && shown != null && shown >= sent.waves.length;

  // One step of the spread at a time; at once where motion is turned down.
  useEffect(() => {
    if (shown == null || !sent || shown >= sent.waves.length) return;
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setShown(still ? sent.waves.length : shown + 1), still ? 0 : STEP_MS);
    return () => clearTimeout(t);
  }, [shown, sent]);

  const lit = useMemo(() => new Set(sent && shown != null ? sent.waves.slice(0, shown).flat() : []), [sent, shown]);
  const through = useMemo(() => new Set(ts.filter((t) => arrives(diagram, t, cuts))), [diagram, ts, cuts]);

  useEffect(() => {
    if (!asking || !done) return;
    onDone?.(ts.every((t) => picked.has(t) === through.has(t)));
    // Marked once, when the signal has finished spreading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  // Once sent: where each lost start's signal ran before a cut stopped it, and where the others ran.
  const routes = useMemo(() => {
    if (!done || aim.by !== 'start') return null;
    const lost = ts.filter((t) => !through.has(t));
    const ran = (xs: string[]) => new Set(xs.flatMap((s) => [...send(diagram, s, cuts).reached]));
    return { lost: ran(lost), kept: ran(ts.filter((t) => through.has(t))) };
  }, [done, aim.by, ts, through, diagram, cuts]);

  const lookOf = (id: string): Look => {
    if (cuts.has(id)) return sent?.stoppedAt.has(id) && done ? 'stopped' : 'cut';
    if (shown == null) return asking ? 'on' : 'rest';
    if (routes?.lost.has(id) && !routes.kept.has(id)) return 'lost';
    // Unreached parts stay faint while the signal spreads, so each step is seen arriving.
    if (lit.has(id)) return es.has(id) ? 'end' : 'on';
    return 'off';
  };

  const linkLook = (l: DiagramLink): LinkStyle => {
    // Before sending, only the way into a cut is drawn broken: marking the
    // links out of it too drew every part it feeds in red, which is the
    // answer to "which are still reached?" (Respiration, 2026-12-17).
    if (cuts.has(l.id)) return 'broken';
    if (shown == null) return cuts.has(l.to) ? 'broken' : 'rest';
    if (routes?.lost.has(l.from) && !routes.kept.has(l.from) && (routes.lost.has(l.to) || cuts.has(l.to)) && !routes.kept.has(l.to)) return 'lost';
    if (lit.has(l.from) && lit.has(l.to)) return 'on';
    if (lit.has(l.from) && cuts.has(l.to)) return 'broken';
    return 'faint';
  };

  const tap = (id: string) => {
    if (asking) return;
    setShown(null);
    setCuts((c) => {
      const next = new Set(c);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderPart = (p: DiagramPart) => {
    const look = lookOf(p.id);
    const cls =
      'max-w-[11rem] border-b-2 px-1 pb-1 pt-0.5 text-center font-display text-small leading-snug ' +
      'transition-[color,border-color,opacity] duration-200 motion-reduce:transition-none ' +
      LOOK[look];
    if (asking) {
      return (
        <span key={p.id} data-part={p.id} className={cls} aria-label={p.side ? p.label : undefined}>
          {bareLabel(p)}
        </span>
      );
    }
    return (
      <button key={p.id} type="button" data-part={p.id} aria-pressed={cuts.has(p.id)} aria-label={p.side ? p.label : undefined} onClick={() => tap(p.id)} className={cls + ' tap-safe'}>
        {bareLabel(p)}
      </button>
    );
  };

  const linkById = new Map(diagram.links.map((l) => [l.id, l]));
  // A cut link is named by its label (the arcuate fasciculus), else by the parts it joins.
  const name = (id: string) => {
    const p = byId.get(id);
    if (p) return p.label;
    const l = linkById.get(id);
    if (!l) return id;
    return l.label ?? `Arrow from the ${lower(byId.get(l.from)?.label ?? l.from)} to the ${lower(byId.get(l.to)?.label ?? l.to)}`;
  };
  // Where a cut sits on a route: a part is itself, a link is reached at its start and left at its end.
  const fromOf = (c: string) => linkById.get(c)?.from ?? c;
  const toOf = (c: string) => linkById.get(c)?.to ?? c;
  // Why a signal from one side stops at a cut on the other: it crossed the midline first (lib/figures/sides).
  const crossedOn = (s: string, stop: string) => {
    const route = routeOf(diagram, s, fromOf(stop));
    // A cut link stops the signal before it reaches the link's far end: it is still where the link starts.
    const side = byId.get(linkById.has(stop) ? fromOf(stop) : stop)?.side;
    if (!route || !side || byId.get(s)?.side === side) return '';
    return `, having crossed to the ${side} side`;
  };
  const cutNames = [...cuts].map((id) => lower(name(id)));
  const named = diagram.what_ifs.find((w) => w.breaks.length === cuts.size && w.breaks.every((b) => cuts.has(b)));

  return (
    <div data-diagram className="w-full" role="group" aria-label={title}>
      {!asking && (
        <p className="mb-3 text-small text-text-2">{cuts.size ? `Cut: ${cutNames.join(', ')}.${done ? '' : ' Send it to see what still gets through.'}` : 'Tap a part or an arrow to cut it, then send.'}</p>
      )}
      <Measured parts={diagram.parts} links={diagram.links} ring={drawsAsRing(diagram)} diagram={diagram} renderPart={renderPart} linkState={linkLook} onLinkTap={asking ? undefined : (l) => tap(l.id)} linkName={(l) => name(l.id)} version={`${[...cuts].join()}|${shown}`} />

      {asking && shown == null && (
        <fieldset className="mt-5">
          <legend className="mark text-text-3">{aim.by === 'start' ? 'Still gets through' : 'Still reached'}</legend>
          <div className="mt-1 grid grid-cols-2 gap-x-4">
            {ts.map((s) => (
              <label key={s} className="tap-safe flex cursor-pointer items-center gap-2 border-b border-border py-2 font-display text-small text-text">
                <input
                  type="checkbox"
                  checked={picked.has(s)}
                  onChange={() =>
                    setPicked((p) => {
                      const next = new Set(p);
                      if (next.has(s)) next.delete(s);
                      else next.add(s);
                      return next;
                    })
                  }
                  className="accent-accent"
                />
                {name(s)}
              </label>
            ))}
          </div>
          <p className="mt-2 text-micro text-text-3">Pick none if nothing does.</p>
        </fieldset>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {shown == null ? (
          <button type="button" className="press press-ink" onClick={() => setShown(0)} disabled={!asking && cuts.size === 0 && ss.length === 0}>
            Send
          </button>
        ) : (
          !asking &&
          done && (
            <button
              type="button"
              className="press"
              onClick={() => {
                setShown(null);
                setCuts(new Set());
              }}
            >
              Clear the cuts
            </button>
          )
        )}
      </div>

      {done && (
        <div aria-live="polite" className="mt-4">
          {!asking && (
            // The upshot first, in one line: what a reader would write in the margin.
            <p className="mb-2 font-display text-body text-text">{lostLine(ts.filter((t) => !through.has(t)).map(name), ts.length, aim.by)}</p>
          )}
          <ul className="space-y-1.5">
            {ts.map((s) => {
              const ok = through.has(s);
              // Where it stopped: for a start, the cut its signal ran into; for an end, the cut on its way in.
              const stop = aim.by === 'start' ? [...cuts].find((c) => send(diagram, s, cuts).stoppedAt.has(c)) : [...cuts].find((c) => ss.some((f) => routeOf(diagram, f, fromOf(c))) && routeOf(diagram, toOf(c), s));
              const wrong = asking && picked.has(s) !== ok;
              return (
                <li key={s} className="text-small">
                  <span className="font-display font-semibold text-text">{name(s)}</span>
                  <span className={wrong ? 'text-error' : ok ? 'text-success' : 'text-text-2'}>
                    {aim.by === 'end'
                      ? ok
                        ? ' is still reached'
                        : stop
                          ? ` is cut off at the ${lower(name(stop))}`
                          : ' is not reached'
                      : ok
                        ? ' gets through'
                        : stop
                          ? ` stops at the ${lower(name(stop))}${crossedOn(s, stop)}`
                          : ' does not get through'}
                    {asking && (wrong ? (picked.has(s) ? ', not as you said' : ', though you said it would not') : ' ✓')}
                  </span>
                  {wrong && ok && aim.by === 'start' && cuts.size > 0 && ![...cuts].some((c) => send(diagram, s).reached.has(c)) && <span className="text-text-3">: its route never passes the cut</span>}
                </li>
              );
            })}
          </ul>
          {named && (
            <div className="mt-4 border-l-2 border-warning pl-3">
              <p className="font-display text-small font-semibold text-text">{named.name ?? named.ask}</p>
              <p className="mt-0.5 text-small text-text-2">{named.then}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** "Lost: touch, left leg and pain, right leg." in the figure's own words. */
function lostLine(lost: string[], of: number, by: 'start' | 'end'): string {
  if (!lost.length) return by === 'start' ? 'Nothing is lost: every start still gets through.' : 'Nothing is cut off: every end is still reached.';
  if (lost.length === of) return 'Everything is lost: nothing gets through.';
  const words = lost.map((w) => lower(w));
  return `Lost: ${words.join('; ')}.`;
}
