import { useId, useState } from 'react';
import type { PartStanding, Standing } from '@/lib/sessions/adaptivePick';
import { PartList, PartRule } from './AdaptiveParts';

/** More parts than this and a phone's segments are too thin to read: one rule for all of them. */
const MOST_SEGMENTS = 14;

/**
 * The adaptive quiz's line above the card: how the cards the student chose
 * stand, after every answer. Not asked yet, to revisit (missed, unsure, or
 * fading since), known. It is cut at each lecture or section, so the part
 * the quiz keeps coming back to is the one seen filling, and a tap names
 * them, weakest first, each with a way to turn it up or down. The card's own part is not marked: which one a
 * question is from can be half its answer.
 */
export function AdaptiveBar({ cover, parts, onStop }: { cover: Record<Standing, number> | null; parts: readonly PartStanding[]; onStop: () => void }) {
  const [open, setOpen] = useState(false);
  const list = useId();
  if (!cover) return null;
  const total = cover.new + cover.shaky + cover.solid;
  if (!total) return null;
  const several = parts.length > 1;
  const cut = several && parts.length <= MOST_SEGMENTS;
  const rule = cut ? (
    <span className="flex w-full gap-1">
      {parts.map((p) => (
        <span key={`${p.courseId ?? ''}|${p.sectionId ?? ''}`} className="flex min-w-1.5" style={{ flexGrow: p.new + p.shaky + p.solid, flexBasis: 0 }}>
          <PartRule part={p} className="w-full" />
        </span>
      ))}
    </span>
  ) : (
    <PartRule part={cover} className="w-full" />
  );
  const counts = (
    <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 text-xs tabular-nums text-text-3">
      <span>
        <span className="text-text">{cover.solid}</span> known
      </span>
      <span>
        <span className="text-accent">{cover.shaky}</span> to revisit
      </span>
      <span>{cover.new} new</span>
    </span>
  );
  return (
    <div className="mb-4 border-b border-border pb-2" data-adaptive-bar>
      {rule}
      <div className="mt-1.5 flex items-baseline gap-4">
        {counts}
        {several && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={list}
            onClick={() => setOpen((o) => !o)}
            className="tap-safe shrink-0 text-xs text-accent underline-offset-4 hover:underline"
          >
            {parts[0].sectionId == null ? 'Lectures' : 'Sections'} {open ? '▾' : '▸'}
          </button>
        )}
        {/* It never runs out: stopping is the way to its end, which says what moved. */}
        <button
          type="button"
          onClick={onStop}
          className="tap-safe shrink-0 text-xs text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text"
        >
          Stop here
        </button>
      </div>
      {several && open && (
        <div id={list} className="mt-3 pb-1">
          <PartList parts={parts} tunable />
          <p className="mt-2 text-xs text-text-3">Weakest first. − and + set how often each comes up, from the next question.</p>
        </div>
      )}
    </div>
  );
}
