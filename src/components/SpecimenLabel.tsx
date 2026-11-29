/**
 * A small ruled label of fixed fields, like the label on a herbarium specimen.
 */
import type { ReactNode } from 'react';

export interface SpecimenRow {
  label: string;
  value: ReactNode;
}

/**
 * The label on a mounted specimen.
 *
 * A herbarium sheet does not caption its specimen in a sentence — it carries a
 * small ruled label in fixed fields: what it is, where it came from, what was
 * determined about it. This is the same thing for a course, and it replaces a
 * line of run-together small caps followed by a sentence of statistics.
 *
 * Ruled top and bottom rather than boxed, because it is a label printed on the
 * sheet, not an object sitting on it.
 */
export function SpecimenLabel({ rows, className = '' }: { rows: SpecimenRow[]; className?: string }) {
  const present = rows.filter((r) => r.value !== null && r.value !== undefined && r.value !== '');
  if (!present.length) return null;

  return (
    <dl className={`border-y border-border py-2.5 text-small ${className}`}>
      {present.map((row) => (
        <div key={row.label} className="flex gap-4 py-0.5">
          {/* The global `overflow-wrap: anywhere` exists so a long chemical
              name cannot widen the page, but in a 4rem column it broke the
              label itself — "CONTENTS" set as "CONTEN / TS". A label is one
              short word by construction, so it opts out and the column is
              sized to hold the longest of them instead. */}
          <dt className="w-[4.75rem] shrink-0 whitespace-nowrap pt-px text-micro uppercase tracking-wider text-text-3 [overflow-wrap:normal] sm:w-24">
            {row.label}
          </dt>
          <dd className="min-w-0 flex-1 text-text-2">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
