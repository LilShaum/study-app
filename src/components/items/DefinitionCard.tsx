/**
 * Shows a definition card to read, with its source note and related terms.
 * Used in Learn and Browse; the typed recall of the term is a separate card (RecallCard).
 */
import type { DefinitionItem } from '@/schema/course';
import { useKeyboardShortcuts } from '@/lib/ui/useKeyboardShortcuts';
import { DifficultyBadge } from './DifficultyBadge';
import { FRAME, type ItemFrame } from './frame';
import { SourceNote } from './SourceNote';
import { RelatedTerms } from './RelatedTerms';
import { useGlossary } from '@/lib/lecture/useGlossary';
import { RichText } from './RichText';

interface DefinitionCardProps {
  item: DefinitionItem;
  /** Only true for the single card in a study session, never in Browse. */
  keyboardEnabled?: boolean;
  onNext?: () => void;
  frame?: ItemFrame;
  /** Learn: show the passage from the notes open, not folded. */
  notesOpen?: boolean;
  /** The lecture it is in, to open its related terms' meanings. */
  courseId?: string;
}

/**
 * A definition, to be read. There used to be a reveal mode — term first,
 * meaning on Enter — for the Definitions study mode; that mode now asks for
 * the term instead (RecallCard), which is the retrieval the reveal only
 * gestured at.
 */
export function DefinitionCard({ item, keyboardEnabled = false, onNext, frame = 'card', notesOpen = false, courseId }: DefinitionCardProps) {
  const glossary = useGlossary(courseId);
  useKeyboardShortcuts((e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    onNext?.();
  }, keyboardEnabled);

  return (
    <div className={FRAME[frame]}>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-3">
        Definition
        <DifficultyBadge difficulty={item.difficulty} />
      </div>
      {/* An entry, not a form: the headword runs into its definition, the way
          a dictionary sets one. */}
      <div>
        <p className="prose-set text-body text-text">
          <span className="mr-1.5 text-small font-semibold uppercase tracking-wider text-text">{item.term}.</span>
          <RichText text={item.definition} />
        </p>
        {item.example_sentence && (
          <div className="mt-2 text-sm italic text-text-2">&ldquo;<RichText text={item.example_sentence} />&rdquo;</div>
        )}
        <RelatedTerms names={item.related_terms} glossary={glossary} self={item} />
        {item.also_known_as && item.also_known_as.length > 0 && (
          <div className="mt-2 text-xs text-text-3">Also known as: {item.also_known_as.join(', ')}</div>
        )}
        {/* With an example sentence, the passage folds.
            A reading card with both told one idea three times over — the
            definition, the same thing again in italics, then the passage it
            came from — and it is the first card of the day
            (docs/proposals/design-audit.md §3B). The example sentence is the
            definition in use, which is the nearer of the two to the reading,
            so the passage waits behind its line. It still opens by itself
            after an answer, where restudying the source is what the evidence
            supports (Karpicke & Roediger 2010), and on a card with no example
            sentence nothing changes. */}
        <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={notesOpen && !item.example_sentence} />
      </div>
    </div>
  );
}
