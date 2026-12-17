# Renaming the repo from study-app to arborous

**Status: on hold.** The owner wants to do this eventually, and wants the
switch to be as seamless as possible for anyone using the app.

## What still says study-app

Everything user-facing already says Arborous: the app name, the package name
and the storage keys. What's left is the repo name and the web address, and
the address follows the repo name on GitHub Pages.

Since 2026-12-11 the address is one setting, `ARBOROUS_URL`, read by
`vite.config.ts` (the base path, the link-preview image, `public/404.html`
and the manifest's start and scope). The few places that still hold it are
listed in `docs/proposals/hosting.md`, which plans the move to Cloudflare
Pages, a bigger move than a rename: a new origin, so nothing carries over
without Sync or a backup, on desktop too.

## Why it isn't just a find-and-replace

Renaming the repo moves the app from lilshaum.github.io/study-app/ to
lilshaum.github.io/arborous/, and GitHub doesn't forward the old address.

- **Desktop browsers:** saved data carries over automatically, because both
  addresses are on the same origin and localStorage is per origin.
- **A home-screen app on iPhone:** the old icon stops updating and has to be
  re-added from the new address. iOS keeps a home-screen app's storage
  separate, so the new icon will probably start empty, and progress would be
  lost without a way to carry it across.

## Plan for a seamless switch

**Sync (2026-09-27) makes this much simpler:** a student signed in to Sync
signs in again at the new address and everything comes back, on any device,
the installed iPhone app included. The backup steps below remain for anyone
not using Sync.

1. ~~**Add "Back up everything" / "Restore".**~~ Done (2026-09-27):
   Help → "Where your courses are saved", and a "Restore a backup" link on
   the empty library (`src/lib/data/backup.ts`).
2. **Ship one release at the old address that announces the move.** It shows
   the new address and a one-tap "Save backup" button, and stays up long
   enough for users to see it.
3. **The owner renames the repo** in GitHub's settings. This session can't.
   Then, in the same push: change the paths listed above, and update the
   session's repo access (`add_repo`) and the git remote.
4. **Open the new address with no data saved.** The empty library already
   offers "Restore a backup"; consider offering it in the welcome too.
5. **Optionally forward the old address.** Make a new repo named `study-app`
   whose Pages site redirects to /arborous/, with a `sw.js` that unregisters
   itself, so old links and bookmarks still land somewhere.

When the address changes, set `ARBOROUS_URL` for the build; the `og:image`
tag and the not-found page's redirect follow it.
