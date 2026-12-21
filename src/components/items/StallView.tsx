import { RichText } from './RichText';
import { useEffect, useMemo, useState } from 'react';
import type { DiagramLink, DiagramPart, FlowDiagram } from '@/schema/diagram';
import { drawsAsRing } from '@/lib/lecture/diagram';
import { isRing, neverReached, stuckRun } from '@/lib/figures/stall';
import { Measured, type LinkStyle } from './DrawnDiagram';

/**
 * One step of a chain or ring never happens: where does it get stuck?
 * (lib/figures/stall). The steps keep their names and the arrows lose the
 * words for what moves each one on, so the student has to know which change
 * takes it from one step to the next. Then the run plays round to the block
 * and stops there, the causes come back on the arrows, and the step it is
 * stuck in is explained in the lecture's own words.
 */
type Look = 'pick' | 'picked' | 'quiet' | 'on' | 'stuck' | 'never' | 'missed';

const LOOK: Record<Look, string> = {
  // Blue while it can be tapped, as everything blue in the app can.
  pick: 'border-border-strong text-accent hover:text-accent-hover',
  // Filled, so a tired eye sees the pick at once, not just a darker line.
  picked: 'rounded-t-sm border-accent bg-accent-light text-text',
  quiet: 'border-border text-text-3',
  on: 'border-text-3 text-text',
  stuck: 'border-warning text-warning',
  never: 'border-border text-text-3 opacity-50',
  missed: 'border-dashed border-error text-error',
};

const STEP_MS = 380;

export function StallView({ diagram, title, link: linkId, onDone }: { diagram: FlowDiagram; title: string; link: string; onDone?: (right: boolean) => void }) {
  const link = diagram.links.find((l) => l.id === linkId);
  const byId = useMemo(() => new Map(diagram.parts.map((p) => [p.id, p])), [diagram.parts]);
  const order = useMemo(() => (link ? stuckRun(diagram, link) : []), [diagram, link]);
  const never = useMemo(() => new Set(link ? neverReached(diagram, link) : []), [diagram, link]);
  // Asked, the arrows carry no words: the causes are what is being tested.
  const bare = useMemo(() => diagram.links.map((l) => ({ ...l, label: undefined })), [diagram.links]);
  const [picked, setPicked] = useState<string | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const done = shown != null && shown >= order.length;

  useEffect(() => {
    if (shown == null || shown >= order.length) return;
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setShown(still ? order.length : shown + 1), still ? 0 : STEP_MS);
    return () => clearTimeout(t);
  }, [shown, order.length]);

  useEffect(() => {
    if (done && link) onDone?.(picked === link.from);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Marked once, when the run has reached the block.
  }, [done]);

  if (!link) return null;
  const lit = new Set(shown == null ? [] : order.slice(0, shown));
  const right = picked === link.from;

  const lookOf = (id: string): Look => {
    if (shown == null) return picked == null ? 'pick' : id === picked ? 'picked' : 'pick';
    if (done && id === link.from) return 'stuck';
    if (done && id === picked && !right) return 'missed';
    if (lit.has(id)) return 'on';
    return never.has(id) && done ? 'never' : 'quiet';
  };

  const linkLook = (l: DiagramLink): LinkStyle => {
    if (shown == null) return 'rest';
    if (l.id === link.id) return done ? 'broken' : 'faint';
    return lit.has(l.from) && lit.has(l.to) ? 'on' : 'faint';
  };

  const renderPart = (p: DiagramPart) => {
    const look = lookOf(p.id);
    const cls =
      'max-w-[11rem] border-b-2 px-1 pb-1 pt-0.5 text-center font-display text-small leading-snug ' +
      'transition-[color,border-color,opacity] duration-200 motion-reduce:transition-none ' +
      LOOK[look];
    if (shown != null) {
      return (
        <span key={p.id} data-part={p.id} className={cls}>
          <RichText text={p.label} />
        </span>
      );
    }
    return (
      <button key={p.id} type="button" data-part={p.id} aria-pressed={picked === p.id} onClick={() => setPicked(p.id)} className={cls + ' tap-safe'}>
        <RichText text={p.label} />
      </button>
    );
  };

  const name = (id: string) => byId.get(id)?.label ?? id;
  // In a sentence, a step without the number the slide counted it by, quoted
  // as the lecture writes it: put in lower case, Ras and Raf-1 lost their names.
  const said = (id: string) => `“${name(id).replace(/^\s*\d+[.):]?\s+/, '')}”`;
  const from = byId.get(link.from);
  const ring = isRing(diagram);
  const after = never.size > 1 ? ', or anything after it' : '';

  return (
    <div data-diagram className="w-full" role="group" aria-label={title}>
      <Measured
        parts={diagram.parts}
        links={shown == null ? bare : diagram.links}
        ring={drawsAsRing(diagram)}
        diagram={diagram}
        renderPart={renderPart}
        linkState={linkLook}
        version={`${shown == null ? 'ask' : 'run'}|${shown}|${picked}`}
      />

      {shown == null && (
        <>
          <p className="mt-4 text-small text-text-2">{picked ? `Your answer: ${said(picked)}. Run it to check.` : 'Tap the step it gets stuck at.'}</p>
          <div className="mt-3">
            <button type="button" className="press press-ink" disabled={!picked} onClick={() => setShown(0)}>
              {ring ? 'Run the cycle' : 'Run it'}
            </button>
          </div>
        </>
      )}

      {done && (
        <div aria-live="polite" className="mt-4">
          <p className="font-display text-body text-text">
            {right ? (
              <>
                <span className="text-success">Right:</span> it gets stuck at <RichText text={said(link.from)} />.
              </>
            ) : (
              <>
                It gets stuck at <RichText text={said(link.from)} />, <span className="text-error">not <RichText text={said(picked!)} /></span>.
              </>
            )}
          </p>
          <p className="mt-1 text-small text-text-2">
            “{link.label!.trim()}” is what moves it on, so it never reaches <RichText text={said(link.to)} />{after}.
          </p>
          {from?.note && (
            <div className="mt-4 border-l-2 border-warning pl-3">
              <p className="font-display text-small font-semibold text-text">Stuck at <RichText text={said(from.id)} /></p>
              <p className="mt-0.5 text-small text-text-2"><RichText text={from.note} /></p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
