import { Fragment, useMemo, useRef, useState } from 'react';
import type { CompareDiagram } from '@/schema/diagram';
import { cellId, cellValue, fillCells, markFill, typeable } from '@/lib/figures/modes';
import { gradeTyped } from '@/lib/grading/typedAnswer';
import { shuffle } from '@/lib/ui/shuffle';
import { useDragPlace } from '@/lib/ui/useDragPlace';

/**
 * Fill in a comparison (lib/figures/modes, docs/proposals/fill-tables.md):
 * the rows the slides stress are emptied.
 *
 * - **Placed** (first meeting, in Learn, and any row of sentences): the
 *   values are set out below; drag each into its cell, or tap a cell and
 *   pick from the values that open under its row. Tap a placed value to
 *   take it back.
 * - **Typed** (back in Review, Practice and Today, on a row whose values
 *   are a word or two): each empty cell is a line to write on. Graded like
 *   a written card, forgiving a typo but never a value from another cell.
 *   A row of sentences is still placed.
 *
 * Checked as a whole, on the table: right cells settle in ink, a wrong one
 * keeps what was put there struck through above the right value, and each
 * row's reason opens under it, so the miss is read where it happened and
 * with the link that makes it make sense.
 */
export function FillTableView({
  diagram,
  title,
  rows,
  typed: wantTyped,
  onDone,
}: {
  diagram: CompareDiagram;
  title: string;
  rows: number[];
  /** Type the values instead of placing them, where they are short enough to type. */
  typed?: boolean;
  onDone: (right: boolean) => void;
}) {
  const cells = useMemo(() => fillCells(diagram, rows), [diagram, rows]);
  const blank = useMemo(() => new Set(cells), [cells]);
  // Typed row by row: a row of words is written, a row of sentences is still placed from its values.
  const typedRows = useMemo(() => new Set(wantTyped ? rows.filter((r) => typeable(diagram, fillCells(diagram, [r]))) : []), [wantTyped, diagram, rows]);
  const isTyped = (cell: string) => typedRows.has(Number(cell.split(':')[0]));
  const toPlace = useMemo(() => cells.filter((c) => !isTyped(c)), [cells, typedRows]); // eslint-disable-line react-hooks/exhaustive-deps
  const toWrite = cells.filter(isTyped);
  const [tray] = useState(() => shuffle(toPlace));
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [written, setWritten] = useState<Record<string, string>>({});
  const [held, setHeld] = useState<{ value?: string; cell?: string }>({});
  const [marks, setMarks] = useState<Record<string, boolean> | null>(null);
  /** Whether the first check was given: a second go at the missed cells teaches, but scores nothing. */
  const [scored, setScored] = useState(false);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const used = new Set(Object.values(placed));
  // The values still to place, each once: two cells that read "Yes" are one choice that fits either.
  const left = (() => {
    const out: { id: string; label: string; count: number }[] = [];
    for (const id of tray) {
      if (used.has(id)) continue;
      const label = cellValue(diagram, id);
      const same = out.find((o) => o.label.trim().toLowerCase() === label.trim().toLowerCase());
      if (same) same.count++;
      else out.push({ id, label, count: 1 });
    }
    return out;
  })();
  // A written cell may be left empty (it counts as missed); every value to place must be placed.
  const full = toPlace.every((c) => placed[c]) && (toWrite.length === 0 || toWrite.some((c) => written[c]?.trim()));
  const n = diagram.columns.length;
  const differs = diagram.rows.map((r) => new Set(r.values.map((v) => v.trim().toLowerCase())).size > 1);
  // Side by side when the columns fit a phone, as the table is drawn elsewhere (DrawnDiagram's CompareView).
  const grid = n <= 3 || diagram.rows.every((r) => r.values.every((v) => v.length <= 28));
  const cols = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };

  const put = (cell: string, value: string) =>
    setPlaced((p) => {
      const next = { ...p };
      for (const k of Object.keys(next)) if (next[k] === value) delete next[k];
      next[cell] = value;
      return next;
    });
  const takeBack = (cell: string) =>
    setPlaced((p) => {
      const next = { ...p };
      delete next[cell];
      return next;
    });

  const drag = useDragPlace((cell, value) => {
    if (!blank.has(cell) || marks) return;
    put(cell, value);
    setHeld({});
  }, !marks && toPlace.length > 0);

  const tapCell = (cell: string) => {
    if (marks) return;
    if (held.value) {
      put(cell, held.value);
      setHeld({});
    } else if (placed[cell]) takeBack(cell);
    else setHeld((h) => (h.cell === cell ? {} : { cell }));
  };
  const tapValue = (value: string) => {
    if (marks) return;
    if (held.cell) {
      put(held.cell, value);
      setHeld({});
    } else setHeld((h) => (h.value === value ? {} : { value }));
  };

  const check = () => {
    const m = markFill(diagram, toPlace, placed);
    // Every other value in the table is a confusion, never a typo: "Impaired" typed for "Relatively spared" is wrong.
    const all = [...new Set(diagram.rows.flatMap((r) => r.values).filter(Boolean))];
    for (const c of toWrite) {
      const truth = cellValue(diagram, c);
      const others = all.filter((v) => v.trim().toLowerCase() !== truth.trim().toLowerCase()).map((term) => ({ term }));
      m[c] = !!written[c]?.trim() && gradeTyped(written[c], { term: truth }, others).correct;
    }
    setMarks(m);
    setHeld({});
    if (!scored) onDone(cells.every((c) => m[c]));
    setScored(true);
  };

  /** The missed cells emptied for another go, the right ones kept and each row's reason still to read above. */
  const again = () => {
    if (!marks) return;
    const wrongs = cells.filter((c) => !marks[c]);
    setPlaced((p) => {
      const next = { ...p };
      for (const c of wrongs) delete next[c];
      return next;
    });
    setWritten((w) => {
      const next = { ...w };
      for (const c of wrongs) delete next[c];
      return next;
    });
    setMarks(null);
  };

  const rowOf = (cell: string) => Number(cell.split(':')[0]);
  const what = (r: number, c: number) => `${diagram.columns[c].label}, ${diagram.rows[r].label}`;
  const gotOf = (id: string) => (isTyped(id) ? written[id]?.trim() || undefined : placed[id] ? cellValue(diagram, placed[id]) : undefined);

  const renderCell = (r: number, c: number) => {
    const id = cellId(r, c);
    const truth = diagram.rows[r].values[c] || '–';
    if (!blank.has(id)) return <span className="text-text">{truth}</span>;
    const got = gotOf(id);
    const base = 'block w-full border-b-2 px-0.5 pb-1 pt-0.5 text-left leading-snug';
    if (marks) {
      const ok = marks[id];
      return (
        <span data-cell={id} className={base + (ok ? ' settle border-text text-text' : ' border-dashed border-error text-text')}>
          {!ok && got && <span className="block text-micro text-text-3 line-through">{got}</span>}
          {ok ? '✓ ' : ''}
          <span className="font-display font-semibold">{truth}</span>
        </span>
      );
    }
    if (isTyped(id)) {
      const at = toWrite.indexOf(id);
      return (
        <input
          ref={(el) => {
            inputs.current[id] = el;
          }}
          data-cell={id}
          value={written[id] ?? ''}
          onChange={(e) => setWritten((w) => ({ ...w, [id]: e.target.value }))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const next = toWrite[at + 1];
            if (next) inputs.current[next]?.focus();
            else if (full) check();
          }}
          enterKeyHint={at < toWrite.length - 1 ? 'next' : 'done'}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          placeholder="write it"
          aria-label={`Write ${what(r, c)}`}
          className={base + ' tap-safe min-h-[2.25rem] min-w-0 rounded-none border-x-0 border-t-0 border-border-strong bg-transparent font-display text-text outline-none placeholder:italic placeholder:text-text-3 focus:border-accent'}
        />
      );
    }
    const waiting = held.cell === id;
    const lit = drag.over === id || waiting;
    return (
      <button
        type="button"
        data-drop={id}
        data-cell={id}
        onClick={() => tapCell(id)}
        {...(got ? drag.source(placed[id], got) : {})}
        aria-label={got ? `${got}, placed in ${what(r, c)}. Tap to take it back` : `Empty: ${what(r, c)}`}
        className={
          base +
          ' tap-safe min-h-[2.25rem] ' +
          (got ? 'touch-none border-accent font-display text-accent ' : 'border-dashed text-text-3 ') +
          (lit ? 'border-accent bg-accent-light' : got ? '' : held.value || drag.dragging ? 'border-accent' : 'border-border-strong')
        }
      >
        {got ?? (waiting ? 'which?' : <span className="italic">pick it</span>)}
      </button>
    );
  };

  const wrong = marks ? cells.filter((c) => !marks[c]) : [];

  return (
    <div data-diagram className="w-full" role="group" aria-label={`${title}, to fill in`}>
      <div className={grid ? 'grid items-end gap-x-3 border-b border-border-strong pb-2' : 'hidden'} style={grid ? cols : undefined}>
        {diagram.columns.map((c) => (
          <span key={c.id} className="font-display text-small font-semibold leading-snug text-text">
            {c.label}
          </span>
        ))}
      </div>
      <dl className={'divide-y divide-border' + (grid ? '' : ' border-t border-border-strong')}>
        {diagram.rows.map((row, r) => {
          const asked = rows.includes(r);
          return (
            <div key={r} className="py-2.5">
              <dt className={'mark ' + (asked && !marks ? 'text-text-2' : 'text-text-3')}>
                {row.label}
                {!differs[r] && <span className="normal-case tracking-normal"> · {n === 2 ? 'the same in both' : 'the same in all'}</span>}
              </dt>
              {!differs[r] ? (
                <dd className="mt-1 text-small text-text-2">{row.values[0] || '–'}</dd>
              ) : grid ? (
                <dd className={'mt-1 grid gap-x-3 text-small ' + (asked ? 'items-end' : 'items-start leading-snug')} style={cols}>
                  {diagram.columns.map((c, i) => (
                    <Fragment key={c.id}>{renderCell(r, i)}</Fragment>
                  ))}
                </dd>
              ) : (
                <dd className="mt-1 grid grid-cols-[max-content_minmax(0,1fr)] items-end gap-x-4 gap-y-1 text-small">
                  {diagram.columns.map((c, i) => (
                    <Fragment key={c.id}>
                      <span className="max-w-[8rem] font-semibold text-text-2">{c.label}</span>
                      {renderCell(r, i)}
                    </Fragment>
                  ))}
                </dd>
              )}
              {(marks || scored) && asked && row.why && (
                // The reason opens on the row it explains, so a miss is read with the link that makes sense of it.
                <p className="reveal mt-2 border-l-2 border-border-strong pl-3 text-small leading-snug text-text-2">{row.why}</p>
              )}
              {held.cell && rowOf(held.cell) === r && !marks && (
                // The choices open under the row being filled, so on a phone they are where the
                // empty cell is, not below the whole table (phone check, 2026-12-11).
                <div className="mt-2 border-l-2 border-accent pl-3">
                  <p className="text-small text-text-2">Which goes in {diagram.columns[Number(held.cell.split(':')[1])].label}?</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {/* Every value left, not only this row's: with only its own, a row of two was a coin toss and its last cell was given (fresh-eyes review, 2026-12-20). */}
                    {left.map((c) => (
                      <button key={c.id} type="button" onClick={() => tapValue(c.id)} className="piece">
                        {c.label}
                        {c.count > 1 && <span className="ml-1.5 text-micro font-normal text-text-3">×{c.count}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </dl>

      {!marks && (
        <div className="mt-5 border-t border-border pt-3">
          {toPlace.length > 0 && (
            <>
              <p className="mark text-text-3">{full ? 'All placed' : held.cell ? 'Or pick it here' : held.value ? 'Now tap its cell' : 'Drag each into its cell, or tap a cell'}</p>
              <ul className={full ? 'hidden' : 'mt-2 flex flex-wrap gap-2'}>
                {left.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-pressed={held.value === c.id}
                      onClick={() => tapValue(c.id)}
                      {...drag.source(c.id, c.label)}
                      className={'piece touch-none ' + (drag.dragging === c.id ? 'opacity-30' : '')}
                    >
                      {c.label}
                      {c.count > 1 && <span className="ml-1.5 text-micro font-normal text-text-3">×{c.count}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className={'press press-ink' + (toPlace.length ? ' mt-3' : '')} disabled={!full} onClick={check}>
            Check
          </button>
        </div>
      )}

      {marks && (
        <div aria-live="polite" className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <p className="font-semibold text-text">
            {wrong.length === 0 ? 'Every cell right.' : `${cells.length - wrong.length} of ${cells.length} right.`}
          </p>
          {/* A second go while the reasons are on screen: the first check is what counts. */}
          {wrong.length > 0 && (
            <button type="button" onClick={again} className="press tap-safe">
              Try the {wrong.length === 1 ? 'missed cell' : 'missed ones'} again
            </button>
          )}
        </div>
      )}
      {drag.ghost}
    </div>
  );
}
