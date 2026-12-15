/**
 * The app's entry point: runs the startup watchers and migration, then mounts the router.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { runLegacyMigration } from '@/store/migrateLegacy';
import { announceRestore, watchForRestore } from '@/lib/data/backup';
import '@/store/syncMeta';
import { startAutoSync } from '@/lib/data/autoSync';
import { setStorageFailureHandler } from '@/lib/data/safeStorage';
import { toast } from '@/store/toast';
import { router } from './router';
import { applyPersonalScale } from '@/lib/scheduling/personalScale';
import { watchStatusBar } from '@/lib/ui/statusBarFallback';
import { watchForUpdates } from '@/lib/data/appUpdate';
import { guardLaunch } from '@/lib/ui/crashGuard';
import { watchInputModality } from '@/lib/ui/inputModality';
import '@/styles/index.css';

// Let the storage layer surface write failures (quota, blocked site data)
// as a toast instead of throwing out of a store action.
setStorageFailureHandler((message) => toast(message, { type: 'error', duration: 10000 }));

// Must run before the stores are read by any component — imports above have
// already created (and synchronously rehydrated) them, so this just seeds
// data from the vanilla app's localStorage keys into the new ones if needed.
runLegacyMigration();
// Due counts and the course page read recall with the student's own
// forgetting rate (lib/scheduling/personalScale), so it is set before anything renders.
applyPersonalScale();
watchForRestore();
// After a restore in this tab: says so, with Undo.
announceRestore();
startAutoSync();
watchInputModality();
watchStatusBar();
// A new deploy reaches an app left open for days (lib/data/appUpdate).
watchForUpdates();

// A page that crashed the app on opening does not reopen straight into the
// same crash (lib/ui/crashGuard).
guardLaunch();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
