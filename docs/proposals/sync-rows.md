# Sync: a row per lecture

**Why.** Sync keeps everything (every lecture, all progress) in one database
row and rewrites the whole row each time. With about twenty lectures the
owner got "Sync failed: canceling statement due to statement timeout"
(2026-12-14). Compressing the row (2026-12-15) shrinks it about three times,
which should clear the timeout for now, but it grows with every lecture.

**The fix.** Lectures go in a table of their own, one row each, with the
time each was last changed. A sync sends only the lectures that changed
since the last one, and progress (small) stays in the existing row. A
lecture made on the phone reaches the computer without the other twenty
going up with it.

**What it needs.** A new table and its access rule in Supabase (added to
`docs/supabase.sql`), a one-time move of the lectures out of the old row, and
the merge in `lib/data/syncMerge.ts` reading lectures from the new table.
It changes the live database, so it waits for the owner's yes, after the
finals.
