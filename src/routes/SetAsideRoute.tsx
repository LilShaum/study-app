/**
 * The page listing cards a student set aside, by reason, each with a way to put it back.
 */
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import type { StudyItem } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { sortedSections } from '@/lib/lecture/sortedSections';
import { itemPrompt } from '@/schema/fragment';
import { AddToCourseDialog } from '@/components/AddToCourseDialog';
import { ItemRenderer } from '@/components/items/ItemRenderer';
import { toast } from '@/store/toast';
import { useMediaQuery, WIDE } from '@/lib/ui/useMediaQuery';

type Reason = 'not-needed' | 'wrong';

/**
 * One line of the list: a card from the file, or a question the app asks on
 * a figure that was set aside by itself (schema: asks_aside), shown with its
 * figure and kept on it.
 */
type Row = {
  key: string;
  reason: Reason;
  label: string;
  headline: string;
  section: { id: string; title: string };
  /** What the wide screen shows beside the list. */
  shown: StudyItem;
  put: (reason: Reason | null) => void;
};

const GROUPS: { reason: Reason; title: string; note: string }[] = [
  {
    reason: 'not-needed',
    title: 'Not on my exam',
    note: 'Out of Today, Learn, Practice and your figures. Put one back if it turns out you need it.',
  },
  {
    reason: 'wrong',
    title: 'Wrong or badly written',
    note: 'Out of study until fixed. Fix hands these to the AI to rewrite from your notes; a fixed card comes back on its own.',
  },
];

const TYPE_LABEL: Record<StudyItem['type'], string> = {
  mcq: 'Question',
  multi: 'Question',
  flashcard: 'Flashcard',
  definition: 'Term',
  example: 'Example',
  explain: 'Explanation',
  problem: 'Problem',
  graphic: 'Diagram',
};

/** The card in a line: what it asks or names. */
const headline = itemPrompt;

/**
 * "/study/:id/set-aside": every card the student set aside while studying,
 * by reason, each with Put back. Linked from the lecture page whenever there
 * is anything here, and named in the toast that confirms a card was set
 * aside, so nothing goes somewhere the student cannot find.
 */
export function SetAsideRoute() {
  const { id } = useParams<{ id: string }>();
  const course = useCoursesStore((s) => (id ? s.courses[id] : undefined));
  const setAside = useCoursesStore((s) => s.setAside);
  const setAskAside = useCoursesStore((s) => s.setAskAside);
  const [fixing, setFixing] = useState(false);
  const wide = useMediaQuery(WIDE);
  // Computer: the card shown beside the list.
  const [picked, setPicked] = useState<string | null>(null);

  if (!id) return <Navigate to="/" replace />;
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

  const aside: Row[] = sortedSections(course).flatMap((section) =>
    section.items.flatMap((item): Row[] => [
      ...(item.set_aside
        ? [{ key: item.id, reason: item.set_aside.reason, label: TYPE_LABEL[item.type], headline: headline(item), section, shown: item, put: (r: Reason | null) => setAside(id, section.id, item.id, r) }]
        : []),
      ...(item.type === 'graphic'
        ? Object.entries(item.asks_aside ?? {}).map(([askId, a]) => ({
            key: askId,
            reason: a.reason,
            label: `Question on “${item.title}”`,
            headline: a.question || 'A question asked on this figure',
            section,
            shown: item,
            put: (r: Reason | null) => setAskAside(id, section.id, item.id, askId, r ? { reason: r, question: a.question } : null),
          }))
        : []),
    ]),
  );

  // Taking a card back is undoable from the toast, in reach of the thumb.
  const putBack = (rows: Row[]) => {
    for (const row of rows) row.put(null);
    toast(rows.length === 1 ? 'Put back.' : `${rows.length} put back.`, {
      type: 'info',
      actionLabel: 'Undo',
      onAction: () => {
        for (const row of rows) row.put(row.reason);
      },
    });
  };

  const shownRow = wide ? (aside.find((row) => row.key === picked) ?? aside[0]) : undefined;
  // Fix rewrites the lecture: a question the app asks on a figure is the app's, not the file's.
  const fixable = aside.some((row) => row.reason === 'wrong' && row.key === row.shown.id);

  const list = aside.length === 0 ? (
    <p className="mt-8 border-y border-border py-5 text-center text-small text-text-2">Nothing set aside.</p>
  ) : (
    GROUPS.map(({ reason, title, note }) => {
      const rows = aside.filter((row) => row.reason === reason);
      if (!rows.length) return null;
      return (
        <section key={reason} className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="font-display text-heading font-semibold text-text">
              {title} <span className="mark tabular-nums text-text-3">{rows.length}</span>
            </h2>
            <button
              type="button"
              className="press tap-safe text-text-2"
              onClick={() => putBack(rows)}
            >
              Put all back
            </button>
          </div>
          <p className="mt-1 max-w-prose text-small text-text-2">{note}</p>
          {reason === 'wrong' && fixable && (
            <button type="button" className="press tap-safe mt-3" onClick={() => setFixing(true)}>
              Fix these with the AI
            </button>
          )}
          {reason === 'wrong' && rows.some((row) => row.key !== row.shown.id) && (
            <p className="mt-2 max-w-prose text-small text-text-2">
              A question on a figure is one the app asks from it, so Fix leaves it: put it back once you have fixed the figure, or if it was right after all.
            </p>
          )}
          <ul className="mt-3 border-t border-border">
            {rows.map((row) => {
              const on = shownRow?.key === row.key;
              return (
                <li key={row.key} className="flex items-baseline gap-4 border-b border-border py-3">
                  <div className="min-w-0 flex-1">
                    <p className="mark text-text-3">
                      {row.label} · {row.section.title}
                    </p>
                    {wide ? (
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => setPicked(row.key)}
                        className={`mt-0.5 text-left text-body ${
                          on ? 'text-accent underline decoration-accent decoration-2 underline-offset-4' : 'text-text'
                        }`}
                      >
                        {row.headline}
                      </button>
                    ) : (
                      <p className="mt-0.5 text-body text-text">{row.headline}</p>
                    )}
                  </div>
                  <button type="button" className="press tap-safe shrink-0" onClick={() => putBack([row])}>
                    Put back
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      );
    })
  );

  return (
    <div>
      <Link to={`/study/${id}`} className="tap-safe inline-flex items-center text-sm text-text-2 hover:text-text">
        ← {course.metadata.title}
      </Link>
      <h1 className="mt-4 font-display text-display font-semibold text-text">Set aside</h1>
      <p className="mt-2 max-w-prose text-small text-text-2">
        Kept in the lecture, out of study.
      </p>

      {wide && aside.length > 0 ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,28rem)] gap-x-10">
          <div>{list}</div>
          {/* The card as it reads, beside the list, for the one picked. */}
          {shownRow && (
            <aside
              aria-label="The card"
              className="sticky top-6 mt-8 max-h-[calc(100vh-3rem)] self-start overflow-y-auto border-l border-border pl-10 [scrollbar-width:thin]"
            >
              <p className="mark mb-3 text-text-3">
                {shownRow.label} · {shownRow.section.title}
              </p>
              <ItemRenderer key={shownRow.key} item={shownRow.shown} courseId={id} />
            </aside>
          )}
        </div>
      ) : (
        list
      )}
      {fixing && <AddToCourseDialog courseId={id} course={course} initialMode="fix" onClose={() => setFixing(false)} />}
    </div>
  );
}
