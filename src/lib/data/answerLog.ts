/**
 * Every answer, kept whole: the grading report's rework 5, "the answers are
 * the truth" (docs/proposals/grade-2026-11-16.md).
 *
 * A card's record in `store/progress` is a summary worked out by today's
 * memory model; `store/studyLog` keeps 800 answers a lecture, trimmed when
 * storage fills. Neither lets a better model be tried on cards already
 * studied, two devices add their answers together, or a card show its own
 * history. This log does: each answer with its card, when, right or wrong,
 * how it was given, the grade, sure or not, and the seconds it took, plus
 * the student's corrections. `replay` turns them back into the summaries,
 * and a test proves it gives the stored ones (answerLog.test.ts), so the
 * summaries can become a cache of it.
 *
 * Stored in IndexedDB, not localStorage: the browser gives it far more room,
 * and a write adds one answer instead of rewriting a lecture's whole log
 * (the tap lag of 2026-12-17). Written after the tap, in one transaction per
 * burst; if the browser has no IndexedDB or refuses a write, the app works
 * exactly as before without it. Nothing here is shown to the student yet.
 * Sync carries it, a row of answers per lecture (lib/data/lectureRows), and
 * so does a backup file (lib/data/backup); both only ever add answers, since
 * each is a fact about the student that no other copy can undo.
 */
import { answered, revised, type ItemResult } from '@/store/progress';
import type { Grade } from '@/lib/scheduling/memory';

/** How an answer was given: a right answer picked from four is not one typed from nothing. */
export type HowGiven = 'picked' | 'typed' | 'flipped' | 'written' | 'worked';

export interface LoggedAnswer {
  /** The lecture. */
  c: string;
  /** The card, by the id its progress is kept under. */
  i: string;
  at: number;
  /**
   * Absent for an answer. `revise`: the student overruled the verdict on
   * this card's latest answer (store/progress reviseResult). `unsure`: "I
   * wasn't sure", tapped after the answer.
   */
  kind?: 'revise' | 'unsure';
  got?: boolean;
  /** The card's type as the session showed it (mcq, recall, flashcard, …). */
  type?: string;
  how?: HowGiven;
  /** The grade progress was given (lib/scheduling/memory Grade), when there was one. */
  grade?: Grade;
  /** A multiple-choice answer given as sure, or with Not sure ticked. */
  sure?: boolean;
  /** Seconds from the card appearing to the answer. Absent where not timed (a practice test). */
  secs?: number;
  /** The way of studying (learn, adaptive, today, test, …). */
  mode?: string;
  /**
   * Recorded because the same card in another lecture was answered
   * (lib/progress/linkedTerms): that one, as `lecture|card`. Counted in
   * replay, left out of anything that counts real answers.
   */
  twinOf?: string;
}

/**
 * The records the answers add up to, card by card: what `store/progress`
 * holds for a lecture whose every answer was logged. Notes that are not
 * answers (testedAt, confusedWith) are not in it.
 */
export function replay(entries: readonly LoggedAnswer[]): Record<string, ItemResult> {
  const out: Record<string, ItemResult> = {};
  for (const e of entries) {
    if (e.got == null) continue;
    if (e.kind === 'revise') {
      const next = revised(out[e.i], e.got);
      if (next) out[e.i] = next;
    } else if (!e.kind) {
      out[e.i] = answered(out[e.i], e.got, e.at, e.grade);
    }
  }
  return out;
}

/* ---------------- two copies, one log ---------------- */

/** What tells two answers apart: the card, the moment, what it was and how it went. */
const keyOf = (e: LoggedAnswer) => `${e.i}|${e.at}|${e.kind ?? ''}|${e.got == null ? '' : e.got ? 1 : 0}|${e.twinOf ?? ''}`;

/** An entry from another copy (sync, a backup file): only well-formed ones count. */
function wellFormed(e: unknown): e is LoggedAnswer {
  const o = e as LoggedAnswer | null;
  return !!o && typeof o === 'object' && typeof o.c === 'string' && typeof o.i === 'string' && typeof o.at === 'number' && Number.isFinite(o.at);
}

/** In the order they were given, the same way on every device, so equal logs look equal. */
function inOrder(list: LoggedAnswer[]): LoggedAnswer[] {
  return list.sort((a, b) => a.at - b.at || (a.i < b.i ? -1 : a.i > b.i ? 1 : 0) || keyOf(a).localeCompare(keyOf(b)));
}

/**
 * The entries of `theirs` that `mine` does not hold. Matched as a multiset,
 * as the study log is (lib/data/syncMerge): one that both hold is never
 * doubled, and two identical ones on one side are both kept.
 */
function missingFrom(mine: readonly LoggedAnswer[], theirs: readonly unknown[]): LoggedAnswer[] {
  const have = new Map<string, number>();
  for (const e of mine) have.set(keyOf(e), (have.get(keyOf(e)) ?? 0) + 1);
  const out: LoggedAnswer[] = [];
  for (const e of theirs) {
    if (!wellFormed(e)) continue;
    const k = keyOf(e);
    const n = have.get(k) ?? 0;
    if (n > 0) have.set(k, n - 1);
    else out.push(e);
  }
  return out;
}

/** Two copies of a lecture's log as one, in order. */
export function mergeAnswers(a: readonly unknown[] = [], b: readonly unknown[] = []): LoggedAnswer[] {
  const mine = a.filter(wellFormed);
  return inOrder([...mine, ...missingFrom(mine, b)]);
}

/* ---------------- storage ---------------- */

const DB_NAME = 'arborous-answers';
const STORE = 'answers';

let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { autoIncrement: true }).createIndex('c', 'c');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

let queue: LoggedAnswer[] = [];
let flushing: Promise<void> | null = null;

async function flush(): Promise<void> {
  const db = await open();
  const batch = queue;
  queue = [];
  flushing = null;
  if (!db || !batch.length) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      for (const e of batch) store.add(e);
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Keep these answers. Returns at once; they are written after the tap. */
export function logAnswers(list: LoggedAnswer[]): void {
  if (!list.length) return;
  queue.push(...list);
  flushing ??= Promise.resolve().then(flush);
}

/** Resolves once every answer logged so far is written (or given up on). */
async function answersWritten(): Promise<void> {
  while (flushing) await flushing;
}

/** Adds answers from another copy that this device does not hold yet, and resolves once they are written. */
export async function keepAnswers(theirs: readonly unknown[]): Promise<void> {
  const byLecture = new Map<string, unknown[]>();
  for (const e of theirs) if (wellFormed(e)) byLecture.set(e.c, [...(byLecture.get(e.c) ?? []), e]);
  for (const [c, list] of byLecture) logAnswers(missingFrom(await answersOf(c), list));
  await answersWritten();
}

/** Every answer on this device, by lecture, in order; null where the browser keeps no log. */
export async function allAnswers(): Promise<Record<string, LoggedAnswer[]> | null> {
  await answersWritten();
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE).objectStore(STORE).getAll();
      req.onsuccess = () => {
        const out: Record<string, LoggedAnswer[]> = {};
        for (const e of req.result as unknown[]) if (wellFormed(e)) (out[e.c] ??= []).push(e);
        for (const list of Object.values(out)) inOrder(list);
        resolve(out);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** A lecture's answers, in the order they were given. Empty where there is no IndexedDB. */
export async function answersOf(courseId: string): Promise<LoggedAnswer[]> {
  await answersWritten();
  const db = await open();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE).objectStore(STORE).index('c').getAll(courseId);
      req.onsuccess = () => resolve(req.result as LoggedAnswer[]);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}
