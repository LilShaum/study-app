/**
 * How the student has arranged their library: the order of their classes and
 * what they have put away. The order of lectures is the order of the courses
 * record itself (store/courses `reorder`), so every list that walks it
 * (the library, a class page, Today, practice, exams) follows it with no
 * extra step.
 *
 * A class is only the code its lectures share, so it is named here by that
 * code; a lecture by `lecture:<id>`. Synced as one piece, the newer side
 * winning (lib/data/syncMerge `layout`).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeJSONStorage } from '@/lib/data/safeStorage';

/** The put-away key of a lecture (a class is its code). */
export const lectureKey = (id: string) => `lecture:${id}`;

interface LibraryState {
  /** Class codes in the student's order. A class not listed goes after these, by name. */
  classOrder: string[];
  /** Classes (by code) and lectures (`lecture:<id>`) put away: out of Today and the main list, kept with their progress. */
  putAway: string[];
  /** When the arrangement last changed on this device, for sync. 0: never. */
  at: number;
  setClassOrder: (codes: string[]) => void;
  setPutAway: (key: string, away: boolean) => void;
  /** A class renamed or merged into another: its place and put-away state follow it. */
  renameClass: (from: string, to: string) => void;
  /** Stamps a change to the lecture order, which lives in the courses store. */
  touch: () => void;
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set) => ({
      classOrder: [],
      putAway: [],
      at: 0,
      setClassOrder: (classOrder) => set({ classOrder, at: Date.now() }),
      setPutAway: (key, away) =>
        set((s) => ({
          putAway: away ? [...new Set([...s.putAway, key])] : s.putAway.filter((k) => k !== key),
          at: Date.now(),
        })),
      renameClass: (from, to) =>
        set((s) => {
          const has = s.classOrder.includes(to);
          const classOrder = has ? s.classOrder.filter((c) => c !== from) : s.classOrder.map((c) => (c === from ? to : c));
          const wasAway = s.putAway.includes(from);
          const putAway = s.putAway.filter((k) => k !== from);
          // Merged into a class that is out: it goes out with it. Renamed: it keeps its state.
          if (wasAway && !has) putAway.push(to);
          return { classOrder, putAway, at: Date.now() };
        }),
      touch: () => set({ at: Date.now() }),
    }),
    {
      name: 'arborous:library',
      storage: safeJSONStorage,
      partialize: (s) => ({ classOrder: s.classOrder, putAway: s.putAway, at: s.at }),
    },
  ),
);

/** Class codes in the student's order: those they placed first, then the rest by name. */
export function orderClasses(codes: Iterable<string>, classOrder: readonly string[]): string[] {
  const all = [...new Set(codes)];
  const rank = new Map(classOrder.map((c, i) => [c, i]));
  return all.sort((a, b) => {
    const ra = rank.get(a) ?? Infinity;
    const rb = rank.get(b) ?? Infinity;
    return ra !== rb ? ra - rb : a.localeCompare(b);
  });
}

/** Whether a lecture is put away, itself or with its class. */
export function isPutAway(putAway: readonly string[], id: string, code: string | null | undefined): boolean {
  return putAway.includes(lectureKey(id)) || (!!code && putAway.includes(code));
}
