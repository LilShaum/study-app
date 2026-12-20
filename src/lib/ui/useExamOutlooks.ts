/**
 * The exams coming and what the daily time reaches for each (lib/scheduling/examOutlook),
 * read from the stores, for the home page and the exam page.
 */
import { useMemo } from "react";
import { useCoursesStore } from "@/store/courses";
import { useProgressStore } from "@/store/progress";
import { usePlanStore } from "@/store/plan";
import { useLibraryStore, isPutAway } from "@/store/library";
import { measuredPace, useStudyLogStore } from "@/store/studyLog";
import { classOf } from "@/lib/progress/classExams";
import { plannedMinutes } from "@/lib/scheduling/todaySitting";
import { examOutlooks, type ExamOutlook } from "@/lib/scheduling/examOutlook";

export function useExamOutlooks(now: number): ExamOutlook[] {
  const courses = useCoursesStore((s) => s.courses);
  const progress = useProgressStore((s) => s.byCourse);
  const total = usePlanStore((s) => s.total);
  const byCourse = usePlanStore((s) => s.byCourse);
  const away = useLibraryStore((s) => s.putAway);
  const logs = useStudyLogStore((s) => s.byCourse);
  return useMemo(() => {
    const skip = (id: string) => isPutAway(away, id, classOf(courses[id]!));
    // With no daily total chosen, the day is what Today plans (each lecture's
    // own time, summed), so the home page's big number and every exam's line
    // speak of the same time.
    const day = total ?? Object.keys(courses).reduce((n, id) => (skip(id) ? n : n + plannedMinutes(id, now)), 0);
    return examOutlooks(courses, progress, now, (id) => plannedMinutes(id, now), Math.round(day), skip, measuredPace(logs));
  },
    // `byCourse` is read through plannedMinutes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courses, progress, now, total, byCourse, away, logs],
  );
}
