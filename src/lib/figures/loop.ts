import type { FlowDiagram } from '@/schema/diagram';
import { push, type Sign } from './signs';

/**
 * A loop played out over time (docs/proposals/figure-gaps.md §2).
 *
 * His blood-pressure proof of concept let him stand up, watch pressure fall
 * and come back, then cut a nerve and watch it stay down. Its gain and leak
 * were tuned by hand, which no lecture states, so the app plays a loop from
 * its link signs alone: the part is pushed once, and each step the loop
 * answers in proportion to how far the part is off. A loop that pushes back
 * brings it home; one that pushes the same way runs away; a loop with a
 * link cut cannot answer, so the push stays. The trace is a shape, and is
 * labelled as one, never a measurement.
 */

interface Loop {
  /** The loop's parts in order, from the one pushed. */
  parts: string[];
  /** The loop's links in order, as ids. */
  links: string[];
  /** Whether it pushes a change back (negative feedback) or further (positive). */
  corrects: boolean;
}

/** The loop a part sits on, when every link round it is signed and the slides say which way it comes back. */
export function loopAt(d: FlowDiagram, id: string): Loop | null {
  const back = push(d, id, 1).back;
  if (!back?.route || (back.way !== 1 && back.way !== -1)) return null;
  const links = back.route.map((s) => s.link.id);
  return { parts: back.route.map((s) => s.link.from), links, corrects: back.way === -1 };
}

const STEPS = 30;
const PUSH_AT = 3;
const GAIN = 0.25;
// A runaway grows more slowly, so its climb is seen, and the line stops where it leaves the chart.
const RUNAWAY = 0.12;
const CAP = 4;

/**
 * Where the pushed part stands at each step, from 0 (where it was) in units
 * of the push: pushed once, then answered by the loop unless it is cut (a
 * runaway's line ends where it leaves the chart, short of the rest). The
 * gain is the app's, chosen so the return or the runaway is seen within the
 * trace; nothing in it is the lecture's number.
 */
export function playLoop(loop: Loop, dir: Sign, cut = false): number[] {
  const out: number[] = [];
  let x = 0;
  for (let t = 0; t < STEPS; t++) {
    if (t === PUSH_AT) x += dir;
    else if (t > PUSH_AT && !cut) x += (loop.corrects ? -GAIN : RUNAWAY) * x;
    if (Math.abs(x) > CAP) {
      // Off the chart: a loop that runs away never settles, so it is not drawn levelling off.
      out.push(x);
      break;
    }
    out.push(x);
  }
  return out;
}

/** The step the push lands on, for drawing where it came. */
export const pushedAt = PUSH_AT;
