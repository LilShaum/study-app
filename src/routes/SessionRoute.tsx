import { parseFrom } from '@/lib/sessions/sessionHome';
/**
 * The route that starts a study session for a lecture in a given mode and shows it.
 * Reads the mode, section and kind filters from the URL and picks Browse or Card session.
 */
import { useLayoutEffect } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useCoursesStore } from '@/store/courses';
import { useSessionStore } from '@/store/session';
import { STUDY_MODES, type CardKind, type StudyMode } from '@/lib/sessions/buildSessionItems';
import { BrowseSession } from '@/components/session/BrowseSession';
import { CardSession } from '@/components/session/CardSession';
import { decodeChoice } from '@/lib/sessions/practiceChoice';

const KINDS: readonly CardKind[] = ['questions', 'flashcards', 'terms', 'problems'];

function isStudyMode(mode: string | undefined): mode is StudyMode {
  return !!mode && (STUDY_MODES as readonly string[]).includes(mode);
}

/**
 * "/session/:id/:mode" — dispatches to the editable Browse feed or the
 * one-at-a-time card flow.
 *
 * `?section=<id>` scopes the session to a single section, and `?resume=1`
 * starts from the course's saved bookmark. Both are search params rather than
 * path segments so that every existing session link keeps working and means
 * exactly what it did before. `?kind=questions|flashcards|terms` is the
 * Practice page's filter for Review, Weakest first and Mistakes, and
 * `?study=all|<key>` keeps only the cards on studies (lib/lecture/studies.ts).
 * `?class=CODE&mix=1` is a class's Practice with its lectures mixed in one
 * sitting (store/session initMixed); `:id` is then the lecture it opened in.
 */
export function SessionRoute() {
  const { id, mode } = useParams<{ id: string; mode: string }>();
  const [search] = useSearchParams();
  const sectionId = search.get('section') ?? undefined;
  // "?resume=1" is what the course page's Continue card adds; opening a mode
  // from its own tile deliberately starts fresh.
  const resume = search.get('resume') === '1';
  // "?class=CODE": Today started from a class page carries on within the class.
  const classCode = search.get('class') ?? undefined;
  // "?from=class|library": the page it was started from, where Back leads (lib/sessions/sessionHome).
  const from = parseFrom(search.get('from'));
  // "?single=1": this lecture only, so nothing offers the next one at the end
  // — from a class's Practice, or Today from the library's one-lecture row.
  const single = search.get('single') === '1';
  // "?mix=1": from a class's Practice, the class's lectures mixed in one sitting.
  const mixed = search.get('mix') === '1';
  const rawKind = search.get('kind');
  const kind = KINDS.find((k) => k === rawKind);
  // "?study=all|<key>": the Practice page's studies choice (lib/lecture/studies.ts).
  const study = search.get('study') || null;
  // "?p=…": a Practice sitting as the student built it (lib/sessions/practiceChoice).
  const rawPractice = search.get('p');
  // "?min=15": Today sized to the time the student said they have.
  const rawMin = Number(search.get('min'));
  const min = mode === 'today' && rawMin > 0 && rawMin <= 240 ? rawMin : null;
  const course = useCoursesStore((s) => (id ? s.courses[id] : undefined));
  // Handed to the session store before CardSession's effect starts the
  // session (layout effects run first), which reads it when it builds the list.
  useLayoutEffect(() => {
    useSessionStore.getState().setPendingKind(kind ?? null);
    useSessionStore.getState().setPendingStudy(study);
    useSessionStore.getState().setPendingPractice(mode === 'practice' || mode === 'adaptive' || mode === 'flashcards' ? decodeChoice(rawPractice) : null);
    useSessionStore.getState().setPendingMinutes(min);
  }, [kind, study, mode, rawPractice, min]);

  if (!id || !isStudyMode(mode)) return <Navigate to="/" replace />;

  if (!course) {
    return (
      <div className="py-6 text-center text-text-2">
        Lecture not found.{' '}
        <Link to="/" className="text-accent hover:underline">
          Back to Library
        </Link>
      </div>
    );
  }

  // A section filter that matches nothing would strand the student in an empty
  // session; treat an unknown id as "whole course" instead.
  const scoped = sectionId && course.sections.some((s) => s.id === sectionId) ? sectionId : undefined;

  return mode === 'browse' ? (
    <BrowseSession courseId={id} course={course} />
  ) : (
    // Keyed by lecture, mode, section, kind, study and mixing, so a link that changes any of them starts
    // the session again (a pause left showing in one lecture was opening in the next).
    <CardSession
      key={`${id}|${mode}|${scoped ?? ''}|${kind ?? 'all'}|${study ?? ''}|${mixed ? 'mix' : ''}|${rawPractice ?? ''}|${min ?? ''}`}
      courseId={id}
      course={course}
      mode={mode}
      sectionId={scoped}
      resume={resume}
      classCode={classCode}
      single={single}
      mixed={mixed}
      from={from}
    />
  );
}
