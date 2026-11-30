/**
 * A page that crashes on opening must not crash every time the app opens.
 *
 * iOS reopens a home-screen app on the page it was on. When that page made
 * the browser close the app (too much memory, 2026-11-30: the owner's class
 * page), every launch went straight back to it and crashed again ("A problem
 * repeatedly occurred"), and the app could not be used at all. So each launch
 * notes the page it opened on, and marks the launch safe once it has stayed
 * up a few seconds. A launch that finds the last one never reached safe, on
 * the same page and only moments ago, opens the library instead.
 */
const KEY = 'arborous:launch';
/** How long a page must stay up to count as safe. */
export const SAFE_AFTER_MS = 6000;
/** A crash longer ago than this is not a loop: the student came back later. */
const LOOP_WITHIN_MS = 2 * 60 * 1000;

interface Launch {
  hash: string;
  at: number;
  safe: boolean;
}

function read(storage: Storage): Launch | null {
  try {
    const raw = storage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Launch) : null;
  } catch {
    return null;
  }
}

function write(storage: Storage, launch: Launch): void {
  try {
    storage.setItem(KEY, JSON.stringify(launch));
  } catch {
    /* storage blocked: no guard, nothing else breaks */
  }
}

/**
 * The page to open: the one asked for, or the library when the last launch
 * on that same page went down before it was safe.
 */
export function launchHash(last: Launch | null, hash: string, now: number): string {
  const home = hash === '' || hash === '#' || hash === '#/';
  if (home || !last || last.safe) return hash;
  if (last.hash !== hash || now - last.at > LOOP_WITHIN_MS) return hash;
  return '#/';
}

export function guardLaunch(win: Window = window): void {
  let storage: Storage;
  try {
    storage = win.localStorage;
  } catch {
    return; // site data blocked: no guard, nothing else breaks
  }
  const now = Date.now();
  const hash = launchHash(read(storage), win.location.hash, now);
  if (hash !== win.location.hash) win.location.replace(`${win.location.pathname}${win.location.search}${hash}`);
  write(storage, { hash, at: now, safe: false });
  win.setTimeout(() => write(storage, { hash, at: now, safe: true }), SAFE_AFTER_MS);
}
