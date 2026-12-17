/**
 * Holds every imported lecture, persisted, with actions to import, merge, edit and remove them.
 * Imports go through parseCourseFile so only valid files are stored.
 */
import { withNormalCode } from '@/lib/lecture/courseCode';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Course, StudyItem } from '@/schema/course';
import { parseCourseFile } from '@/schema/parseCourse';
import { slugifyCourseId } from '@/lib/lecture/slugify';
import { packedCourseStorage } from '@/lib/data/packedStorage';
import { applyMerge, type MergePlan } from '@/lib/prompts/mergeFragment';

interface CoursesState {
  courses: Record<string, Course>;

  /** Parses + validates a File, then stores it. Mirrors Store.save(). */
  importCourse: (file: File) => Promise<{ ok: true; id: string; course: Course; warning?: string } | { ok: false; error: string }>;
  /** Adds an already-validated course (used by import + legacy migration). */
  addCourse: (course: Course) => string;
  updateCourse: (id: string, course: Course) => void;
  removeCourse: (id: string) => void;
  /**
   * Puts lectures in this order. The record's own order is the library's
   * order everywhere; ids left out keep their place after the listed ones.
   * The lectures themselves are untouched (same objects), so nothing counts
   * as edited and no progress moves.
   */
  reorder: (ids: string[]) => void;

  /** Replaces one item in place (edit-in-browse). */
  updateItem: (courseId: string, sectionId: string, itemId: string, updated: StudyItem) => void;
  /**
   * Removes one item, returning it with the index it occupied so an undo can
   * put it back where it was rather than at the end of the section.
   */
  deleteItem: (courseId: string, sectionId: string, itemId: string) => { item: StudyItem; index: number } | null;
  /** Inserts an item (new item, or an undo restore), at the given index or the end. */
  insertItem: (courseId: string, sectionId: string, item: StudyItem, atIndex?: number) => void;
  /** Set an item aside (out of study, kept in the file), or put it back with null. */
  setAside: (courseId: string, sectionId: string, itemId: string, reason: 'not-needed' | 'wrong' | null) => void;
  /**
   * Set aside one question the app asks on a figure (schema: asks_aside), or
   * put it back with null. `question` is its words, for the Set aside page.
   */
  setAskAside: (courseId: string, sectionId: string, figureId: string, askId: string, aside: { reason: 'not-needed' | 'wrong'; question: string } | null) => void;
  /** Appends a planned set of new items to an existing course. */
  mergeIntoCourse: (courseId: string, plan: MergePlan) => void;

  /** Bulk-replace, used only by the one-time legacy-data migration. */
  _hydrateFromLegacy: (courses: Record<string, Course>) => void;
}

export const useCoursesStore = create<CoursesState>()(
  persist(
    (set, get) => ({
      courses: {},

      importCourse: async (file) => {
        const result = await parseCourseFile(file);
        if (!result.ok) return result;
        const id = get().addCourse(result.course);
        return { ok: true, id, course: result.course, warning: result.warning };
      },

      addCourse: (written) => {
        const course = withNormalCode(written);
        const baseId = slugifyCourseId(course);
        const existing = get().courses;

        // The id is derived from course_code||title and is lossy ("BIOL 200"
        // and "biol-200" both slug to "biol_200"), so two genuinely different
        // courses can collide and silently overwrite each other.
        //
        // Re-importing the SAME course (same title) should still overwrite —
        // that's how you update a regenerated course. A different title on the
        // same slug gets a suffixed id instead of destroying the first one.
        // A class's lectures share one code, so later ones sit at baseId_2,
        // baseId_3…: a re-import looks through all of them for its title, or
        // it would add a copy instead of replacing the lecture (2026-11-29).
        let id = baseId;
        const collision = existing[baseId];
        if (collision && collision.metadata.title !== course.metadata.title) {
          const same = Object.keys(existing).find(
            (k) => new RegExp(`^${baseId}_\\d+$`).test(k) && existing[k].metadata.title === course.metadata.title,
          );
          if (same) id = same;
          else {
            let n = 2;
            while (existing[`${baseId}_${n}`]) n++;
            id = `${baseId}_${n}`;
          }
        }

        set((state) => ({ courses: { ...state.courses, [id]: course } }));
        return id;
      },

      updateCourse: (id, course) => {
        set((state) => ({ courses: { ...state.courses, [id]: withNormalCode(course) } }));
      },

      removeCourse: (id) => {
        set((state) => {
          const courses = { ...state.courses };
          delete courses[id];
          return { courses };
        });
      },

      reorder: (ids) => {
        set((state) => {
          const courses: Record<string, Course> = {};
          for (const id of ids) if (state.courses[id]) courses[id] = state.courses[id];
          for (const [id, c] of Object.entries(state.courses)) if (!(id in courses)) courses[id] = c;
          return { courses };
        });
      },

      updateItem: (courseId, sectionId, itemId, updated) => {
        set((state) => {
          const course = state.courses[courseId];
          if (!course) return state;
          const sections = course.sections.map((s) =>
            s.id === sectionId
              ? { ...s, items: s.items.map((it) => (it.id === itemId ? updated : it)) }
              : s,
          );
          return { courses: { ...state.courses, [courseId]: { ...course, sections } } };
        });
      },

      setAside: (courseId, sectionId, itemId, reason) => {
        set((state) => {
          const course = state.courses[courseId];
          if (!course) return state;
          const sections = course.sections.map((s) =>
            s.id === sectionId
              ? {
                  ...s,
                  items: s.items.map((it) => {
                    if (it.id !== itemId) return it;
                    const { set_aside: _was, ...rest } = it;
                    void _was;
                    return (reason ? { ...rest, set_aside: { reason, at: Date.now() } } : rest) as StudyItem;
                  }),
                }
              : s,
          );
          return { courses: { ...state.courses, [courseId]: { ...course, sections } } };
        });
      },

      setAskAside: (courseId, sectionId, figureId, askId, aside) => {
        set((state) => {
          const course = state.courses[courseId];
          if (!course) return state;
          const sections = course.sections.map((s) =>
            s.id === sectionId
              ? {
                  ...s,
                  items: s.items.map((it) => {
                    if (it.id !== figureId || it.type !== 'graphic') return it;
                    const { [askId]: _was, ...rest } = it.asks_aside ?? {};
                    void _was;
                    const next = aside ? { ...rest, [askId]: { reason: aside.reason, at: Date.now(), question: aside.question.slice(0, 300) } } : rest;
                    const { asks_aside: _old, ...figure } = it;
                    void _old;
                    return (Object.keys(next).length ? { ...figure, asks_aside: next } : figure) as StudyItem;
                  }),
                }
              : s,
          );
          return { courses: { ...state.courses, [courseId]: { ...course, sections } } };
        });
      },

      deleteItem: (courseId, sectionId, itemId) => {
        let removed: { item: StudyItem; index: number } | null = null;
        set((state) => {
          const course = state.courses[courseId];
          if (!course) return state;
          const sections = course.sections.map((s) => {
            if (s.id !== sectionId) return s;
            const idx = s.items.findIndex((it) => it.id === itemId);
            if (idx === -1) return s;
            removed = { item: s.items[idx], index: idx };
            const items = s.items.slice();
            items.splice(idx, 1);
            return { ...s, items };
          });
          return { courses: { ...state.courses, [courseId]: { ...course, sections } } };
        });
        return removed;
      },

      insertItem: (courseId, sectionId, item, atIndex) => {
        set((state) => {
          const course = state.courses[courseId];
          if (!course) return state;
          const sections = course.sections.map((s) => {
            if (s.id !== sectionId) return s;
            const items = s.items.slice();
            items.splice(atIndex ?? items.length, 0, item);
            return { ...s, items };
          });
          return { courses: { ...state.courses, [courseId]: { ...course, sections } } };
        });
      },

      mergeIntoCourse: (courseId, plan) => {
        set((state) => {
          const course = state.courses[courseId];
          if (!course) return state;
          return { courses: { ...state.courses, [courseId]: applyMerge(course, plan) } };
        });
      },

      _hydrateFromLegacy: (courses) => {
        set((state) => ({ courses: { ...courses, ...state.courses } }));
      },
    }),
    {
      name: 'arborous:courses',
      // Compressed, a key per lecture (lib/data/packedStorage.ts).
      storage: packedCourseStorage(),
      partialize: (state) => ({ courses: state.courses }),
      // Lectures saved before codes were written one way: "BIOL365" becomes
      // "BIOL 365", so it joins its class (lib/lecture/courseCode).
      merge: (persisted, current) => {
        const saved = (persisted as { courses?: Record<string, Course> } | undefined)?.courses ?? {};
        const courses = Object.fromEntries(Object.entries(saved).map(([id, c]) => [id, withNormalCode(c)]));
        return { ...current, courses };
      },
    },
  ),
);
