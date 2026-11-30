/**
 * A ruled list the student puts in order by dragging each row's grip, with
 * a "more" button on each row for everything else (rename, move, put away).
 *
 * The drag is written by hand rather than with a library: rows are a few
 * dozen at most, it has to work under a finger on a phone (the grip takes
 * no scrolling, the rest of the row still scrolls), and the motion is two
 * transforms. The rows move apart as the dragged one passes, the way cards
 * slide on a table, rather than jumping at the drop.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

export interface ArrangeRow {
  key: string;
  /** What the row says. */
  content: ReactNode;
  /** The name read out for the grip and the more button. */
  label: string;
  /** Set under the row at full width, and carried with it (a class's lectures). */
  below?: ReactNode;
}

interface Props {
  rows: ArrangeRow[];
  onReorder: (keys: string[]) => void;
  onMore: (key: string) => void;
  /** Smaller rows inside a class. */
  nested?: boolean;
}

interface Drag {
  key: string;
  from: number;
  to: number;
  startY: number;
  dy: number;
  /** Each row's top and height when the drag began. */
  boxes: { top: number; height: number }[];
}

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function ArrangeList({ rows, onReorder, onMore, nested = false }: Props) {
  const listRef = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const start = (e: ReactPointerEvent<HTMLElement>, key: string, index: number) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>(':scope > li') ?? [])];
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
    setDrag({
      key,
      from: index,
      to: index,
      startY: e.clientY,
      dy: 0,
      boxes: items.map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top, height: r.height };
      }),
    });
  };

  const move = (e: ReactPointerEvent<HTMLElement>) => {
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    const box = drag.boxes[drag.from];
    const centre = box.top + box.height / 2 + dy;
    // The slot whose middle the dragged row's middle has passed.
    let to = 0;
    drag.boxes.forEach((b, i) => {
      if (i !== drag.from && centre > b.top + b.height / 2) to++;
    });
    setDrag({ ...drag, dy, to });
  };

  const end = () => {
    if (!drag) return;
    const { from, to } = drag;
    setDrag(null);
    if (from === to) return;
    const keys = rows.map((r) => r.key);
    const [moved] = keys.splice(from, 1);
    keys.splice(to, 0, moved);
    onReorder(keys);
  };

  /** Where a row sits while another is dragged past it. */
  const offset = (i: number): number => {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    const h = drag.boxes[drag.from].height;
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return -h;
    if (drag.from > drag.to && i >= drag.to && i < drag.from) return h;
    return 0;
  };

  return (
    <ul ref={listRef} className={`select-none ${nested ? '' : 'border-t border-border'}`}>
      {rows.map((row, i) => {
        const lifted = drag?.key === row.key;
        return (
          <li
            key={row.key}
            className={`relative border-b border-border ${nested ? "last:border-b-0" : ""} ${lifted ? 'paper-grain z-10 outline outline-1 outline-border-strong' : ''}`}
            style={{
              transform: `translateY(${offset(i)}px)`,
              transition: lifted || !drag || reduced() ? 'none' : 'transform 160ms ease-out',
            }}
          >
            <div className="flex items-start gap-2">
            <button
              type="button"
              aria-label={`Drag to move ${row.label}`}
              title="Drag to move"
              onPointerDown={(e) => start(e, row.key, i)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              className={`tap-safe flex min-h-[44px] shrink-0 cursor-grab touch-none items-center justify-center text-text-3 hover:text-text active:cursor-grabbing ${nested ? "ml-5 w-8" : "w-8"}`}
            >
              <Grip />
            </button>
            <div className={`min-w-0 flex-1 ${nested ? 'py-2.5' : 'py-3.5'}`}>{row.content}</div>
            <button
              type="button"
              aria-label={`More for ${row.label}`}
              onClick={() => onMore(row.key)}
              className="mark tap-safe min-h-[44px] shrink-0 px-2 text-text-3 hover:text-accent"
            >
              Edit
            </button>
            </div>
            {row.below}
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
