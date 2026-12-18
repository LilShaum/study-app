import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeJSONStorage } from '@/lib/data/safeStorage';
import { useCoursesStore } from './courses';

/**
 * When each course was last changed or deleted on this device, for sync.
 *
 * Sync merges two devices' libraries, and a course present on one and not
 * the other is either new there or deleted here; only a time tells which.
 * The courses themselves carry no timestamps (they are the student's file),
 * so the times live here, stamped by watching the courses store.
 */
interface SyncMetaState {
  editedAt: Record<string, number>;
  deletedAt: Record<string, number>;
  /** When this device last synced, or null. */
  lastSyncAt: number | null;
  /**
   * The old single saved copy (`user_state`), as of when this device last
   * read it: the move to rows reads it once, and again only if an older app
   * on another device saves it (lib/data/cloud).
   */
  legacySeenAt: string | null;
  /** The newest save time among the rows this device has seen, by the server's clock. */
  rowsSeenAt: string | null;
  /** Each row's save time when this device last wrote or read it, so its own saves are not downloaded back. */
  rowAt: Record<string, string>;
  /** Each row's fingerprint as the cloud holds it, as far as this device knows: an unchanged row is not sent. */
  sent: Record<string, number>;
}

export const useSyncMetaStore = create<SyncMetaState>()(
  persist(
    (): SyncMetaState => ({
      editedAt: {},
      deletedAt: {},
      lastSyncAt: null,
      legacySeenAt: null,
      rowsSeenAt: null,
      rowAt: {},
      sent: {},
    }),
    { name: 'arborous:sync-meta', storage: safeJSONStorage },
  ),
);

let applying = false;

/** Runs a write that came from sync, without stamping it as a local edit. */
export function applyingSync(fn: () => void): void {
  applying = true;
  try {
    fn();
  } finally {
    applying = false;
  }
}

useCoursesStore.subscribe((state, prev) => {
  if (applying || state.courses === prev.courses) return;
  const now = Date.now();
  const editedAt = { ...useSyncMetaStore.getState().editedAt };
  const deletedAt = { ...useSyncMetaStore.getState().deletedAt };
  let changed = false;
  for (const [id, course] of Object.entries(state.courses)) {
    if (prev.courses[id] !== course) {
      editedAt[id] = now;
      changed = true;
    }
  }
  for (const id of Object.keys(prev.courses)) {
    if (!(id in state.courses)) {
      deletedAt[id] = now;
      changed = true;
    }
  }
  if (changed) useSyncMetaStore.setState({ editedAt, deletedAt });
});
