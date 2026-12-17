import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useCoursesStore } from '@/store/courses';
import { recordAnswers } from '@/store/session';
import { isMissed, useProgressStore } from '@/store/progress';
import { classExams, lecturesOf } from '@/lib/progress/classExams';
import { answeredRight, DONT_KNOW, drawTest, isMultiAnswer, isProblem, isWritten, testPool, type TestAnswer, type TestQuestion, type TestScope } from '@/lib/sessions/practiceTest';
import { checkAnswer } from '@/lib/grading/problemAnswer';
import { answerPoints } from '@/lib/grading/answerPoints';
import { termPicked } from '@/lib/sessions/mixUps';
import { onlyStudies, studiesIn } from '@/lib/lecture/studies';
import type { Course } from '@/schema/course';
import { isAnswered } from './test/kinds';
import { Setup } from './test/Setup';
import { Taking, HandIn } from './test/Taking';
import { Results, Marking } from './test/Results';

/**
 * "/study/:id/test" (one lecture, `?section=` for one section) and
 * "/class/:code/test" (`?exam=` for what one exam covers, else the whole
 * class): a practice test.
 *
 * The exam rehearsal (docs/proposals/practice.md): a question, its options,
 * Back and Next, nothing marked until the test ends, timed if the student
 * sets a time. Marking each answer as it is given is Practice's job; the
 * test was that way from 2026-10-26 until Practice took it on (2026-11-03).
 * The end shows the score, each section's share, and every miss with why,
 * the right answer and the passage from the notes. The answers count as
 * practice like any other (recordAnswer), so Today knows what the test found.
 */
export function TestRoute() {
  const { id, code } = useParams<{ id?: string; code?: string }>();
  const [search] = useSearchParams();
  const courses = useCoursesStore((s) => s.courses);
  const sectionId = search.get('section');
  const examId = search.get('exam');
  // "?study=all|<key>": only the questions on studies (lib/lecture/studies.ts).
  const study = search.get('study') || null;
  // Judged as of opening the page; rendering must not read the clock.
  const [now] = useState(Date.now);

  const { scopes, title, back, backLabel } = useMemo(() => {
    // A studies choice keeps only its cards; a lecture with none of them gives none.
    const onlyOf = (course: Course) => onlyStudies(course, study);
    if (id) {
      const course = courses[id];
      if (!course) return { scopes: [] as TestScope[], title: '', back: '/', backLabel: 'Library' };
      const section = sectionId ? course.sections.find((s) => s.id === sectionId) : undefined;
      const studyName = study === 'all' ? 'every study' : study ? studiesIn(course).find((s) => s.key === study)?.label : undefined;
      return {
        scopes: [{ courseId: id, course, covers: section ? [section.id] : ('all' as const), only: onlyOf(course) }],
        title: section ? `${course.metadata.title}: ${section.title}` : studyName ? `${course.metadata.title}: ${studyName}` : course.metadata.title,
        back: `/study/${id}/practice`,
        backLabel: 'Practice',
      };
    }
    const lectures = code ? lecturesOf(courses, code) : [];
    const exam = examId ? classExams(lectures, now).find((e) => e.id === examId) : undefined;
    return {
      scopes: lectures
        .filter(([lid]) => !exam || exam.covers[lid])
        .map(([lid, course]) => ({ courseId: lid, course, covers: exam ? exam.covers[lid] : ('all' as const), only: onlyOf(course) })),
      title: [code, exam?.name, study ? 'every study' : null].filter(Boolean).join(' · '),
      back: `/class/${encodeURIComponent(code ?? '')}`,
      backLabel: code ?? 'Class',
    };
  }, [id, code, courses, sectionId, examId, study, now]);

  const pool = useMemo(() => testPool(scopes), [scopes]);
  const scopeKey = `${id ? `lecture:${id}:${sectionId ?? ''}` : `class:${code ?? ''}:${examId ?? ''}`}${study ? `:study:${study}` : ''}`;

  const header = (
    <>
      <Link to={back} className="tap-safe inline-flex items-center text-sm text-text-2 hover:text-text">
        ← {backLabel}
      </Link>
      <h1 className="mt-4 font-display text-display font-semibold text-text">Practice test</h1>
      <p className="mt-1 text-small text-text-2">{title}</p>
    </>
  );

  // Keyed by what the test covers, so a different lecture, section or exam
  // starts from its own saved test, never from another's.
  return (
    <TestRun
      key={scopeKey}
      storageKey={`arborous:test:${scopeKey}`}
      pool={pool}
      header={header}
      back={back}
    />
  );
}

/**
 * A test in progress, or its results, kept until the student starts a new
 * one. A phone reloads the app when it has been in the background a while
 * (switching to the slides and back is enough), and Leave is one tap; either
 * used to throw away every answer. Questions are stored by id and looked up
 * again, so an edited lecture drops only what no longer exists.
 */
interface SavedTest {
  refs: { courseId: string; itemId: string }[];
  answers: TestAnswer[];
  /** When each answer was picked: an answer older than the card's latest study is not recorded over it. */
  answeredAt?: (number | null)[];
  /** Each written question's ticked points, once marked. */
  marks?: (boolean[] | null)[];
  /** Ended, and the written answers being ticked. */
  marking?: boolean;
  /** Each question marked as it was answered: right or wrong shown, the answer kept. */
  checked?: boolean[];
  /** Answers at the end, as an exam gives them, rather than as each is answered. */
  atEnd?: boolean;
  /** Orders this test's options (lib/sessions/optionOrder), so a reload shows them as before. */
  seed?: string;
  /** A timed test's end, as a time: leaving does not stop the clock, as an exam's does not. */
  endsAt?: number | null;
  /** Questions marked to come back to, as a pencilled "?" beside one on paper. */
  flagged?: boolean[];
  at: number;
  done: boolean;
  recorded: boolean;
  savedAt?: number;
}

/** A test left longer than this starts fresh: what it found is out of date. */
const KEEP_DAYS = 14;

function loadTest(key: string, pool: TestQuestion[]): (Omit<SavedTest, 'refs'> & { test: TestQuestion[] }) | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedTest;
    if (!saved.savedAt || Date.now() - saved.savedAt > KEEP_DAYS * 86_400_000) return null;
    const byRef = new Map(pool.map((q) => [`${q.courseId}/${q.item.id}`, q]));
    const test: TestQuestion[] = [];
    const answers: TestAnswer[] = [];
    const answeredAt: (number | null)[] = [];
    const marks: (boolean[] | null)[] = [];
    const checked: boolean[] = [];
    const flagged: boolean[] = [];
    saved.refs.forEach((r, i) => {
      const q = byRef.get(`${r.courseId}/${r.itemId}`);
      if (q) {
        test.push(q);
        const a = saved.answers[i];
        const ok =
          q.item.type === 'mcq'
            ? typeof a === 'number' && a >= DONT_KNOW && a < q.item.options.length
            : q.item.type === 'multi'
              ? a === DONT_KNOW || isMultiAnswer(a, q.item.options.length)
              : typeof a === 'string' || a === DONT_KNOW;
        answers.push(ok ? a : null);
        answeredAt.push(ok ? (saved.answeredAt?.[i] ?? saved.savedAt ?? null) : null);
        // Ticks only while the card still has that many points.
        const m = saved.marks?.[i];
        const points = isWritten(q.item) ? answerPoints(q.item)?.points.length : undefined;
        marks.push(Array.isArray(m) && m.length === points ? m.map(Boolean) : null);
        checked.push(ok && !!saved.checked?.[i]);
        flagged.push(!!saved.flagged?.[i]);
      }
    });
    if (!test.length) return null;
    return {
      test,
      answers,
      answeredAt,
      marks,
      checked,
      flagged,
      atEnd: !!saved.atEnd,
      endsAt: typeof saved.endsAt === 'number' ? saved.endsAt : null,
      marking: !!saved.marking,
      seed: typeof saved.seed === 'string' ? saved.seed : String(saved.savedAt),
      at: Math.min(Math.max(0, saved.at | 0), test.length - 1),
      done: !!saved.done,
      recorded: !!saved.recorded,
      savedAt: saved.savedAt,
    };
  } catch {
    return null;
  }
}

function TestRun({ storageKey, pool, header, back }: { storageKey: string; pool: TestQuestion[]; header: ReactNode; back: string }) {
  // Read once: re-reading the store as answers are recorded must not
  // reshuffle the questions under the student.
  const [saved] = useState(() => loadTest(storageKey, pool));
  const [test, setTest] = useState<TestQuestion[] | null>(saved?.test ?? null);
  const [answers, setAnswers] = useState<TestAnswer[]>(saved?.answers ?? []);
  const [answeredAt, setAnsweredAt] = useState<(number | null)[]>(saved?.answeredAt ?? []);
  const [marks, setMarks] = useState<(boolean[] | null)[]>(saved?.marks ?? []);
  const [checked, setChecked] = useState<boolean[]>(saved?.checked ?? []);
  const [flagged, setFlagged] = useState<boolean[]>(saved?.flagged ?? []);
  /** Ending with questions blank or marked: looked over first, as a paper is before it is handed in. */
  const [review, setReview] = useState(false);
  const [atEnd, setAtEnd] = useState(saved?.atEnd ?? false);
  const [endsAt, setEndsAt] = useState<number | null>(saved?.endsAt ?? null);
  /** A timed test's time left, in ms, read by the tick below (rendering does not read the clock). */
  const [left, setLeft] = useState<number | null>(null);
  const [marking, setMarking] = useState(saved?.marking ?? false);
  const [seed, setSeed] = useState(saved?.seed ?? '');
  const [at, setAt] = useState(saved?.at ?? 0);
  const [done, setDone] = useState(saved?.done ?? false);
  const recorded = useRef(saved?.recorded ?? false);
  // What a new test asks first (lib/sessions/practiceTest drawTest): what was got
  // wrong last time, a miss or "I don't know", in a test or anywhere; then
  // what has not been on a test; then what was on one longest ago. A miss
  // that went to the back as "tested" never came round again (the owner,
  // 2026-10-26: "Remember, ADAPTIVE").
  const byCourse = useProgressStore((s) => s.byCourse);
  const recordOf = (q: TestQuestion) => byCourse[q.courseId]?.[q.item.id];
  const missedLast = (q: TestQuestion) => isMissed(recordOf(q));
  const firstBy = (q: TestQuestion) => (missedLast(q) ? -1 : (recordOf(q)?.testedAt ?? 0));

  useEffect(() => {
    try {
      if (!test) localStorage.removeItem(storageKey);
      else {
        const refs = test.map((q) => ({ courseId: q.courseId, itemId: q.item.id }));
        const record: SavedTest = { refs, answers, answeredAt, marks, checked, flagged, atEnd, endsAt, marking, seed, at, done, recorded: recorded.current, savedAt: Date.now() };
        localStorage.setItem(storageKey, JSON.stringify(record));
      }
    } catch {
      // Storage full or blocked: the test still works, it just won't survive a reload.
    }
  }, [storageKey, test, answers, answeredAt, marks, checked, flagged, atEnd, endsAt, marking, seed, at, done]);

  // A timed test counts down while it is being taken; at zero it ends and is
  // marked, as an exam is collected when time is called.
  const running = !!test && !done && !marking && endsAt != null;
  const endRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const ms = endsAt! - Date.now();
      setLeft(Math.max(0, ms));
      if (ms <= 0) endRef.current();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [running, endsAt]);

  /** A new test: answers at the end; `minutes` when timed. A retake of the missed keeps no timer. */
  const start = (questions: TestQuestion[], minutes?: number) => {
    setTest(questions);
    setAtEnd(true);
    setEndsAt(minutes ? Date.now() + minutes * 60_000 : null);
    setAnswers(questions.map(() => null));
    setAnsweredAt(questions.map(() => null));
    setMarks(questions.map(() => null));
    setChecked(questions.map(() => false));
    setFlagged(questions.map(() => false));
    setReview(false);
    setMarking(false);
    setSeed(Math.random().toString(36));
    setAt(0);
    setDone(false);
    recorded.current = false;
    window.scrollTo(0, 0);
  };

  const finish = () => {
    if (!test) return;
    if (!recorded.current) {
      recorded.current = true;
      // Only what was answered: a blank says nothing about memory. And not
      // over newer study: a test left on Monday and marked on Wednesday must
      // not put Monday's miss on top of Tuesday's right answer.
      const progress = useProgressStore.getState();
      // When each card was last studied before this test is recorded.
      const studied = test.map((q) => progress.getProgress(q.courseId)[q.item.id]?.lastSeen ?? 0);
      // A written question answered in the head and ticked at the end was
      // answered while the test was being taken: its last answer's time, so
      // newer study elsewhere still wins.
      const lastAnswer = Math.max(0, ...answeredAt.map((t) => t ?? 0));
      // A written question counts once something was written or a point
      // ticked (answered in the head); left blank, it says nothing either.
      // A problem counts once an answer the checker can read was typed.
      const answered = test.map((q, i) =>
        isWritten(q.item)
          ? answers[i] === DONT_KNOW || !!(typeof answers[i] === 'string' && (answers[i] as string).trim()) || !!marks[i]?.some(Boolean)
          : isProblem(q.item)
            ? answers[i] === DONT_KNOW || (typeof answers[i] === 'string' && checkAnswer(q.item, answers[i] as string) !== null)
            : answers[i] != null,
      );
      recordAnswers(
        test.flatMap((q, i) => {
          const chose = answers[i];
          const ticks = marks[i];
          const when = answeredAt[i] ?? (answered[i] ? lastAnswer : 0);
          const seen = studied[i];
          if (!(answered[i] && seen < when)) return [];
          const got = answeredRight(q.item, chose ?? '', ticks);
          // A question still marked "?" when handed in was not sure, as on
          // paper; any other answered multiple choice was. Logged, not
          // scheduled on (docs/proposals/understanding.md).
          const sure = (q.item.type === 'mcq' || q.item.type === 'multi') && chose !== DONT_KNOW ? !flagged[i] : undefined;
          return [{ courseId: q.courseId, item: q.item, got, sure, mode: 'test' }];
        }),
      );
      // On a test now, newer study or not: the next test asks the others first.
      const testedNow = Date.now();
      const byLecture = new Map<string, string[]>();
      test.forEach((q, i) => {
        if (answered[i]) byLecture.set(q.courseId, [...(byLecture.get(q.courseId) ?? []), q.item.id]);
      });
      for (const [courseId, ids] of byLecture) progress.noteTested(courseId, ids, testedNow);
      // A wrong pick that is another term of the lecture (lib/sessions/mixUps), under
      // the same rule: not over newer study of that card.
      const { courses } = useCoursesStore.getState();
      test.forEach((q, i) => {
        const chose = answers[i];
        const course = courses[q.courseId];
        if (q.item.type !== 'mcq' || typeof chose !== 'number' || !course) return;
        if (studied[i] >= (answeredAt[i] ?? 0)) return;
        const other = termPicked(course, q.item, chose);
        if (other) progress.noteConfusion(q.courseId, q.item.id, other);
      });
    }
    setMarking(false);
    setDone(true);
    window.scrollTo(0, 0);
  };

  // Written answers not yet checked are ticked at the end, then the score.
  const unmarked = (test ?? []).some((q, i) => isWritten(q.item) && !checked[i] && answers[i] != null && answers[i] !== '');
  const end = () => {
    if (!test) return;
    if (unmarked && !marking) {
      setMarking(true);
      window.scrollTo(0, 0);
    } else finish();
  };

  // The clock calls the latest end(), kept here after each render.
  useLayoutEffect(() => {
    endRef.current = end;
  });

  const tick = (i: number, k: number) =>
    setMarks((m) => {
      if (!test) return m;
      const item = test[i].item;
      const n = isWritten(item) ? (answerPoints(item)?.points.length ?? 0) : 0;
      const ticks = m[i] ?? Array.from({ length: n }, () => false);
      return test.map((_, j) => (j === i ? ticks.map((v, p) => (p === k ? !v : v)) : (m[j] ?? null)));
    });
  // Marked now: right or wrong shown, and the answer kept as it is.
  const check = () => setChecked((c) => (test ?? []).map((_, n) => n === at || !!c[n]));

  if (!test)
    return (
      <Setup
        header={header}
        pool={pool}
        missedLast={missedLast}
        fresh={(q) => !missedLast(q) && !recordOf(q)?.testedAt}
        onStart={(chosen, n, even, minutes) => start(drawTest(chosen, n, even, firstBy), minutes)}
      />
    );
  if (done) {
    return (
      <Results
        header={header}
        test={test}
        answers={answers}
        marks={marks}
        flagged={flagged}
        onRetakeMissed={(missed) => start(drawTest(missed))}
        onNew={() => setTest(null)}
      />
    );
  }
  if (marking) {
    return (
      <Marking
        header={header}
        test={test}
        answers={answers}
        marks={marks}
        checked={checked}
        onTick={tick}
        onDone={finish}
      />
    );
  }
  /** Ending: blank or marked questions are looked over first; time running out hands it in as it is. */
  const handIn = () => {
    const open = test.some((_, n) => !isAnswered(answers[n]) || flagged[n]);
    if (open && !review) setReview(true);
    else {
      setReview(false);
      end();
    }
  };
  if (review) {
    return (
      <HandIn
        test={test}
        answers={answers}
        flagged={flagged}
        left={endsAt != null ? left : null}
        onJump={(n) => {
          setAt(n);
          setReview(false);
        }}
        onBack={() => setReview(false)}
        onEnd={handIn}
      />
    );
  }
  return (
    <Taking
      test={test}
      at={at}
      answers={answers}
      flagged={flagged}
      onFlag={() => setFlagged((f) => test.map((_, n) => (n === at ? !f[n] : !!f[n])))}
      onJump={setAt}
      marks={marks}
      shown={!!checked[at]}
      instant={!atEnd}
      left={endsAt != null ? left : null}
      unmarked={unmarked}
      seed={seed}
      onPick={(a, andCheck) => {
        if (checked[at]) return;
        setAnswers((x) => test.map((_, n) => (n === at ? a : (x[n] ?? null))));
        setAnsweredAt((t) => test.map((_, n) => (n === at ? Date.now() : (t[n] ?? null))));
        if (andCheck && !atEnd) check();
      }}
      onCheck={check}
      onTick={(k) => tick(at, k)}
      onBack={() => setAt((n) => Math.max(0, n - 1))}
      onNext={() => (at + 1 < test.length ? setAt(at + 1) : handIn())}
      onEnd={handIn}
      backTo={back}
    />
  );
}
