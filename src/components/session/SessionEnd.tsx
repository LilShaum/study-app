import { fromQuery, type SessionFrom } from '@/lib/sessions/sessionHome';
/**
 * The end of a card session: the lecture's tree with what the sitting grew, the score, what is still to get right, and what to do next.
 */
import { Link } from 'react-router-dom';
import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { cardKey } from '@/store/session';
import type { SessionItem } from '@/lib/sessions/buildSessionItems';
import type { CourseToday } from '@/lib/scheduling/libraryToday';
import { lectureName } from '@/lib/progress/classExams';
import { CourseTree } from '@/components/CourseTree';
import { RichText } from '@/components/items/RichText';
import { PartList } from './AdaptiveParts';
import { MixedLectures } from './MixedLectures';
import { MODE_LABELS, type CardMode } from './cardModes';
import type { PartStanding, Standing } from '@/lib/sessions/adaptivePick';

interface SessionEndProps {
  mode: CardMode;
  courseId: string;
  course: Course;
  progress: Record<string, ItemResult>;
  startProgress: Record<string, ItemResult>;
  score: { got: number; missed: number };
  /** The cards still missed at the end (not score.missed: in Learn a miss put right in the sitting is not still to retry). */
  missedKeys: string[];
  items: SessionItem[];
  wideLayout: boolean;
  mixedClass: string | undefined;
  appointment: string | null;
  moreDue: number;
  /** The adaptive quiz: how the chosen cards stood when it began, and now. */
  adaptiveChange?: { before: Record<Standing, number>; after: Record<Standing, number>; parts: PartStanding[] } | null;
  nextPractice: { title: string; to: string; count: number } | null;
  nextSection: { id: string; title: string } | null;
  nextCourse: CourseToday | null;
  classCode: string | undefined;
  /** Where the sitting was started from, carried to the next lecture's Today. */
  from?: SessionFrom;
  home: string;
  homeLabel: string;
  restart: (fullDay?: boolean) => void;
  retryMissed: () => void;
}

export function SessionEnd({
  mode,
  courseId,
  course,
  progress,
  startProgress,
  score,
  missedKeys,
  items,
  wideLayout,
  mixedClass,
  appointment,
  moreDue,
  adaptiveChange,
  nextPractice,
  nextSection,
  nextCourse,
  classCode,
  from,
  home,
  homeLabel,
  restart,
  retryMissed,
}: SessionEndProps) {
  // The next lecture's Today stays in the class and keeps where Back leads.
  const onward = [classCode ? `class=${encodeURIComponent(classCode)}` : '', fromQuery(from)].filter(Boolean).join('&');
  const attempted = score.got + score.missed;
  const pct = attempted > 0 ? Math.round((score.got / attempted) * 100) : 100;
  // Not score.missed: in Learn a miss comes back until it is right, and
  // one put right in the sitting is not still to retry.
  const missedNow = missedKeys.length;
  // A computer has room to face the tree with the result (design-update.md).
  const spreadEnd = wideLayout && !mixedClass;
  const missedItems = missedKeys
    .map((key) => items.find((it) => cardKey(it) === key))
    .filter((it): it is SessionItem => !!it)
    .map((it) => {
      const c = it as unknown as { question?: string; front?: string; term?: string; title?: string };
      return c.question ?? c.front ?? c.term ?? c.title ?? '';
    })
    .filter(Boolean);
  return (
    /*
     * The end of a session is where the tree pays off.
     *
     * It used to be a green tick, three numbers and two buttons — the one
     * moment in the app where something has actually been earned, and the
     * most generic screen in it. The course's own tree draws itself on
     * here, carrying the growth this session just put into it, because a
     * number cannot show you that a branch you had never opened is now in
     * leaf.
     */
    <div
      className={
        spreadEnd
          ? 'mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_minmax(0,30rem)] items-start gap-14 py-10'
          : 'mx-auto flex max-w-2xl flex-col items-center py-10 text-center sm:px-10'
      }
    >
      {/* A mixed sitting grew several trees: they are in the list below. */}
      {!mixedClass && (
        <div className={spreadEnd ? 'sticky top-6 flex justify-center' : undefined}>
          <CourseTree
            courseId={courseId}
            course={course}
            progress={progress}
            className={spreadEnd ? 'h-[30rem] max-w-full' : 'h-44 sm:h-56'}
            // What this session changed, shown on the tree: leaves won back
            // rise from the ground, new ones grow. It replaced a draw-on of the
            // whole tree, which looked the same whatever the session had done.
            grewFrom={startProgress}
          />
        </div>
      )}
      {/* On a computer the right page: the result, what was missed, and
          what comes next, facing the tree that grew. */}
      <div className={spreadEnd ? 'flex min-w-0 flex-col items-start border-l border-border pl-10 text-left' : 'contents'}>
      <h1 className={`${mixedClass || spreadEnd ? '' : 'mt-5 '}font-display text-title font-semibold text-text`}>
        {mode === 'adaptive' ? 'Stopped here' : `${MODE_LABELS[mode]} finished`}
      </h1>
      <div className="mt-3 flex justify-center gap-5 text-small tabular-nums">
        <span className="text-success">{score.got} correct</span>
        <span className="text-error">{score.missed} missed</span>
        {attempted > 0 && <span className="text-text-2">{pct}%</span>}
      </div>
      {adaptiveChange && (
        // What the quiz moved: the owner's "covers the whole file", in numbers.
        <p className="mt-3 flex flex-wrap justify-center gap-x-4 text-small tabular-nums text-text-2">
          {(['solid', 'shaky', 'new'] as const).map((k) => {
            const d = adaptiveChange.after[k] - adaptiveChange.before[k];
            return (
              <span key={k}>
                <span className="text-text">{adaptiveChange.after[k]}</span> {k === 'new' ? 'new' : k === 'solid' ? 'known' : 'to revisit'}
                {d !== 0 && k !== 'new' && <span className="text-text-3"> ({d > 0 ? '+' : ''}{d})</span>}
              </span>
            );
          })}
        </p>
      )}
      {/* Where the quiz found the gaps, and the way to each: what to do next, before the trees. */}
      {adaptiveChange && adaptiveChange.parts.length > 1 && (
        <section aria-label="Weakest first" className="mt-6 w-full">
          <h2 className="mark mb-1 text-left text-text-3">Weakest first</h2>
          <PartList parts={adaptiveChange.parts} learnFrom />
        </section>
      )}
      {mixedClass && <MixedLectures classCode={mixedClass} />}
      {appointment && <p className="mt-3 max-w-prose text-small text-text-2">{appointment}</p>}
      {moreDue > 0 && (
        <p className="mt-3 max-w-prose text-small text-text-2">
          {moreDue} more {moreDue === 1 ? 'is' : 'are'} waiting to review.
        </p>
      )}
      {spreadEnd && missedItems.length > 0 && (
        <section aria-label="Still to get right" className="mt-6 w-full">
          <h2 className="mark mb-1 text-text-3">Still to get right</h2>
          <ol className="divide-y divide-border border-y border-border text-small text-text-2">
            {missedItems.slice(0, 8).map((text, i) => (
              <li key={i} className="py-2">
                {/* Clamped inside the padding: on the padded row itself a third line showed through it. */}
                <div className="line-clamp-2">
                  <RichText text={text} />
                </div>
              </li>
            ))}
          </ol>
          {missedItems.length > 8 && <p className="mt-1 text-small text-text-3">and {missedItems.length - 8} more</p>}
        </section>
      )}
      <div className={`mt-6 flex flex-wrap gap-3 ${spreadEnd ? '' : 'justify-center'}`}>
        {/* Straight back over what went wrong, while the correction is
            fresh — the most useful next step when there is one, so it
            leads. */}
        {moreDue > 0 && (
          <button type="button" onClick={() => restart()} className="press press-ink tap-safe">
            Keep reviewing
          </button>
        )}
        {mode === 'today' && (
          <button type="button" onClick={() => restart(true)} className="press press-ink tap-safe">
            Keep going
          </button>
        )}
        {/* A class's Practice carries on in the next lecture with cards for it. */}
        {nextPractice && (
          <Link to={nextPractice.to} className={`press tap-safe max-w-full ${moreDue > 0 ? '' : 'press-ink'}`}>
            Next: {nextPractice.title}, {nextPractice.count} card{nextPractice.count === 1 ? '' : 's'}
          </Link>
        )}
        {nextSection && (
          <Link
            to={`/session/${courseId}/learn?section=${encodeURIComponent(nextSection.id)}`}
            className="press press-ink tap-safe max-w-full"
          >
            Next: {nextSection.title}
          </Link>
        )}
        {missedNow > 0 && mode !== 'adaptive' && (
          <button
            type="button"
            onClick={retryMissed}
            // Never the lead: the screen has just said the misses are
            // worth one more look in a few hours, and the simulator found
            // re-asking them now adds nothing to that (sim/FINDINGS.md,
            // 2026-10-02). There for a quiz in ten minutes.
            className="press tap-safe"
          >
            Try the {missedNow} you missed again
          </button>
        )}
        {/* Today is planned in whole steps, so it usually ends a little
            short of the time set aside; carrying on is a fresh plan from
            where things now stand. The simulator found this is what makes
            Today match its plan (sim/FINDINGS.md). */}
        {/* In Review with more due, "Keep reviewing" already is this. */}
        {moreDue === 0 && mode !== 'today' && (
          <button
            type="button"
            onClick={() => restart()}
            className={`press tap-safe ${missedNow > 0 || nextSection || nextPractice ? '' : 'press-ink'}`}
          >
            Study again
          </button>
        )}
        <Link
          to={home}
          // The lead when nothing else is: with misses waiting for later,
          // stopping here is the advice.
          className={`press tap-safe ${missedNow > 0 && !(moreDue > 0 || mode === 'today' || nextSection || nextPractice) ? 'press-ink' : ''}`}
        >
          {homeLabel}
        </Link>
      </div>
      {mode === 'today' && nextCourse && (
        <Link
          to={`/session/${nextCourse.id}/today${onward ? `?${onward}` : ''}`}
          className="press tap-safe mt-3 max-w-full"
        >
          Next: Today in {classCode ? lectureName(nextCourse.title, classCode) : nextCourse.title}
        </Link>
      )}
      </div>
    </div>
  );
}
