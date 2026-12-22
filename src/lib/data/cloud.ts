/**
 * Share links and sync through the Supabase backend: shares a lecture, fetches a shared one, merges devices.
 * The Supabase client is loaded lazily the first time it is needed.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Course } from '@/schema/course';
import { parseCourse } from '@/schema/parseCourse';
import { useCoursesStore } from '@/store/courses';
import { useLibraryStore } from '@/store/library';
import { useProgressStore } from '@/store/progress';
import { usePlanStore } from '@/store/plan';
import { useResumeStore } from '@/store/resume';
import { useStudyLogStore } from '@/store/studyLog';
import { useFallenStore } from '@/store/fallen';
import { applyingSync, useSyncMetaStore } from '@/store/syncMeta';
import { mergeSnapshots, type Snapshot } from './syncMerge';
import { BASE_PATH } from './basePath';
import { pack, unpack } from './packedStorage';
import { changedRows, isAnswerRow, joinRows, rowHash } from './lectureRows';
import { allAnswers, keepAnswers } from './answerLog';

/**
 * Share links and sync, through the project's Supabase backend.
 *
 * Both values are public by design: the key only lets a browser do what the
 * database's row-level security allows (see docs/supabase.sql) — read one
 * shared course by its id, and read or write your own saved state once
 * signed in.
 *
 * The client library is loaded the first time it is needed, so the app's
 * first paint does not carry it for students who never sign in.
 */
const SUPABASE_URL = 'https://uepxpnqgrwvqruzexxsg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_08tGkIo7-Hr87W5668KEQg_O3JJYZ7m';

let client: Promise<SupabaseClient> | null = null;

export function cloud(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      // Not under the arborous: prefix, so a backup never carries a sign-in.
      auth: { storageKey: 'sb-arborous-auth', persistSession: true, autoRefreshToken: true },
    }),
  );
  return client;
}

/** Whether this device has a saved sign-in, without loading the client library. */
export function hasSavedSignIn(): boolean {
  try {
    return localStorage.getItem('sb-arborous-auth') != null;
  } catch {
    return false;
  }
}

/** A message a student can act on, from whatever the backend or the network threw. */
export function cloudError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (/invalid login credentials/i.test(msg)) return 'That email and password don’t match an account.';
  if (/already registered|already been registered/i.test(msg)) return 'There is already an account with that email. Sign in instead.';
  if (/password should be at least/i.test(msg)) return 'The password needs at least 6 characters.';
  if (/failed to fetch|network|load failed/i.test(msg)) return 'Couldn’t reach the server. Check your connection and try again.';
  return msg;
}

/* ---------------- sharing ---------------- */

/** Uploads a course and returns the link that opens it. Needs a sign-in. */
export async function shareCourse(course: Course): Promise<string> {
  const sb = await cloud();
  // What one student set aside is theirs; a classmate gets the whole lecture.
  const clean = {
    ...course,
    sections: course.sections.map((s) => ({
      ...s,
      items: s.items.map(({ set_aside: _mine, ...item }) => {
        void _mine;
        if (item.type !== 'graphic') return item;
        const { asks_aside: _alsoMine, ...figure } = item;
        void _alsoMine;
        return figure;
      }),
    })),
  };
  const { data, error } = await sb.from('shared_courses').insert({ course: clean }).select('id').single();
  if (error) throw error;
  return `${window.location.origin}${BASE_PATH}#/shared/${data.id}`;
}

/** The course behind a share link, validated like an uploaded file. */
export async function fetchSharedCourse(id: string): Promise<Course> {
  const sb = await cloud();
  const { data, error } = await sb.rpc('get_shared_course', { share_id: id });
  if (error) throw error;
  if (!data) throw new Error('This link doesn’t point to a lecture. It may have been unshared.');
  const parsed = parseCourse(data);
  if (!parsed.ok) throw new Error('The shared lecture couldn’t be read.');
  return parsed.course;
}

/* ---------------- sync ---------------- */

const PER_COURSE = {
  plan: usePlanStore,
  resume: useResumeStore,
  studyLog: useStudyLogStore,
  fallen: useFallenStore,
} as const;

function localSnapshot(): Snapshot {
  const meta = useSyncMetaStore.getState();
  return {
    courses: useCoursesStore.getState().courses,
    editedAt: meta.editedAt,
    deletedAt: meta.deletedAt,
    progress: useProgressStore.getState().byCourse,
    perCourse: Object.fromEntries(
      Object.entries(PER_COURSE).map(([key, store]) => [key, (store.getState() as { byCourse: Record<string, unknown> }).byCourse]),
    ),
    // A total set before it was synced has no time: 1, so it still beats a
    // device that never set one (0) rather than tying and staying put.
    planTotal: {
      minutes: usePlanStore.getState().total,
      at: usePlanStore.getState().totalSetAt ?? (usePlanStore.getState().total != null ? 1 : 0),
    },
    layout: {
      order: Object.keys(useCoursesStore.getState().courses),
      classOrder: useLibraryStore.getState().classOrder,
      putAway: useLibraryStore.getState().putAway,
      at: useLibraryStore.getState().at,
    },
  };
}

function applySnapshot(s: Snapshot): void {
  applyingSync(() => {
    useCoursesStore.setState({ courses: s.courses });
    useSyncMetaStore.setState({ editedAt: s.editedAt, deletedAt: s.deletedAt });
    useProgressStore.setState({ byCourse: s.progress });
    for (const [key, store] of Object.entries(PER_COURSE)) {
      (store as unknown as { setState: (p: object) => void }).setState({ byCourse: s.perCourse[key] ?? {} });
    }
    if (s.planTotal) usePlanStore.setState({ total: s.planTotal.minutes, totalSetAt: s.planTotal.at });
    if (s.layout) useLibraryStore.setState({ classOrder: s.layout.classOrder, putAway: s.layout.putAway, at: s.layout.at });
  });
}

/**
 * The old single saved copy (`user_state`): every lecture and all progress
 * in one row, compressed since 2026-12-15 because plain it timed out ("Sync
 * failed: canceling statement due to statement timeout", the owner,
 * 2026-12-14). Sync now keeps a row per lecture (syncNow below) and only
 * reads this one: once for the move, and when an older app saves it. Both
 * forms are read, packed and plain; never drop the packed reader, or every
 * device on an older app breaks.
 */
interface PackedSnapshot {
  packed: string;
}

export function packSnapshot(s: Snapshot): PackedSnapshot {
  return { packed: pack(JSON.stringify(s)) };
}

export function readSnapshot(data: unknown): Snapshot {
  if (data && typeof data === 'object' && typeof (data as PackedSnapshot).packed === 'string') {
    return JSON.parse(unpack((data as PackedSnapshot).packed)) as Snapshot;
  }
  return data as Snapshot;
}

/** One lecture a row (lib/data/lectureRows), and the plan's total and layout in a row of their own. */
const ROWS = 'user_lectures';
/**
 * Rows saved this long before the newest one seen are listed again: two
 * saves a moment apart can be committed out of order. Listing costs little;
 * a row this device already has is not downloaded.
 */
const OVERLAP_MS = 120_000;
/** Rows sent in one request: a whole library in one went over the server's time limit (2026-12-14). */
const BATCH = 4;

interface PackedRow {
  packed: string;
}

export function packRow(row: unknown): PackedRow {
  return { packed: pack(JSON.stringify(row)) };
}

export function readRow(data: unknown): unknown {
  if (data && typeof data === 'object' && typeof (data as PackedRow).packed === 'string') return JSON.parse(unpack((data as PackedRow).packed));
  return data;
}

const later = (a: string | null, b: string | null | undefined) => (!a ? (b ?? null) : !b ? a : Date.parse(b) > Date.parse(a) ? b : a);

let running: Promise<void> | null = null;

/**
 * Brings this device and the cloud level (docs/proposals/sync-rows.md):
 * reads the rows other devices changed since the last sync, merges them in
 * (lib/data/syncMerge), and sends the rows that differ from the cloud's.
 *
 * The old single row (`user_state`) is never written again. It is read once
 * for the move, and again whenever a device still on an older app saves it,
 * so nothing studied there is lost before that device updates. It stays as
 * it was, a backup.
 */
export function syncNow(): Promise<void> {
  running ??= (async () => {
    const sb = await cloud();
    const { data: session } = await sb.auth.getSession();
    const userId = session.session?.user.id;
    if (!userId) return;
    const meta = useSyncMetaStore.getState();
    const sent = { ...meta.sent };
    const rowAt = { ...meta.rowAt };
    let rowsSeenAt = meta.rowsSeenAt;
    let merged = localSnapshot();
    let fetched = false;
    // Every answer this device has logged; none to send or keep where the
    // browser keeps no log, so its rows are left alone, never sent empty.
    const log = await allAnswers();
    if (log) merged.answers = log;

    // The old single copy: the move, or an older app's save since.
    const old = await sb.from('user_state').select('updated_at').eq('user_id', userId).maybeSingle();
    if (old.error) throw old.error;
    const legacyAt = (old.data?.updated_at as string | undefined) ?? null;
    if (legacyAt && legacyAt !== meta.legacySeenAt) {
      const { data, error } = await sb.from('user_state').select('data').eq('user_id', userId).single();
      if (error) throw error;
      merged = mergeSnapshots(merged, readSnapshot(data.data));
      fetched = true;
    }

    // The rows other devices saved since this one last looked.
    let list = sb.from(ROWS).select('lecture_id, updated_at').eq('user_id', userId);
    if (rowsSeenAt) list = list.gt('updated_at', new Date(Date.parse(rowsSeenAt) - OVERLAP_MS).toISOString());
    const listed = await list;
    if (listed.error) throw listed.error;
    const rows = (listed.data ?? []) as { lecture_id: string; updated_at: string }[];
    const wanted = rows.filter((r) => rowAt[r.lecture_id] !== r.updated_at && (log || !isAnswerRow(r.lecture_id))).map((r) => r.lecture_id);
    const remote = new Map<string, unknown>();
    for (let i = 0; i < wanted.length; i += BATCH) {
      const { data, error } = await sb.from(ROWS).select('lecture_id, updated_at, data').eq('user_id', userId).in('lecture_id', wanted.slice(i, i + BATCH));
      if (error) throw error;
      for (const r of (data ?? []) as { lecture_id: string; updated_at: string; data: unknown }[]) {
        const row = readRow(r.data);
        remote.set(r.lecture_id, row);
        sent[r.lecture_id] = rowHash(row);
        rowAt[r.lecture_id] = r.updated_at;
      }
    }
    for (const r of rows) rowsSeenAt = later(rowsSeenAt, r.updated_at);
    if (remote.size) {
      merged = mergeSnapshots(merged, joinRows(remote));
      fetched = true;
    }
    if (fetched) {
      // With this device as it is now, not as it was when the sync began: an
      // answer given while the rows came down was put back to before it
      // (2026-12-22). Nothing waits between this read and the write.
      merged = { ...mergeSnapshots(localSnapshot(), merged), answers: merged.answers };
      applySnapshot(merged);
    }
    // Answers from elsewhere, into this device's log before anything is sent.
    if (log && merged.answers) {
      const theirs = Object.entries(merged.answers).flatMap(([id, list]) => (list.length !== log[id]?.length ? list : []));
      if (theirs.length) await keepAnswers(theirs);
    }

    // What differs from the cloud's copy, a few rows at a time.
    const changes = changedRows(merged, sent);
    for (let i = 0; i < changes.length; i += BATCH) {
      const chunk = changes.slice(i, i + BATCH);
      const { data, error } = await sb
        .from(ROWS)
        .upsert(chunk.map(({ id, row }) => ({ user_id: userId, lecture_id: id, data: packRow(row) })))
        .select('lecture_id, updated_at');
      if (error) throw error;
      for (const { id, hash } of chunk) sent[id] = hash;
      for (const r of (data ?? []) as { lecture_id: string; updated_at: string }[]) {
        rowAt[r.lecture_id] = r.updated_at;
        rowsSeenAt = later(rowsSeenAt, r.updated_at);
      }
      // Kept as each batch lands, so a sync cut off half way resumes where it was.
      useSyncMetaStore.setState({ sent: { ...sent }, rowAt: { ...rowAt }, rowsSeenAt });
    }
    useSyncMetaStore.setState({ lastSyncAt: Date.now(), legacySeenAt: legacyAt, rowsSeenAt, rowAt, sent });
  })().finally(() => {
    running = null;
  });
  return running;
}
