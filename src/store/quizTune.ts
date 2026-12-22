/**
 * The adaptive quiz's own controls: which lectures and sections the student
 * turned up or down in the middle of one (the owner, 2026-12-22: "if ur done
 * with a certain lecture u can tune it down and tune up lectures u want to
 * cover more"). lib/sessions/adaptivePick says what each setting does.
 *
 * They last as long as the sitting, a reload included (store/adaptiveSitting).
 * A new quiz starts even: something turned down last week and forgotten would
 * quietly skew it.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeJSONStorage } from '@/lib/data/safeStorage';
import type { Tune } from '@/lib/sessions/adaptivePick';

/** A part's key: a whole lecture, or one of its sections. */
const partKey = (courseId: string, sectionId: string | null) => (sectionId == null ? courseId : `${courseId}|${sectionId}`);

interface QuizTuneState {
  byPart: Record<string, Tune>;
  turn: (courseId: string, sectionId: string | null, to: Tune) => void;
  /** A new sitting begins, with every part as usual. */
  newSitting: () => void;
}

export const useQuizTune = create<QuizTuneState>()(
  persist(
    (set) => ({
      byPart: {},
      turn: (courseId, sectionId, to) =>
        set((s) => {
          const byPart = { ...s.byPart, [partKey(courseId, sectionId)]: to };
          if (to === 'normal') delete byPart[partKey(courseId, sectionId)];
          return { byPart };
        }),
      newSitting: () => set({ byPart: {} }),
    }),
    { name: 'arborous:quiz-tune', storage: safeJSONStorage },
  ),
);

export const tuneIn = (byPart: Record<string, Tune>, courseId: string, sectionId: string | null): Tune => byPart[partKey(courseId, sectionId)] ?? 'normal';
