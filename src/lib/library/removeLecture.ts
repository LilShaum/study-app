/**
 * Removes a lecture from the library with Undo: the lecture, its progress,
 * its bookmark and saved tests go; its days of study stay on the heatmap.
 * Undo puts every piece back.
 */
import { useCoursesStore } from '@/store/courses';
import { useProgressStore } from '@/store/progress';
import { useResumeStore } from '@/store/resume';
import { useStudyLogStore } from '@/store/studyLog';
import { clearSavedTests } from '@/lib/sessions/practiceTest';
import { toast } from '@/store/toast';

export function removeLecture(id: string): void {
  const courses = useCoursesStore.getState().courses;
  const courseSnapshot = courses[id];
  if (!courseSnapshot) return;
  const title = courseSnapshot.metadata.title;
  const order = Object.keys(courses);
  const progressSnapshot = useProgressStore.getState().getProgress(id);
  const bookmarkSnapshot = useResumeStore.getState().getBookmark(id);
  const logSnapshot = useStudyLogStore.getState().byCourse[id];
  useCoursesStore.getState().removeCourse(id);
  useProgressStore.getState().removeCourseProgress(id);
  useResumeStore.getState().clear(id);
  // Its days of study stay on the heatmap; Undo puts the whole log back.
  useStudyLogStore.getState().retire(id, { code: courseSnapshot.metadata.course_code, title });
  clearSavedTests(id);
  toast(`"${title}" removed from library.`, {
    type: 'info',
    actionLabel: 'Undo',
    onAction: () => {
      useCoursesStore.getState().updateCourse(id, courseSnapshot);
      // Back in its place, not at the end of the library.
      useCoursesStore.getState().reorder(order);
      useProgressStore.setState((s) => ({ byCourse: { ...s.byCourse, [id]: progressSnapshot } }));
      useResumeStore.getState().restore(id, bookmarkSnapshot);
      if (logSnapshot) useStudyLogStore.setState((s) => ({ byCourse: { ...s.byCourse, [id]: logSnapshot } }));
    },
  });
}
