import { cloudError, hasSavedSignIn, syncNow } from './cloud';
import { saveReminderPlan } from './push';
import { toast } from '@/store/toast';
import { useCoursesStore } from '@/store/courses';
import { useProgressStore } from '@/store/progress';

/** With nothing new here, looking away and back more often than this does not sync again. */
const MIN_GAP_MS = 60_000;

let lastAttempt = 0;
let running = false;
/** What was here when the sync now running began. */
let taken: ReturnType<typeof here> | null = null;
/** Something changed while a sync ran: it was not in what that sync sent. */
let again = false;

/** What was here when the last sync that worked began: anything else since still has to go out. */
let sent: ReturnType<typeof here> | null = null;
function here() {
  return { progress: useProgressStore.getState().byCourse, courses: useCoursesStore.getState().courses };
}
const changedSince = (then: ReturnType<typeof here> | null) => {
  const now = here();
  return !then || then.progress !== now.progress || then.courses !== now.courses;
};

function attempt(quietly: boolean) {
  if (!hasSavedSignIn()) return;
  if (running) {
    again ||= changedSince(taken);
    return;
  }
  // New answers never wait out the gap: leaving within a minute of the last
  // sync used to leave them on this device (the owner, 2026-12-22).
  if (!changedSince(sent) && Date.now() - lastAttempt < MIN_GAP_MS) return;
  lastAttempt = Date.now();
  running = true;
  taken = here();
  const began = taken;
  syncNow()
    .then(() => {
      sent = began;
      // Reminders are planned from what the device knows after the sync.
      return saveReminderPlan();
    })
    .catch((e) => {
      // Offline is the normal case on a phone; say nothing then. Anything else
      // is worth one line, or a sync that silently stopped would go unnoticed.
      const message = cloudError(e);
      if (!quietly && !/reach the server/.test(message)) toast(`Sync failed: ${message}`, { type: 'error' });
    })
    .finally(() => {
      running = false;
      if (!again) return;
      again = false;
      attempt(true);
    });
}

/** A sitting was left, by Back or at its end: its answers go out now, not when the app is next put away. */
export function syncAfterStudy(): void {
  attempt(true);
}

/**
 * Syncs when the app opens, whenever it is put away and when a sitting is
 * left (syncAfterStudy), for students who signed in (signing in is in
 * routes/SettingsRoute). Opening is when the other device's work is wanted;
 * leaving is when this device's work needs to get out.
 */
export function startAutoSync(): void {
  attempt(false);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') attempt(true);
    else attempt(false);
  });
}
