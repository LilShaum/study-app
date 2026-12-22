/**
 * How each part of an adaptive quiz stands: one segment a part in the bar
 * above the card, and the same parts by name, weakest first, when the bar is
 * tapped and at the end of the sitting.
 */
import { Link } from 'react-router-dom';
import type { PartStanding } from '@/lib/sessions/adaptivePick';
import { TuneStepper } from '@/components/TuneStepper';

/** Fewer answers than this in a part, and how it stands is a guess: say so. */
const ENOUGH = 5;
const WEAK = 0.55;
const STRONG = 0.8;

type Word = 'weak' | 'getting there' | 'strong' | 'too early';

function wordFor(p: PartStanding): Word {
  const all = p.new + p.shaky + p.solid;
  if (p.answered < Math.min(ENOUGH, all)) return 'too early';
  if (p.known < WEAK) return 'weak';
  return p.known < STRONG ? 'getting there' : 'strong';
}

/** Weakest first; the parts too little is known about go last, in their own order. */
function weakestFirst(parts: readonly PartStanding[]): PartStanding[] {
  const known = (p: PartStanding) => (wordFor(p) === 'too early' ? 2 : p.known);
  return [...parts].sort((a, b) => known(a) - known(b));
}

/** One part as a rule: ink for what is known, the accent for what to revisit, paper for what is new. */
export function PartRule({ part, className = '' }: { part: Pick<PartStanding, 'new' | 'shaky' | 'solid'>; className?: string }) {
  const all = Math.max(1, part.new + part.shaky + part.solid);
  const fill = 'h-full transition-[width] duration-300 ease-out motion-reduce:transition-none';
  return (
    <span className={`flex h-1.5 min-w-0 overflow-hidden rounded-full bg-border ${className}`} aria-hidden="true">
      <span className={`${fill} bg-text`} style={{ width: `${(part.solid / all) * 100}%` }} />
      <span className={`${fill} bg-accent`} style={{ width: `${(part.shaky / all) * 100}%` }} />
    </span>
  );
}

/**
 * The parts by name. In the quiz (`tunable`) each can be turned up or down.
 * With `learnFrom`, one that is weak opens in Learn: the quiz finds the gap,
 * Learn teaches it.
 */
export function PartList({ parts, learnFrom = false, tunable = false }: { parts: readonly PartStanding[]; learnFrom?: boolean; tunable?: boolean }) {
  return (
    <ul className="w-full divide-y divide-border border-y border-border text-left text-small" aria-label="How each part stands">
      {weakestFirst(parts).map((p) => {
        const word = wordFor(p);
        const learn = learnFrom && word === 'weak' && p.courseId;
        return (
          <li key={`${p.courseId ?? ''}|${p.sectionId ?? ''}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2.5">
            <span className="min-w-0 text-text">{p.title}</span>
            <span className={`whitespace-nowrap text-right ${word === 'weak' ? 'font-semibold text-text' : 'text-text-2'}`}>{p.answered ? word : ''}</span>
            <PartRule part={p} />
            {tunable && p.courseId ? (
              <span className="justify-self-end">
                <TuneStepper courseId={p.courseId} sectionId={p.sectionId} title={p.title} />
              </span>
            ) : learn ? (
              <Link
                to={`/session/${p.courseId}/learn${p.sectionId ? `?section=${encodeURIComponent(p.sectionId)}` : ''}`}
                className="tap-safe w-24 text-right text-accent underline-offset-4 hover:underline"
              >
                Learn it
              </Link>
            ) : (
              <span className="w-24" />
            )}
          </li>
        );
      })}
    </ul>
  );
}
