import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCoursesStore } from '@/store/courses';
import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { EMPTY_PROGRESS, useProgressStore } from '@/store/progress';
import { useResumeStore } from '@/store/resume';
import { useListKeys } from '@/lib/ui/useListKeys';
import { beginWriteCheck, writesLanded } from '@/lib/data/safeStorage';
import { toast } from '@/store/toast';
import { Icon } from '@/components/Icon';
import { Sprig } from '@/components/Sprig';
import { LazyTree } from '@/components/LazyTree';
import { scoredEntries } from '@/lib/progress/scored';
import { studiedLabel } from '@/lib/progress/studied';
import { isDueFor } from '@/lib/scheduling/memory';
import { sectionStats } from '@/lib/progress/sectionStats';
import { NewCourseDialog } from '@/components/NewCourseDialog';
import { examRule } from '@/lib/scheduling/exam';
import { KeepSafe } from '@/components/KeepSafe';
import { RestoreButton } from '@/components/Backup';
import { measuredPace, useStudyLogStore } from '@/store/studyLog';
import { todayAcrossCourses } from '@/lib/scheduling/libraryToday';
import { plannedMinutes, studiedToday } from '@/lib/scheduling/todaySitting';
import { usePlanStore, DAILY_CHOICES } from '@/store/plan';
import { todaySuggestions } from '@/lib/scheduling/todaySuggestions';
import { roman } from '@/lib/lecture/roman';
import { toastNotesFromAI } from '@/lib/lecture/notesFromAI';
import { ThumbBar } from '@/components/ThumbBar';
import { useMediaQuery, WIDE, FINE_POINTER } from '@/lib/ui/useMediaQuery';
import { useLibraryStore, isPutAway } from '@/store/library';
import { groupsOf, numberOrder, putAway } from '@/lib/library/arrange';
import { NumberOrder } from '@/components/NumberOrder';
import { removeLecture } from '@/lib/library/removeLecture';
import { ArrangeTree } from '@/components/ArrangeTree';
import { useLongPress, type Held } from '@/lib/ui/useLongPress';
import { HoldHint } from '@/components/HoldHint';
import { useHeldBefore } from '@/lib/ui/useHeldBefore';
import { ArrangeSheet, type ArrangeTarget } from '@/components/ArrangeSheet';
import { classOf, lectureName } from '@/lib/progress/classExams';
import { useExamOutlooks } from '@/lib/ui/useExamOutlooks';
import { outlookLine } from '@/lib/scheduling/examOutlook';

/** The classes open on the library, on this device. */
const OPEN_KEY = 'arborous:library-open';

const STORAGE_FULL =
  "Browser storage is full, so this wasn't saved. It will disappear when you reload. Export a lecture you've finished and remove it, then try again.";

/** A course's totals, aggregated from the same per-section figures the course page uses. */
function courseTotals(course: Course, progress: Record<string, ItemResult>, now: number) {
  const exam = examRule(course, progress, now);
  let due = 0;
  let total = 0;
  let got = 0;
  let attempts = 0;
  for (const section of course.sections) {
    const stats = sectionStats(section, progress);
    total += stats.total;
    got += stats.got;
    attempts += stats.got + stats.missed;
    for (const { id } of scoredEntries(section.items)) if (isDueFor(progress[id], now, exam.forItem(id))) due++;
  }
  return { total, due, accuracy: attempts > 0 ? Math.round((got / attempts) * 100) : null };
}

/** "/" — the course library: upload, search/tag filter, open, and quietly-hidden delete-with-undo. */
export function LibraryRoute() {
  const courses = useCoursesStore((s) => s.courses);
  const allProgress = useProgressStore((s) => s.byCourse);
  // Due is judged as of opening the library; rendering must not read the clock.
  const [now] = useState(Date.now);
  const importCourse = useCoursesStore((s) => s.importCourse);
  const inputRef = useRef<HTMLInputElement>(null);
  const classOrder = useLibraryStore((s) => s.classOrder);
  const putAwayKeys = useLibraryStore((s) => s.putAway);
  // The student's order: classes as they arranged them, each class's
  // lectures in the order of the courses record, then lectures with no class.
  const groups = useMemo(() => groupsOf(courses, classOrder), [courses, classOrder]);
  const ordered = useMemo(() => groups.flatMap((g) => g.ids), [groups]);
  // Put away (a finished class, a lecture done with): out of Today and the
  // list, kept with its progress under Put away at the bottom.
  const ids = useMemo(
    () => ordered.filter((id) => !isPutAway(putAwayKeys, id, classOf(courses[id]))),
    [ordered, putAwayKeys, courses],
  );
  const awayIds = ordered.filter((id) => !ids.includes(id));
  const [arranging, setArranging] = useState(false);
  const [heldBefore, markHeld] = useHeldBefore();
  // On a phone, a held lecture or class is picked up and follows the finger
  // into the arranging list; on a computer, the Arrange button (the owner,
  // 2026-12-06).
  const [pickUp, setPickUp] = useState<{ key: string; held: Held } | null>(null);
  const holdToArrange = useLongPress((held) => {
    const key = (held.origin as Element).closest?.('[data-arrange-key]')?.getAttribute('data-arrange-key');
    setPickUp(key ? { key, held } : null);
    setArranging(true);
    markHeld();
  });
  const mouse = useMediaQuery(FINE_POINTER);
  const [editing, setEditing] = useState<ArrangeTarget | null>(null);
  const bookmarks = useResumeStore((s) => s.byCourse);
  // J and K through the lectures, / to search (a computer's keyboard).
  useListKeys();
  // Two to four suggestions, each into one way to study (lib/scheduling/todaySuggestions).
  // What each lecture's Today would review, the count its Review opens: the
  // raw number due said "20 to review" and opened a sitting of 2 (shakedown,
  // 2026-11-29). The same call the class page makes.
  const total = usePlanStore((s) => s.total);
  const logs = useStudyLogStore((s) => s.byCourse);
  const pace = useMemo(() => measuredPace(logs), [logs]);
  const reviewIn = useMemo(
    () =>
      new Map(
        todayAcrossCourses(Object.fromEntries(ids.map((id) => [id, courses[id]])), allProgress, now, (id) => plannedMinutes(id, now), pace, (id) => studiedToday(id, now)).map((t) => [t.id, t.review]),
      ),
    // `total` is read through plannedMinutes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids, courses, allProgress, now, total, pace],
  );
  const suggestions = useMemo(
    () =>
      todaySuggestions(
        ids.map((id) => {
          const progress = allProgress[id] ?? EMPTY_PROGRESS;
          return {
            id,
            course: courses[id],
            due: reviewIn.get(id) ?? 0,
            started: Object.values(progress).some((r) => r.got + r.missed > 0),
            learnUnderWay: bookmarks[id]?.mode === 'learn',
          };
        }),
        now,
      ),
    [ids, courses, allProgress, bookmarks, now, reviewIn],
  );

  // The first run ends on New lecture: it sends the student here with ?new=1.
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (params.get('new') !== '1') return;
    // The library may already be under the first run, so the param is read as it arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCreating(true);
    const rest = new URLSearchParams(params);
    rest.delete('new');
    setParams(rest, { replace: true });
  }, [params, setParams]);
  const [search, setSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [showTags, setShowTags] = useState(false);

  const allTags = useMemo(
    () => [...new Set(ids.flatMap((id) => courses[id].metadata.tags ?? []))].sort(),
    [ids, courses],
  );
  // A student's courses group by the class they belong to, not by topic
  // tags: five courses already carried twenty-odd tags, a wall that pushed
  // the list itself off a phone screen. Classes come first and stay short.
  const allClasses = useMemo(
    () => [...new Set(ids.map((id) => classOf(courses[id])).filter((c): c is string => !!c))],
    [ids, courses],
  );

  const isFiltering = search.trim() !== '' || selectedTags.size > 0 || selectedClass !== null;
  // Each class folded under its name, its lectures shown when opened (the
  // owner, 2026-11-22: the library should not "show every single lecture
  // under every course"). Which ones are open is remembered on this device.
  const [openClasses, setOpenClasses] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]') as string[]);
    } catch {
      return new Set();
    }
  });
  const toggleClass = (code: string) =>
    setOpenClasses((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
      } catch {
        // Not remembered, still open.
      }
      return next;
    });
  /** Lecture number within its class (the owner, 2026-11-22: "each class starts from 1"), or among those with none. */
  const numberIn = (id: string) => {
    const code = classOf(courses[id]);
    return ordered.filter((i) => classOf(courses[i]) === code).indexOf(id) + 1;
  };

  const filteredIds = (search.trim() ? ordered : ids).filter((id) => {
    const c = courses[id];
    const text = search.trim().toLowerCase();
    const haystack = [c.metadata.title, c.metadata.course_code, c.metadata.subject, ...(c.metadata.tags ?? [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const matchesText = !text || haystack.includes(text);
    const matchesTags = selectedTags.size === 0 || (c.metadata.tags ?? []).some((t) => selectedTags.has(t));
    const matchesClass = selectedClass === null || classOf(c) === selectedClass;
    return matchesText && matchesTags && matchesClass;
  });
  // Already in the student's order: classes together, as they arranged them.

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  // Several files at once (the owner, 2026-12-11): a unit's lectures come
  // back from the AI together, and picking them one by one was a chore.
  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!files.length) return;
    // The upload has to report on the WRITE, not just the parse: with storage
    // full the course lands in memory, shows in the library, and is gone on
    // the next reload. Saying "uploaded" then is simply untrue.
    beginWriteCheck();
    const had = new Set(Object.keys(useCoursesStore.getState().courses));
    const added: { id: string; course: Course; warning?: string }[] = [];
    const failed: { name: string; error: string }[] = [];
    // One at a time: two lectures of a class with the same code must each get their own id.
    for (const file of files) {
      const imported = await importCourse(file);
      if (imported.ok) added.push(imported);
      else failed.push({ name: file.name, error: imported.error });
    }
    // Read AFTER the awaits: importCourse reads the file first, so the write
    // it triggers has not happened by the time the call returns.
    const ok = writesLanded();
    if (added.length && !ok) {
      toast(STORAGE_FULL, { type: 'error', duration: 12000 });
      return;
    }
    if (files.length === 1) {
      if (failed.length) toast(failed[0].error, { type: 'error' });
      else if (added[0].warning) toast(added[0].warning, { type: 'info', duration: 30000 });
      else {
        // Same title replaces the course in place (see addCourse): say so, since
        // a student re-uploading a fixed file wants to know it didn't duplicate.
        const title = added[0].course.metadata.title || 'Lecture';
        toast(had.has(added[0].id) ? `"${title}" updated. Your progress on it is kept.` : `"${title}" uploaded.`, { type: 'success' });
        toastNotesFromAI(added[0].course, added[0].id);
      }
      return;
    }
    // Several: one line for what arrived, one per file that did not.
    if (added.length) {
      const updated = added.filter((a) => had.has(a.id)).length;
      const fresh = added.length - updated;
      const parts = [fresh && `${fresh} lecture${fresh === 1 ? '' : 's'} uploaded`, updated && `${updated} updated with progress kept`].filter(Boolean);
      toast(`${parts.join(', ')}.`, { type: 'success' });
    }
    // A file cut off before its end still loads, and says which, as one alone does.
    for (const a of added) if (a.warning) toast(`"${a.course.metadata.title || 'Lecture'}": ${a.warning}`, { type: 'info', duration: 30000 });
    // Which file was left out and what to do, since the rest went in without it.
    for (const f of failed)
      toast(`${f.name} was left out: ${f.error} Ask the AI for that lecture's file again, then upload it.`, { type: 'error', duration: 20000 });
  };

  const wide = useMediaQuery(WIDE);
  // The thumb bar carries the first suggestion only while its own button is
  // out of view: with both showing, the page said the same thing twice.
  const [firstInView, setFirstInView] = useState(true);
  const firstObserver = useRef<IntersectionObserver | null>(null);
  const firstRef = useCallback((el: HTMLAnchorElement | null) => {
    firstObserver.current?.disconnect();
    if (!el || typeof IntersectionObserver === 'undefined') return;
    firstObserver.current = new IntersectionObserver(([entry]) => setFirstInView(entry.intersectionRatio > 0.9), { threshold: [0, 1] });
    firstObserver.current.observe(el);
  }, []);
  const hasToday = ids.length > 0 && suggestions.length > 0;
  // A spread only when there is a day to put on the left page; otherwise the
  // one column, set at reading width in the middle of the wide sheet.
  const spread = wide && hasToday;

  const header = (
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="font-display text-display font-semibold text-text">My lectures</h1>
          <p className="mark mt-1 text-text-3">
            {isFiltering
              ? `${filteredIds.length} of ${ids.length} shown`
              : `${ids.length} in the library${awayIds.length ? ` · ${awayIds.length} put away` : ''}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="press tap-safe" onClick={() => inputRef.current?.click()}>
            <Icon name="upload" size={13} />
            Upload
          </button>
          {/* Struck hardest only when it is the main thing to do here: with a
              day to start, that is Today's Start, and a screen has one. */}
          <button type="button" className={`press tap-safe ${suggestions.length > 0 ? '' : 'press-ink'}`} onClick={() => setCreating(true)}>
            <Icon name="plus" size={13} />
            New lecture
          </button>
          {/* On a computer, Arrange is a button, as it was; on a phone a
              lecture is held and dragged instead (the owner, 2026-12-06:
              "arrange button to access rearranging on pc and press and hold
              then drag on mobile"). For a keyboard it shows when tabbed to. */}
          {ordered.length > 1 && !arranging && (
            <button type="button" className={`press tap-safe ${mouse ? '' : 'sr-only focus:not-sr-only'}`} onClick={() => setArranging(true)}>
              Arrange
            </button>
          )}
        </div>
      </div>
  );

  // The home page as one door (option D, 2026-12-17): the day's time, one
  // Start, and each exam saying what that time reaches. The other
  // suggestions follow as quiet words; the exams open their own plan.
  const outlooks = useExamOutlooks(now);
  const dayMinutes = total ?? Math.round(ids.reduce((n, id) => n + plannedMinutes(id, now), 0));
  const first = suggestions[0];
  const todayBlock = first && !arranging && (
    <>
      <section aria-label="Today" className={spread ? '' : 'text-center'}>
        <p className="mark text-text-3">{new Date(now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <p className="mt-3 font-display text-[2.75rem] font-semibold leading-none tabular-nums text-text">{minutesWord(dayMinutes)}</p>
        <div className="mt-1">
          <DailyTime trigger="change" />
        </div>
        <p className={`mt-4 text-small text-text-2 ${spread ? '' : 'mx-auto max-w-sm'}`}>
          <span className="font-semibold text-text">{first.who}</span>: {first.what}
        </p>
        <Link ref={firstRef} to={first.to} className="press press-ink tap-safe mt-5 inline-flex min-w-[11rem] justify-center">
          Start
        </Link>
        {suggestions.length > 1 && (
          <p className="mt-4 text-small text-text-3">
            Then{' '}
            {suggestions.slice(1).map((sg, i) => (
              <span key={sg.key}>
                {i > 0 && ' · '}
                <Link to={sg.to} className="tap-safe whitespace-nowrap text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text">
                  {sg.action.toLowerCase()} {sg.who}
                </Link>
              </span>
            ))}
          </p>
        )}
        <p className="mt-3 text-small text-text-3">Stop whenever. What's left waits for tomorrow.</p>
      </section>
      {outlooks.length > 0 && (
        <section className="mt-10" aria-label="Exams">
          <h2 className="mark mb-2 text-text-3">Exams</h2>
          <ul className="border-t-2 border-border-strong">
            {outlooks.map((o) => (
              <li key={`${o.code}:${o.exam.id}`} className="border-b border-border">
                <Link to={`/class/${encodeURIComponent(o.code)}/exam/${encodeURIComponent(o.exam.id)}`} className="tap-safe group flex items-center gap-3 py-4">
                  <span className="min-w-0 flex-1">
                    <span className="font-display text-heading font-semibold text-text group-hover:text-accent">
                      {o.code} {o.exam.name}
                    </span>
                    <span className="text-text-3"> · {o.days === 0 ? 'today' : o.days === 1 ? 'tomorrow' : `in ${o.days} days`}</span>
                    <span className="mt-1 block text-small text-text-2">{outlookLine(o)}</span>
                  </span>
                  <span className="shrink-0 pl-1 text-heading text-text-3" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
  // On a phone with a day to start, the page opens on it; adding and finding
  // lectures move to the foot, and the search shows when asked for.
  const compact = !spread && hasToday;
  const [findOpen, setFindOpen] = useState(false);
  const showFind = !compact || findOpen || isFiltering;
  const foot = (
    <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-5">
      <button type="button" className="press tap-safe" onClick={() => inputRef.current?.click()}>
        <Icon name="upload" size={13} />
        Upload
      </button>
      <button type="button" className="press tap-safe" onClick={() => setCreating(true)}>
        <Icon name="plus" size={13} />
        New lecture
      </button>
      {!showFind && (
        <button type="button" className="press tap-safe" onClick={() => setFindOpen(true)}>
          Find
        </button>
      )}
    </div>
  );
  const listPage = arranging ? (
    <ArrangeLibrary
      groups={groups}
      putAwayKeys={putAwayKeys}
      courses={courses}
      onEdit={setEditing}
      onDone={() => setArranging(false)}
      pickUp={pickUp}
      onPicked={() => setPickUp(null)}
      open={openClasses}
      onToggle={toggleClass}
      wide={wide}
    />
  ) : (
    <>
          {!compact && <KeepSafe />}
          {compact && <h2 className="mark mb-3 mt-10 text-text-3">Your lectures</h2>}
          {/* The apparatus of a contents page: a ruled line to write the
              search on, and the classes and tags set as index lines. Both used to
              be web furniture — a grey rounded search box and a row of
              filled pill chips — which is the look the page was trying to
              get away from. A selected entry is underscored, the way you
              would mark an index entry, not filled in. */}
          {showFind && <div className="mb-7 space-y-4">
            <label className="flex items-baseline gap-3">
              <span className="mark shrink-0 text-text-3">Find</span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="title, code or subject"
                aria-label="Search lectures"
                data-find
                className="field w-full text-small"
              />
            </label>
            {allClasses.length > 1 && (
              <IndexLine
                label="Classes"
                entries={allClasses}
                isActive={(c) => selectedClass === c}
                onToggle={(c) => setSelectedClass((prev) => (prev === c ? null : c))}
              />
            )}
            {allTags.length > 0 &&
              (showTags || selectedTags.size > 0 ? (
                <div className="space-y-2">
                  <IndexLine label="Tags" entries={allTags} isActive={(t) => selectedTags.has(t)} onToggle={toggleTag} />
                  <button
                    type="button"
                    onClick={() => {
                      setShowTags(false);
                      setSelectedTags(new Set());
                    }}
                    className="mark tap-safe text-text-3 hover:text-text"
                  >
                    {selectedTags.size > 0 ? 'Clear and hide tags' : 'Hide tags'} ◂
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowTags(true)}
                  className="mark tap-safe text-text-3 hover:text-text"
                >
                  Tags ({allTags.length}) ▸
                </button>
              ))}
          </div>}

          {filteredIds.length === 0 ? (
            <div className="border-y border-border py-12 text-center text-text-2">
              No matching lectures.
            </div>
          ) : (
            /* A contents list, not a card grid.
               Two columns of shadowed, rounded, filled boxes is a dashboard
               — and it also reads worse: the eye has to re-find the title
               in every box. A ruled list with the figures in a right-hand
               column lets you scan one edge, which is exactly why books
               have set contents this way for four hundred years. */
            <ul className="border-t border-border">
              {filteredIds.map((id, index) => {
                const course = courses[id];
                const stats = courseTotals(course, allProgress[id] ?? EMPTY_PROGRESS, now);
                const code = classOf(course);
                // A class opens its own page: lectures, exams, Today for all of
                // it. Its name heads its lectures like a part title in a book.
                const opensClass = code && (index === 0 || classOf(courses[filteredIds[index - 1]]) !== code);
                const inClass = code ? ids.filter((i) => classOf(courses[i]) === code) : [];
                // A search or a filter shows what it found, folded or not.
                const open = !code || isFiltering || openClasses.has(code);
                // What Today's sitting would review, the number the class page
                // shows; the raw count said 149 here and 120 there (audit, 2026-12-17).
                const classDue = opensClass ? inClass.reduce((n, i) => n + (reviewIn.get(i) ?? 0), 0) : 0;
                return [
                  opensClass && (
                    <li key={`class:${code}`} className="flex items-baseline gap-3 border-b border-border">
                      <button
                        type="button"
                        onClick={() => toggleClass(code)}
                        aria-expanded={open}
                        {...holdToArrange}
                        data-arrange-key={`class:${code}`}
                        className="holdable group tap-safe flex min-w-0 flex-1 items-baseline gap-3 pb-3 pt-5 text-left"
                      >
                        <span className="mark w-3 text-text-3" aria-hidden="true">
                          {open ? '▾' : '▸'}
                        </span>
                        <span className="mark whitespace-nowrap text-text group-hover:text-accent">{code}</span>
                        <span className="text-small text-text-3">
                          {inClass.length} lecture{inClass.length === 1 ? '' : 's'}
                          {classDue > 0 && <span className="text-text"> · {classDue} to review</span>}
                        </span>
                      </button>
                      <Link to={`/class/${encodeURIComponent(code)}`} className="mark tap-safe shrink-0 text-text-3 hover:text-text">
                        The class
                      </Link>
                    </li>
                  ),
                  open && <li key={id} className="group relative border-b border-border">
                    <Link to={`/study/${id}`} data-list-item data-arrange-key={id} className="holdable entry py-4 pr-8" {...holdToArrange}>
                      <span className="entry-num mark text-right text-text-3">
                        {roman(numberIn(id))}
                      </span>
                      <LazyTree
                        courseId={id}
                        course={course}
                        progress={allProgress[id] ?? EMPTY_PROGRESS}
                        className={`entry-art h-12 w-12 sm:h-16 sm:w-16 ${spread ? 'wide:h-20 wide:w-20' : ''}`}
                      />
                      <span className="entry-body min-w-0">
                        {/* The class heads the group now; a lecture with no class has no code. */}
                        {/* The leaders sit on the TITLE's baseline, so they
                            share a line with the entry whose eye they are
                            carrying — not the code above it. Hidden on a
                            phone, where there is no run of empty width for
                            them to be dots rather than a smudge. */}
                        <span className="flex items-baseline gap-2">
                          <span className="font-display text-heading font-semibold leading-snug text-text group-hover:text-accent">
                            {/* Under its class's heading, without the code it repeats. */}
                            {code ? lectureName(course.metadata.title, code) : course.metadata.title}
                          </span>
                          <span className="leaders hidden sm:block" aria-hidden="true" />
                        </span>
                      </span>
                      <span className="entry-figs tabular-nums">
                        <span className="mark block text-text-2">
                          {stats.total} item{stats.total !== 1 ? 's' : ''}
                          {studiedLabel(course, allProgress[id] ?? EMPTY_PROGRESS) && <> · {studiedLabel(course, allProgress[id] ?? EMPTY_PROGRESS)}</>}
                        </span>
                        <span className="mark block text-text-3">
                          {course.sections.length} section{course.sections.length !== 1 ? 's' : ''}
                        </span>
                        {/* The library's one line about today: which course has
                            something slipping. Opening the app should show
                            where to go before you have picked a course. */}
                        {(reviewIn.get(id) ?? 0) > 0 && <span className="mark block text-text">{reviewIn.get(id)} to review</span>}
                      </span>
                    </Link>
                    {/* A computer's quick remove, shown on hover (Undo in its
                        toast). A phone removes from Arrange, where a stray
                        tap can't reach it. */}
                    <button
                      type="button"
                      aria-label={`Remove ${course.metadata.title} from library`}
                      title="Remove from library"
                      onClick={(e) => {
                        e.preventDefault();
                        removeLecture(id);
                      }}
                      className="absolute right-0 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center text-text-3 opacity-0 transition-opacity hover:text-error group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:hover)]:flex"
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </li>,
                ];
              })}
            </ul>
          )}
          {ordered.length > 1 && !heldBefore && !mouse && <HoldHint />}
          {awayIds.length > 0 && !isFiltering && <PutAwayFold ids={awayIds} courses={courses} />}
    </>
  );

  return (
    <div className={wide && !spread ? 'mx-auto max-w-[44rem]' : !wide && hasToday ? 'pb-24' : ''}>
      <input ref={inputRef} type="file" accept=".json,.study.json" multiple className="hidden" onChange={handleUpload} />
      {!spread && !compact && header}

      {ordered.length === 0 ? (
        <div className="border-y border-border py-14 text-center text-text-2">
          <div className="mb-5 flex justify-center text-text-3">
            <Sprig size={48} />
          </div>
          <p className="font-display text-heading text-text">The library is empty.</p>
          <p className="mx-auto mt-2 max-w-md text-small">
            A lecture is a{' '}
            <code className="font-mono text-text-2">.study.json</code> file generated from your own
            notes. Start here and the app will give you the prompt.
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="press press-ink tap-safe mt-6"
          >
            <Icon name="plus" size={13} />
            New lecture
          </button>
          <p className="mt-6 text-small">
            Studied on another device?{' '}
            <RestoreButton className="tap-safe text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text" label="Restore a backup" />
          </p>
        </div>
      ) : spread ? (
        // An open spread, the lecture page's measurements: today on the left
        // page, held in place, and the lectures on the right past a gutter rule.
        <div className="flex gap-10">
          <aside className="sticky top-6 max-h-[calc(100vh-3rem)] w-[24rem] shrink-0 self-start overflow-y-auto [scrollbar-width:thin]">
            {todayBlock}
          </aside>
          <div className="min-w-0 flex-1 border-l border-border pl-10">
            {header}
            {listPage}
          </div>
        </div>
      ) : (
        <>
          {todayBlock}
          {listPage}
          {compact && !arranging && foot}
          {compact && !arranging && <div className="mt-8"><KeepSafe /></div>}
        </>
      )}

      {!wide && hasToday && !firstInView && !arranging && (
        <ThumbBar>
          <div className="flex items-center gap-4">
            <span className="min-w-0 flex-1 truncate text-small text-text-2">
              <span className="font-display font-semibold text-text">{suggestions[0].who}</span>
            </span>
            <Link to={suggestions[0].to} className="press press-ink shrink-0">
              Start
            </Link>
          </div>
        </ThumbBar>
      )}


      {creating && <NewCourseDialog onClose={() => setCreating(false)} />}
      {editing && <ArrangeSheet target={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** A row of filter words set like an index line: a selected one is underscored, not filled in. */
function IndexLine({
  label,
  entries,
  isActive,
  onToggle,
}: {
  label: string;
  entries: string[];
  isActive: (entry: string) => boolean;
  onToggle: (entry: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-1 gap-y-2">
      <span className="mark mr-2 text-text-3">{label}</span>
      {entries.map((entry, i) => {
        const active = isActive(entry);
        return (
          <span key={entry} className="flex items-baseline">
            <button
              type="button"
              onClick={() => onToggle(entry)}
              aria-pressed={active}
              className={`tap-safe px-0.5 text-small transition-colors ${
                active
                  ? 'text-accent underline decoration-accent decoration-2 underline-offset-4'
                  : 'text-text-2 hover:text-text hover:underline hover:underline-offset-4'
              }`}
            >
              {entry}
            </button>
            {i < entries.length - 1 && <span className="ml-1 text-text-3">·</span>}
          </span>
        );
      })}
    </div>
  );
}


/**
 * One daily time for every course together, split by how soon each exam is
 * (lib/scheduling/dailyShare.ts). Off until chosen: until then each course keeps its own.
 */
/** "60 min", "1½ hours": the day's time, set large. */
function minutesWord(m: number): string {
  if (m < 90) return `${m} min`;
  const h = Math.round(m / 30) / 2;
  return `${String(h).replace('.5', '½')} hours`;
}

function DailyTime({ trigger }: { trigger?: string }) {
  const total = usePlanStore((s) => s.total);
  const setTotal = usePlanStore((s) => s.setTotal);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`tap-safe text-small ${trigger ? 'press' : 'text-text-3 hover:text-text'}`}>
        {trigger ?? (total != null ? `${total} min a day, all lectures ▸` : 'Set one daily time for all lectures ▸')}
      </button>
    );
  }
  return (
    <div className="mx-auto w-full max-w-sm">
      <p className="mb-1 text-xs text-text-3">
        Shared by how soon each exam is.
      </p>
      <div role="radiogroup" aria-label="Minutes a day, all lectures" className="flex flex-wrap gap-x-4 gap-y-2">
        {DAILY_CHOICES.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={total === m}
            onClick={() => {
              setTotal(m);
              setOpen(false);
            }}
            className={`tap-safe px-0.5 text-small tabular-nums ${
              total === m ? 'text-accent underline decoration-accent decoration-2 underline-offset-4' : 'text-text-2 hover:text-text'
            }`}
          >
            {m} min
          </button>
        ))}
        {total != null && (
          <button
            type="button"
            onClick={() => {
              setTotal(null);
              setOpen(false);
            }}
            className="tap-safe text-small text-text-3 hover:text-text"
          >
            Each lecture its own
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * The library in Arrange: classes in the student's order, each with its
 * lectures under it, every row with a grip to drag and Edit for the rest.
 * Put-away classes and lectures are arranged too, marked as put away, so
 * nothing is out of reach here.
 */
function ArrangeLibrary({
  groups,
  putAwayKeys,
  courses,
  onEdit,
  onDone,
  pickUp,
  onPicked,
  open,
  onToggle,
  wide,
}: {
  groups: ReturnType<typeof groupsOf>;
  putAwayKeys: readonly string[];
  courses: Record<string, Course>;
  onEdit: (t: ArrangeTarget) => void;
  onDone: () => void;
  pickUp: { key: string; held: Held } | null;
  onPicked: () => void;
  open: ReadonlySet<string>;
  onToggle: (code: string) => void;
  wide: boolean;
}) {
  const sortable = groups.filter((g) => g.code && numberOrder(courses, g.ids, g.code));
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-4 border-b-2 border-border-strong pb-3">
        <h2 className="font-display text-heading font-semibold text-text">Arrange</h2>
        {/* A phone has Done at the foot, where the thumb is however far the
            list scrolls (the owner, 2026-12-06: Done at the top was hard to find). */}
        {wide && (
          <button type="button" onClick={onDone} className="press press-ink tap-safe">
            Done
          </button>
        )}
      </div>
      <p className="mb-4 text-small text-text-3">
        Drag a lecture by its dots to move it, under another class too. A class&rsquo;s dots move it with its
        lectures, and its arrow shows or hides them. Tap a name to rename it, move it or put it away.
      </p>
      <ArrangeTree
        groups={groups}
        courses={courses}
        putAwayKeys={putAwayKeys}
        headings
        onEdit={onEdit}
        pickUp={pickUp}
        onPicked={onPicked}
        open={open}
        onToggle={onToggle}
      />
      {sortable.map((g) => (
        <div key={g.key} className="mt-3 flex items-baseline gap-2">
          <span className="mark text-text-3">{g.code}</span>
          <NumberOrder courses={courses} ids={g.ids} code={g.code} />
        </div>
      ))}
      {!wide && (
        <ThumbBar>
          <div className="flex items-center gap-4">
            <span className="min-w-0 flex-1 text-small text-text-2">Changes keep as you go.</span>
            <button type="button" onClick={onDone} className="press press-ink tap-safe shrink-0">
              Done
            </button>
          </div>
        </ThumbBar>
      )}
    </div>
  );
}

/** Put-away classes and lectures, folded at the foot of the library: open one, or bring it back. */
function PutAwayFold({ ids, courses }: { ids: string[]; courses: Record<string, Course> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-8">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mark tap-safe text-text-3 hover:text-text">
        Put away ({ids.length}) {open ? '▾' : '▸'}
      </button>
      {open && (
        <ul className="mt-2 border-t border-border">
          {ids.map((id) => {
            const code = classOf(courses[id]);
            return (
              <li key={id} className="flex items-baseline gap-3 border-b border-border py-3">
                <Link to={`/study/${id}`} className="min-w-0 flex-1 text-small text-text-2 hover:text-accent">
                  {code && <span className="mark mr-2 text-text-3">{code}</span>}
                  {code ? lectureName(courses[id].metadata.title, code) : courses[id].metadata.title}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    // Back on its own: the lecture, or the whole class it went away with.
                    const away = useLibraryStore.getState().putAway;
                    const key = away.includes(`lecture:${id}`) ? `lecture:${id}` : code!;
                    putAway(key, false, key === code ? code : `"${courses[id].metadata.title}"`);
                  }}
                  className="tap-safe shrink-0 text-small text-accent hover:underline"
                >
                  Bring back
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
