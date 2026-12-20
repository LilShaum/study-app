/**
 * "/class/:code/exam/:examId": one exam, planned to the day (grading report
 * rework 1, the home page's option D, 2026-12-17). The daily time, what all
 * of it would take, each lecture on it with how much is studied and whether
 * the daily time reaches it, a ruled line where the time runs out, a Start
 * into today's study for the class, and the practice test for this exam.
 */
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCoursesStore } from '@/store/courses';
import { EMPTY_PROGRESS, useProgressStore } from '@/store/progress';
import { DAILY_CHOICES, usePlanStore } from '@/store/plan';
import { useExamOutlooks } from '@/lib/ui/useExamOutlooks';
import { normalizeCourseCode } from '@/lib/lecture/courseCode';
import { aboutTime, minutesWord } from '@/lib/scheduling/examPlan';
import { studiedShare } from '@/lib/progress/studied';
import { roman } from '@/lib/lecture/roman';
import { measuredPace, useStudyLogStore } from '@/store/studyLog';
import { todayAcrossCourses, todayLine } from '@/lib/scheduling/libraryToday';
import { plannedMinutes, studiedToday } from '@/lib/scheduling/todaySitting';
import { lectureName } from '@/lib/progress/classExams';

/** "about 15%" of the parts on the exam, in words a glance can take. */
function shareWords(reached: number, parts: number): string {
  if (reached === 0) return 'none of it';
  const pct = Math.max(5, Math.round((reached / parts) * 20) * 5);
  return pct >= 100 ? 'nearly all of it' : `about ${pct}% of it`;
}

export function ExamRoute() {
  const { code: raw = '', examId = '' } = useParams<{ code: string; examId: string }>();
  const code = normalizeCourseCode(raw) ?? raw;
  const [now] = useState(Date.now);
  const outlook = useExamOutlooks(now).find((o) => o.code === code && o.exam.id === examId);
  const courses = useCoursesStore((s) => s.courses);
  const progress = useProgressStore((s) => s.byCourse);
  const total = usePlanStore((s) => s.total);
  const setTotal = usePlanStore((s) => s.setTotal);
  const logs = useStudyLogStore((s) => s.byCourse);
  const ids = outlook?.lectures.map((l) => l.id).join(',') ?? '';
  // Today's sitting for this exam's lectures, the same one the class page starts.
  const today = useMemo(
    () =>
      ids
        ? todayAcrossCourses(
            Object.fromEntries(ids.split(',').flatMap((id) => (courses[id] ? [[id, courses[id]!]] : []))),
            progress,
            now,
            (id) => plannedMinutes(id, now),
            measuredPace(logs),
            (id) => studiedToday(id, now),
          )
        : [],
    // `total` is read through plannedMinutes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids, courses, progress, now, total, logs],
  );

  if (!outlook) {
    return (
      <div className="py-6 text-center text-text-2">
        This exam has passed or isn't set any more.{' '}
        <Link to={`/class/${encodeURIComponent(code)}`} className="text-accent hover:underline">
          Back to {code}
        </Link>
      </div>
    );
  }

  const { exam, plan, lectures, minutes } = outlook;
  const date = new Date(outlook.at).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const when = outlook.days === 0 ? 'today' : outlook.days === 1 ? 'tomorrow' : `in ${outlook.days} days`;
  // The cut goes under the last lecture the time reaches any of.
  const lastReached = lectures.reduce((n, l, i) => (l.reached > 0 ? i : n), -1);
  // The day's time: the one chosen, or what Today plans when none is.
  const daily = outlook.total ?? minutes;
  const shared = minutes !== daily;
  const parts = lectures.reduce((n, l) => n + l.parts, 0);
  const reachedParts = lectures.reduce((n, l) => n + l.reached, 0);
  const first = today[0];
  // Under the last lecture the time reaches any of; over the first when it reaches none.
  const cut = (
    <li key="cut" className="flex items-center gap-3 py-2 text-text" aria-label={`${daily} minutes a day reach to here`}>
      <span className="flex-1 border-t-[1.5px] border-dashed border-text-2" aria-hidden="true" />
      <span className="mark shrink-0">{shared ? `your ${minutesWord(daily)}, shared,` : `${minutesWord(daily)} a day`} reach to here</span>
      <span className="flex-1 border-t-[1.5px] border-dashed border-text-2" aria-hidden="true" />
    </li>
  );

  return (
    <div className="mx-auto max-w-[44rem]">
      <Link to="/" className="tap-safe text-small text-text-3 hover:text-text">
        ← Today
      </Link>
      <h1 className="mt-2 font-display text-display font-semibold leading-tight text-text">
        {code} {exam.name}
      </h1>
      <p className="mark mt-1 text-text-3">
        {date} · {when}
      </p>
      <p className="mt-5 font-display text-heading leading-snug text-text">
        {outlook.fits || daily === 0 ? (
          daily === 0 ? (
            <>All of it takes {aboutTime(plan.perDay)} a day.</>
          ) : (
            <>Your {minutesWord(daily)} a day cover all of it.</>
          )
        ) : (
          <>
            Your {minutesWord(daily)} a day cover {shareWords(reachedParts, parts)}. All of it takes {aboutTime(plan.perDay)} a day.
          </>
        )}
      </p>
      {first && (
        <div className="mt-5 flex items-center gap-4 border-y border-border py-4">
          <span className="min-w-0 flex-1 text-small text-text-2">
            <span className="font-semibold text-text">Today:</span> {lectureName(first.title, code)}: {todayLine(first)}
            {today.length > 1 && `; then ${today.length - 1} more lecture${today.length === 2 ? '' : 's'}`}
          </span>
          <Link to={`/session/${first.id}/today?class=${encodeURIComponent(code)}&from=class`} className="press press-ink tap-safe shrink-0">
            Start
          </Link>
        </div>
      )}

      <section className="mt-8">
        <h2 className="mark mb-2 text-text-3">Your time a day</h2>
        <div role="radiogroup" aria-label="Minutes a day, all classes" className="flex flex-wrap gap-x-5 gap-y-2">
          {DAILY_CHOICES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={total === m}
              onClick={() => setTotal(m)}
              className={`tap-safe font-display text-body tabular-nums ${
                total === m ? 'text-accent underline decoration-accent decoration-2 underline-offset-4' : 'text-text-2 hover:text-text'
              }`}
            >
              {m < 90 ? `${m} min` : `${m / 60} hour${m === 60 ? '' : 's'}`.replace('1.5 hours', '1½ hours')}
            </button>
          ))}
        </div>
        <p className="mt-3 text-small text-text-3">
          {shared && <>It is shared with your other exams by how soon each is: about {minutes} min goes to this one today. </>}
          The time it takes counts learning {lectures.length === 1 ? 'it' : lectures.length === 2 ? 'both lectures' : `all ${lectures.length} lectures`} and the reviews that keep {lectures.length === 1 ? 'it' : 'them'} until the exam.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="mark mb-2 text-text-3">The lectures, in class order</h2>
        <ul className="border-t border-border">
          {lectures.map((l, i) => {
            const course = courses[l.id];
            const share = course ? studiedShare(course, progress[l.id] ?? EMPTY_PROGRESS) : 0;
            const fit = l.reached === l.parts ? 'fits' : l.reached === 0 ? "won't fit" : `${l.reached} of its ${l.parts} parts fit`;
            return [
              i === 0 && lastReached < 0 && !outlook.fits && daily > 0 && cut,
              <li key={l.id} className="border-b border-border">
                <Link to={`/study/${l.id}`} className="tap-safe group flex items-center gap-4 py-3">
                  <span className="mark w-8 shrink-0 text-text-3">{roman(i + 1)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-body font-semibold leading-snug text-accent group-hover:underline">{l.title}</span>
                    <span className="mt-1.5 block h-1.5 bg-border" aria-hidden="true">
                      <span className="block h-full bg-text-2" style={{ width: `${Math.round(share * 100)}%` }} />
                    </span>
                    <span className="mt-1 block text-small text-text-3">
                      {share === 0 ? 'not started' : share === 1 ? 'all studied' : `${Math.max(1, Math.floor(share * 100))}% studied`} · {fit}
                    </span>
                  </span>
                  <span className="shrink-0 text-text-3" aria-hidden="true">›</span>
                </Link>
              </li>,
              i === lastReached && !outlook.fits && daily > 0 && cut,
            ];
          })}
        </ul>
        {!outlook.fits && (
          <p className="mt-3 text-small text-text-3">
            What you've studied is kept up first, then the rest in class order: a part learned and reviewed holds better on the day than all of it seen once.
          </p>
        )}
      </section>

      <Link
        to={`/class/${encodeURIComponent(code)}/test?exam=${encodeURIComponent(exam.id)}`}
        className="tap-safe mt-8 flex items-center border-y border-border py-4 font-display text-body text-text hover:text-accent"
      >
        <span className="flex-1">Practice test for this exam</span>
        <span className="text-text-3" aria-hidden="true">›</span>
      </Link>
    </div>
  );
}
