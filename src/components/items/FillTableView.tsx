import { Fragment, useMemo, useState } from 'react';
import type { CompareDiagram } from '@/schema/diagram';
import { cellId, cellValue, fillCells, markFill } from '@/lib/figures/modes';
import { shuffle } from '@/lib/ui/shuffle';
import { useDragPlace } from '@/lib/ui/useDragPlace';

/**
 * Fill in a comparison (lib/figures/modes): the rows that tell the things
 * apart are emptied, and their values set out below. Drag each into its
 * cell, or tap a value and then its cell (or the cell, then the value); tap
 * a placed value to take it back. Checked as a whole, on the table: right
 * cells settle in ink, a wrong one keeps what was put there struck through
 * above the right value, so the miss is read where it happened.
 */
export function FillTableView({ diagram, title, rows, onDone }: { diagram: CompareDiagram; title: string; rows: number[]; onDone: (right: boolean) => void }) {
  const cells = useMemo(() => fillCells(diagram, rows), [diagram, rows]);
  const blank = useMemo(() => new Set(cells), [cells]);
  const [tray] = useState(() => shuffle(cells));
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [held, setHeld] = useState<{ value?: string; cell?: string }>({});
  const [marks, setMarks] = useState<Record<string, boolean> | null>(null);
  const used = new Set(Object.values(placed));
  const full = cells.every((c) => placed[c]);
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
  }, !marks);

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
    const m = markFill(diagram, cells, placed);
    setMarks(m);
    setHeld({});
    onDone(cells.every((c) => m[c]));
  };

  const rowOf = (cell: string) => Number(cell.split(':')[0]);

  const renderCell = (r: number, c: number) => {
    const id = cellId(r, c);
    const truth = diagram.rows[r].values[c] || '–';
    if (!blank.has(id)) return <span className="text-text">{truth}</span>;
    const got = placed[id] ? cellValue(diagram, placed[id]) : undefined;
    const base = 'block w-full border-b-2 px-0.5 pb-1 pt-0.5 text-left leading-snug';
    if (marks) {
      const ok = marks[id];
      return (
        <span data-cell={id} className={base + (ok ? ' border-text text-text' : ' border-dashed border-error text-text')}>
          {!ok && got && <span className="block text-micro text-text-3 line-through">{got}</span>}
          {ok ? '✓ ' : ''}
          {truth}
        </span>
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
        aria-label={got ? `${got}, placed in ${diagram.columns[c].label}, ${diagram.rows[r].label}. Tap to take it back` : `Empty: ${diagram.columns[c].label}, ${diagram.rows[r].label}`}
        className={
          base +
          ' tap-safe min-h-[2.25rem] ' +
          (got ? 'touch-none border-accent font-display text-accent ' : 'border-dashed text-text-3 ') +
          (lit ? 'border-accent bg-accent-light' : got ? '' : held.value || drag.dragging ? 'border-accent' : 'border-border-strong')
        }
      >
        {got ?? (waiting ? 'which?' : ' ')}
      </button>
    );
  };

  const wrong = marks ? cells.filter((c) => !marks[c]) : [];
  const where = (id: string) => {
    const [r, c] = id.split(':').map(Number);
    return `${diagram.columns[c].label}, ${diagram.rows[r].label.toLowerCase()}`;
  };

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
                <dd className="mt-1 grid gap-x-3 text-small" style={cols}>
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
              {held.cell && rowOf(held.cell) === r && !marks && (
                // The choices open under the row being filled, so on a phone they are where the
                // empty cell is, not below the whole table (phone check, 2026-12-11).
                <div className="mt-2 border-l-2 border-accent pl-3">
                  <p className="text-small text-text-2">Which goes in {diagram.columns[Number(held.cell.split(':')[1])].label}?</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {tray
                      .filter((id) => !used.has(id))
                      .map((id) => (
                        <button key={id} type="button" onClick={() => tapValue(id)} className="piece">
                          {cellValue(diagram, id)}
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
          <p className="mark text-text-3">{full ? 'All placed' : held.cell ? 'Or pick it here' : held.value ? 'Now tap its cell' : 'Tap an empty cell to fill it, or drag one in'}</p>
          <ul className={full ? 'hidden' : 'mt-2 flex flex-wrap gap-2'}>
            {tray
              .filter((id) => !used.has(id))
              .map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={held.value === id}
                    onClick={() => tapValue(id)}
                    {...drag.source(id, cellValue(diagram, id))}
                    className={
                      'piece touch-none ' + (drag.dragging === id ? 'opacity-30' : '')
                    }
                  >
                    {cellValue(diagram, id)}
                  </button>
                </li>
              ))}
          </ul>
          <button type="button" className="press press-ink mt-3" disabled={!full} onClick={check}>
            Check
          </button>
        </div>
      )}

      {marks && (
        <div aria-live="polite" className="mt-4">
          {wrong.length === 0 ? (
            <p className="font-semibold text-text">Every cell right.</p>
          ) : (
            <>
              <p className="font-semibold text-text">
                {cells.length - wrong.length} of {cells.length} right.
              </p>
              <ul className="mt-2 space-y-2">
                {wrong.map((id) => (
                  <li key={id} className="border-l-2 border-error pl-3 text-small">
                    <span className="text-text-2">{where(id)}: {placed[id] ? `you put ${cellValue(diagram, placed[id])}; it is ` : 'it is '}</span>
                    <span className="font-display font-semibold text-text">{cellValue(diagram, id)}</span>.
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {drag.ghost}
    </div>
  );
}
