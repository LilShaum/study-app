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
import { isDueFor } from '@/lib/scheduling/memory';
import { sectionStats } from '@/lib/progress/sectionStats';
import { NewCourseDialog } from '@/components/NewCourseDialog';
import { examRule } from '@/lib/scheduling/exam';
import { clearSavedTests } from '@/lib/sessions/practiceTest';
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
import { useMediaQuery, WIDE } from '@/lib/ui/useMediaQuery';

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
  const removeCourse = useCoursesStore((s) => s.removeCourse);
  const updateCourse = useCoursesStore((s) => s.updateCourse);
  const inputRef = useRef<HTMLInputElement>(null);
  const ids = Object.keys(courses);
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
        todayAcrossCourses(courses, allProgress, now, (id) => plannedMinutes(id, now), pace, (id) => studiedToday(id, now)).map((t) => [t.id, t.review]),
      ),
    // `total` is read through plannedMinutes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courses, allProgress, now, total, pace],
  );
  const suggestions = useMemo(
    () =>
      todaySuggestions(
        Object.keys(courses).map((id) => {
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
    [courses, allProgress, bookmarks, now, reviewIn],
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
    () => [...new Set(ids.map((id) => courses[id].metadata.course_code?.trim()).filter((c): c is string => !!c))].sort(),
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
    const code = courses[id].metadata.course_code?.trim() ?? '';
    return ids.filter((i) => (courses[i].metadata.course_code?.trim() ?? '') === code).indexOf(id) + 1;
  };

  const filteredIds = ids.filter((id) => {
    const c = courses[id];
    const text = search.trim().toLowerCase();
    const haystack = [c.metadata.title, c.metadata.course_code, c.metadata.subject, ...(c.metadata.tags ?? [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const matchesText = !text || haystack.includes(text);
    const matchesTags = selectedTags.size === 0 || (c.metadata.tags ?? []).some((t) => selectedTags.has(t));
    const matchesClass = selectedClass === null || c.metadata.course_code?.trim() === selectedClass;
    return matchesText && matchesTags && matchesClass;
  });
  // Courses of one class sit together, in the order they were added.
  filteredIds.sort((a, b) => {
    const ca = courses[a].metadata.course_code?.trim() ?? '\uffff';
    const cb = courses[b].metadata.course_code?.trim() ?? '\uffff';
    return ca.localeCompare(cb);
  });

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // The upload has to report on the WRITE, not just the parse: with storage
    // full the course lands in memory, shows in the library, and is gone on
    // the next reload. Saying "uploaded" then is simply untrue.
    beginWriteCheck();
    const had = new Set(Object.keys(useCoursesStore.getState().courses));
    const imported = await importCourse(file);
    // Read AFTER the await: importCourse reads the file first, so the write
    // it triggers has not happened by the time the call returns.
    const ok = writesLanded();
    if (!imported.ok) {
      toast(imported.error, { type: 'error' });
      return;
    }
    if (ok && imported.warning) {
      toast(imported.warning, { type: 'info', duration: 30000 });
    } else if (ok) {
      // Same title replaces the course in place (see addCourse): say so, since
      // a student re-uploading a fixed file wants to know it didn't duplicate.
      const title = imported.course.metadata.title || 'Lecture';
      toast(had.has(imported.id) ? `"${title}" updated. Your progress on it is kept.` : `"${title}" uploaded.`, { type: 'success' });
      toastNotesFromAI(imported.course, imported.id);
    } else {
      toast(STORAGE_FULL, { type: 'error', duration: 12000 });
    }
  };

  const handleDelete = (id: string, title: string) => {
    const courseSnapshot = courses[id];
    const progressSnapshot = useProgressStore.getState().getProgress(id);
    const bookmarkSnapshot = useResumeStore.getState().getBookmark(id);
    const logSnapshot = useStudyLogStore.getState().byCourse[id];
    removeCourse(id);
    useProgressStore.getState().removeCourseProgress(id);
    useResumeStore.getState().clear(id);
    // Its days of study stay on the heatmap; Undo puts the whole log back.
    useStudyLogStore.getState().retire(id, { code: courseSnapshot?.metadata.course_code, title: courseSnapshot?.metadata.title });
    clearSavedTests(id);
    toast(`"${title}" removed from library.`, {
      type: 'info',
      actionLabel: 'Undo',
      onAction: () => {
        updateCourse(id, courseSnapshot);
        useProgressStore.setState((s) => ({ byCourse: { ...s.byCourse, [id]: progressSnapshot } }));
        useResumeStore.getState().restore(id, bookmarkSnapshot);
        if (logSnapshot) useStudyLogStore.setState((s) => ({ byCourse: { ...s.byCourse, [id]: logSnapshot } }));
      },
    });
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
              : `${ids.length} in the library`}
          </p>
        </div>
        <div className="flex items-center gap-3">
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
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".json,.study.json"
          className="hidden"
          onChange={handleUpload}
        />
      </div>
  );

  const todayBlock = (
    <>
          {suggestions.length > 0 && (
            <div className={spread ? '' : 'mb-7'}>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="mark text-text-3">Today</h2>
                <DailyTime />
              </div>
              {/* What to study today, a few lines, each one tap into a way to
                  study (the owner, 2026-11-22). It replaced one Start over every
                  lecture and a row per lecture with a share of the day's time,
                  which shrank as the library grew. On the left page there is no
                  width for the button beside its words, so it sits under them. */}
              <ul className="border-y border-border">
                {suggestions.map((sg, i) => (
                  <li
                    key={sg.key}
                    className={`border-b border-border py-3 last:border-b-0 ${spread ? '' : 'flex items-center gap-4'}`}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="block font-display text-body font-semibold leading-snug text-text">{sg.who}</span>
                      <span className="block text-small text-text-2">{sg.what}</span>
                    </div>
                    <Link
                      ref={i === 0 ? firstRef : undefined}
                      to={sg.to}
                      className={`press tap-safe ${spread ? 'mt-2' : 'shrink-0'} ${i === 0 ? 'press-ink' : ''}`}
                    >
                      {sg.action}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
    </>
  );
  const listPage = (
    <>
          <KeepSafe />
          {/* The apparatus of a contents page: a ruled line to write the
              search on, and the classes and tags set as index lines. Both used to
              be web furniture — a grey rounded search box and a row of
              filled pill chips — which is the look the page was trying to
              get away from. A selected entry is underscored, the way you
              would mark an index entry, not filled in. */}
          <div className="mb-7 space-y-4">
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
          </div>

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
                const code = course.metadata.course_code?.trim() || null;
                // A class opens its own page: lectures, exams, Today for all of
                // it. Its name heads its lectures like a part title in a book.
                const opensClass = code && (index === 0 || courses[filteredIds[index - 1]].metadata.course_code?.trim() !== code);
                const inClass = code ? ids.filter((i) => courses[i].metadata.course_code?.trim() === code) : [];
                // A search or a filter shows what it found, folded or not.
                const open = !code || isFiltering || openClasses.has(code);
                const classDue = opensClass
                  ? inClass.reduce((n, i) => n + courseTotals(courses[i], allProgress[i] ?? EMPTY_PROGRESS, now).due, 0)
                  : 0;
                return [
                  opensClass && (
                    <li key={`class:${code}`} className="flex items-baseline gap-3 border-b border-border">
                      <button
                        type="button"
                        onClick={() => toggleClass(code)}
                        aria-expanded={open}
                        className="group tap-safe flex min-w-0 flex-1 items-baseline gap-3 pb-3 pt-5 text-left"
                      >
                        <span className="mark w-3 text-text-3" aria-hidden="true">
                          {open ? '▾' : '▸'}
                        </span>
                        <span className="mark text-text group-hover:text-accent">{code}</span>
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
                    <Link to={`/study/${id}`} data-list-item className="entry py-4 pr-8">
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
                            {course.metadata.title}
                          </span>
                          <span className="leaders hidden sm:block" aria-hidden="true" />
                        </span>
                      </span>
                      <span className="entry-figs tabular-nums">
                        <span className="mark block text-text-2">
                          {stats.total} item{stats.total !== 1 ? 's' : ''}
                        </span>
                        <span className="mark block text-text-3">
                          {course.sections.length} section{course.sections.length !== 1 ? 's' : ''}
                          {stats.accuracy !== null && <> · {stats.accuracy}%</>}
                        </span>
                        {/* The library's one line about today: which course has
                            something slipping. Opening the app should show
                            where to go before you have picked a course. */}
                        {stats.due > 0 && <span className="mark block text-text">{stats.due} to review</span>}
                      </span>
                    </Link>
                    <button
                      type="button"
                      aria-label={`Remove ${course.metadata.title} from library`}
                      title="Remove from library"
                      onClick={(e) => {
                        e.preventDefault();
                        handleDelete(id, course.metadata.title);
                      }}
                      className="absolute right-0 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-text-3 opacity-0 transition-opacity hover:text-error group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-60"
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </li>,
                ];
              })}
            </ul>
          )}
    </>
  );

  return (
    <div className={wide && !spread ? 'mx-auto max-w-[44rem]' : !wide && hasToday ? 'pb-24' : ''}>
      {!spread && header}

      {ids.length === 0 ? (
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
        </>
      )}

      {!wide && hasToday && !firstInView && (
        <ThumbBar>
          <div className="flex items-center gap-4">
            <span className="min-w-0 flex-1 truncate text-small text-text-2">
              <span className="font-display font-semibold text-text">{suggestions[0].who}</span>
            </span>
            <Link to={suggestions[0].to} className="press press-ink shrink-0">
              {suggestions[0].action}
            </Link>
          </div>
        </ThumbBar>
      )}


      {creating && <NewCourseDialog onClose={() => setCreating(false)} />}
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
function DailyTime() {
  const total = usePlanStore((s) => s.total);
  const setTotal = usePlanStore((s) => s.setTotal);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="tap-safe text-small text-text-3 hover:text-text">
        {total != null ? `${total} min a day, all lectures ▸` : 'Set one daily time for all lectures ▸'}
      </button>
    );
  }
  return (
    <div className="w-full">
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
