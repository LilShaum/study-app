import { useMemo } from 'react';
import type { GraphicItem } from '@/schema/course';
import { prepareSvg } from '@/lib/lecture/prepareSvg';
import { purposeLabel } from '@/lib/lecture/figurePurpose';
import { DifficultyBadge } from './DifficultyBadge';
import { FRAME, type ItemFrame } from './frame';
import { RichText } from './RichText';
import { SourceNote } from './SourceNote';

/**
 * Where a figure is in the student's own material, when the app has no
 * drawing of its own. Most of a real lecture's figures (a labelled plate, a
 * photograph, a results plot) cannot be honestly redrawn, and a crude copy is
 * worth less than being sent to the real one (docs/proposals/narration.md).
 * Worded for any source: the place carries its own unit.
 */
export function FigureElsewhere({ where }: { where?: string }) {
  return (
    <p className="text-sm text-text-3">
      In your own notes{where ? <>: <span className="text-text-2">{where}</span></> : null}
    </p>
  );
}

export function GraphicCard({
  item,
  frame = 'card',
  notesOpen = false,
  sectionTitle,
}: {
  item: GraphicItem;
  frame?: ItemFrame;
  notesOpen?: boolean;
  /** The section the figure belongs to, so one met at a section's edge is not taken for the next one's. */
  sectionTitle?: string;
}) {
  // Sanitized + theme-adapted; see prepareSvg for why raw markup isn't used.
  const svg = useMemo(() => prepareSvg(item.svg), [item.svg]);
  const purpose = purposeLabel(item.purpose);

  return (
    <div className={FRAME[frame]}>
      {/* Wraps between fields, never inside one: squeezed onto one phone
          line, "Diagram" and "Easy" broke mid-word (2026-11-29). */}
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs font-semibold uppercase tracking-wide text-text-3">
        <span className="shrink-0 whitespace-nowrap">Diagram</span>
        {sectionTitle?.trim() && <span className="min-w-0 font-normal normal-case tracking-normal">· {sectionTitle.trim()}</span>}
        {purpose && <span className="shrink-0 whitespace-nowrap font-normal normal-case tracking-normal">· {purpose}</span>}
        <span className="shrink-0 whitespace-nowrap"><DifficultyBadge difficulty={item.difficulty} /></span>
      </div>
      <div className="font-display text-heading font-semibold text-text">{item.title}</div>

      {/* What to look for, then the figure: the teacher pointing at the
          screen. So it sits with the title, above the drawing. */}
      {item.why && (
        <p className="prose-set mt-2 text-body text-text">
          <RichText text={item.why} />
        </p>
      )}

      {svg ? (
        <div
          role="img"
          aria-label={item.alt_text || item.title}
          className="mt-3 flex items-center justify-center text-text [&_svg]:max-h-80 [&_svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="mt-3">
          <FigureElsewhere where={item.where} />
        </div>
      )}

      {item.caption && <div className="mt-2 text-sm text-text-2">{item.caption}</div>}
      <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={notesOpen} />
    </div>
  );
}
