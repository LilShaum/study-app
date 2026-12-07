/**
 * The strip that shows where a sitting is, by part, and how far along the student is.
 */
import type { ReactNode } from 'react';
import type { Course } from '@/schema/course';
import type { SessionItem } from '@/lib/sessions/buildSessionItems';

interface Part {
  label: string;
  start: number;
  end: number;
}

/**
 * The sitting cut into the parts it is made of: Today's review block, then
 * each Learn step (or, in the other modes, each section), in order.
 */
function partsOf(items: SessionItem[], course: Course): Part[] {
  const titles = new Map(course.sections.map((s) => [s.id, s.title]));
  const parts: Part[] = [];
  items.forEach((item, i) => {
    const label =
      item._block === 'review'
        ? 'Review'
        : item._step !== undefined
          ? `${titles.get(item._sectionId) ?? 'Section'} · step ${item._step + 1}`
          : (titles.get(item._sectionId) ?? 'Section');
    const last = parts[parts.length - 1];
    if (last && last.label === label && last.end === i) last.end = i + 1;
    else parts.push({ label, start: i, end: i + 1 });
  });
  return parts;
}

/** A section of the sitting, with the steps Learn cuts it into. */
interface Group {
  label: string;
  start: number;
  end: number;
  steps: Part[];
}

function groupsOf(parts: Part[]): Group[] {
  const groups: Group[] = [];
  for (const p of parts) {
    const label = p.label.replace(/ · step \d+$/, '');
    const last = groups[groups.length - 1];
    if (last && last.label === label && last.end === p.start) {
      last.end = p.end;
      last.steps.push(p);
    } else groups.push({ label, start: p.start, end: p.end, steps: [p] });
  }
  return groups;
}

/** How many sections ahead are named; the rest are counted. */
const AHEAD = 3;

/**
 * Where the sitting is, short enough to read at a glance: what is done as a
 * count, the part you are in with its step and card, the next few by name,
 * and how many more. It used to list every step of every section, some
 * twenty-five rows, most the same section name cut off before the part
 * that told them apart (the owner, 2026-12-06: "there is no way that it
 * needs to be that full").
 */
function Sitting({ parts, index }: { parts: Part[]; index: number }) {
  const groups = groupsOf(parts);
  const at = Math.max(0, groups.findIndex((g) => index >= g.start && index < g.end));
  const here = groups[at];
  const done = groups.slice(0, at);
  const next = groups.slice(at + 1, at + 1 + AHEAD);
  const more = groups.length - (at + 1 + next.length);
  const step = Math.max(0, here.steps.findIndex((p) => index >= p.start && index < p.end));
  return (
    <section>
      <h2 className="mark mb-2 text-text-3">This sitting</h2>
      {done.length > 0 && (
        <p className="mb-2 text-text-3">
          {done.length} {done.length === 1 ? 'part' : 'parts'} done
        </p>
      )}
      <div className="border-l-2 border-text pl-3">
        <p className="line-clamp-2 font-semibold leading-snug text-text">{here.label}</p>
        {here.steps.length > 1 && (
          <p className="mt-0.5 tabular-nums text-text-3">
            Step {step + 1} of {here.steps.length}
          </p>
        )}
      </div>
      {next.length > 0 && (
        <ol className="mt-3 space-y-1.5 pl-3.5">
          {next.map((g) => (
            <li key={`${g.label}-${g.start}`} className="line-clamp-2 leading-snug text-text-2">
              {g.label}
            </li>
          ))}
        </ol>
      )}
      {more > 0 && <p className="mt-1.5 pl-3.5 text-text-3">then {more} more</p>}
    </section>
  );
}

interface SessionRailProps {
  items: SessionItem[];
  index: number;
  course: Course;
  score: { got: number; missed: number };
  /** The course's tree, large, at the top of the left margin. */
  figure?: ReactNode;
  /** List the parts of the sitting (off for a class's mixed Practice). */
  parts?: boolean;
}

/**
 * The left margin of the study screen on a wide display: the tree and where
 * you are in it, what the sitting is made of, and the score. A phone shows the
 * card alone. The keys are one line under the card, not here.
 */
export function SessionRail({ items, index, course, score, figure, parts: showParts = true }: SessionRailProps) {
  const parts = showParts ? partsOf(items, course) : [];
  const answered = score.got + score.missed;
  return (
    <aside className="hidden text-small wide:block" aria-label="This sitting">
      <div className="sticky top-6 max-h-[calc(100vh-3rem)] space-y-8 overflow-y-auto">
        {figure && <div aria-hidden="true">{figure}</div>}
        {parts.length > 1 && <Sitting parts={parts} index={index} />}

        <section>
          <h2 className="mark mb-2 text-text-3">So far</h2>
          <p className="tabular-nums text-text-2">
            <span className="text-success">{score.got} right</span>
            <span className="text-text-3"> · </span>
            <span className="text-error">{score.missed} missed</span>
            {answered > 0 && <span className="text-text-3"> · {Math.round((score.got / answered) * 100)}%</span>}
          </p>
        </section>

      </div>
    </aside>
  );
}
