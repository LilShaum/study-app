# A heatmap of study each day

The owner, 2026-11-10: "a long time ago i suggested a heatmap for user
activity each day kinda like that very popular anki mod or other study
things like leetcode i think". Asked before docs/ASKS.md began, so never
written down until now.

## 0. How this is decided

1. **What it is for.** A picture of the student's own studying, day by
   day: whether it is spread out or crammed, and that it adds up. The
   Anki add-on (Review Heatmap) and LeetCode both show it as a calendar
   of small squares, darker for more. Both add streak counts, and the
   Anki add-on adds a forecast of what comes due.
2. **What it must not become.** CLAUDE.md, Today (2026-10-21): the reason
   to come back is what is fading, "not in streaks or guilt". A calendar
   of empty squares can read as a record of failure, and a streak count
   is a streak. The design has to keep the picture and drop the guilt.
3. **Who meets it, and how often.** If it is on the library, every day.
   It must not push the day's Start off the first phone screen (the
   design audit's rule for the daily path).
4. **The data.** The study log keeps seconds studied by local date for
   each lecture (`store/studyLog` `days`). It has done so since
   2026-09-26, syncs (the larger figure for a day wins), and is never
   trimmed when storage fills. Deleting a lecture deletes its days.
5. **The simulator.** Not needed: nothing about what is asked, or when,
   changes. No claim is made that the heatmap improves learning. It is
   the student's own record, and its value is seeing it.

## 1. What it shows

- **A. The past only**: each day shaded by minutes studied. Exactly the
  ask, and the least work. The risk is that gaps read as guilt.
- **B. The past, then what comes due ahead**, as the Anki add-on does.
  The future half ties the picture to the app's reason to come back. But
  it is a projection from the memory model that moves every time the
  student studies, and Today already turns it into the day's plan. A
  number of cards "due" on a future day is a precision the app avoids
  showing anywhere else.
- **C. A calendar of fading only.** Not what was asked.

**A**, with guards against guilt:

- no streak count;
- an empty day is plain paper, never a colour that means "missed";
- the line under the grid states facts in the student's favour: days
  studied, and the minutes on an average day of study.

B stays a question for the owner (section 4).

## 2. Where it goes

- **(1) The library, below the lectures.** Seen every day, never above
  the day's Start, and across every lecture, as the Anki add-on is.
- **(2) Each lecture's Progress.** One lecture alone: less of the
  picture, and Progress leads with what is fading by the owner's choice
  (design audit D).
- **(3) A page of its own.** One more page to find, and a heatmap is
  meant to be glanced at, not visited.

**(1)**: the library is the one daily screen that covers every lecture,
and the foot of it costs the first screen nothing. The same grid for one
lecture on Progress is cheap later if wanted.

## 3. How it looks and works

- A grid of the last weeks, a column a week and a row a day, Sunday
  first (the owner's classes are North American, as LeetCode's grid
  is). On a 390px phone, 26 weeks of 11px squares with 2px gaps take
  338px. It starts from the first week studied, at least 8 weeks, at most
  26, so a new student sees a short grid rather than half a year of
  blanks.
- Shaded in the ink, four steps by minutes (under 10, 10 to 25, 25 to 45,
  over 45), mixed toward the paper (`color-mix` of theme tokens, no new
  colours): pencil on a ruled register, in keeping with the book look,
  not a green dashboard. Empty days are a hairline square. Today has an
  outline.
- Above the grid, small-caps month names. Below it, a line: "Studied 23
  of the last 56 days, 31 minutes on an average day of study." A tap or
  hover on a square replaces the line with that day: "Tuesday 4 November:
  35 minutes, 3 lectures."
- Shown once there is a day of study. With none, nothing: an empty grid
  is the guilt picture.
- Built for screen readers as an image with the summary line as its
  label.

## 4. The owner's answers (2026-11-11)

1. **Streak counts: yes, as figures.** "streak counts are fine but just as
   like a tracking statistic a user might be interested in yk? its
   different if we like play into a lot and are like wait u HAVE TO KEEP UR
   STREAK in notifications and such." Built as four quiet figures under the
   grid: time studied, days studied, longest streak, current streak (from
   yesterday until today is studied, so never 0 first thing in the
   morning). Never a nudge.
2. **What comes due ahead: not for now** ("im good for now on that").
3. **A removed lecture's days stay.** "the whole point of the heatmap is
   just for users to see their study habits or to flex … even if u dont
   study that anymore it doesnt mean you didnt spend real time studying
   it, like people finish classes and move on." A removed lecture's log
   keeps its days, marked removed (`store/studyLog` retire); sync keeps
   such a log after its lecture is gone (`lib/data/syncMerge`); Undo puts the
   whole log back.

## The questions as they were put

1. **Streak counts** ("current streak", "longest streak") are left out
   because of the line in CLAUDE.md. Do you want them anyway?
2. **What comes due ahead** (B): want it, after seeing A?
3. **Deleted lectures** take their days with them. Keep the days of a
   lecture once it is deleted? It is a small change to the store and to
   sync.

## 5. Build

`lib/progress/heatmap.ts` (pure: the weeks, the shade of each day, the summary
line) with tests; `components/StudyHeatmap.tsx` on the library below the
lectures; phone and desktop screenshots in both themes to the owner
before it goes live (a new element on the daily screen is taste as much
as reasoning, as the design audit's directions were); then EXPECTATIONS,
What's new, and live.

## 6. Second round: its look and its place (2026-11-11)

The owner, on the first version (grey squares at the foot of the library):
"a good start but i am not 100% happy with how it looks and feel like it
could be done better and even more so I am not happy with its location".

**Place.**
- **P1. A page of its own, "Days of study"**, for the whole library, with
  a line on the library's first screen that leads to it ("47 days of
  study ▸"). There is room to do it well: a full year, the figures, time
  by class. It is the page to show someone, which is what a heatmap is
  for ("to flex"). The cost is one more page to find, so the entry line
  has to be on the library's first screen, where the owner will see it
  every day.
- **P2. A strip at the top of the library.** Seen daily, but it takes the
  first screen, which the design audit gave to the day's Start.
- **P3. At the end of a sitting**: today's square inks in as the sitting
  ends. It is the moment the record means most, and it comes after
  studying, never before. It cannot be looked at any time, so it goes
  with P1 rather than in its place.
- **P4. Each lecture's Progress.** Ruled out by the owner: the record is
  of the student, not of a lecture.

**P1, with P3 as a later touch** if the owner likes it. P2 spends the one
screen that has to stay the day's.

**Look.** All the references the owner gave (the Anki add-on, LeetCode,
GitHub) are colour, and grey ink on paper read as dead. Three versions,
for the owner to see side by side:
- **L2. Squares in a herbarium green**, from pale sage to deep leaf, made
  as theme tokens for both modes. Familiar and easy to read, alive, and
  still the plate's palette rather than GitHub's.
- **L3. Leaves**: each day a small drawn leaf that grows with the time
  studied (a bud for a day without). It belongs to Arborous and its tree
  alone, and is less exact to read than a square.
- **L4. Calendar pages**: a month at a time, set like a printed calendar,
  each day's number inked over a green wash by time. It reads best for
  "what did I do on the 4th", and gives the long view up for months.

Each version on the P1 page, with the figures and the tap-a-day line,
phone and desktop, both themes. The owner picks; the rest are removed.
