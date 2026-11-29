/**
 * The practice test's setup: which kinds of question, how many, from which lectures, timed or not.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { lecturesIn, TEST_LENGTHS, type TestQuestion } from '@/lib/sessions/practiceTest';
import { ThumbBar } from '@/components/ThumbBar';
import { useMediaQuery, WIDE } from '@/lib/ui/useMediaQuery';
import { firstLine, TestKind, TEST_KINDS, kindOfQuestion, PACE_SECONDS } from './kinds';

/**
 * The test's setup (docs/proposals/practice.md): a rehearsal for the exam.
 * Answers are held to the end, as an exam holds them: feedback after a test
 * taught as well as feedback after each answer, or better (docs/evidence.md),
 * and marking as you go is what Practice is for, so the test is the one door
 * that behaves like the exam. What goes on it is ticked: the kinds (multiple
 * choice alone by default, as the owner set on 2026-10-26) and the sections
 * or lectures. A timer is the student's choice, suggested from the questions.
 */
export function Setup({
  header,
  pool: all,
  missedLast,
  fresh: isFresh,
  onStart,
}: {
  header: ReactNode;
  pool: TestQuestion[];
  missedLast: (q: TestQuestion) => boolean;
  fresh: (q: TestQuestion) => boolean;
  onStart: (chosen: TestQuestion[], n?: number, even?: boolean, minutes?: number) => void;
}) {
  const present = TEST_KINDS.filter((k) => all.some((q) => kindOfQuestion(q) === k.value));
  const [kinds, setKinds] = useState<TestKind[]>(() => (present.some((k) => k.value === 'mcq') ? ['mcq'] : present.map((k) => k.value)));
  // Where: a lecture's sections, or a class's lectures, ticked.
  const byLecture = lecturesIn(all) > 1;
  const placeOf = (q: TestQuestion) => (byLecture ? q.courseId : q.sectionId);
  const places = useMemo(() => {
    const seen = new Map<string, string>();
    for (const q of all) if (!seen.has(placeOf(q))) seen.set(placeOf(q), byLecture ? q.lecture : q.section);
    return [...seen];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, byLecture]);
  const [off, setOff] = useState<string[]>([]);
  const pool = all.filter((q) => kinds.includes(kindOfQuestion(q)) && !off.includes(placeOf(q)));
  const missed = pool.filter(missedLast).length;
  const fresh = pool.filter(isFresh).length;
  const lengths = TEST_LENGTHS.filter((n) => n < pool.length);
  const [picked, setLength] = useState<number | undefined>(lengths[0]);
  // A length another choice offered may be past this one's questions.
  const length = picked != null && picked >= pool.length ? lengths[0] : picked;
  const [even, setEven] = useState(false);
  const lectures = lecturesIn(pool);
  const asked = length ?? pool.length;
  const suggested = pool.length
    ? Math.max(5, Math.ceil(((pool.reduce((a, q) => a + PACE_SECONDS[kindOfQuestion(q)], 0) / pool.length) * asked) / 60 / 5) * 5)
    : 0;
  const [timed, setTimed] = useState(false);
  const [minutes, setMinutes] = useState<number | null>(null);
  const limit = minutes ?? suggested;
  const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const wide = useMediaQuery(WIDE);

  const row = `flex flex-col gap-y-1 border-b border-border py-5 ${wide ? '' : 'sm:flex-row sm:items-baseline sm:gap-x-3'}`;
  const lab = `mark shrink-0 text-text-3 ${wide ? '' : 'sm:w-20'}`;
  const oneOf = <T,>(choices: { value: T; label: string }[], value: T, set: (v: T) => void) => (
    <div className="flex flex-wrap items-baseline gap-x-1 gap-y-1">
      {choices.map((c, i) => (
        <span key={c.label} className="flex items-baseline">
          <button
            type="button"
            aria-pressed={value === c.value}
            onClick={() => set(c.value)}
            className={`tap-safe px-0.5 text-small transition-colors ${value === c.value ? 'text-accent' : 'text-text-2 hover:text-text'}`}
          >
            <span className={value === c.value ? 'underline decoration-accent decoration-2 underline-offset-4' : ''}>{c.label}</span>
          </button>
          {i < choices.length - 1 && <span className="ml-1 text-text-3">·</span>}
        </span>
      ))}
    </div>
  );

  const body = (
    <>
      <p className="mt-4 max-w-prose text-small text-text-2">
        Answers held to the end, then your score and every question you missed.
        {kinds.includes('written') && ' Short and long answers are written, then you tick each point of the model answer you made.'}
        {kinds.includes('problem') && ' Problems are worked out: a number or a short answer is checked, anything else you check against the steps.'}
        {firstLine(pool.length, missed, fresh)}
      </p>
      <div className="mt-6 border-t border-border">
        {present.length > 1 && (
          <fieldset className={row}>
            <legend className={`mark float-left shrink-0 text-text-3 ${wide ? '' : 'sm:w-20'}`}>On it</legend>
            <div className="clear-left flex flex-wrap gap-x-4 sm:clear-none">
              {present.map((k) => (
                <label key={k.value} className="tap-safe flex cursor-pointer items-baseline gap-2 py-1 text-small text-text">
                  <input type="checkbox" checked={kinds.includes(k.value)} onChange={() => setKinds((ks) => toggle(ks, k.value))} className="accent-accent" />
                  {k.label}
                  <span className="text-xs tabular-nums text-text-3">{all.filter((q) => kindOfQuestion(q) === k.value).length}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {places.length > 1 && (
          <div className={row}>
            <span className={lab}>From</span>
            <details className="min-w-0 flex-1">
              <summary className="tap-safe cursor-pointer text-small text-text-2 hover:text-text">
                {off.length ? `${places.length - off.length} of ${places.length}` : `All ${places.length}`} {byLecture ? 'lectures' : 'sections'}
              </summary>
              <div className="mt-2">
                {places.map(([key, name], i) => (
                  <label key={key} className="tap-safe flex cursor-pointer items-baseline gap-2 py-1 text-small text-text">
                    <input type="checkbox" checked={!off.includes(key)} onChange={() => setOff((o) => toggle(o, key))} className="accent-accent" />
                    <span className="min-w-0 flex-1">
                      {byLecture ? '' : `${i + 1}. `}
                      {name}
                    </span>
                  </label>
                ))}
              </div>
            </details>
          </div>
        )}
      </div>
      {pool.length === 0 ? (
        <p className="border-b border-border py-3 text-small text-text-2">
          {kinds.length && off.length < places.length
            ? 'There are no medium or hard questions of those kinds here yet. Add questions, on the lecture page, can write some.'
            : 'Tick at least one kind and one part.'}
        </p>
      ) : (
        <>
          <div className={row}>
            <span className={lab}>Questions</span>
            {oneOf([...lengths, undefined].map((n) => ({ value: n, label: n == null ? `All ${pool.length}` : String(n) })), length, setLength)}
          </div>
          {/* A drawn test shares itself by how many questions each lecture
              has; an exam often gives each lecture a similar share instead. */}
          {lectures > 1 && length != null && (
            <div className={row}>
              <span className={lab}>Lectures</span>
              {oneOf(
                [
                  { value: false, label: 'Each by its size' },
                  { value: true, label: 'Each the same' },
                ],
                even,
                setEven,
              )}
            </div>
          )}
          <div className={row}>
            <span className={lab}>Timer</span>
            <div className="min-w-0">
              {oneOf(
                [
                  { value: false, label: 'None' },
                  { value: true, label: 'Timed' },
                ],
                timed,
                setTimed,
              )}
              {timed && (
                <label className="mt-2 flex items-baseline gap-2 text-small text-text-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={300}
                    value={limit}
                    onChange={(e) => setMinutes(Math.max(1, Math.min(300, Number(e.target.value) || 1)))}
                    className="field w-20 text-small"
                  />
                  minutes. Suggested from the questions at about exam pace; when time is up the test ends and is marked.
                </label>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
  const start = (
    <button type="button" onClick={() => onStart(pool, length, even, timed ? limit : undefined)} className="press press-ink tap-safe">
      Start the test
    </button>
  );

  if (wide) {
    // A plain preview of the test it will make, held beside the choices.
    const line = (k: string, v: ReactNode) => (
      <li className="flex items-baseline gap-4 border-b border-border py-2 text-small">
        <span className="mark w-16 shrink-0 text-text-3">{k}</span>
        <span className="min-w-0 flex-1 text-text">{v}</span>
      </li>
    );
    const drawn = present.filter((k) => kinds.includes(k.value)).map((k) => (asked < pool.length ? k.label : `${k.label} ${pool.filter((q) => kindOfQuestion(q) === k.value).length}`));
    return (
      <div>
        {header}
        <div className="mt-6 flex gap-10">
          <aside aria-label="The test it will make" className="sticky top-6 w-[22rem] shrink-0 self-start">
            <h2 className="mark mb-1 text-text-3">The test</h2>
            <ul className="border-t border-border">
              {line('Asks', pool.length ? <span className="font-display text-heading tabular-nums">{asked} question{asked === 1 ? '' : 's'}</span> : 'Nothing yet')}
              {line('Kinds', drawn.length ? drawn.join(', ') : 'None ticked')}
              {line('From', `${places.length - off.length} of ${places.length} ${byLecture ? 'lectures' : 'sections'}`)}
              {line('Timer', timed && pool.length ? `${limit} minutes` : 'None')}
              {pool.length > 0 && firstLine(pool.length, missed, fresh) && line('Order', firstLine(pool.length, missed, fresh).trim())}
            </ul>
            {pool.length > 0 && <div className="mt-5">{start}</div>}
          </aside>
          <div className="min-w-0 flex-1 border-l border-border pl-10">{body}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-24">
      {header}
      {body}
      {pool.length > 0 && <ThumbBar>{start}</ThumbBar>}
    </div>
  );
}
