import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { normalizeCourseCode } from '@/lib/lecture/courseCode';
import { useCoursesStore } from '@/store/courses';
import { EMPTY_PROGRESS, useProgressStore } from '@/store/progress';
import { usePlanStore } from '@/store/plan';
import { measuredPace, useStudyLogStore } from '@/store/studyLog';
import { classExams, lectureName, lecturesOf, type ClassExamView } from '@/lib/progress/classExams';
import { examLabel } from '@/lib/lecture/examLabel';
import { todayAcrossCourses, todayLine } from '@/lib/scheduling/libraryToday';
import { plannedMinutes, studiedToday } from '@/lib/scheduling/todaySitting';
import { scoredEntries } from '@/lib/progress/scored';
import { roman } from '@/lib/lecture/roman';
import { examTime } from '@/lib/scheduling/memory';
import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { LazyTree } from '@/components/LazyTree';
import { ClassExamDialog } from '@/components/ClassExamDialog';
import { NewCourseDialog } from '@/components/NewCourseDialog';
import { ClassEvenOutDialog } from '@/components/ClassEvenOutDialog';
import { classToRework } from '@/lib/prompts/evenOptions';
import { Icon } from '@/components/Icon';
import { useListKeys } from '@/lib/ui/useListKeys';
import { ThumbBar } from '@/components/ThumbBar';
import { useMediaQuery, WIDE, FINE_POINTER } from '@/lib/ui/useMediaQuery';
import { ArrangeTree } from '@/components/ArrangeTree';
import { ArrangeSheet, type ArrangeTarget } from '@/components/ArrangeSheet';
import { putAway } from '@/lib/library/arrange';
import { useLibraryStore } from '@/store/library';
import { NumberOrder } from '@/components/NumberOrder';
import { useLongPress, type Held } from '@/lib/ui/useLongPress';
import { HoldHint } from '@/components/HoldHint';
import { useHeldBefore } from '@/lib/ui/useHeldBefore';

/** How far into a lecture the student is: never opened, partway, every item answered once. */
function studied(course: Course, progress: Record<string, ItemResult>): string {
  const ids = course.sections.flatMap((s) => scoredEntries(s.items).map((e) => e.id));
  if (!ids.length) return '';
  const done = ids.filter((id) => (progress[id]?.got ?? 0) + (progress[id]?.missed ?? 0) > 0).length;
  if (done === 0) return 'not started';
  if (done === ids.length) return 'all studied';
  return `${Math.round((done / ids.length) * 100)}% studied`;
}

/** "I–III, V, part of VI": the lectures an exam covers, by their numbers on this page. */
function coverage(exam: ClassExamView, lectures: [string, Course][]): string {
  const out: string[] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length) out.push(run.length > 2 ? `${roman(run[0])}–${roman(run[run.length - 1])}` : run.map(roman).join(', '));
    run = [];
  };
  lectures.forEach(([id], i) => {
    const c = exam.covers[id];
    if (c === 'all') run.push(i + 1);
    else {
      flush();
      if (c) out.push(`part of ${roman(i + 1)}`);
    }
  });
  flush();
  return out.length ? `On it: ${out.join(', ')}` : 'Nothing ticked';
}

/**
 * "/class/:code" — a class: its lectures in order, its exams, and Today for
 * all of it.
 *
 * A class is the class code its lectures share; there is no class object to
 * create or lose. Today here starts in the class's lecture with the nearest
 * exam and carries on through the others (the same split the library uses).
 */
export function ClassRoute() {
  const { code: raw } = useParams<{ code: string }>();
  const code = raw ?? '';
  const courses = useCoursesStore((s) => s.courses);
  const allProgress = useProgressStore((s) => s.byCourse);
  // J and K through the lectures (a computer's keyboard).
  useListKeys();
  const [now] = useState(Date.now);
  const lectures = useMemo(() => lecturesOf(courses, code), [courses, code]);
  const exams = useMemo(() => classExams(lectures, now), [lectures, now]);
  const upcoming = exams.filter((e) => (examTime(e.date) ?? 0) > now);
  const total = usePlanStore((s) => s.total);
  const logs = useStudyLogStore((s) => s.byCourse);
  const pace = useMemo(() => measuredPace(logs), [logs]);
  const todays = useMemo(
    () =>
      todayAcrossCourses(
        Object.fromEntries(lectures),
        allProgress,
        now,
        (id) => plannedMinutes(id, now),
        pace,
        (id) => studiedToday(id, now),
      ),
    // `total` is read through plannedMinutes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lectures, allProgress, now, total, pace],
  );
  const [editing, setEditing] = useState<ClassExamView | 'new' | null>(null);
  const [adding, setAdding] = useState(false);
  const [evening, setEvening] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [heldBefore, markHeld] = useHeldBefore();
  // A held lecture follows the finger into the arranging list (a phone); a
  // computer has the Arrange button (the owner, 2026-12-06).
  const [pickUp, setPickUp] = useState<{ key: string; held: Held } | null>(null);
  const holdToArrange = useLongPress((held) => {
    const key = (held.origin as Element).closest?.('[data-arrange-key]')?.getAttribute('data-arrange-key');
    setPickUp(key ? { key, held } : null);
    setArranging(true);
    markHeld();
  });
  const mouse = useMediaQuery(FINE_POINTER);
  const navigate = useNavigate();
  const [arrangeTarget, setArrangeTarget] = useState<ArrangeTarget | null>(null);
  const classAway = useLibraryStore((s) => s.putAway.includes(normalizeCourseCode(code) ?? code));
  const putAwayKeys = useLibraryStore((s) => s.putAway);
  const wide = useMediaQuery(WIDE);
  // The thumb bar carries Today's Start only while the page's own Start is out
  // of view, so a phone never shows the same button twice.
  const [startInView, setStartInView] = useState(true);
  const startObserver = useRef<IntersectionObserver | null>(null);
  const startRef = useCallback((el: HTMLAnchorElement | null) => {
    startObserver.current?.disconnect();
    if (!el || typeof IntersectionObserver === 'undefined') return;
    startObserver.current = new IntersectionObserver(([entry]) => setStartInView(entry.intersectionRatio > 0.9), { threshold: [0, 1] });
    startObserver.current.observe(el);
  }, []);
  const rework = useMemo(() => classToRework(lectures), [lectures]);
  const reworkCount = rework.reduce((n, l) => n + l.count, 0);

  if (!lectures.length) {
    return (
      <div className="py-6 text-center text-text-2">
        No lectures in {code}.{' '}
        <Link to="/" className="text-accent hover:underline">
          Back to Library
        </Link>
      </div>
    );
  }

  const subject = lectures.map(([, c]) => c.metadata.subject).find(Boolean);
  const next = exams.find((e) => (examTime(e.date) ?? 0) > now);
  const first = todays[0];

  const titleBlock = (
    <>
      <h1 className={`font-display ${wide ? "" : "mt-4"} text-display font-semibold text-text`}>{code}</h1>
      <p className="mark mt-1 text-text-3">
        {[subject, `${lectures.length} lecture${lectures.length === 1 ? '' : 's'}`, next ? `${next.name} ${examLabel(next.date)}` : null]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {classAway && (
        <p className="mt-3 border-l-2 border-border-strong pl-3 text-small text-text-2">
          Put away: not in Today or the library list.{' '}
          <button type="button" onClick={() => putAway(normalizeCourseCode(code) ?? code, false, code)} className="tap-safe text-accent hover:underline">
            Bring it back
          </button>
        </p>
      )}

    </>
  );
  const waysBlock = (
    <>
      <section className="mt-7">
        <ul className="border-y-2 border-text-3">
          <li className="flex items-center gap-4 py-4">
            <div className="min-w-0 flex-1">
              <span className="block font-display text-heading font-semibold text-text">Today</span>
              <span className="block text-small text-text-2">
                {first
                  ? `${lectureName(first.title, code)}: ${todayLine(first)}${todays.length > 1 ? `; then ${todays.length - 1} more lecture${todays.length === 2 ? '' : 's'}` : ''}`
                  : 'Nothing to do in this class today. What you have studied is still fresh.'}
              </span>
            </div>
            {first && (
              <Link ref={startRef} to={`/session/${first.id}/today?class=${encodeURIComponent(code)}&from=class`} className="press press-ink tap-safe shrink-0">
                Start
              </Link>
            )}
          </li>
        </ul>
        {/* Today is the plan; Practice is choosing yourself, the test is the
            rehearsal. Each its own row with what it is for: Practice was a
            link inside a sentence, and the owner called it hidden
            (2026-11-03). */}
        <ul>
          {[
            ...(lectures.length
              ? [
                  {
                    // The class's lectures together, in one sitting (store/session initMixed).
                    to: `/session/${lectures[0][0]}/adaptive?class=${encodeURIComponent(code)}&mix=1&from=class`,
                    label: 'Adaptive quiz',
                    use: 'Questions keep coming, from every lecture, picked for where you need them.',
                  },
                ]
              : []),
            {
              to: `/class/${encodeURIComponent(code)}/practice`,
              label: 'Practice',
              use: 'Pick the kinds, cards and sections.',
            },
            {
              to: `/class/${encodeURIComponent(code)}/test`,
              label: 'Practice test',
              use: 'Answers held to the end, then your score.',
            },
          ].map((m) => (
            <li key={m.label} className="border-b border-border pb-3">
              <Link to={m.to} className="group tap-safe flex items-baseline gap-3 pt-3">
                <span className="font-display text-body text-text group-hover:text-accent">{m.label}</span>
                {/* › marks a page to go to (▸ opens in place): these rows read as text without it. */}
                <span aria-hidden="true" className="mark ml-auto text-text-3 group-hover:text-accent">
                  ›
                </span>
              </Link>
              <span className="mt-0.5 block text-small text-text-3">{m.use}</span>
            </li>
          ))}
        </ul>
      </section>

    </>
  );
  const examsBlock = (
    <>
      <section className="mt-8">
        <h2 className="mark mb-2 text-text-3">Exams</h2>
        {exams.length > 0 ? (
          <ul className="border-t border-border">
            {exams.map((e) => {
              const past = (examTime(e.date) ?? 0) <= now;
              return (
                <li key={e.id} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => setEditing(e)}
                    className="group tap-safe flex w-full items-baseline gap-3 py-3 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className={`block font-display text-body font-semibold ${past ? 'text-text-3' : 'text-text group-hover:text-accent'}`}>
                        {e.name}
                      </span>
                      <span className="block text-small text-text-2">{coverage(e, lectures)}</span>
                    </span>
                    <span className={`mark shrink-0 text-right ${past ? 'text-text-3' : 'text-text-2'}`}>{examLabel(e.date)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="border-y border-border py-3 text-small text-text-2">
            No exams set. Add each one and tick what it covers.
          </p>
        )}
        <button type="button" onClick={() => setEditing('new')} className="press tap-safe mt-3">
          <Icon name="plus" size={13} />
          Add an exam
        </button>
        {/* The test each coming exam covers, from every lecture on it; past
            exams are left out. The whole class's is the row above. */}
        {upcoming.length > 0 && (
          <p className="mt-4 text-small text-text-2">
            <span className="mark mr-2 text-text-3">Practice test</span>
            {upcoming.map((e, k) => (
              <span key={e.id}>
                {k > 0 && <span className="mx-1.5 text-text-3">·</span>}
                <Link
                  to={`/class/${encodeURIComponent(code)}/test?exam=${encodeURIComponent(e.id)}`}
                  className="text-accent underline-offset-4 hover:underline"
                >
                  {e.name}
                </Link>
              </span>
            ))}
          </p>
        )}
      </section>

    </>
  );
  const lecturesBlock = (
    <>
      <section className="mt-8">
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <h2 className="mark text-text-3">Lectures</h2>
          {/* Order and names, here where the student meets them: a button on
              a computer, a held lecture on a phone (the owner, 2026-12-06).
              Done while arranging; for a keyboard it shows when tabbed to. */}
          <button
            type="button"
            onClick={() => setArranging(!arranging)}
            className={`press tap-safe ${arranging ? 'press-ink' : mouse && lectures.length > 1 ? '' : 'sr-only focus:not-sr-only'}`}
          >
            {arranging ? 'Done' : 'Arrange'}
          </button>
        </div>
        <NumberOrder courses={courses} ids={lectures.map(([id]) => id)} code={normalizeCourseCode(code) ?? code} className="mb-2" />
        {arranging ? (
          <ArrangeTree
            groups={[{ key: code, code: normalizeCourseCode(code) ?? code, ids: lectures.map(([id]) => id) }]}
            courses={courses}
            putAwayKeys={putAwayKeys}
            headings={false}
            onEdit={setArrangeTarget}
            pickUp={pickUp}
            onPicked={() => setPickUp(null)}
          />
        ) : (
        <ul className="border-t border-border">
          {lectures.map(([id, course], i) => {
            const progress = allProgress[id] ?? EMPTY_PROGRESS;
            const items = course.sections.reduce((n, s) => n + s.items.length, 0);
            return (
              <li key={id} className="group border-b border-border">
                <Link to={`/study/${id}`} data-list-item data-arrange-key={id} className={`holdable entry py-3 pr-2 ${wide ? 'entry-stack' : ''}`} {...holdToArrange}>
                  <span className="entry-num mark text-right text-text-3">{roman(i + 1)}</span>
                  <LazyTree courseId={id} course={course} progress={progress} className="entry-art h-10 w-10 sm:h-12 sm:w-12" />
                  <span className="entry-body min-w-0">
                    <span className="flex items-baseline gap-2">
                      <span className="font-display text-body font-semibold leading-snug text-text group-hover:text-accent">
                        {lectureName(course.metadata.title, code)}
                      </span>
                      <span className={`leaders hidden ${wide ? '' : 'sm:block'}`} aria-hidden="true" />
                    </span>
                  </span>
                  <span className="entry-figs tabular-nums">
                    <span className="mark block text-text-2">
                      {items} item{items === 1 ? '' : 's'}
                    </span>
                    <span className="mark block text-text-3">{studied(course, progress)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        )}
        {!arranging && lectures.length > 1 && !heldBefore && !mouse && <HoldHint />}
        {arranging && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setArrangeTarget({ kind: 'class', code: normalizeCourseCode(code) ?? code })} className="press tap-safe">
              Rename the class
            </button>
          </div>
        )}
        {/* One cheap round for the whole class (lib/prompts/evenOptions.ts). */}
        {reworkCount > 0 && (
          <p className="mt-3 text-small text-text-2">
            In {rework.length === 1 ? 'one lecture' : `${rework.length} lectures`} here the right answer is too often the
            longest option.{' '}
            <button type="button" onClick={() => setEvening(true)} className="tap-safe text-accent underline-offset-4 hover:underline">
              Even out the answers ({reworkCount} question{reworkCount === 1 ? '' : 's'})
            </button>
          </p>
        )}
        <button type="button" onClick={() => setAdding(true)} className="press tap-safe mt-3">
          <Icon name="plus" size={13} />
          Add a lecture
        </button>
      </section>

    </>
  );

  return (
    <div className={wide ? '' : 'pb-24'}>
      <Link to="/" className="tap-safe inline-flex items-center text-sm text-text-2 hover:text-text">
        ← Library
      </Link>


      {wide ? (
        // An open spread, as on the lecture and library pages: the class's
        // lectures and exams on the left page, its ways to study on the right.
        <div className="mt-6 flex gap-10">
          <aside className="sticky top-6 max-h-[calc(100vh-3rem)] w-[24rem] shrink-0 self-start overflow-y-auto [scrollbar-width:thin] [&>section:first-child]:mt-0">
            {lecturesBlock}
            {examsBlock}
          </aside>
          <div className="min-w-0 flex-1 border-l border-border pl-10">
            {titleBlock}
            {waysBlock}
          </div>
        </div>
      ) : (
        <>
          {titleBlock}
          {waysBlock}
          {examsBlock}
          {lecturesBlock}
        </>
      )}

      {!wide && first && !startInView && (
        <ThumbBar>
          <div className="flex items-center gap-4">
            <span className="min-w-0 flex-1 truncate text-small text-text-2">
              <span className="font-display font-semibold text-text">Today</span> · {code}
            </span>
            <Link to={`/session/${first.id}/today?class=${encodeURIComponent(code)}&from=class`} className="press press-ink shrink-0">
              Start
            </Link>
          </div>
        </ThumbBar>
      )}

      {editing && (
        <ClassExamDialog
          code={code}
          lectures={lectures}
          exams={exams}
          exam={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {adding && <NewCourseDialog classCode={code} onClose={() => setAdding(false)} />}
      {evening && <ClassEvenOutDialog code={code} lectures={lectures} onClose={() => setEvening(false)} />}
      {arrangeTarget && (
        <ArrangeSheet
          target={arrangeTarget}
          onClose={() => setArrangeTarget(null)}
          onRenamed={(to) => navigate(`/class/${encodeURIComponent(to)}`, { replace: true })}
        />
      )}
    </div>
  );
}
