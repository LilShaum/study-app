import { useMemo, useState } from 'react';
import type { DiagramPart, FlowDiagram } from '@/schema/diagram';
import { markRebuild } from '@/lib/figures/modes';
import { shuffle } from '@/lib/ui/shuffle';
import { useDragPlace } from '@/lib/ui/useDragPlace';
import { drawsAsRing } from '@/lib/lecture/diagram';
import { Measured } from './DrawnDiagram';

/**
 * Rebuild a pathway (lib/figures/modes): some parts' names are lifted off
 * and set out below; the student puts each back where it belongs, with the
 * arrows, and what travels along them, as the clues. Drag a name onto its
 * place, or tap it, then its place (or the place, then the name); tap a
 * placed name to take it back.
 * Checked as a whole: right names settle in ink, a wrong one is struck
 * through above the right one, and below, one line each on what the right
 * one is, which the drawing around it already explains.
 */
export function RebuildView({ diagram, title, blanks, onDone }: { diagram: FlowDiagram; title: string; blanks: string[]; onDone: (right: boolean) => void }) {
  const byId = useMemo(() => new Map(diagram.parts.map((p) => [p.id, p])), [diagram.parts]);
  const [tray] = useState(() => shuffle(blanks));
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [held, setHeld] = useState<{ name?: string; slot?: string }>({});
  const [marks, setMarks] = useState<Record<string, boolean> | null>(null);
  const isBlank = useMemo(() => new Set(blanks), [blanks]);
  const used = new Set(Object.values(placed));
  const full = blanks.every((b) => placed[b]);

  const put = (slot: string, name: string) =>
    setPlaced((p) => {
      const next = { ...p };
      for (const k of Object.keys(next)) if (next[k] === name) delete next[k];
      next[slot] = name;
      return next;
    });

  const drag = useDragPlace((slot, name) => {
    if (!isBlank.has(slot) || marks) return;
    put(slot, name);
    setHeld({});
  }, !marks);

  const tapSlot = (slot: string) => {
    if (marks) return;
    if (held.name) {
      put(slot, held.name);
      setHeld({});
    } else if (placed[slot]) {
      setPlaced((p) => {
        const next = { ...p };
        delete next[slot];
        return next;
      });
    } else setHeld((h) => (h.slot === slot ? {} : { slot }));
  };
  const tapName = (name: string) => {
    if (marks) return;
    if (held.slot) {
      put(held.slot, name);
      setHeld({});
    } else setHeld((h) => (h.name === name ? {} : { name }));
  };

  const check = () => {
    const m = markRebuild(diagram, blanks, placed);
    setMarks(m);
    setHeld({});
    onDone(blanks.every((b) => m[b]));
  };

  const renderPart = (p: DiagramPart) => {
    const base = 'max-w-[9rem] border-b-2 px-1 pb-1 pt-0.5 text-center font-display text-small leading-snug';
    if (!isBlank.has(p.id)) {
      return (
        <span key={p.id} data-part={p.id} className={base + ' border-border-strong text-text'}>
          {p.label}
        </span>
      );
    }
    const name = placed[p.id] ? byId.get(placed[p.id])?.label : undefined;
    if (marks) {
      const ok = marks[p.id];
      return (
        <span key={p.id} data-part={p.id} className={base + (ok ? ' border-text text-text' : ' border-dashed border-error text-text')}>
          {!ok && name && <span className="block text-micro text-text-3 line-through">{name}</span>}
          {ok ? '✓ ' : ''}
          {p.label}
        </span>
      );
    }
    const waiting = held.slot === p.id;
    const lit = waiting || drag.over === p.id;
    return (
      <button
        key={p.id}
        type="button"
        data-part={p.id}
        data-drop={p.id}
        onClick={() => tapSlot(p.id)}
        {...(placed[p.id] ? drag.source(placed[p.id], name ?? '') : {})}
        aria-label={name ? `${name}, placed. Tap to take it back` : 'Empty place'}
        className={
          base +
          ' tap-safe min-w-[5.5rem] ' +
          (name ? 'touch-none border-accent text-accent' : 'border-dashed text-text-3 ' + (lit || held.name || drag.dragging ? 'border-accent' : 'border-border-strong')) +
          (lit ? ' bg-accent-light' : '')
        }
      >
        {name ?? (waiting ? 'which?' : '?')}
      </button>
    );
  };

  const wrong = marks ? blanks.filter((b) => !marks[b]) : [];

  return (
    <div data-diagram className="w-full" role="group" aria-label={`${title}, to rebuild`}>
      <Measured
        parts={diagram.parts}
        links={diagram.links}
        ring={drawsAsRing(diagram)}
        diagram={diagram}
        renderPart={renderPart}
        linkState={() => 'rest'}
        version={JSON.stringify([placed, held, marks, drag.over])}
      />

      {!marks && (
        <div className="mt-5 border-t border-border pt-3">
          <p className="mark text-text-3">{full ? 'All placed' : held.slot ? 'Which name goes there?' : held.name ? 'Now tap its place' : 'Drag each name to its place, or tap it, then the place'}</p>
          <ul className={full ? 'hidden' : 'mt-1 flex flex-wrap gap-x-4'}>
            {tray
              .filter((id) => !used.has(id))
              .map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={held.name === id}
                    onClick={() => tapName(id)}
                    {...drag.source(id, byId.get(id)?.label ?? '')}
                    className={
                      (drag.dragging === id ? 'opacity-30 ' : '') +
                      'tap-safe touch-none py-1.5 text-left font-display text-body text-accent hover:text-accent-hover ' +
                      (held.name === id ? 'underline decoration-accent decoration-2 underline-offset-4' : '')
                    }
                  >
                    {byId.get(id)?.label}
                  </button>
                </li>
              ))}
          </ul>
          <button type="button" className="press press-ink mt-3" disabled={!full} onClick={check}>
            Check
          </button>
        </div>
      )}

      {marks && (
        <div aria-live="polite" className="mt-4">
          {wrong.length === 0 ? (
            <p className="font-semibold text-text">Every name in its place.</p>
          ) : (
            <>
              <p className="font-semibold text-text">
                {blanks.length - wrong.length} of {blanks.length} in place.
              </p>
              <ul className="mt-2 space-y-2">
                {wrong.map((id) => (
                  <li key={id} className="border-l-2 border-error pl-3 text-small">
                    <span className="text-text-2">{placed[id] ? `You put ${byId.get(placed[id])?.label} here; it is ` : 'It is '}</span>
                    <span className="font-display font-semibold text-text">{byId.get(id)?.label}</span>
                    {byId.get(id)?.note ? <span className="text-text-2">: {byId.get(id)?.note}</span> : '.'}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {drag.ghost}
    </div>
  );
}
