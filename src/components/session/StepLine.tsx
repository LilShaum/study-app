/**
 * The line above a Learn card: which step of the section it is in (read, recall, apply), and the switch to questions first.
 */
import { type SessionItem } from '@/lib/sessions/buildSessionItems';
import { phaseOfItem, type LearnPhase } from '@/lib/sessions/learnSteps';

const PHASES: { key: LearnPhase; label: string }[] = [
  { key: 'read', label: 'Read' },
  { key: 'recall', label: 'Recall' },
  { key: 'apply', label: 'Apply' },
];

/**
 * Where you are in Learn: which step of the section, and which part of it.
 *
 * Set as a ruled line in the page's own voice. It used to be a boxed panel
 * naming one of three stages that each lasted forty cards, so it said the
 * same thing for minutes at a time.
 */
export function StepLine({ item, questionsFirst, onSwitch }: { item: SessionItem; questionsFirst: boolean; onSwitch: () => void }) {
  const phase = item._phase ?? phaseOfItem(item);
  // Today's sitting opens with what is due; say so, the way a step is named.
  if (item._block === 'review') {
    return (
      <div className="mb-4 flex items-baseline gap-3 border-b border-border pb-2 text-small">
        <span className="mark shrink-0 whitespace-nowrap text-text-3">Review</span>
        <span className="min-w-0 text-text-2">fading, faintest first</span>
        {item._again ? <span className="ml-auto whitespace-nowrap text-text-2">Again, from earlier</span> : null}
      </div>
    );
  }
  // A section's start names the section and asks how to begin; a part
  // name above it ("Read") said nothing yet.
  if (item.type === 'slides' || item._step === undefined || !phase) return null;
  const at = PHASES.findIndex((p) => p.key === phase);
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border pb-2 text-small">
      {/* All three parts where there is room; on a phone, the one you are in.
          No step count: the header says where you are in the section, and
          two counts on one screen read as two different promises. */}
      <span className="flex items-baseline gap-2 whitespace-nowrap" aria-label={`Part: ${PHASES[at].label}`}>
        {PHASES.map((p, i) => (
          <span
            key={p.key}
            className={i === at ? 'text-text' : 'hidden text-text-3 sm:inline'}
            aria-hidden="true"
          >
            {p.label}
          </span>
        ))}
      </span>
      {item._again ? <span className="whitespace-nowrap text-text-2">Again, from earlier</span> : null}
      {/* The section's choice, changed partway (the owner, 2026-11-22). Not
          on the section's first card, which asks it. */}
      <button
        type="button"
        onClick={onSwitch}
        className="tap-safe ml-auto whitespace-nowrap text-text-3 underline-offset-4 hover:text-text hover:underline"
      >
        {questionsFirst ? 'Read it here first' : 'Questions first'}
      </button>
    </div>
  );
}
