# Before a merge

Every pull request goes through this list before it is merged, whoever
merges it (the owner, 2026-12-20, through Duet: decisions taken alone were
getting lost, and work merged that nobody but its maker had read). The
maker fills in part 1; a fresh reviewer, who never saw the plan or the
chat, does part 2 and writes what it found in the PR.

## 1. The maker

- **Decisions made on my own.** Every choice the owner did not make: a
  default, a wording, a threshold, something left out, a reading of an
  ambiguous ask. One line each, with the reason, at the bottom of the PR
  description under "Decisions I made on my own", and the same list at
  the bottom of the reply to the owner (CLAUDE.md, "The end of every
  reply"). None is a valid answer only when it is true.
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
PR description, `CLAUDE.md` and the entries the change touches in
`docs/EXPECTATIONS.md` and `docs/FEEDBACK.md`. Not the plan or the chat:
a reviewer handed the maker's reasoning tends to agree with it.

It answers, each with file:line:

1. Does the diff do what the description says, and nothing it does not say?
2. Does it break any rule in CLAUDE.md's "How the owner wants it to work",
   or an expectation in its EXPECTATIONS entry?
3. Is there a decision in the diff that the "Decisions" list leaves out?
   Does any stated reason rest on something no longer true for him (a
   class he is not taking, an exam already past, a limit that has lifted)?
4. Could a test it adds fail? A test that passes whatever the code does
   proves nothing (the owner, 2026-11-27: tests "rigorous and able to fail").
5. Bugs: run `code-review` on the diff (and `security-review` for sync,
   accounts, share links, anything with user input).
6. If the diff changes how a feature behaves, does its EXPECTATIONS entry
   say so? If not, that is a finding.

A finding is fixed, or answered in the PR with the reason it stands. At
most three rounds of fixes; after that, say in the PR what still fails
rather than loop. Then merge (CLAUDE.md, "Merging").

## Bugs that shipped twice

Each is a check for the reviewer from now on (add one whenever a bug
returns).

- Figure labels on top of each other (Dec 6, again Dec 14): any change to
  figure layout re-runs `app-check --only figures` on every lecture.
