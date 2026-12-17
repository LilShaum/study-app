import type { PersistStorage, StorageValue } from 'zustand/middleware';
import { safeLocalStorage, trySetItem } from './safeStorage';

/**
 * Storage for a store kept by lecture (`byCourse`: progress, the study log),
 * one key per lecture, and only a lecture that changed is written.
 *
 * Why (2026-12-17): the owner found buttons lagging now and then. Every
 * answer, and every move to the next card, rewrote the whole progress and
 * the whole study log, every lecture's, to storage at once: with seventeen
 * lectures and a term's history about 3 MB of text, serialised and written
 * on the tap itself. Measured on a phone-sized page at 4x slowed CPU with
 * that much history: a tap took 400 ms at the 90th percentile and up to
 * 840 ms, against 120 ms and 190 ms with an empty history. Written a lecture
 * at a time, a tap writes the one lecture it touched.
 *
 * The keys: `${name}` holds `{ version, rest }` (the store's other fields),
 * `${name}/${courseId}` holds that lecture's part as plain JSON. The old form,
 * the whole store under `${name}` (`{ state, version }`, also what a backup
 * restores and what tests seed), is still read, and the first write after it
 * moves it to the new form.
 */

type ByCourse = { byCourse: Record<string, unknown> };

export const shardPrefix = (name: string) => `${name}/`;

function shardIds(name: string): string[] {
  const prefix = shardPrefix(name);
  const ids: string[] = [];
  for (let i = 0; i < safeLocalStorage.length; i++) {
    const k = safeLocalStorage.key(i);
    if (k?.startsWith(prefix)) ids.push(k.slice(prefix.length));
  }
  return ids;
}

const parse = (raw: string | null): unknown => {
  if (raw == null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export function byCourseStorage<S extends ByCourse>(): PersistStorage<S> {
  /** Each lecture's part as last written (or read), by identity: the stores replace a lecture's object when it changes. */
  const written = new Map<string, unknown>();
  let index: string | null = null;
  /** The whole store still sits under its name in the old form: the next write must move all of it. */
  let oldForm = false;

  return {
    getItem: (name) => {
      const head = parse(safeLocalStorage.getItem(name)) as (StorageValue<S> & { rest?: object }) | null;
      if (head && typeof head === 'object' && head.state && typeof head.state === 'object') {
        oldForm = true;
        written.clear();
        return head;
      }
      oldForm = false;
      const byCourse: Record<string, unknown> = {};
      for (const id of shardIds(name)) {
        const part = parse(safeLocalStorage.getItem(`${shardPrefix(name)}${id}`));
        if (part && typeof part === 'object') {
          byCourse[id] = part;
          written.set(id, part);
        }
      }
      if (!head && !Object.keys(byCourse).length) return null;
      index = head ? JSON.stringify(head) : null;
      return { state: { ...(head?.rest ?? {}), byCourse } as unknown as S, version: head?.version ?? 0 };
    },

    setItem: (name, value) => {
      const { byCourse = {}, ...rest } = value.state as unknown as ByCourse;
      const prefix = shardPrefix(name);
      const moving = oldForm;
      if (moving) {
        written.clear();
        // The whole copy goes first, so the move does not need room for two:
        // a log near the browser's limit would not fit twice. It is still in
        // memory, and goes back below if the move fails.
        safeLocalStorage.removeItem(name);
      }
      const fresh: string[] = [];
      let ok = true;
      for (const [id, part] of Object.entries(byCourse)) {
        if (written.get(id) === part) continue;
        if (trySetItem(`${prefix}${id}`, JSON.stringify(part))) {
          written.set(id, part);
          fresh.push(id);
        } else {
          ok = false;
          if (moving) break;
        }
      }
      if (moving && !ok) {
        // Not all of it fits apart: leave it whole, as it was, rather than half moved.
        for (const id of fresh) safeLocalStorage.removeItem(`${prefix}${id}`);
        written.clear();
        trySetItem(name, JSON.stringify(value));
        return;
      }
      // A lecture removed from the store: its key goes too.
      for (const id of moving ? shardIds(name) : [...written.keys()]) {
        if (!(id in byCourse)) {
          safeLocalStorage.removeItem(`${prefix}${id}`);
          written.delete(id);
        }
      }
      const head = JSON.stringify({ version: value.version ?? 0, rest });
      if (head !== index || moving) {
        if (trySetItem(name, head)) {
          index = head;
          oldForm = false;
        }
      }
    },

    removeItem: (name) => {
      for (const id of shardIds(name)) safeLocalStorage.removeItem(`${shardPrefix(name)}${id}`);
      safeLocalStorage.removeItem(name);
      written.clear();
      index = null;
      oldForm = false;
    },
  };
}
