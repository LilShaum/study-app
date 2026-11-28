/**
 * Picks the right card for an item by its type.
 */
import type { AnyItem } from '@/lib/sessions/buildSessionItems';
import type { Grade } from '@/lib/scheduling/memory';
import { McqCard } from './McqCard';
import { MultiCard } from './MultiCard';
import { FlashcardCard, type ComesBack } from './FlashcardCard';
import type { CardStage } from '@/lib/ui/useReportStage';
import { DefinitionCard } from './DefinitionCard';
import { ExampleCard } from './ExampleCard';
import { ExplainCard } from './ExplainCard';
import { GraphicCard } from './GraphicCard';
import { ProblemCard } from './ProblemCard';
import { RecallCard } from './RecallCard';
import { PreviewCard } from './PreviewCard';
import { SlidesCard } from './SlidesCard';
import type { ItemFrame } from './frame';

interface ItemRendererProps {
  /** A file item, or one the app derives from it for a session (see RecallItem). */
  item: AnyItem;
  onAnswered?: (correct: boolean, picked?: number, sure?: boolean) => void;
  onNext?: () => void;
  /** Right; `grade` 'hard' when a flip card was called Hard. */
  onGot?: (grade?: Grade) => void;
  onMissed?: () => void;
  /** A flip card: when it comes back after each grade. */
  comesBack?: ComesBack;
  /** A question: the explanation it rests on (lib/sessions/learnSteps explanationFor). */
  idea?: { title: string; text: string } | null;
  /** The student overruling a typed answer's verdict. */
  onOverride?: (correct: boolean) => void;
  /** A typed answer named a different term; its definition's id. */
  onConfused?: (otherDefinitionId: string) => void;
  /** "I wasn't sure", after a multiple-choice or select-all answer. */
  onUnsure?: () => void;
  /** True only for the one card in a study session — Browse renders many at once. */
  keyboardEnabled?: boolean;
  /** 'sheet' in a session, where the page is the item's boundary. See frame.ts. */
  frame?: ItemFrame;
  /** Learn: reading cards show the passage from the notes open, and so does every answer. */
  learning?: boolean;
  /** A flip, written or problem card: where it is, for the keys under the card. */
  onStage?: (stage: CardStage) => void;
  /** Learn, on a section's slides card: the student has read them, so ask first. */
  onReadThem?: () => void;
  /** A section's first card: read it here first (Next when absent). */
  onTeachHere?: () => void;
  /** The lecture the item is in (a definition opens its related terms from it). */
  courseId?: string;
  /** The section a session card comes from, named on a figure (defaults to the session item's own). */
  sectionTitle?: string;
}

/** Routes to the right card by item.type — the one place that needs to know them all. */
export function ItemRenderer({
  item,
  onAnswered,
  onNext,
  onGot,
  onMissed,
  comesBack,
  idea,
  onOverride,
  onConfused,
  onUnsure,
  keyboardEnabled,
  frame = 'card',
  learning = false,
  onStage,
  onReadThem,
  onTeachHere,
  courseId,
  sectionTitle,
}: ItemRendererProps) {
  switch (item.type) {
    case 'slides':
      return (
        <SlidesCard
          range={item.range}
          buildsTo={item.buildsTo}
          lectureBuildsTo={item.lectureBuildsTo}
          sectionTitle={'_sectionTitle' in item ? String(item._sectionTitle) : ''}
          keyboardEnabled={keyboardEnabled}
          onReadThem={onReadThem}
          onTeachHere={onTeachHere ?? onNext}
          frame={frame}
        />
      );
    case 'mcq':
      return (
        <McqCard item={item} onAnswered={onAnswered} onNext={onNext} onUnsure={onUnsure} keyboardEnabled={keyboardEnabled} frame={frame} learning={learning} idea={idea} />
      );
    case 'multi':
      return (
        <MultiCard item={item} onAnswered={onAnswered} onNext={onNext} onUnsure={onUnsure} keyboardEnabled={keyboardEnabled} frame={frame} learning={learning} idea={idea} />
      );
    case 'flashcard':
      return (
        <FlashcardCard item={item} onGot={onGot} onMissed={onMissed} comesBack={comesBack} keyboardEnabled={keyboardEnabled} learning={learning} onStage={onStage} />
      );
    case 'definition':
      return (
        <DefinitionCard
          item={item}
          keyboardEnabled={keyboardEnabled}
          onNext={onNext}
          frame={frame}
          notesOpen={learning}
          courseId={courseId}
        />
      );
    case 'preview':
      return <PreviewCard item={item} keyboardEnabled={keyboardEnabled} onNext={onNext} frame={frame} />;
    case 'explain':
      return <ExplainCard item={item} frame={frame} notesOpen={learning} />;
    case 'example':
      return <ExampleCard item={item} frame={frame} notesOpen={learning} />;
    case 'graphic':
      return <GraphicCard
          item={item}
          frame={frame}
          notesOpen={learning}
          sectionTitle={sectionTitle ?? ('_sectionTitle' in item ? String(item._sectionTitle) : undefined)}
        />;
    case 'problem':
      return (
        <ProblemCard
          // Keyed, so ← → to another problem starts it unanswered.
          key={item.id}
          item={item}
          onAnswered={onAnswered}
          onOverride={onOverride}
          onGot={onGot}
          onMissed={onMissed}
          onNext={onNext}
          keyboardEnabled={keyboardEnabled}
          frame={frame}
          learning={learning}
          onStage={onStage}
        />
      );
    case 'recall':
      return (
        <RecallCard
          item={item}
          onAnswered={onAnswered}
          onOverride={onOverride}
          onConfused={onConfused}
          onNext={onNext}
          keyboardEnabled={keyboardEnabled}
          frame={frame}
          learning={learning}
        />
      );
  }
}
