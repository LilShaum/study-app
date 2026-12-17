/**
 * The library, arranged: one list in which each class heads its lectures,
 * the way the library shows them (the owner, 2026-12-06, on the old view of
 * two kinds of row each with its own grip and EDIT: "feels broken and
 * weird … are these supposed to all be movable?"). What moves is plain:
 *
 * - a lecture, by its grip, anywhere in the list: dropped under another
 *   class it joins that class;
 * - a class, by the grip on its heading, carrying its lectures with it;
 * - a name, tapped, opens what else can be done to it (rename, move, put
 *   away), so no row carries an EDIT of its own.
 *
 * On a phone a row can also be held, then dragged in the same motion, and
 * holding a lecture on the library or a class page opens this list with
 * that lecture already under the finger (`pickUp`).
 *
 * The drag is written by hand: rows are a few dozen at most, it must work
 * under a finger, and the motion is transforms. Rows slide apart as the
 * dragged one passes, the way cards slide on a table.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { Course } from '@/schema/course';
import type { Group } from '@/lib/library/arrange';
import { placeLecture, setClassOrder } from '@/lib/library/arrange';
import { isPutAway } from '@/store/library';
import { lectureName } from '@/lib/progress/classExams';
import { roman } from '@/lib/lecture/roman';
import { followPointer } from '@/lib/ui/followPointer';
import type { Held } from '@/lib/ui/useLongPress';
import type { ArrangeTarget } from './ArrangeSheet';

type Row =
  | { kind: 'class'; key: string; code: string; count: number; folded: boolean }
  | { kind: 'loose'; key: string }
  | { kind: 'lecture'; key: string; id: string; code: string | null; n: number };

interface Drag {
  key: string;
  kind: 'lecture' | 'class';
  /** Indices of the rows that move: one lecture, or a class and its lectures. */
  moving: number[];
  /** Where the press was (page y) when the drag began, less any jump to put the row under it. */
  startY: number;
  dy: number;
  /** Each row's top (page y) and height when the drag began. */
  boxes: { top: number; height: number }[];
  /** Lecture: its index in the list without it. Class: its place among the classes. */
  to: number;
  /** Picked up by a hold elsewhere: where the finger was. Let go there without moving, nothing moves. */
  heldAt?: number;
}

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOLD_ROW_MS = 400;

function rowsOf(groups: Group[], headings: boolean, open?: ReadonlySet<string>): Row[] {
  const rows: Row[] = [];
  const loose = groups.filter((g) => !g.code);
  for (const g of groups) {
    if (!g.code) continue;
    // A class folded on the library stays folded here: holding one lecture
    // used to spill every class open (the owner, 2026-12-06).
    const folded = headings && !!open && !open.has(g.code);
    if (headings) rows.push({ kind: 'class', key: `class:${g.code}`, code: g.code, count: g.ids.length, folded });
    if (folded) continue;
    g.ids.forEach((id, i) => rows.push({ kind: 'lecture', key: id, id, code: g.code, n: i + 1 }));
  }
  if (loose.length) {
    if (headings && rows.length) rows.push({ kind: 'loose', key: 'loose' });
    loose.flatMap((g) => g.ids).forEach((id, i) => rows.push({ kind: 'lecture', key: id, id, code: null, n: i + 1 }));
  }
  return rows;
}

/** The class blocks (a heading and its lectures), as row index ranges. */
function blocksOf(rows: Row[]): number[][] {
  const blocks: number[][] = [];
  rows.forEach((r, i) => {
    if (r.kind === 'class') blocks.push([i]);
    else if (r.kind === 'lecture' && r.code && blocks.length && rows[blocks[blocks.length - 1][0]].kind === 'class')
      blocks[blocks.length - 1].push(i);
  });
  return blocks;
}

export function ArrangeTree({
  groups,
  courses,
  putAwayKeys,
  headings,
  onEdit,
  pickUp,
  onPicked,
  open,
  onToggle,
}: {
  groups: Group[];
  courses: Record<string, Course>;
  putAwayKeys: readonly string[];
  /** Class headings and moving between classes: the library. A class page lists one class. */
  headings: boolean;
  onEdit: (t: ArrangeTarget) => void;
  /** A hold that opened this list: the row it held, to follow the press at once. */
  pickUp?: { key: string; held: Held } | null;
  onPicked?: () => void;
  /** The classes unfolded on the library; the rest show as their heading alone. Every class is open without it. */
  open?: ReadonlySet<string>;
  onToggle?: (code: string) => void;
}) {
  const rows = rowsOf(groups, headings, open);
  const listRef = useRef<HTMLUListElement>(null);
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const lastY = useRef(0);
  const swallowClick = useRef(false);
  const setDrag = (d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  };

  const measure = () =>
    [...(listRef.current?.querySelectorAll<HTMLElement>(':scope > li') ?? [])].map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top + window.scrollY, height: r.height };
    });

  /** Recomputes where the dragged row would land, for the press at clientY. */
  const track = useCallback(
    (clientY: number) => {
      const d = dragRef.current;
      if (!d) return;
      lastY.current = clientY;
      const dy = clientY + window.scrollY - d.startY;
      const first = d.boxes[d.moving[0]];
      const last = d.boxes[d.moving[d.moving.length - 1]];
      const height = last.top + last.height - first.top;
      const centre = first.top + height / 2 + dy;
      let to = 0;
      if (d.kind === 'lecture') {
        d.boxes.forEach((b, i) => {
          if (i !== d.moving[0] && centre > b.top + b.height / 2) to++;
        });
        // Under the first heading at the least: a lecture always has a place.
        if (headings && rows[0]?.kind !== 'lecture') to = Math.max(1, to);
      } else {
        for (const b of blocksOf(rows)) {
          if (b[0] === d.moving[0]) continue;
          const top = d.boxes[b[0]].top;
          const end = d.boxes[b[b.length - 1]];
          if (centre > (top + end.top + end.height) / 2) to++;
        }
      }
      setDrag({ ...d, dy, to });
    },
    // rows is rebuilt each render from groups; track reads the latest through the closure below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [headings, groups, open],
  );

  const drop = useCallback(() => {
    const d = dragRef.current;
    setDrag(null);
    if (!d) return;
    swallowClick.current = true;
    window.setTimeout(() => (swallowClick.current = false), 0);
    // A hold that opened the list and let go where it was only opened it: the
    // list had reflowed under the finger, so the row's place there means nothing.
    if (d.heldAt !== undefined && Math.abs(lastY.current - d.heldAt) < 8) return;
    if (d.kind === 'lecture') {
      const from = d.moving[0];
      const row = rows[from] as Extract<Row, { kind: 'lecture' }>;
      const rest = rows.filter((_, i) => i !== from);
      const placed = [...rest.slice(0, d.to), row, ...rest.slice(d.to)];
      if (d.to === from) return;
      let code = row.code;
      if (headings) {
        code = null;
        for (let i = d.to - 1; i >= 0; i--) {
          const r = placed[i];
          if (r.kind === 'class') {
            code = r.code;
            break;
          }
          if (r.kind === 'loose') break;
        }
      }
      // A folded class's lectures keep their places, right under its heading,
      // so a lecture dropped on a folded class joins the end of it.
      const hidden = (c: string) => groups.find((g) => g.code === c)?.ids.filter((i) => i !== row.id) ?? [];
      const order = placed.flatMap((r) => (r.kind === 'lecture' ? [r.id] : r.kind === 'class' && r.folded ? hidden(r.code) : []));
      placeLecture(row.id, code, order);
    } else {
      const codes = blocksOf(rows).map((b) => (rows[b[0]] as Extract<Row, { kind: 'class' }>).code);
      const from = codes.findIndex((c) => `class:${c}` === d.key);
      if (from < 0 || from === d.to) return;
      const [moved] = codes.splice(from, 1);
      codes.splice(d.to, 0, moved);
      setClassOrder(codes);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, headings, open]);

  /** Starts dragging row `index`, with the press at clientY over it (or jumped under it). */
  const begin = (index: number, clientY: number, origin: EventTarget, pointerId: number | null, jump = false) => {
    const row = rows[index];
    if (!row || row.kind === 'loose') return;
    const boxes = measure();
    const block = row.kind === 'class' ? (blocksOf(rows).find((b) => b[0] === index) ?? [index]) : [index];
    const box = boxes[index];
    // A row opened under a finger elsewhere on the page comes to the finger.
    const startY = jump ? box.top + box.height / 2 : clientY + window.scrollY;
    setDrag({
      key: row.key,
      kind: row.kind === 'class' ? 'class' : 'lecture',
      moving: block,
      startY,
      dy: 0,
      boxes,
      to: row.kind === 'class' ? blocksOf(rows).findIndex((b) => b[0] === index) : index,
      heldAt: jump ? clientY : undefined,
    });
    if (jump) track(clientY);
    followPointer(origin, pointerId, { move: track, end: drop });
  };

  // A hold elsewhere opened this list: pick up the held row at once.
  const picked = useRef(false);
  useLayoutEffect(() => {
    if (!pickUp || picked.current) return;
    picked.current = true;
    const index = rows.findIndex((r) => r.key === pickUp.key);
    // It measures the rows just laid out, so it runs after layout, once.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (index >= 0) begin(index, pickUp.held.clientY, pickUp.held.origin, pickUp.held.pointerId, true);
    onPicked?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickUp]);

  // Near the top or foot of the screen the page scrolls along with the drag.
  useEffect(() => {
    if (!drag) return;
    let frame = 0;
    const step = () => {
      const y = lastY.current;
      const edge = 72;
      const by = y < edge ? -Math.ceil((edge - y) / 6) : y > window.innerHeight - edge ? Math.ceil((y - window.innerHeight + edge) / 6) : 0;
      if (by) {
        window.scrollBy(0, by);
        track(y);
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [drag !== null, track]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Where a row sits while others are dragged past it. */
  const offset = (i: number): number => {
    if (!drag) return 0;
    if (drag.moving.includes(i)) return drag.dy;
    const first = drag.boxes[drag.moving[0]];
    const last = drag.boxes[drag.moving[drag.moving.length - 1]];
    const h = last.top + last.height - first.top;
    if (drag.kind === 'lecture') {
      const from = drag.moving[0];
      if (from < drag.to && i > from && i <= drag.to) return -h;
      if (from > drag.to && i >= drag.to && i < from) return h;
      return 0;
    }
    const blocks = blocksOf(rows);
    const from = blocks.findIndex((b) => b[0] === drag.moving[0]);
    const at = blocks.findIndex((b) => b.includes(i));
    if (at < 0) return 0;
    if (from < drag.to && at > from && at <= drag.to) return -h;
    if (from > drag.to && at >= drag.to && at < from) return h;
    return 0;
  };

  // A held row on a phone: a hold that does not move becomes a drag.
  const holdTimer = useRef<number | null>(null);
  const holdStart = useRef<{ x: number; y: number } | null>(null);
  const rowDown = (e: ReactPointerEvent, index: number) => {
    if (e.pointerType === 'mouse') return;
    holdStart.current = { x: e.clientX, y: e.clientY };
    const origin = e.target;
    const id = e.pointerId;
    const y = e.clientY;
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      navigator.vibrate?.(8);
      swallowClick.current = true;
      begin(index, y, origin, id);
    }, HOLD_ROW_MS);
  };
  const rowMove = (e: ReactPointerEvent) => {
    const s = holdStart.current;
    if (holdTimer.current !== null && s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };
  const rowUp = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  /** Arrow keys on a grip move its row one place. */
  const keyMove = (e: KeyboardEvent, index: number) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const up = e.key === 'ArrowUp';
    const row = rows[index];
    const boxes = measure();
    if (row.kind === 'lecture') {
      const to = up ? index - 1 : index + 1;
      if (to < (headings && rows[0]?.kind !== 'lecture' ? 1 : 0) || to >= rows.length) return;
      dragRef.current = { key: row.key, kind: 'lecture', moving: [index], startY: 0, dy: 0, boxes, to };
    } else if (row.kind === 'class') {
      const blocks = blocksOf(rows);
      const from = blocks.findIndex((b) => b[0] === index);
      const to = up ? from - 1 : from + 1;
      if (to < 0 || to >= blocks.length) return;
      dragRef.current = { key: row.key, kind: 'class', moving: blocks[from], startY: 0, dy: 0, boxes, to };
    }
    drop();
  };

  const away = (id: string, code: string | null) => isPutAway(putAwayKeys, id, code);

  return (
    <ul ref={listRef} className="select-none border-t border-border">
      {rows.map((row, i) => {
        const lifted = drag?.moving.includes(i) ?? false;
        const style = {
          transform: `translateY(${offset(i)}px)`,
          transition: lifted || !drag || reduced() ? 'none' : 'transform 160ms ease-out',
        };
        if (row.kind === 'loose')
          return (
            <li key={row.key} style={style} className="relative border-b border-border pb-2 pt-6">
              <span className="mark text-text-3">Not in a class</span>
            </li>
          );
        const isClass = row.kind === 'class';
        const label = isClass ? row.code : courses[row.id].metadata.title;
        return (
          <li
            key={row.key}
            style={style}
            className={`relative flex items-center gap-1 ${isClass ? `border-b border-border-strong ${i > 0 ? 'mt-0 pt-4' : ''}` : 'border-b border-border'} ${lifted ? 'paper-grain z-10 bg-bg shadow-[var(--held-shadow)]' : ''}`}
          >
            <button
              type="button"
              aria-label={`Move ${label}${isClass ? ' and its lectures' : ''}`}
              title={isClass ? 'Drag to move the class' : 'Drag to move, into another class too'}
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                e.preventDefault();
                begin(i, e.clientY, e.currentTarget, e.pointerId);
              }}
              onKeyDown={(e) => keyMove(e, i)}
              className={`tap-safe flex min-h-[44px] w-9 shrink-0 cursor-grab touch-none items-center justify-center text-text-3 hover:text-text active:cursor-grabbing ${!isClass && headings ? 'ml-4' : ''}`}
            >
              <Grip />
            </button>
            <button
              type="button"
              onPointerDown={(e) => rowDown(e, i)}
              onPointerMove={rowMove}
              onPointerUp={rowUp}
              onPointerCancel={rowUp}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => {
                if (swallowClick.current) return;
                onEdit(isClass ? { kind: 'class', code: row.code } : { kind: 'lecture', id: row.id });
              }}
              className={`holdable group flex min-h-[44px] min-w-0 flex-1 items-baseline gap-3 text-left ${isClass ? 'py-3' : 'py-3'}`}
            >
              {isClass ? (
                <>
                  <span className={`mark group-hover:text-accent ${putAwayKeys.includes(row.code) ? 'text-text-3' : 'text-text'}`}>{row.code}</span>
                  <span className="text-small text-text-3">
                    {row.count} lecture{row.count === 1 ? '' : 's'}
                    {putAwayKeys.includes(row.code) && ' · put away'}
                  </span>
                </>
              ) : (
                <>
                  <span className="mark w-6 shrink-0 text-right text-text-3">{roman(row.n)}</span>
                  <span className={`min-w-0 font-display text-body font-semibold leading-snug group-hover:text-accent ${away(row.id, row.code) ? 'text-text-3' : 'text-text'}`}>
                    {row.code ? lectureName(courses[row.id].metadata.title, row.code) : courses[row.id].metadata.title}
                    {putAwayKeys.includes(`lecture:${row.id}`) && <span className="mark ml-2 font-normal text-text-3">put away</span>}
                  </span>
                </>
              )}
            </button>
            {isClass && onToggle && (
              <button
                type="button"
                onClick={() => onToggle(row.code)}
                aria-expanded={!row.folded}
                aria-label={`${row.folded ? 'Show' : 'Hide'} ${row.code}'s lectures`}
                className="tap-safe flex min-h-[44px] w-11 shrink-0 items-center justify-center text-text-3 hover:text-text"
              >
                <span aria-hidden="true">{row.folded ? '▸' : '▾'}</span>
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Two columns of three dots, in ink: the mark of something you can pick up. */
function Grip() {
  return (
    <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true" fill="currentColor">
      {[2, 8, 14].flatMap((y) => [<circle key={`a${y}`} cx="2.5" cy={y} r="1.3" />, <circle key={`b${y}`} cx="7.5" cy={y} r="1.3" />])}
    </svg>
  );
}
