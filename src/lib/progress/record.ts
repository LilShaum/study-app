/**
 * The student's own record, for their page (routes/AccountRoute,
 * docs/proposals/account.md items 2 and 4): how much of each class they hold
 * now, as the trees show it, and the quiet milestones they have passed.
 * Figures to look at, never a nudge: nothing here asks for anything.
 */
import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import type { DayTotal } from './heatmap';
import { sectionMemory } from './sectionMemory';
import { sectionStats } from './sectionStats';
import { classOf } from './classExams';

/**
 * How much of these lectures is learned and still fresh (not a chance of
 * recall), 0..1: each section's leaf (learned
 * times still held, the tree's own reading, lib/progress/sectionMemory)
 * weighted by its cards. Cards never studied count as not held, so this is
 * how ready the student is for all of it, not only for what they have met.
 */
export function heldNow(lectures: [string, Course][], progress: Record<string, Record<string, ItemResult>>, now: number): number {
  let held = 0;
  let cards = 0;
  for (const [id, course] of lectures) {
    const p = progress[id] ?? {};
    for (const section of course.sections) {
      const n = sectionStats(section, p).gradable;
      if (!n) continue;
      held += sectionMemory(section, p, now).held * n;
      cards += n;
    }
  }
  return cards ? held / cards : 0;
}

interface Milestone {
  /** Local date (YYYY-MM-DD) it was passed, or null when the record does not say. */
  date: string | null;
  text: string;
  /** For a lecture with every card met, to list under its own heading. */
  lecture?: { id: string; title: string; code: string | null };
}

/** Hours of study worth a line: the first, then each a good stretch past the last. */
const HOURS = [1, 10, 25, 50, 100, 250, 500, 1000];

/**
 * The milestones passed, newest first: the first day of study, each hours
 * mark (dated by the day it was crossed), and each lecture with every card
 * met (undated: the record keeps when a card was last seen, not first).
 */
export function milestones(
  days: Record<string, DayTotal>,
  lectures: [string, Course][],
  progress: Record<string, Record<string, ItemResult>>,
): Milestone[] {
  const dated: Milestone[] = [];
  const order = Object.keys(days)
    .filter((d) => days[d]!.seconds > 0)
    .sort();
  if (order.length) dated.push({ date: order[0]!, text: 'Your first day of study' });
  let seconds = 0;
  let next = 0;
  for (const d of order) {
    seconds += days[d]!.seconds;
    while (next < HOURS.length && seconds >= HOURS[next]! * 3600) {
      // The first hour crossed on the first day says nothing that line does not.
      if (HOURS[next] === 1 && d === order[0]) {
        next++;
        continue;
      }
      dated.push({ date: d, text: `${HOURS[next]} hour${HOURS[next] === 1 ? '' : 's'} of study` });
      next++;
    }
  }
  dated.sort((a, b) => (a.date! < b.date! ? 1 : a.date! > b.date! ? -1 : 0));
  const met: Milestone[] = [];
  for (const [id, course] of lectures) {
    let gradable = 0;
    let studied = 0;
    for (const section of course.sections) {
      const s = sectionStats(section, progress[id] ?? {});
      gradable += s.gradable;
      studied += s.studied;
    }
    if (gradable > 0 && studied >= gradable) met.push({ date: null, text: `Every card of ${course.metadata.title} met`, lecture: { id, title: course.metadata.title, code: classOf(course) } });
  }
  return [...dated, ...met];
}
