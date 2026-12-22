# What to look for in a review

For `/code-review`. The whole before-merge check, the fresh reviewer and the
gate are in `docs/REVIEW.md`, which is a different file.

Each line is a kind of bug that has shipped at least twice in Arborous. When
a diff touches the area, check for it and name the file and line that shows
it. Treat a real hit as important, not a nit. When a bug comes back, add its
kind here, with where it was seen.

- **Figure words that touch, overlap or are cut off.** A change to one
  figure's layout breaks another lecture's: was it checked on every lecture
  with drawn figures (`app-check --only figures`), light and dark, at 390px?
  Seen: Dec 6, Dec 14, Dec 17, Dec 20 (PRs 70, 80, 84).
- **The answer shown before the student answers**, in a title, caption, note,
  value, or the card just before. Seen: figure titles and notes (Dec 14, PRs
  57, 58); a term's answer printed on the card before it
  (`docs/proposals/content-quality.md`).
- **A control that does not do what it looks like**, or a feature no button
  reaches. Follow each changed button to where it lands. Seen: related terms
  that did nothing (Oct 26); blue text that could not be tapped (Nov 25, 26);
  every Flashcards button opening the wrong sitting (Dec 20, PR 103).
- **A test or check that goes round the app**: by address, by calling the
  store, or on one easy case, so it passes while the student's path is
  broken. Seen: the Flashcards deck (Dec 20); the simulator's catch-up
  policy (`docs/HANDOFF.md` §5); a figure fix checked on one lecture (Dec 18).
- **A change to what comes next that drops, repeats or goes back over
  cards**, above all when resuming or when items move between steps. Seen:
  Learn jumping back (PR 61); definitions skipped when their questions moved
  (PR 63).
- **Work per shape or per item that grows with the lecture**: a pattern,
  filter, animation or timer on every leaf or branch. Test on the largest
  real lecture. Seen: the first run's tree (Nov 26); iPhone crash on class
  pages (Nov 30, PR 22); a big lecture freezing a PC (Dec 14, PR 71).
- **Saving everything when one thing changed.** Seen: sync timing out on one
  row for all lectures (Dec 14, PR 72); taps lagging while all progress was
  rewritten on this device (Dec 17, PR 61).
- **A prompt and the app disagreeing**: the prompt asks for something the app
  drops, refuses or never shows, or quotes a rule without what it points to.
  Check each field against `src/schema/course.ts`. Seen: "use the figure
  above" where none shows (Dec 14); the figures reply refused (Dec 18, PR
  77); figure notes from Add explanations dropped (Dec 20, PR 79).
- **Words left describing the old behaviour** in a prompt, Help, a message or
  a doc. Grep for the old wording. Seen: the prompt teaching an order Learn
  had dropped (Nov 22); "never scored" after figures were asked about (Dec
  20, PR 82).
- **One example made into the rule.** A rule, prompt line, check, test or fix
  that names or matches one particular term, lecture, figure or question, where
  the fault behind it can happen anywhere. Would it catch the same fault in
  another subject? Seen: diagrams made "specifically for stats" (Nov 29);
  reworded course terms fixed and counted for one term only (Dec 21).
- **Two PRs that pass alone and fail together.** Was this checked on top of
  today's `main`? Seen: more than five What's new lines on one day, twice
  (Dec 17, PR 73; Dec 20, PR 95, which stopped the deploy).

Skip what CI already fails: lint, types, unused code, em dashes in the copy,
a missing decisions list or What's new line.
