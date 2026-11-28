import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeJSONStorage } from '@/lib/data/safeStorage';
import { DEFAULT_MINUTES } from '@/lib/scheduling/today';

/**
 * How long the student means to study each course a day.
 *
 * Kept here rather than in the course file: the exam date and its sections
 * belong to the course and travel with it to a classmate; how much time you
 * have does not.
 */
/** The daily times offered, on the library and in the first run. */
export const DAILY_CHOICES = [15, 30, 45, 60, 90, 120];

interface PlanState {
  byCourse: Record<string, { minutes: number }>;
  /**
   * One daily time for every course together, split between them by how
   * soon each exam is (lib/scheduling/dailyShare.ts). Null: each course has its own.
   */
  total: number | null;
  /** When `total` was last set, so sync keeps the latest choice across devices. */
  totalSetAt?: number;
  setTotal: (minutes: number | null) => void;
  minutesFor: (courseId: string) => number;
  setMinutes: (courseId: string, minutes: number) => void;
}

export const usePlanStore = create<PlanState>()(
  persist(
    (set, get) => ({
      byCourse: {},
      total: null,
      setTotal: (total) => set({ total, totalSetAt: Date.now() }),
      minutesFor: (courseId) => get().byCourse[courseId]?.minutes ?? DEFAULT_MINUTES,
      setMinutes: (courseId, minutes) =>
        set((s) => ({ byCourse: { ...s.byCourse, [courseId]: { minutes } } })),
    }),
    { name: 'arborous:plan', storage: safeJSONStorage },
  ),
);
