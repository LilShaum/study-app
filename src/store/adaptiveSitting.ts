/**
 * An adaptive quiz's sitting, kept so a reload carries it on (the owner's
 * leftover from 2026-12-15: "a reload loses the sitting's plan").
 *
 * The quiz scores every card from the sitting's own answers: how each went,
 * how sure and how quick (lib/sessions/adaptivePick). Every answer was already saved to progress, but the list of
 * what was asked in this sitting lived only in memory, so a phone dropping
 * the app, a pull to refresh, or a look at the glossary started a new
 * sitting: open misses never came back and the "what changed" at the end
 * counted from the reload.
 *
 * One sitting is kept, for the lectures and choices it was started with, for
 * a few hours; Stop here or the end of the quiz lets it go.
 */
import type { Standing } from '@/lib/sessions/adaptivePick';

const KEY = 'arborous:adaptive-sitting';
/** A sitting left longer than this is over: the next quiz is a new one. */
const SITTING_KEEPS_MS = 2 * 3_600_000;

interface KeptAnswer {
  /** The card's lecture, and its id there. */
  c: string;
  id: string;
  got: boolean;
  unsure?: boolean;
  /** Seconds it took, and whether it was given as sure: a sitting kept before 2026-12-22 has neither. */
  secs?: number;
  sure?: boolean;
  /** Never answered before this sitting: its record now is only this sitting's, already in `asked`. */
  first?: boolean;
}

interface KeptSitting {
  /** The lectures and choices it was started with (sittingScope). */
  scope: string;
  asked: KeptAnswer[];
  start: Record<Standing, number> | null;
  savedAt: number;
}

/** What a sitting is the same sitting for: the lecture it was opened from, the lectures in it, and the setup's ticks. */
export function sittingScope(courseId: string, lectures: readonly string[] | null, choice: unknown): string {
  return JSON.stringify([courseId, lectures ?? [], choice ?? null]);
}

export function keepSitting(sitting: KeptSitting): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(sitting));
  } catch {
    // Storage full or blocked: the sitting simply is not carried over.
  }
}

/** The sitting kept for this scope, if it is recent and has answers. */
export function keptSitting(scope: string, now: number): KeptSitting | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as KeptSitting;
    if (s.scope !== scope || !Array.isArray(s.asked) || !s.asked.length || now - s.savedAt > SITTING_KEEPS_MS) return null;
    return s;
  } catch {
    return null;
  }
}

export function dropSitting(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept to drop.
  }
}
