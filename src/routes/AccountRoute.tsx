/**
 * The account page: the student's name, study heatmap and time by class, how
 * much of each class they hold now, every lecture's tree, and the quiet
 * milestones passed.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStudyLogStore } from '@/store/studyLog';
import { useCoursesStore } from '@/store/courses';
import { pageName, useProfileStore } from '@/store/profile';
import { useMediaQuery } from '@/lib/ui/useMediaQuery';
import { dayLine, heatmapWeeks, studyStats, summaryLine, sumDays, timeByClass, timeStudied } from '@/lib/progress/heatmap';
import { StudyHeatmap } from '@/components/StudyHeatmap';
import { LazyTree } from '@/components/LazyTree';
import { useProgressStore, EMPTY_PROGRESS } from '@/store/progress';
import { classOf, lectureName, lecturesOf } from '@/lib/progress/classExams';
import { useExamOutlooks } from '@/lib/ui/useExamOutlooks';
import { heldNow, milestones } from '@/lib/progress/record';
import type { Course } from '@/schema/course';

/** Wide enough for a whole year of weeks at a readable size. */
const YEAR_WIDE = '(min-width: 640px)';

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

/** "12 December", or with the year when it is not this one. */
function onDay(date: string, now: Date): string {
  const d = new Date(`${date}T12:00:00`);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
}

/**
 * "#/account": the student's own page (docs/proposals/account.md), named for
 * them (the owner, 2026-11-11: "probably the users name … if not then just
 * account"). Their days of study as leaves (the owner's pick), the figures
 * and the time by class. What they set (name, reminders, account, backups)
 * is in Settings. Friends are a plan of their own, later. Reached from the
 * foot of every page.
 */
export function AccountRoute() {
  const byCourse = useStudyLogStore((s) => s.byCourse);
  const courses = useCoursesStore((s) => s.courses);
  const name = useProfileStore((s) => s.name);
  // A year on a desktop; on a phone, half a year, which fits its width
  // without scrolling sideways and covers a term and its exams.
  const wide = useMediaQuery(YEAR_WIDE);
  // The page is as of opening it; rendering must not read the clock.
  const [now] = useState(() => new Date());
  const [picked, setPicked] = useState<string | null>(null);

  const totals = useMemo(() => sumDays(byCourse), [byCourse]);
  const weeks = useMemo(() => heatmapWeeks(totals, now, { maxWeeks: wide ? 53 : 26 }), [totals, now, wide]);
  const summary = useMemo(() => summaryLine(weeks), [weeks]);
  const stats = useMemo(() => studyStats(totals, now), [totals, now]);
  const classes = useMemo(() => timeByClass(byCourse, courses), [byCourse, courses]);
  const progress = useProgressStore((s) => s.byCourse);
  const lectures = useMemo(() => Object.entries(courses) as [string, Course][], [courses]);
  // Each class: how much of it is learned and still fresh, as its trees show
  // it, and its next exam. Only an exam the exam page has a plan for (coming,
  // with lectures not put away) is offered, so the link never opens a dead page.
  const outlooks = useExamOutlooks(now.getTime());
  const holds = useMemo(() => {
    const codes = [...new Set(lectures.map(([, c]) => classOf(c)).filter((c): c is string => !!c))];
    return codes.map((code) => {
      const next = outlooks.filter((o) => o.code === code).sort((a, b) => a.at - b.at)[0];
      return { code, held: heldNow(lecturesOf(courses, code), progress, now.getTime()), next };
    });
  }, [lectures, courses, progress, now, outlooks]);
  // Each lecture's own figure, under its tree.
  const treeHeld = useMemo(
    () => new Map(lectures.map(([id, course]) => [id, heldNow([[id, course]], progress, now.getTime())])),
    [lectures, progress, now],
  );
  const passed = useMemo(() => milestones(totals, lectures, progress), [totals, lectures, progress]);

  const pickedCell = picked ? weeks.flat().find((c) => c.date === picked) : undefined;
  // Days studied only before the weeks shown: a student back after a long gap.
  const line = summary ?? `No study in these weeks; ${days(stats.days)} before them.`;

  return (
    <div>
      <Link to="/" className="tap-safe inline-flex items-center text-sm text-text-2 hover:text-text">
        ← Library
      </Link>
      {/* The name once, as the page's title; changing it, like everything
          set once, is in Settings (the owner, 2026-11-25, Testing 5). */}
      <h1 className="mt-3 font-display text-display font-semibold text-text">{pageName(name)}</h1>

      <section className="mt-10" aria-labelledby="account-days">
        <h2 id="account-days" className="mark text-text-3">
          Days of study
        </h2>
        {!stats.days ? (
          // An empty grid reads as a record of failure: nothing until there is a day.
          <p className="mt-3 max-w-md text-body text-text-2">Your days of study will fill in here as you study.</p>
        ) : (
          <>
            <div className="mt-4">
              <StudyHeatmap weeks={weeks} label={line} picked={picked} setPicked={setPicked} />
            </div>
            <p className="mt-3 text-small text-text-2" aria-live="polite">
              {pickedCell ? dayLine(pickedCell) : line}
            </p>

            {/* Figures to look at, never a nudge: no "keep your streak" anywhere.
                Set as a specimen label's fields, ruled, not a row of tiles. */}
            <dl className="mt-8 max-w-sm border-y border-border py-2.5">
              {(
                [
                  ['Time studied', timeStudied(stats.seconds)],
                  ['Days studied', `${stats.days}`],
                  ['Longest streak', days(stats.longest)],
                  // A run of none reads as a broken streak: shown only while there is one.
                  ...(stats.current > 0 ? [['Current streak', days(stats.current)] as const] : []),
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-4 py-1">
                  <dt className="w-[8.5rem] shrink-0 whitespace-nowrap text-micro uppercase tracking-wider text-text-3 [overflow-wrap:normal]">
                    {label}
                  </dt>
                  <dd className="font-display text-body tabular-nums text-text">{value}</dd>
                </div>
              ))}
            </dl>

            {classes.length > 0 && (
              <div className="mt-8 max-w-sm">
                <h3 className="mark text-text-3">By class</h3>
                <ul className="mt-2 border-t border-border">
                  {classes.map((row) => {
                    // How much of it is held now: the trees' own reading, so
                    // this and the leaves never disagree (lib/progress/record).
                    const hold = row.kind === 'class' ? holds.find((h) => h.code === row.label) : undefined;
                    return (
                      <li key={`${row.kind}:${row.label}`} className="border-b border-border py-2">
                        <div className="flex items-baseline gap-2">
                          <span className={`mark ${row.kind === 'class' ? 'text-text' : 'text-text-3'}`}>{row.label}</span>
                          <span className="leaders" aria-hidden="true" />
                          <span className="text-small tabular-nums text-text-2">{timeStudied(row.seconds)}</span>
                        </div>
                        {hold && (
                          // The trees' own reading, said for what it is (learned, and not yet
                          // due again), not as a chance of recall. Only the exam is the link:
                          // its page opens on a different figure (what the daily time covers).
                          <p className="mt-0.5 text-small text-text-3">
                            About {Math.round(hold.held * 100)}% of it learned and still fresh.{' '}
                            <Link
                              to={hold.next ? `/class/${encodeURIComponent(hold.code)}/exam/${encodeURIComponent(hold.next.exam.id)}` : `/class/${encodeURIComponent(hold.code)}`}
                              className="tap-safe whitespace-nowrap underline decoration-border underline-offset-2 hover:text-text"
                            >
                              {hold.next ? `${hold.next.exam.name} ${hold.next.days === 0 ? 'today' : hold.next.days === 1 ? 'tomorrow' : `in ${hold.next.days} days`}` : 'The class'} ›
                            </Link>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      {lectures.length > 0 && (
        <section className="mt-12" aria-labelledby="account-trees">
          <h2 id="account-trees" className="mark text-text-3">
            Your trees
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
            {lectures.map(([id, course]) => (
              <li key={id}>
                <Link to={`/study/${id}`} className="tap-safe group block text-center">
                  <LazyTree courseId={id} course={course} progress={progress[id] ?? EMPTY_PROGRESS} className="mx-auto h-28 w-28" />
                  <span className="mt-1 block text-small leading-snug text-text-2 group-hover:text-text">
                    {lectureName(course.metadata.title, classOf(course))}
                  </span>
                  {classOf(course) && <span className="mark block text-text-3">{classOf(course)}</span>}
                  {/* The same reading as the leaves, in a number, so trees can be ranked at a glance. */}
                  <span className="block text-micro tabular-nums text-text-3">
                    {Math.round((treeHeld.get(id) ?? 0) * 100)}% learned and fresh
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {passed.length > 0 && (
        <section className="mt-12 max-w-sm" aria-labelledby="account-milestones">
          <h2 id="account-milestones" className="mark text-text-3">
            Milestones
          </h2>
          {/* A record, never a badge to chase or a nudge (docs/proposals/account.md). */}
          <ul className="mt-2 border-t border-border">
            {passed
              .filter((m) => m.date)
              .map((m) => (
                <li key={`${m.date}:${m.text}`} className="flex items-baseline gap-3 border-b border-border py-2">
                  <span className="w-24 shrink-0 text-micro uppercase tracking-wider text-text-3">{onDay(m.date!, now)}</span>
                  <span className="text-small text-text">{m.text}</span>
                </li>
              ))}
          </ul>
          {/* The record keeps when a card was last seen, not first, so these carry no date. */}
          {passed.some((m) => !m.date) && (
            <>
              <h3 className="mark mt-6 text-text-3">Every card met</h3>
              <ul className="mt-2 border-t border-border">
                {passed
                  .filter((m) => !m.date)
                  .map((m) => (
                    <li key={m.lecture!.id} className="flex items-baseline gap-3 border-b border-border py-2">
                      <span className="text-small text-text">{lectureName(m.lecture!.title, m.lecture!.code)}</span>
                      {m.lecture!.code && <span className="mark ml-auto shrink-0 text-text-3">{m.lecture!.code}</span>}
                    </li>
                  ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
