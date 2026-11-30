/**
 * What can be done to one lecture or one class while arranging: rename it,
 * move a lecture to another class, put it away or bring it back, remove a
 * lecture. Each change closes the sheet and says what it did, with Undo.
 */
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useCoursesStore } from '@/store/courses';
import { useLibraryStore, lectureKey, orderClasses } from '@/store/library';
import { classOf } from '@/lib/progress/classExams';
import { normalizeCourseCode } from '@/lib/lecture/courseCode';
import { moveToClass, putAway, renameClass, renameLecture } from '@/lib/library/arrange';
import { removeLecture } from '@/lib/library/removeLecture';
import { Sheet } from './Sheet';
import { Icon } from './Icon';

export type ArrangeTarget = { kind: 'lecture'; id: string } | { kind: 'class'; code: string };

export function ArrangeSheet({ target, onClose, onRenamed }: { target: ArrangeTarget; onClose: () => void; onRenamed?: (code: string) => void }) {
  return target.kind === 'lecture' ? <LectureSheet id={target.id} onClose={onClose} /> : <ClassSheet code={target.code} onClose={onClose} onRenamed={onRenamed} />;
}

const CHOICE = 'tap-safe px-0.5 text-small';
const PICKED = 'text-accent underline decoration-accent decoration-2 underline-offset-4';

function LectureSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const courses = useCoursesStore((s) => s.courses);
  const { putAway: away, classOrder } = useLibraryStore();
  const course = courses[id];
  const current = course ? classOf(course) : null;
  const [title, setTitle] = useState(course?.metadata.title ?? '');
  const [newClass, setNewClass] = useState('');
  const classes = useMemo(
    () => orderClasses(Object.values(courses).map(classOf).filter((c): c is string => !!c), classOrder),
    [courses, classOrder],
  );
  if (!course) return null;
  const isAway = away.includes(lectureKey(id));
  const name = course.metadata.title;

  const save = (e: FormEvent) => {
    e.preventDefault();
    renameLecture(id, title);
    onClose();
  };
  const move = (to: string | null) => {
    moveToClass(id, to);
    onClose();
  };
  const typed = normalizeCourseCode(newClass.trim());

  return (
    <Sheet label={`Edit ${name}`} title={name} onClose={onClose} onSubmit={save} width="md">
      <div className="space-y-7 px-5 pb-6 pt-5">
        <label className="block">
          <span className="mark mb-1 block text-text-3">Name</span>
          <span className="flex items-baseline gap-3">
            <span className="relative min-w-0 flex-1">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onFocus={(e) => e.currentTarget.select()}
                className="field w-full pr-8 text-sm"
                aria-label="Lecture name"
              />
              {title && (
                <button type="button" aria-label="Clear the name" onClick={() => setTitle('')} className="tap-safe absolute right-0 top-1/2 -translate-y-1/2 px-1 text-text-3 hover:text-text">
                  <Icon name="x" size={13} />
                </button>
              )}
            </span>
            <button type="submit" disabled={!title.trim() || title.trim() === name} className="press tap-safe shrink-0 disabled:opacity-40">
              Rename
            </button>
          </span>
        </label>

        <div>
          <span className="mark mb-2 block text-text-3">Class</span>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
            {classes.map((c) => (
              <button key={c} type="button" aria-pressed={c === current} onClick={() => move(c)} className={`${CHOICE} ${c === current ? PICKED : 'text-text-2 hover:text-text'}`}>
                {c}
              </button>
            ))}
            <button type="button" aria-pressed={current === null} onClick={() => move(null)} className={`${CHOICE} ${current === null ? PICKED : 'text-text-3 hover:text-text'}`}>
              No class
            </button>
          </div>
          <span className="mt-3 flex items-baseline gap-3">
            <input
              value={newClass}
              onChange={(e) => setNewClass(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && typed) {
                  e.preventDefault();
                  move(typed);
                }
              }}
              placeholder="A new class, e.g. CHEM 101"
              aria-label="New class code"
              className="field w-full text-sm"
            />
            <button type="button" disabled={!typed} onClick={() => move(typed)} className="press tap-safe shrink-0 disabled:opacity-40">
              {typed && classes.includes(typed) ? `Move to ${typed}` : 'Move'}
            </button>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <button
            type="button"
            onClick={() => {
              putAway(lectureKey(id), !isAway, `"${name}"`);
              onClose();
            }}
            className="press tap-safe"
          >
            {isAway ? 'Bring back' : 'Put away'}
          </button>
          <button
            type="button"
            onClick={() => {
              removeLecture(id);
              onClose();
            }}
            className="tap-safe text-small text-text-3 hover:text-error"
          >
            Remove from library
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function ClassSheet({ code, onClose, onRenamed }: { code: string; onClose: () => void; onRenamed?: (code: string) => void }) {
  const courses = useCoursesStore((s) => s.courses);
  const away = useLibraryStore((s) => s.putAway);
  const [name, setName] = useState(code);
  const typed = normalizeCourseCode(name.trim());
  const count = Object.values(courses).filter((c) => classOf(c) === code).length;
  const joins = !!typed && typed !== code && Object.values(courses).some((c) => classOf(c) === typed);
  const isAway = away.includes(code);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const to = renameClass(code, name);
    onClose();
    if (to) onRenamed?.(to);
  };

  return (
    <Sheet label={`Edit ${code}`} title={code} onClose={onClose} onSubmit={save} width="md">
      <div className="space-y-7 px-5 pb-6 pt-5">
        <label className="block">
          <span className="mark mb-1 block text-text-3">Class code</span>
          <span className="flex items-baseline gap-3">
            <input value={name} onChange={(e) => setName(e.target.value)} className="field w-full text-sm" aria-label="Class code" />
            <button type="submit" disabled={!typed || typed === code} className="press tap-safe shrink-0 disabled:opacity-40">
              {joins ? `Join ${typed}` : 'Rename'}
            </button>
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <button
            type="button"
            onClick={() => {
              putAway(code, !isAway, code);
              onClose();
            }}
            className="press tap-safe"
          >
            {isAway ? 'Bring back' : `Put away, all ${count} lecture${count === 1 ? '' : 's'}`}
          </button>
          <Link to={`/class/${encodeURIComponent(code)}`} onClick={onClose} className="mark tap-safe text-text-3 hover:text-text">
            The class
          </Link>
        </div>
      </div>
    </Sheet>
  );
}
