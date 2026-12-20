# Sync: a row per lecture

**Why.** Sync keeps everything (every lecture, all progress, the study log)
in one database row and rewrites the whole row each time (`lib/data/cloud.ts`
`syncNow`). With about twenty lectures the owner got "Sync failed: canceling
statement due to statement timeout" (2026-12-14). Compressing the row
(PR 55, 2026-12-15) shrinks it about three times, which cleared the timeout
for now, but the row still grows with every lecture and every answer, and
each sync uploads all of it even when one card was answered.

**What decides it.** Who meets it: a student with a term of lectures on a
phone and a computer, syncing after every sitting. What matters: a sync
costs what changed, not everything; nothing studied on one device is lost
on the other; the move from the old row cannot lose data; old app versions
still open on some device keep working until they update. The code: merge is
already per lecture (`lib/data/syncMerge.ts`: lectures by edit and delete
times, progress per card, logs by answer), so a row per lecture fits it.

## Options

- **A. Everything per lecture.** A table `user_lectures` (user, lecture id,
  packed data, updated time): each row holds that lecture's content, its
  progress, bookmark, plan, log and (once synced) its answer log. The old
  `user_state` row keeps only what is not a lecture: layout, the plan's total,
  delete times. A sync reads the rows changed since its last sync, merges
  each with the device's copy using today's merge, and writes only the
  lectures whose content changed (a hash per lecture).
  - For: a sync costs one lecture's row after studying one lecture, however
    big the library or history gets; the full answer log fits without
    growing one row; merge code is reused as is.
  - Against: a new table and access rule on the live database; the one-time
    move; more requests on a first sync (one per lecture, batched in one
    upsert).
- **B. Only lecture content per lecture** (this file's earlier plan).
  - For: smaller change.
  - Against: the study log and progress are the part that grows with every
    answer (a seeded term of history was about 3 MB in the lag test of 2026-12-17), so
    the one row keeps growing and the timeout comes back; the answer log
    would make it worse.
- **C. One file in Supabase Storage instead of a row.** No statement
  timeout, but still uploads everything each sync, and file overwrites have
  no merge safety.
- **D. Leave it.** Compression holds today; it is the cheapest, and it fails
  again as a term's history builds.

**Pick: A.** It is the only option where a sync's cost stops growing with
the library and the history, and it carries the answer log (rework 5) with
no extra design. B fixes the part that is not growing.

## The move (no data lost)

1. The new app reads the old row (with `readSnapshot`, never reverted: it is
   how every device reads the packed row), merges it with the device, and
   writes the lecture rows and the small row.
2. The old row is left as it was for a month, as a backup.
3. While that month lasts, a sync also checks the old row's time: if an
   old app version on another device wrote it since the move, it is merged
   in, so that device's study is not lost before it updates.
4. A backup file is offered before the first move, as for a restore.

## What it needs

- `docs/supabase.sql`: the table, its row rule (`user_id = auth.uid()`, as
  `user_state`), a size check per row.
- `lib/data/cloud.ts`: read changed rows, merge, write changed lectures; the
  old-row catch-up for a month.
- Tests: two devices, an old-version device during the month, a deleted
  lecture, a failed half-write.
- A security review (auth and data).

**Built 2026-12-17**, after the owner picked A on the card. Two changes to
the design while building: the row for what is not a lecture's (layout,
the plan's total) is a row in the new table with an empty lecture id, not
the old `user_state` row, so the old row is never written and stays whole
as the backup for an older app; and the save time is stamped by the
server (a trigger), so devices with clocks apart see each other's saves.
A safety copy of `user_state` was taken first
(`user_state_backup_2026_12_17`, no access through the API). The full answer log
(lib/data/answerLog) joined on 2026-12-20: each lecture's answers are a row
of their own (`answers/` and the lecture's id) beside its lecture row, so a
device whose browser keeps no log never sends a row without them; it
neither fetches nor sends answer rows. Answers are only ever added: two
copies merge as a multiset, the same answer kept once, as the study log
does. A backup file carries the log too, and a restore adds to it.
