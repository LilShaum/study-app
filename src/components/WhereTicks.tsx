/**
 * Which lectures and sections a sitting takes, as ticks. A class's lectures
 * are one line each and open to their sections one at a time (the owner,
 * 2026-12-22: "they are all forced open and u have to scroll past all"), as
 * on the class's exam.
 */
import { useState } from 'react';
import type { Course } from '@/schema/course';
import { lectureName, type ClassExamView } from '@/lib/progress/classExams';
import { roman } from '@/lib/lecture/roman';

type Where = Record<string, string[] | 'all'> | undefined;
type Section = { id: string; title: string };

interface WhereTicksProps {
  lectures: [string, Course][];
  /** The class, or undefined for one lecture's own sections. */
  code?: string;
  sectionsOf: (lid: string) => Section[];
  /** Cards each section holds, of the kinds chosen. */
  countOf: (lid: string, sid: string) => number;
  where: Where;
  onWhere: (w: Where) => void;
  /** The next exams of the class, each a tick of what it covers. */
  exams?: ClassExamView[];
}

export function WhereTicks({ lectures, code, sectionsOf, countOf, where, onWhere, exams = [] }: WhereTicksProps) {
  const [open, setOpen] = useState<string | null>(null);
  const idsOf = (lid: string) => sectionsOf(lid).map((s) => s.id);
  const onIn = (lid: string) => {
    const w = where ? (where[lid] ?? []) : 'all';
    return w === 'all' ? idsOf(lid) : idsOf(lid).filter((id) => w.includes(id));
  };
  /** Everything ticked is no choice at all, so new lectures join it. */
  const put = (next: Record<string, string[] | 'all'>) => {
    const whole = Object.fromEntries(lectures.map(([lid]) => [lid, next[lid] ?? []]));
    onWhere(Object.values(whole).every((v) => v === 'all') ? undefined : whole);
  };
  const setIn = (lid: string, ids: string[]) =>
    put({ ...(where ?? Object.fromEntries(lectures.map(([l]) => [l, 'all' as const]))), [lid]: ids.length === idsOf(lid).length ? 'all' : ids });

  const sectionRows = (lid: string) => {
    const on = onIn(lid);
    return sectionsOf(lid).map((s, i) => {
      const ticked = on.includes(s.id);
      return (
        <li key={s.id} className="flex py-1">
          <label className="tap-safe flex min-w-0 flex-1 cursor-pointer items-baseline gap-2 text-small">
            <input type="checkbox" checked={ticked} onChange={() => setIn(lid, ticked ? on.filter((x) => x !== s.id) : [...on, s.id])} className="accent-accent" />
            <span className={`min-w-0 flex-1 ${ticked ? 'text-text' : 'text-text-3'}`}>
              {i + 1}. {s.title}
            </span>
            <span className="shrink-0 text-xs tabular-nums text-text-3">{countOf(lid, s.id)}</span>
          </label>
        </li>
      );
    });
  };

  const word = 'press tap-safe text-text-2';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-small">
        <button type="button" onClick={() => onWhere(undefined)} className={word}>
          Tick all
        </button>
        <button type="button" onClick={() => put({})} className={word}>
          Untick all
        </button>
        {exams.map((e) => (
          <button key={e.id} type="button" onClick={() => put(e.covers)} className={word}>
            Only {e.name}
          </button>
        ))}
      </div>
      {/* One column: in the wide layout this sits in a side column, and two
          columns of section names there broke words mid-way ("Psycholinguisti
          c"), 2026-12-06. */}
      {!code ? (
        <ul>{sectionRows(lectures[0][0])}</ul>
      ) : (
        <ul className="border-y border-border">
          {lectures.map(([lid, c], li) => {
            const all = idsOf(lid);
            const on = onIn(lid);
            const opened = open === lid;
            const name = lectureName(c.metadata.title, code);
            return (
              <li key={lid} className="border-b border-border last:border-b-0">
                <div className="flex items-baseline gap-3 py-2 text-small">
                  <label className="tap-safe flex min-w-0 flex-1 cursor-pointer items-baseline gap-2">
                    <input
                      type="checkbox"
                      checked={on.length > 0}
                      ref={(el) => {
                        if (el) el.indeterminate = on.length > 0 && on.length < all.length;
                      }}
                      onChange={() => setIn(lid, on.length === all.length ? [] : all)}
                      className="accent-accent"
                    />
                    <span className={`min-w-0 font-semibold ${on.length ? 'text-text' : 'text-text-3'}`}>
                      {roman(li + 1)}. {name}
                    </span>
                  </label>
                    {all.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setOpen(opened ? null : lid)}
                        aria-expanded={opened}
                        aria-label={`Sections of ${name}: ${on.length} of ${all.length}`}
                        className="tap-safe w-16 shrink-0 whitespace-nowrap text-right tabular-nums text-text-3 hover:text-text"
                      >
                        {on.length === all.length ? `all ${all.length}` : `${on.length} of ${all.length}`} {opened ? '▾' : '▸'}
                      </button>
                    )}
                </div>
                {opened && <ul className="mb-2 ml-1.5 border-l border-border pl-4">{sectionRows(lid)}</ul>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
