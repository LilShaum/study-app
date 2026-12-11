# Moving off GitHub Pages: a private repo, the app on Cloudflare Pages

The owner, 2026-12-11: the repo goes private ("sure after finals"), which
means GitHub Pages can no longer serve it on a free account, so the app
moves to Cloudflare Pages ("sure if cloudflare has no downsides and is
free"). Same day, on free shared AI: "maybe we could leverage the
cloudflair ai and the free gemini one … since they are both free, why not
use both?" (the AI part is planned separately, outside this file).

Nothing here happens before the owner's last final. This file is the plan;
the code that could be prepared without touching the live app is already
in `main` once its PR merges.

## What changes for a student

The address. `lilshaum.github.io/study-app/` becomes the Cloudflare
project's address (`<project>.pages.dev/`, or a custom domain), and a
browser keeps saved data per address, so:

| What | At the new address |
|---|---|
| Courses, progress, the plan, study log, layout | Back on sign-in, through Sync (`lib/data/cloud.ts`, `syncMerge.ts`) |
| Name, theme, reminder settings, the first run, Learn's questions-first marks | Not synced: start fresh, or come back whole from a backup file (`lib/data/backup.ts` copies every `arborous:` key) |
| The sign-in itself | Sign in again (the backup leaves it out on purpose) |
| The installed app (Home Screen) | Removed and added again from the new address; it starts empty until signed in or restored |
| Reminders | Turned off in the old app first (it deletes that phone's subscription), then on in the new one. Otherwise the server sends to both, until the old one fails and is forgotten |
| Share links already sent | Point at the old address, which stops answering once the repo is private (see Forwarding) |

Push notifications themselves need nothing: the click goes to the
service worker's own scope (`src/sw.ts`), and `APP` in
`supabase/functions/arborous-push` is only the contact address web push
asks for, not a link.

## Where the address lives

Since this PR, one place: `ARBOROUS_URL`, read by `vite.config.ts`
(default `https://lilshaum.github.io/study-app/`). It sets Vite's base
path, writes `__SITE__` into `index.html` (the link-preview image) and
`__BASE__` into `public/404.html` and `public/manifest.webmanifest` at
build time. `scripts/screenshots.mjs` reads the same variable. The
default build is the same as before byte for byte, apart from two
comments.

Still holding the old address, on purpose:

- `.github/workflows/deploy.yml` (the GitHub Pages deploy and its live
  check). Deleted at the switch, not edited.
- `supabase/functions/arborous-push` `APP`: a contact address only. Change
  it to the new one whenever the function is next redeployed.
- `README.md` (`npm run dev` path) and the archived briefs: history.

Outside the repo:

- **Supabase → Authentication → URL configuration → Site URL**: the link in
  the "confirm your new email" mail goes there. Set it to the new address
  at the switch. Sign-in is email and password with "Confirm email" off
  (`docs/supabase.sql`), so nothing else in sign-in follows the address.

## How it deploys

`.github/workflows/deploy-cloudflare.yml`, beside the existing deploy. It
is skipped until two repository variables and two secrets exist (the file
lists them), so merging it changes nothing. Once set, every merge to
`main` is linted, tested, built with `ARBOROUS_URL`, uploaded with
Wrangler, and checked on the live site by the commit stamped in `sw.js`,
exactly as the GitHub Pages deploy is.

Why GitHub Actions and Wrangler rather than Cloudflare building from the
repo itself: one pipeline with the same gates (lint, tests, the version
rule that counts What's new commits, the live check), where Cloudflare's
own builds would need all of that rebuilt in its build command. The cost:
a private repo gets 2,000 free Actions minutes a month; this repo used
about 140 runs of about 2.5 minutes in the 30 days to 2026-12-11, around
400 minutes. Cloudflare's own builds (500 a month, free) stay available if
that ever runs short.

## The switch, in order

1. Owner: a Cloudflare account (free), a Pages project made for direct
   upload, and an API token limited to "Cloudflare Pages: Edit". Set the
   variables and secrets the workflow lists. The next merge to `main`
   puts the app at the new address while the old one keeps working.
2. Check the new address on a phone, light and dark: open, install, sign
   in, Sync brings the library back, a share link opens, reminders arrive.
3. Ship one release at the old address that says where the app has moved,
   with Back up everything one tap away (`docs/rename-plan.md` step 2).
4. Each student: back up or sync, turn reminders off, open the new address,
   sign in or restore, add it to the Home Screen, turn reminders on.
5. Supabase Site URL to the new address.
6. Repo to private. GitHub Pages stops serving the old address; delete
   `deploy.yml`.
7. Forwarding (optional, to try): a separate public repo named
   `lilshaum.github.io` should serve `/study-app/` once this repo's site is
   gone.
   A page there that sends `location.hash` on to the new address keeps old
   share links working, and a `sw.js` there that unregisters itself
   retires the old installed app's worker.

## Rolling back

- Before step 6, nothing is lost: the old site is untouched and keeps
  deploying from `main`. Removing the variable `CLOUDFLARE_PAGES_PROJECT`
  stops the Cloudflare deploys.
- After step 6, make the repo public again and turn GitHub Pages back on
  (Settings → Pages → GitHub Actions); the next merge redeploys the old
  address. Data written at the new address comes back through Sync; anyone
  not signed in moves it with a backup file.
