/**
 * Every exam coming, each with its plan to the day (examPlan) and what the
 * student's daily time reaches: the home page's exam rows and the exam page
 * read from here, so both say the same thing.
 */
import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';
import { classExams, classOf, lectureExam, lectureName, lecturesOf, type ClassExamView } from '../progress/classExams';
import { shareMinutes } from './dailyShare';
import { daysToExam } from './libraryToday';
import { examTime } from './memory';
import { aboutTime, examPlan, minutesWord, lectureReach, type ExamPlan, type LectureReach } from './examPlan';

export interface ExamOutlook {
  code: string;
  exam: ClassExamView;
  at: number;
  /** Calendar days to it, as the rest of the app counts them. */
  days: number;
  plan: ExamPlan;
  /** The minutes a day Today gives this exam's lectures now. */
  minutes: number;
  /** The daily time the student set, all classes together; null when each lecture has its own. */
  total: number | null;
  /** Every day's minutes for this exam's lectures, added up to the day. */
  budget: number;
  lectures: (LectureReach & { title: string })[];
  /** Every section reached. */
  fits: boolean;
}

const DAY = 864e5;

export function examOutlooks(
  courses: Record<string, Course>,
  progress: Record<string, Record<string, ItemResult>>,
  now: number,
  /** Today's minutes for a lecture (lib/scheduling/todaySitting plannedMinutes). */
  minutesFor: (id: string) => number,
  /** One daily time for every lecture, or null when each has its own. */
  total: number | null,
  /** Lectures left out (put away). */
  skip: (id: string) => boolean = () => false,
  pace?: Record<string, number>,
): ExamOutlook[] {
  const codes = [...new Set(Object.values(courses).map(classOf).filter((c): c is string => !!c))];
  const out: ExamOutlook[] = [];
  for (const code of codes) {
    const lectures = lecturesOf(courses, code).filter(([id]) => !skip(id));
    for (const exam of classExams(lectures, now)) {
      const at = examTime(exam.date);
      if (at == null || at <= now) continue;
      const on = lectures.filter(([id]) => exam.covers[id]);
      if (!on.length) continue;
      const plan = examPlan(
        on.map(([id, course]) => ({ id, course, covers: exam.covers[id]!, progress: progress[id] ?? {} })),
        at,
        now,
        pace,
      );
      const minutes = Math.round(on.reduce((n, [id]) => n + minutesFor(id), 0));
      const budget = total == null ? minutes * plan.days : sharedBudget(courses, minutesFor, total, on.map(([id]) => id), now, plan.days);
      const reach = lectureReach(plan, budget);
      const startOfDay = new Date(now).setHours(0, 0, 0, 0);
      out.push({
        code,
        exam,
        at,
        days: Math.round((new Date(at).setHours(0, 0, 0, 0) - startOfDay) / DAY),
        plan,
        minutes,
        total,
        budget,
        lectures: reach.map((r) => ({ ...r, title: lectureName(courses[r.id]!.metadata.title, code) })),
        fits: reach.every((r) => r.reached === r.parts),
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/**
 * With one daily time shared by how soon each exam is (lib/scheduling/dailyShare),
 * a later exam's share grows once the nearer ones are sat: each day to this
 * exam is shared afresh and the shares of its lectures added up. Without
 * this, a final behind a midterm looked out of reach on the midterm's share.
 */
function sharedBudget(
  courses: Record<string, Course>,
  minutesFor: (id: string) => number,
  total: number,
  on: string[],
  now: number,
  days: number,
): number {
  // A lecture with nothing to do takes no time today, and is taken to stay so.
  const active = Object.fromEntries(Object.keys(courses).map((id) => [id, minutesFor(id) > 0]));
  let sum = 0;
  for (let k = 0; k < days; k++) {
    const t = now + k * DAY;
    const share = shareMinutes(
      total,
      Object.entries(courses).map(([id, c]) => ({ id, examDays: daysToExam(lectureExam(c, t).date, t), active: active[id]! })),
    );
    for (const id of on) sum += share[id] ?? 0;
  }
  return sum;
}

/** A lecture's name cut to its head, for a line: "Sets 1–9: Data, …" is "Sets 1–9"; "Digestion (After Midterm 2)" is "Digestion". */
export const shortTitle = (title: string) => title.split(/:\s/)[0]!.replace(/\s*\([^)]*\)\s*$/, '').trim() || title;

/** "At 60 min a day you cover all of it." / "… you get through Midterm 1 Review. The other 4 lectures won't fit." */
export function outlookLine(o: ExamOutlook): string {
  const daily = o.total ?? o.minutes;
  const at = `At ${minutesWord(daily)} a day`;
  if (daily <= 0) return `All of it takes ${aboutTime(o.plan.perDay)} a day.`;
  if (o.fits) return `${at} you cover all of it.`;
  const whole = o.lectures.filter((l) => l.reached === l.parts);
  const parts = o.lectures.filter((l) => l.reached > 0 && l.reached < l.parts);
  const none = o.lectures.filter((l) => l.reached === 0);
  // One lecture partway: how far. Several (some parts studied in each): just "part of".
  const got = [
    ...whole.map((l) => shortTitle(l.title)),
    ...parts.map((l) => (parts.length === 1 ? `${l.reached} of ${shortTitle(l.title)}'s ${l.parts} parts` : `part of ${shortTitle(l.title)}`)),
  ];
  const rest = none.length === 1 ? `${shortTitle(none[0]!.title)} won't fit.` : none.length ? `The other ${none.length} lectures won't fit.` : '';
  if (!got.length) return `${at}, none of it fits. All of it takes ${aboutTime(o.plan.perDay)} a day.`;
  const list = got.length === 1 ? got[0] : `${got.slice(0, -1).join(', ')} and ${got[got.length - 1]}`;
  return `${at} you get through ${list}.${rest ? ` ${rest}` : ''}`;
}
