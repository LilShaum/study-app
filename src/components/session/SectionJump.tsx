import { useMemo } from 'react';
import type { SessionItem, StudyMode } from '@/lib/sessions/buildSessionItems';
import { sessionSections } from '@/lib/sessions/sessionSections';

/**
 * Modes whose item list is still grouped by section.
 *
 * Mixed and Review Missed shuffle, and Weakest First reorders by accuracy, so
 * in those a section's items are scattered through the list and "jump to
 * section 5" would land you somewhere with no section-shaped run after it.
 * The control simply doesn't appear there.
 */
const GROUPED_MODES: StudyMode[] = ['learn', 'quiz', 'flashcards', 'definitions', 'problems', 'browse'];

/** Whether each section's cards sit together, each card counted where it first comes. */
function inSections(items: SessionItem[]): boolean {
  const seen = new Set<string>();
  const runs = sessionSections(items.filter((i) => !seen.has(i.id) && seen.add(i.id)));
  return new Set(runs.map((r) => r.id)).size === runs.length;
}

interface SectionJumpProps {
  items: SessionItem[];
  mode: StudyMode;
  activeSectionId: string | null;
  onJump: (sectionId: string) => void;
}

/**
 * Where you are in a long session, and a way to move.
 *
 * A 151-card Learn run covers eleven sections; without this the only way to
 * reach the fifth was to press → a hundred times or leave the session
 * entirely. The session store has had `jumpToSection` since the rebuild —
 * nothing had ever called it.
 *
 * A native <select> rather than a custom popover: it is one element, it is
 * keyboard-accessible for free, and on a phone it opens the OS picker, which
 * is a better list of eleven things than anything worth hand-rolling.
 */
export function SectionJump({ items, mode, activeSectionId, onJump }: SectionJumpProps) {
  const sections = useMemo(() => sessionSections(items), [items]);

  if (!GROUPED_MODES.includes(mode) || sections.length < 2) return null;
  // The deck a Practice choice built weakest first or mixed meets a section more than once.
  // A card sent to the back is a copy at the end, so only each card's first place counts.
  if (mode === 'flashcards' && !inSections(items)) return null;

  return (
    // No "Section 3 of 11" beside it: the select names the section, the
    // session already carries a progress bar and a count, and a third
    // statement of position is not a fourth piece of information.
    <div className="mb-4 flex items-center gap-2 text-xs text-text-3">
      <label className="min-w-0 flex-1">
        <span className="sr-only">Jump to section</span>
        <select
          value={activeSectionId ?? ''}
          onChange={(e) => onJump(e.target.value)}
          className="field tap-safe w-full truncate text-xs text-text-2"
        >
          {/* Keyed by place, not id: the runs can repeat a section, and a
              repeated key left the last sitting's sections in the list
              (a BIOL sitting listed STAT sections after a mixed STAT quiz). */}
          {sections.map((s, i) => (
            <option key={`${i}:${s.id}`} value={s.id}>
              {s.title} ({s.count})
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
