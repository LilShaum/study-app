import { RichText } from './RichText';
import { useEffect, useMemo, useState } from 'react';
import type { DiagramLink, DiagramPart, FlowDiagram } from '@/schema/diagram';
import { drawsAsRing } from '@/lib/lecture/diagram';
import { heldBack, push, signOf, type Pushed, type Route, type Sign, type Way } from '@/lib/figures/signs';
import { lower } from '@/lib/figures/amounts';
import { loopAt, playLoop } from '@/lib/figures/loop';
import { Measured, type LinkStyle } from './DrawnDiagram';
import { LoopTrace } from './LoopTrace';

/**
 * Push one part of a regulation figure up or down and watch the change
 * spread along its links (lib/figures/signs, figure-foundation §17). Every
 * part it reaches shows which way it goes; a link that turns the change
 * over is drawn in the warning colour, and the words say where it turned.
 * A loop's answer is what the change does when it comes back round.
 *
 * Exploring, the student taps a part and pushes it. Asked, the push is set:
 * the student says which way each asked part goes, then sees it spread.
 * Nothing here was written for one figure: any figure whose links carry
 * signs, with at least one that lowers, gets it.
 *
 * A push on a loop also plays out over time (lib/figures/loop): the part's
 * line leaves where it was and comes back, or runs away. Cutting one of the
 * loop's arrows plays it again with the loop unable to answer, so the change
 * stays: what the loop was doing is seen by its absence.
 */

type Look = 'rest' | 'can' | 'pushed' | 'moved' | 'both' | 'unsaid' | 'off';

const LOOK: Record<Look, string> = {
  rest: 'border-border text-text',
  // Blue while it can be tapped to push, as everything blue in the app can.
  can: 'border-border-strong text-accent hover:text-accent-hover',
  pushed: 'border-accent text-text',
  moved: 'border-text text-text',
  both: 'border-warning text-text',
  unsaid: 'border-border text-text-3',
  off: 'border-border text-text-3 opacity-50',
};

// Each step starts before the last has finished settling, so the change runs on rather than ticks.
const STEP_MS = 320;

const glyph = (w: Way | undefined) => (w === 1 ? '↑' : w === -1 ? '↓' : w === 'both' ? '↕' : w === 'unsaid' ? '?' : '');

export function PushView({
  diagram,
  title,
  push: fixed,
  ask = [],
  whatIf,
  onDone,
}: {
  diagram: FlowDiagram;
  title: string;
  /** Asked: the part pushed and which way. Exploring when absent. */
  push?: { from: string; dir: Sign };
  /** Asked: the parts whose way the student says; the pushed part means "once it comes back round". */
  ask?: string[];
  /** Asked: the lecture's own what-if this push is, shown once it has spread. */
  whatIf?: number;
  onDone?: (right: boolean) => void;
}) {
  const asking = fixed != null;
  const byId = useMemo(() => new Map(diagram.parts.map((p) => [p.id, p])), [diagram.parts]);
  const name = (id: string) => byId.get(id)?.label ?? id;
  const pushes = useMemo(() => new Set(diagram.links.filter((l) => signOf(l) !== 0).map((l) => l.from)), [diagram.links]);

  const [chosen, setChosen] = useState<string | null>(fixed?.from ?? null);
  const [run, setRun] = useState<{ from: string; dir: Sign } | null>(null);
  const [shown, setShown] = useState(0);
  const [said, setSaid] = useState<Record<string, Sign>>({});
  // One of the loop's arrows, cut, so the push spreads without it.
  const [cut, setCut] = useState<string | null>(null);

  const loop = useMemo(() => (run && !asking ? loopAt(diagram, run.from) : null), [asking, diagram, run]);
  const pushed: Pushed | null = useMemo(
    () => (run ? push(cut ? { ...diagram, links: diagram.links.filter((l) => l.id !== cut) } : diagram, run.from, run.dir) : null),
    [cut, diagram, run],
  );
  // The spread, then one more step when a loop brings the change back to where it started.
  const stages = pushed ? pushed.waves.length + (pushed.back ? 1 : 0) : 0;
  const done = pushed != null && shown >= stages;

  useEffect(() => {
    if (!pushed || shown >= stages) return;
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setShown(still ? stages : shown + 1), still ? 0 : STEP_MS);
    return () => clearTimeout(t);
  }, [pushed, shown, stages]);

  const lit = useMemo(() => new Set(pushed ? pushed.waves.slice(0, shown).flat() : []), [pushed, shown]);
  const backShown = !!pushed?.back && shown > pushed.waves.length;

  const truth = (id: string): Way | undefined => (id === run?.from ? pushed?.back?.way : pushed?.way.get(id));
  const right = (id: string) => said[id] === truth(id);

  useEffect(() => {
    if (!asking || !done) return;
    onDone?.(ask.every(right));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Marked once, when the change has finished spreading.
  }, [done]);

  const start = (from: string, dir: Sign) => {
    setRun({ from, dir });
    setShown(0);
  };
  const cutLink = (id: string | null) => {
    setCut(id);
    setShown(0);
  };
  const arrowName = (l: DiagramLink) => `the arrow from ${lower(name(l.from))} to ${lower(name(l.to))}`;

  const lookOf = (id: string): Look => {
    if (!pushed) return asking ? (id === fixed?.from ? 'pushed' : 'rest') : id === chosen ? 'pushed' : pushes.has(id) ? 'can' : 'rest';
    if (id === pushed.from) return 'pushed';
    if (!lit.has(id)) return 'off';
    const w = pushed.way.get(id);
    return w === 'both' ? 'both' : w === 'unsaid' ? 'unsaid' : 'moved';
  };

  const linkLook = (l: DiagramLink): LinkStyle => {
    if (l.id === cut) return 'broken';
    if (!pushed) return 'rest';
    // Once the push has played out, the loop's own arrows can be cut.
    if (done && !cut && loop?.links.includes(l.id)) return 'can';
    const on = lit.has(l.from) && (lit.has(l.to) || (l.to === pushed.from && backShown));
    if (!on) return 'faint';
    // A link that turns the change over is the one worth seeing.
    return signOf(l) < 0 ? 'affected' : 'on';
  };

  const renderPart = (p: DiagramPart) => {
    const look = lookOf(p.id);
    const w = !pushed ? (asking && p.id === fixed?.from ? fixed.dir : undefined) : p.id === pushed.from ? pushed.dir : lit.has(p.id) ? pushed.way.get(p.id) : undefined;
    const back = p.id === pushed?.from && backShown ? pushed.back?.way : undefined;
    const cls =
      'max-w-[11rem] border-b-2 px-1 pb-1 pt-0.5 text-center font-display text-small leading-snug ' +
      'transition-[color,border-color,opacity] duration-300 motion-reduce:transition-none ' +
      LOOK[look];
    const mark = (
      <span aria-hidden className={'ml-1 inline-block font-sans font-semibold transition-[opacity,transform] duration-300 motion-reduce:transition-none ' + (w ? 'scale-100 opacity-100' : 'scale-75 opacity-0')}>
        {glyph(w)}
        {back ? glyph(back) : ''}
      </span>
    );
    const sr = w ? <span className="sr-only">{`, ${p.id === pushed?.from || !pushed ? wayWords(w) : verb(diagram, p.id, w)}${back ? `, then ${wayWords(back)}` : ''}`}</span> : null;
    if (asking || !pushes.has(p.id)) {
      return (
        <span key={p.id} data-part={p.id} className={cls}>
          <RichText text={p.label} />
          {mark}
          {sr}
        </span>
      );
    }
    return (
      <button
        key={p.id}
        type="button"
        data-part={p.id}
        aria-pressed={chosen === p.id}
        onClick={() => {
          setChosen(p.id);
          setRun(null);
          setCut(null);
        }}
        className={cls + ' tap-safe'}
      >
        <RichText text={p.label} />
        {mark}
        {sr}
      </button>
    );
  };

  const cutOne = cut ? diagram.links.find((l) => l.id === cut) : undefined;
  const upshot = !pushed || !done ? null : cutOne && run && loop ? cutLine(arrowName(cutOne), lower(name(run.from)), run.dir, loop.corrects) : upshotLine(diagram, pushed, name);
  const canCut = !!loop;
  // In the order the change reaches them, so a loop reads as the story it is.
  const listed = asking ? ask : pushed ? pushed.waves.flat().filter((id) => id !== pushed.from && pushed.way.has(id)).concat(pushed.back ? [pushed.from] : []) : [];
  const turnedAt = (id: string | undefined) => {
    if (!id || !pushed) return null;
    const r = id === pushed.from ? pushed.back?.route : pushed.route.get(id);
    return r ? turned(r, name) : null;
  };
  const flips = pushed && !(done && loop && !cut) ? diagram.links.some((l) => signOf(l) < 0 && lit.has(l.from) && (lit.has(l.to) || l.to === pushed.from)) : false;
  const lesson = whatIf != null ? diagram.what_ifs[whatIf] : undefined;

  return (
    <div data-diagram className="w-full" role="group" aria-label={title}>
      {!asking && (
        <p className="mb-3 text-small text-text-2">
          {chosen ? `Push ${lower(name(chosen))} up or down, and watch where the change goes.` : 'Tap a part in blue to push it.'}
        </p>
      )}
      <Measured
        parts={diagram.parts}
        links={diagram.links}
        ring={drawsAsRing(diagram)}
        diagram={diagram}
        renderPart={renderPart}
        linkState={linkLook}
        version={`${run?.from}|${run?.dir}|${shown}|${cut}`}
        onLinkTap={canCut ? (l) => cutLink(cut === l.id ? null : l.id) : undefined}
        linkTappable={(l) => !!loop?.links.includes(l.id)}
        linkName={arrowName}
      />
      {loop && done && !cut && <p className="mt-3 text-small text-text-2">Tap a blue arrow to cut the loop, and see what it was doing.</p>}
      {flips && (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-micro text-text-3" aria-hidden>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 border-t-2 border-warning" /> turns the change over
          </span>
        </p>
      )}

      {asking && !pushed && (
        <div className="mt-5">
          {ask.map((id) => {
            const loop = id === fixed!.from;
            const opts: [Sign, string][] = loop
              ? [
                  [(-fixed!.dir) as Sign, 'Pushed back'],
                  [fixed!.dir, 'Pushed further'],
                ]
              : [
                  [1, heldBack(diagram, id) ? 'Held back less' : 'Rises'],
                  [-1, heldBack(diagram, id) ? 'Held back more' : 'Falls'],
                ];
            return (
              <div key={id} role="radiogroup" aria-label={loop ? `${name(id)}, once the change comes back round` : name(id)} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border py-2">
                <span className="font-display text-small text-text">
                  {name(id)}
                  {loop && <span className="text-text-3">, once the change comes back round</span>}
                </span>
                <span className="flex gap-1.5">
                  {opts.map(([w, label]) => (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={said[id] === w}
                      onClick={() => setSaid((s) => ({ ...s, [id]: w }))}
                      className={'tap-safe rounded-full border px-3 py-1 text-small transition-colors duration-150 ' + (said[id] === w ? 'border-text bg-text text-bg' : 'border-border-strong text-text-2 hover:text-text')}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {asking ? (
          !pushed && (
            <button type="button" className="press press-ink" disabled={!ask.every((id) => said[id] != null)} onClick={() => start(fixed!.from, fixed!.dir)}>
              See it spread
            </button>
          )
        ) : (
          chosen &&
          !run && (
            <>
              <button type="button" className="press press-ink" onClick={() => start(chosen, 1)}>
                ↑ Push it up
              </button>
              <button type="button" className="press press-ink" onClick={() => start(chosen, -1)}>
                ↓ Push it down
              </button>
            </>
          )
        )}
        {!asking && run && done && (
          <button type="button" className="press" onClick={() => start(run.from, (-run.dir) as Sign)}>
            {run.dir > 0 ? '↓ Push it down instead' : '↑ Push it up instead'}
          </button>
        )}
        {cut && done && (
          <button type="button" className="press" onClick={() => cutLink(null)}>
            Mend the loop
          </button>
        )}
      </div>

      {pushed && done && (
        <div aria-live="polite" className="mt-4">
          {upshot && <p className="mb-2 font-display text-body text-text">{upshot}</p>}
          {loop && run && <LoopTrace part={name(run.from)} line={playLoop(loop, run.dir, !!cut)} whole={playLoop(loop, run.dir)} cut={!!cut} />}
          <ul className="space-y-2">
            {listed.map((id, i) => {
              const loop = id === pushed.from;
              const w = truth(id);
              const route = loop ? pushed.back?.route : pushed.route.get(id);
              const wrong = asking && !right(id);
              return (
                <li key={id} className="text-small">
                  <span className="font-display font-semibold text-text">{loop ? `Back at ${lower(name(id))}` : name(id)}</span>
                  <span className={wrong ? 'text-error' : asking ? 'text-success' : 'text-text-2'}>
                    {loop ? `: ${w === -pushed.dir ? 'pushed back' : w === pushed.dir ? 'pushed further' : wayWords(w)}` : ` ${verb(diagram, id, w)}`}
                    {asking && (wrong ? ', not as you said' : ' ✓')}
                  </span>
                  {/* Said once where several parts in a row turned over at the same place. */}
                  {route && turned(route, name) && turned(route, name) !== turnedAt(listed[i - 1]) && <span className="block text-text-3">{turned(route, name)}</span>}
                  {!loop && (w === 1 || w === -1) && (pushed.routes.get(id) ?? 0) > 1 && (
                    <span className="block text-text-3">{(pushed.routes.get(id) ?? 0) === 2 ? 'It is reached two ways, and both move it the same way.' : `It is reached ${pushed.routes.get(id)} ways, and all move it the same way.`}</span>
                  )}
                  {w === 'both' && <span className="block text-text-3">One route raises it and another lowers it; the slides do not say which wins.</span>}
                  {w === 'unsaid' && <span className="block text-text-3">An arrow on the way in does not say which way it moves it.</span>}
                </li>
              );
            })}
          </ul>
          {lesson && (
            <div className="mt-4 border-l-2 border-warning pl-3">
              <p className="font-display text-small font-semibold text-text">{lesson.name ?? lesson.ask}</p>
              <p className="mt-0.5 text-small text-text-2">{lesson.then}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const wayWords = (w: Way | undefined) => (w === 1 ? 'rises' : w === -1 ? 'falls' : w === 'both' ? 'is pulled both ways' : 'is not said');

function verb(d: FlowDiagram, id: string, w: Way | undefined): string {
  if (heldBack(d, id) && (w === 1 || w === -1)) return w === 1 ? 'is held back less' : 'is held back more';
  return wayWords(w);
}

/** A link's label reads as what it does ("inhibits"), not as a name for it ("negative feedback"). */
const saysAction = (label: string | undefined): label is string => !!label && /^[a-z]+s\b/i.test(label) && !/^(negative|positive)\b/i.test(label);

/** Where a route turned the change over, in the links' own words: two turns cancel, which is the point of a double block. */
function turned(route: Route, name: (id: string) => string): string | null {
  const at = route.filter((s) => s.sign < 0).map((s) => `${lower(name(s.link.from))} ${saysAction(s.link.label) ? s.link.label : s.link.kind === 'blocks' ? 'holds back' : 'lowers'} ${lower(name(s.link.to))}`);
  if (!at.length) return null;
  if (at.length === 1) return `Turned over where ${at[0]}.`;
  if (at.length === 2) return `Turned over twice, so the two cancel: where ${at[0]}, and where ${at[1]}.`;
  return `Turned over ${at.length} times: where ${at.join('; where ')}.`;
}

/** What cutting the loop showed: the change stays, so the loop was what moved it. */
function cutLine(arrow: string, part: string, dir: Sign, corrects: boolean): string {
  const where = dir > 0 ? 'up' : 'down';
  return corrects
    ? `With ${arrow} cut, nothing brings ${part} back: it stays ${where}. So the loop was what pulled it back.`
    : `With ${arrow} cut, ${part} stops ${dir > 0 ? 'climbing' : 'falling'}: it stays where the push left it. So the loop was what kept it going.`;
}

/** The margin note: what a loop does to a change, or where the figure's ends finish. */
function upshotLine(d: FlowDiagram, p: Pushed, name: (id: string) => string): string | null {
  const start = lower(name(p.from));
  if (p.back) {
    if (p.back.way === -p.dir) return `The change comes back round and pushes ${start} back ${p.dir > 0 ? 'down' : 'up'}: a loop that corrects itself, negative feedback.`;
    if (p.back.way === p.dir) return `The change comes back round and pushes ${start} further ${p.dir > 0 ? 'up' : 'down'}: a loop that runs away, positive feedback.`;
    return 'The change comes back round, but the slides do not say which way it pushes.';
  }
  const ends = d.parts.map((x) => x.id).filter((id) => !d.links.some((l) => l.from === id) && (p.way.get(id) === 1 || p.way.get(id) === -1));
  if (!ends.length) return null;
  const said = ends.map((id) => `${lower(name(id))} ${verb(d, id, p.way.get(id))}`);
  return `${p.dir > 0 ? 'Raising' : 'Lowering'} ${start}: ${said.join(', ')}.`;
}
