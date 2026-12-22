# Before a merge

(The `REVIEW.md` at the repo root is a different file: the short list
`/code-review` reads. This is the whole before-merge check.)

Every pull request goes through this list before it is merged, whoever
merges it (the owner, 2026-12-20, through Duet: decisions taken alone were
getting lost, and work merged that nobody but its maker had read). The
maker fills in part 1; a fresh reviewer, who never saw the plan or the
chat, does part 2 and writes what it found in the PR. The gatekeeper does
part 3, the last word before the merge.

## 1. The maker

- **Decisions made on my own.** Every choice the owner did not make: a
  default, a wording, a threshold, something left out, a reading of an
  ambiguous ask. One line each, with the reason, at the bottom of the PR
  description under "Decisions I made on my own", and the same list at
  the bottom of the reply to the owner (CLAUDE.md, "The end of every
  reply"). None is a valid answer only when it is true. CI fails a PR
  without the list (`scripts/pr-rules.mjs`, which also holds the What's
  new, prompt changelog and living-document rules below).
- **Proof, not claims.** What was run (build, lint, tests, `app-check` on
  a real lecture at phone size in light and dark), what it found and what
  was done about each finding, and what was not checked.
- **Ripples.** The row in `docs/RIPPLES.md` walked: prompts, Help,
  EXPECTATIONS, checks and tests changed with it, or why not.
- **What's new** has a line if a student would notice.
- **The feature's page.** If the change alters how a feature behaves, its
  entry in `docs/EXPECTATIONS.md` says so (how it works now, and any
  decision with the options turned down). The ask's ASKS.md id (A12) is named.
- **A bug that shipped before.** If this fixes something that broke once
  already, a line below or a test now catches it.

## 2. The fresh reviewer

An agent spawned with its model named (Opus 5.5), given only the diff, the
PR description, `CLAUDE.md`, his rules in full (`docs/WORKFLOW.md`, and
`.claude/rules/app-vision.md` for anything a student sees or a prompt
change) and the entries the change touches in
`docs/EXPECTATIONS.md` and `docs/FEEDBACK.md`. Not the plan or the chat:
a reviewer handed the maker's reasoning tends to agree with it.

It answers, each with file:line:

1. Does the diff do what the description says, and nothing it does not say?
2. Does it break any rule in CLAUDE.md's "How the owner wants it to work"
   (in full in `.claude/rules/app-vision.md` and `docs/WORKFLOW.md`),
   or an expectation in its EXPECTATIONS entry?
3. Is there a decision in the diff that the "Decisions" list leaves out?
   Does any stated reason rest on something no longer true for him (a
   class he is not taking, an exam already past, a limit that has lifted)?
4. Could a test it adds fail? A test that passes whatever the code does
   proves nothing (the owner, 2026-11-27: tests "rigorous and able to fail").
5. Bugs: run `/code-review` on the diff (and `security-review` for sync,
   accounts, share links, rendering course diagrams, anything with user
   input). It follows the root
   `REVIEW.md` as merged on `origin/main`, and only when the clone knows its
   default branch, which a cloud clone does not: first run `git fetch origin
   main && git remote set-head origin main`.
6. If the diff changes how a feature behaves, does its EXPECTATIONS entry
   say so? If not, that is a finding.

A finding is fixed, or answered in the PR with the reason it stands. At
most three rounds of fixes; after that, say in the PR what still fails
rather than loop. Then the gate (part 3), then Claude merges (CLAUDE.md,
"Merging"); the owner is never the reviewer or the one who presses merge.

## Bugs that shipped twice

Each is a line in the root `REVIEW.md`, so `/code-review` looks for it on
every diff. Add one there whenever a bug returns.

## 3. The gate

The owner, 2026-12-20, on a call, with many threads merging at once:
something has to be "overviewing all these and making sure no bullshit
changes", checking each change against "visions of the apps and my ask",
"dissecting my asks and seeing like what they actually mean, and if what's
being done is actually addressing it fully", and that "other systems
aren't fucked up, and other changes that have been done in the past for
specific reasons aren't fucked up". "Everything within reason too": an old
ask he has since changed his mind on can be overruled.

**When.** Every PR before it merges, after parts 1 and 2: it is the last
part of the one check when a thread hands its work back, not a second
check. Every design, plan, verdict or question before it goes to him (the
hand-off to Duet), not every step on the way. A note telling him after of
an obvious yes needs no gate of its own; the change it describes passes
the gate when it merges. A PR merged without it gets it after, and a
problem found becomes a follow-up PR that fixes it, not a revert.

**Who.** The project thread "Check every change against your asks", at
high effort; the maker sends it the PR link or page. This is a check, not
a report: results still go up through the coordinator. A session outside the
project (Duet, a lone session) gives a fresh Opus 5.5 agent this part, the
diff or page, and the sources below.

**Sources.** His own words for the ask (its `docs/ASKS.md` entry and the
messages it names, never a summary of them), CLAUDE.md "How the owner wants
it to work" with its full entries (`.claude/rules/app-vision.md`,
`docs/WORKFLOW.md`), the `docs/EXPECTATIONS.md` and `docs/FEEDBACK.md` entries the
change touches, `docs/LESSONS.md`, and what has merged since the work began.

**The four checks.** Sized to the change: a one-line fix gets four short
answers. Every answer names its evidence (file:line, the page, his words
with their date); a "pass" with no evidence is not an answer.

- **(a) His ask, as he meant it.** What each of his words reaches for
  (CLAUDE.md, "Read his long messages like a poet's"), and for each: met,
  partly or missed. Partly passes only when the PR says what is left and
  the ask stays open in ASKS with it. Building his example instead of the
  goal behind it, or a scenario he thought out loud against, is a miss. A
  page that asks him something he has already answered is a miss too.
- **(b) The visions.** Each line of "How the owner wants it to work" the
  change touches, read in full (`.claude/rules/app-vision.md`,
  `docs/WORKFLOW.md`): held or broken, and what in the change shows it.
- **(c) Other systems.** What else reads or writes what changed (grep its
  names; the row in `docs/RIPPLES.md`), and the other open PRs that touch
  the same files or the same place a student sees. The checks must have
  passed on top of today's `main`: if `main` moved since, bring the branch
  up to date (`gh api -X PUT repos/LilShaum/study-app/pulls/<n>/update-branch`)
  and wait for them again. On 2026-12-20 PRs 81 and 93 each passed alone,
  merged five minutes apart, and together stopped the deploy (six What's
  new lines on one day).
- **(d) Past decisions.** Find what the change undoes or weakens: for a PR,
  `node scripts/gate-history.mjs --pr <n>` lists the changes whose lines it
  removes or rewrites, and where the docs name them; for a plan or design,
  search `docs/prompt-changelog.md`, `docs/EXPECTATIONS.md`, ASKS and
  LESSONS for the feature it changes. Lines from before 2026-12-15, where
  the history starts, are found by that search too. Then, for each one
  (the owner, 2026-12-20: "here's what the old goals were … why did we do
  these changes … does the new change somehow still answer those old
  concerns or asks … has my opinion changed since then"):
  1. **The original.** His words and their date, the goal, and the reason
     the old change was made, from its PR, feature page, changelog entry,
     LESSONS, and the code's own comments (`git grep` the feature: many
     carry his words, as the streak figures do in `lib/progress/heatmap.ts`). Note how firm it was: a method he chose, or an idea he
     offered as a start.
  2. **The old concern, tested.** Does the new change still meet what the
     old one was for, perhaps another way? Judged on real output (a
     generated lecture, the app on a phone, a count), never on the diff.
  3. **A changed mind.** His later words on the same point: ASKS, FEEDBACK,
     CLAUDE.md, the project chat, Duet's asks index.
  4. **The call.** Old concern still met: pass. Replaced by his newer word,
     under the rule below: pass. Otherwise one question for him, both sides
     side by side (the old ask in his words and why, the new change and
     why, what each costs, a recommendation), as a "For Duet:" line.
  5. **The record.** The outcome goes on the feature's EXPECTATIONS entry
     (and the changelog for the prompt): what was swapped for what, and
     why, so the next change finds it at step 1.

**Newer against older.** His newer word wins: the PR quotes it and names
the older ask it overrides. A newer approval only counts for what he was
shown: a plan that undid an older ask of his without saying so has not
overridden it. Where it is unclear which he holds now, it goes to him as
one plain question with a recommendation, a "For Duet:" line through the
coordinator, and only the part that depends on it waits.

**The verdict.** Pass, pass with notes, or hold with what to fix, written
on the PR (or the page) and sent to the maker's thread. A hold is lifted
by the gatekeeper once the fix is in, not by the maker, with the same
three rounds at most as part 2.
