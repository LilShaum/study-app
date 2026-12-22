import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Course } from '@/schema/course';

/*
 * A fake of the little of Supabase that sync uses: one user, the old single
 * row and the rows by lecture, with the server's clock stamping each save.
 * Enough to check what sync sends and when, which the real backend cannot
 * be asked from a test.
 */
type Saved = { data: unknown; updated_at: string };
const db: { state: Saved | null; rows: Map<string, Saved> } = { state: null, rows: new Map() };
const calls = { downloads: 0, uploads: 0, rowsUp: [] as string[][], rowsDown: [] as string[] };
let clock = 0;
/** Run once, as another device's rows come down: what the student does meanwhile. */
let meanwhile: (() => void) | null = null;
const tick = () => new Date(Date.UTC(2026, 11, 17) + ++clock * 1000).toISOString();

class Query {
  private filters: ((id: string, r: Saved) => boolean)[] = [];
  private cols = '';
  private upserted: { lecture_id: string; data: unknown }[] | null = null;
  constructor(private table: string) {}
  select(cols: string) {
    this.cols = cols;
    return this;
  }
  eq() {
    return this;
  }
  gt(_col: string, at: string) {
    this.filters.push((_id, r) => r.updated_at > at);
    return this;
  }
  in(_col: string, ids: string[]) {
    this.filters.push((id) => ids.includes(id));
    return this;
  }
  upsert(value: { lecture_id: string; data: unknown }[]) {
    this.upserted = value;
    return this;
  }
  async maybeSingle() {
    return { data: db.state ? { updated_at: db.state.updated_at } : null, error: null };
  }
  async single() {
    calls.downloads++;
    return { data: { data: db.state?.data }, error: null };
  }
  then<T>(done: (v: { data: unknown; error: null }) => T) {
    if (this.table === 'user_state') throw new Error('the old row is never written');
    if (this.upserted) {
      calls.uploads++;
      calls.rowsUp.push(this.upserted.map((r) => r.lecture_id));
      const out = this.upserted.map((r) => {
        const saved = { data: JSON.parse(JSON.stringify(r.data)), updated_at: tick() };
        db.rows.set(r.lecture_id, saved);
        return { lecture_id: r.lecture_id, updated_at: saved.updated_at };
      });
      return Promise.resolve(done({ data: out, error: null }));
    }
    const found = [...db.rows].filter(([id, r]) => this.filters.every((f) => f(id, r)));
    if (this.cols.includes('data')) {
      calls.rowsDown.push(...found.map(([id]) => id));
      meanwhile?.();
      meanwhile = null;
    }
    return Promise.resolve(done({ data: found.map(([id, r]) => ({ lecture_id: id, updated_at: r.updated_at, ...(this.cols.includes('data') ? { data: r.data } : {}) })), error: null }));
  }
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'me@x.com' } } } }) },
    from: (table: string) => new Query(table),
  }),
}));

const course = (title: string) => ({ schema_version: '1.0', metadata: { title }, sections: [] }) as unknown as Course;

/** Another device saving a lecture's row. */
async function saveElsewhere(id: string, row: unknown) {
  const { packRow } = await import('./cloud');
  db.rows.set(id, { data: packRow(row), updated_at: tick() });
}

async function rowIn(id: string) {
  const { readRow } = await import('./cloud');
  return readRow(db.rows.get(id)?.data) as { course?: Course; editedAt?: number; deletedAt?: number };
}

describe('syncNow', () => {
  beforeEach(async () => {
    localStorage.clear();
    db.state = null;
    db.rows.clear();
    Object.assign(calls, { downloads: 0, uploads: 0, rowsUp: [], rowsDown: [] });
    const { useCoursesStore } = await import('@/store/courses');
    const { useSyncMetaStore } = await import('@/store/syncMeta');
    useCoursesStore.setState({ courses: {} });
    useSyncMetaStore.setState({ editedAt: {}, deletedAt: {}, lastSyncAt: null, legacySeenAt: null, rowsSeenAt: null, rowAt: {}, sent: {} });
  });

  it('sends each lecture as its own row the first time, then nothing while nothing changes, then only what changed', async () => {
    const { syncNow } = await import('./cloud');
    const { useCoursesStore } = await import('@/store/courses');
    useCoursesStore.setState({ courses: { a: course('A'), b: course('B') } });
    await syncNow();
    expect([...db.rows.keys()].sort()).toEqual(['', 'a', 'b']);
    const uploads = calls.uploads;
    await syncNow();
    expect(calls.uploads).toBe(uploads);
    // Its own rows are not downloaded back.
    expect(calls.rowsDown).toEqual([]);

    useCoursesStore.getState().updateCourse('b', course('B2'));
    await syncNow();
    expect(calls.rowsUp.at(-1)).toEqual(['b']);
    expect((await rowIn('b')).course?.metadata.title).toBe('B2');
  });

  it("downloads only the rows another device changed, and keeps this device's", async () => {
    const { syncNow } = await import('./cloud');
    const { useCoursesStore } = await import('@/store/courses');
    const { useSyncMetaStore } = await import('@/store/syncMeta');
    useCoursesStore.setState({ courses: { a: course('A') } });
    await syncNow();

    const at = Date.now();
    await saveElsewhere('c', { course: course('C'), editedAt: at, perCourse: {} });
    await syncNow();
    expect(calls.rowsDown).toEqual(['c']);
    expect(Object.keys(useCoursesStore.getState().courses).sort()).toEqual(['a', 'c']);
    // A course arriving by sync is not a local edit, and is not sent back.
    expect(useSyncMetaStore.getState().editedAt.c).toBe(at);
    expect(calls.rowsUp.flat()).not.toContain('c');
  });

  it('keeps an answer given while the sync is running', async () => {
    const { syncNow } = await import('./cloud');
    const { useCoursesStore } = await import('@/store/courses');
    const { useProgressStore } = await import('@/store/progress');
    useCoursesStore.setState({ courses: { a: course('A') } });
    await syncNow();
    await saveElsewhere('b', { course: course('B'), editedAt: 5 });
    meanwhile = () => useProgressStore.getState().recordResult('a', 'q1', true);
    await syncNow();
    expect(Object.keys(useCoursesStore.getState().courses).sort()).toEqual(['a', 'b']);
    expect(useProgressStore.getState().byCourse.a?.q1?.got).toBe(1);
    expect((await rowIn('a')) as { progress?: Record<string, unknown> }).toMatchObject({ progress: { q1: { got: 1 } } });
    useProgressStore.setState({ byCourse: {} });
  });

  it('removes a lecture another device deleted', async () => {
    const { syncNow } = await import('./cloud');
    const { useCoursesStore } = await import('@/store/courses');
    useCoursesStore.setState({ courses: { a: course('A'), b: course('B') } });
    await syncNow();
    await saveElsewhere('b', { deletedAt: Date.now() + 1000, perCourse: {} });
    await syncNow();
    expect(Object.keys(useCoursesStore.getState().courses)).toEqual(['a']);
  });

  it('moves the old single copy into rows once, leaves it as it was, and still takes in an older app saving it later', async () => {
    const { syncNow, packSnapshot, readSnapshot } = await import('./cloud');
    const { useCoursesStore } = await import('@/store/courses');
    const { EMPTY_SNAPSHOT } = await import('./syncMerge');
    const old = { ...EMPTY_SNAPSHOT, courses: { a: course('A') }, editedAt: { a: 5 } };
    db.state = { data: packSnapshot(old), updated_at: tick() };
    const kept = JSON.stringify(db.state);

    await syncNow();
    expect(Object.keys(useCoursesStore.getState().courses)).toEqual(['a']);
    expect((await rowIn('a')).course?.metadata.title).toBe('A');
    expect(JSON.stringify(db.state)).toBe(kept);
    await syncNow();
    expect(calls.downloads).toBe(1);

    // A device still on the older app adds a lecture and saves the old copy.
    const older = readSnapshot(db.state.data);
    older.courses.z = course('Z');
    older.editedAt.z = Date.now();
    db.state = { data: older, updated_at: tick() };
    await syncNow();
    expect(Object.keys(useCoursesStore.getState().courses).sort()).toEqual(['a', 'z']);
    expect((await rowIn('z')).course?.metadata.title).toBe('Z');
  });

  it('sends a big library a few rows at a time, compressed', async () => {
    const { syncNow } = await import('./cloud');
    const { useCoursesStore } = await import('@/store/courses');
    const big = { ...course('Big'), sections: [{ id: 's', title: 'S', items: Array.from({ length: 300 }, (_, i) => ({ id: `d${i}`, type: 'definition', term: `term ${i}`, definition: 'a fairly long definition that repeats across items' })) }] } as unknown as Course;
    useCoursesStore.setState({ courses: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`l${i}`, big])) });
    await syncNow();
    expect(db.rows.size).toBe(11);
    expect(Math.max(...calls.rowsUp.map((r) => r.length))).toBeLessThanOrEqual(4);
    const saved = db.rows.get('l0')!.data as { packed?: string };
    expect(typeof saved.packed).toBe('string');
    expect(saved.packed!.length).toBeLessThan(JSON.stringify(await rowIn('l0')).length / 4);
  });

  it('stamps local edits and deletions so the other device can tell them apart', async () => {
    const { useCoursesStore } = await import('@/store/courses');
    const { useSyncMetaStore } = await import('@/store/syncMeta');
    useCoursesStore.getState().updateCourse('c', course('C'));
    expect(useSyncMetaStore.getState().editedAt.c).toBeGreaterThan(0);
    useCoursesStore.getState().removeCourse('c');
    expect(useSyncMetaStore.getState().deletedAt.c).toBeGreaterThan(0);
  });

  it("sends a lecture's answers in a row of their own, takes in another device's, and keeps each once", async () => {
    const { syncNow, readRow } = await import('./cloud');
    const { useCoursesStore } = await import('@/store/courses');
    const { logAnswers, answersOf } = await import('./answerLog');
    useCoursesStore.setState({ courses: { a: course('A') } });
    const mine = [
      { c: 'a', i: 'q1', at: 1000, got: true },
      { c: 'a', i: 'q2', at: 2000, got: false },
    ];
    logAnswers(mine);
    await syncNow();
    expect((readRow(db.rows.get('answers/a')?.data) as { answers: unknown[] }).answers).toEqual(mine);

    // The phone has one of these and one of its own.
    const theirs = { c: 'a', i: 'q3', at: 1500, got: true };
    await saveElsewhere('answers/a', { answers: [mine[0], theirs] });
    await syncNow();
    expect((await answersOf('a')).map((e) => e.i).sort()).toEqual(['q1', 'q2', 'q3']);
    expect((readRow(db.rows.get('answers/a')?.data) as { answers: { i: string }[] }).answers.map((e) => e.i)).toEqual(['q1', 'q3', 'q2']);

    // Level now: nothing more goes up, and nothing is doubled.
    const uploads = calls.uploads;
    await syncNow();
    expect(calls.uploads).toBe(uploads);
    expect(await answersOf('a')).toHaveLength(3);
  });
});
