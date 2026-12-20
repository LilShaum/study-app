/**
 * Sync a lecture at a time (docs/proposals/sync-rows.md, the owner's pick of
 * 2026-12-17). The whole snapshot used to go up as one row on every sync,
 * and timed out as a term of lectures and answers grew. Here a snapshot is
 * cut into one row per lecture (its content, edit and delete times,
 * progress, and every per-lecture store) and one small row for the rest,
 * and put back together; only rows that changed are sent. A lecture's
 * answer log (lib/data/answerLog) has a row of its own beside it, so a
 * device that keeps no log never sends one without it.
 *
 * The merge itself is unchanged (lib/data/syncMerge): rows fetched since the
 * last sync are put together into a snapshot holding only those lectures,
 * and merged with the device's whole one. A lecture missing from it is one
 * nobody changed elsewhere, and the device's copy stands.
 */
import type { Snapshot } from './syncMerge';

/** A row's fingerprint: equal rows, equal numbers. */
export function rowHash(row: unknown): number {
  const text = JSON.stringify(row);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return h;
}

/** The row holding what is not a lecture's: the plan's total and the library's layout. */
const HEAD_ROW = '';
/** Before a lecture's id, the row holding its answer log. */
const ANSWERS = 'answers/';

/** Whether a row is a lecture's answer log. */
export const isAnswerRow = (id: string) => id.startsWith(ANSWERS);

interface LectureRow {
  course?: Snapshot['courses'][string];
  editedAt?: number;
  deletedAt?: number;
  progress?: Snapshot['progress'][string];
  /** Each per-lecture store's entry for this lecture (plan, resume, studyLog, fallen). */
  perCourse: Record<string, unknown>;
}

interface AnswersRow {
  answers: unknown[];
}

interface HeadRow {
  planTotal?: Snapshot['planTotal'];
  layout?: Snapshot['layout'];
}

type Row = LectureRow | HeadRow | AnswersRow;

/** Every lecture a snapshot knows of: held, deleted, or only a removed lecture's days of study. */
function lectureIds(s: Snapshot): Set<string> {
  const ids = new Set([...Object.keys(s.courses), ...Object.keys(s.editedAt), ...Object.keys(s.deletedAt), ...Object.keys(s.progress)]);
  for (const byId of Object.values(s.perCourse)) for (const id of Object.keys(byId ?? {})) ids.add(id);
  ids.delete(HEAD_ROW);
  return ids;
}

function lectureRow(s: Snapshot, id: string): LectureRow {
  const perCourse: Record<string, unknown> = {};
  for (const [key, byId] of Object.entries(s.perCourse)) if (byId && id in byId) perCourse[key] = byId[id];
  return {
    ...(s.courses[id] ? { course: s.courses[id] } : {}),
    ...(s.editedAt[id] ? { editedAt: s.editedAt[id] } : {}),
    ...(s.deletedAt[id] ? { deletedAt: s.deletedAt[id] } : {}),
    ...(s.progress[id] ? { progress: s.progress[id] } : {}),
    perCourse,
  };
}

/** A snapshot cut into its rows, by lecture id, with the head under HEAD_ROW. */
export function splitSnapshot(s: Snapshot): Map<string, Row> {
  const rows = new Map<string, Row>();
  rows.set(HEAD_ROW, { ...(s.planTotal ? { planTotal: s.planTotal } : {}), ...(s.layout ? { layout: s.layout } : {}) });
  for (const id of lectureIds(s)) rows.set(id, lectureRow(s, id));
  for (const [id, answers] of Object.entries(s.answers ?? {})) if (answers.length) rows.set(ANSWERS + id, { answers });
  return rows;
}

/** Rows put back together. Only the lectures given are in it. */
export function joinRows(rows: Map<string, unknown>): Snapshot {
  const s: Snapshot = { courses: {}, editedAt: {}, deletedAt: {}, progress: {}, perCourse: {} };
  for (const [id, value] of rows) {
    if (!value || typeof value !== 'object') continue;
    if (isAnswerRow(id)) {
      const { answers } = value as AnswersRow;
      if (Array.isArray(answers)) (s.answers ??= {})[id.slice(ANSWERS.length)] = answers as NonNullable<Snapshot['answers']>[string];
      continue;
    }
    if (id === HEAD_ROW) {
      const head = value as HeadRow;
      if (head.planTotal) s.planTotal = head.planTotal;
      if (head.layout) s.layout = head.layout;
      continue;
    }
    const row = value as LectureRow;
    if (row.course) s.courses[id] = row.course;
    if (row.editedAt) s.editedAt[id] = row.editedAt;
    if (row.deletedAt) s.deletedAt[id] = row.deletedAt;
    if (row.progress) s.progress[id] = row.progress;
    for (const [key, entry] of Object.entries(row.perCourse ?? {})) (s.perCourse[key] ??= {})[id] = entry;
  }
  return s;
}

/**
 * The rows of `s` that differ from what the cloud holds as far as this
 * device knows (`sent`: each row's fingerprint when last sent or fetched),
 * with their new fingerprints.
 */
export function changedRows(s: Snapshot, sent: Record<string, number>): { id: string; row: Row; hash: number }[] {
  const out: { id: string; row: Row; hash: number }[] = [];
  for (const [id, row] of splitSnapshot(s)) {
    const hash = rowHash(row);
    if (sent[id] !== hash) out.push({ id, row, hash });
  }
  return out;
}
