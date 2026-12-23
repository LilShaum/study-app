# What the owner has asked for

Every request the owner makes goes here the moment it is made: dated, in
their words where possible. It moves to Done only once it is live (pushed,
merged to `main`, the live site checked), with where it lives. Something
dropped says who dropped it and why. The Open list is printed at the start
of every session (`.claude/hooks/session-start.sh`): work it before
proposing anything new.

This list exists because asks were lost between sessions: the owner asked
long before 2026-10-14 for multiple-choice options to be shuffled, it was
never written down, and on 2026-10-21 one generated lecture had every right
answer in position A. History before 2026-10-14 is not on record; anything
the owner remembers asking that is not here goes in when they say so.

How the owner wants the app to work, as standing rules, is in CLAUDE.md
("How the owner wants it to work"); this file is for things to get done.
Feedback on what was built is broken down in `docs/FEEDBACK.md` (the
`owner-feedback` skill) before it becomes work here.

## Open

The live view of this list, with each ask's thread, is the page
https://claude.ai/artifact/J7QQfhMijmkUQ9d9s1AKGA (kept by the thread
"Track every Arborous ask to an owner"). Open and Waiting are rebuilt from
that page's data (/mnt/project-files/asks-tracker/data.js, `build.cjs`);
last on 2026-12-21, each entry checked against `main` and the merged PRs that
day. The owner asked on 2026-12-20 for one standing page that keeps running
with everything they say: every new ask goes on the page and here the day it
is made, with its status. The older, longer entries with the owner's full
words are kept at the end of this file under "Earlier entries"; read the one
behind an ask before working on it. Each ask has a stable id (A1, A2 …),
the same on the page; a reply about an ask names its id, and a new ask takes
the next number (data.js, NEXT_ID).

Each ask is also marked lasting or one-off (2026-12-21, his ask: situational
asks must not carry into later builds by accident). Unmarked asks are
lasting: a rule or a feature later work keeps. A one-off is a single task,
or tied to one course, exam or moment, and says why; later builds do not
inherit it. Where it could be either, the entry says so and quotes him.
Counts today: 51 lasting, 22 one-off, 3 unsure.
Done asks that were one-off (marked on the page): A74, A40, A48, A50, A54, A55, A56.

### Being worked on
- **The adaptive quiz made adaptive** (2026-12-22, in a chat outside Duet: "I want you to figure out the best way to update the adaptive quiz and either make the update urself or give me the final solution to give to duet … it has been asked in the past to update it multiple times and has failed at producing anything even meeting expectations".) One score in place of the fixed rules, docs/proposals/adaptive-score.md. Built and tested; done once it is live.
- **Fold the lectures where you pick them, and turn a lecture up or down during the quiz** (2026-12-22: "have it so the sections are a drop down list and can be minimized … they are all forced open and u have to scroll past all"; "if ur done with a certain lecture u can tune it down and tune up lectures u want to cover more"; "my multiplier idea was a way to tune while during the adaptive quiz".) Built with the above, with "Only <exam>" beside Tick all.
- **What makes a card "to revisit", and why cards got right in Learn come up in the quiz** (2026-12-22: "if anything doesnt make sense, fix it".) Missed-then-right cards no longer vouch for their topic, count as to revisit from the start, and every card says why it is there.
- **Back during the quiz saves and syncs** (2026-12-22: "make sure that if i click back during the adaptive quiz that my progress during it actually gets saved and synced".) Saved it was; synced only when the app was put away. Now also when a sitting is left or ends, and an answer given mid-sync is kept.
- **Close "Picked up where you left off"** (2026-12-22: "make it so u can close this pop up whenever it may appear in the app".) It has a close button and goes with the next card; the adaptive quiz no longer shows it. "if a user accidentally closes it … or changes their mind later": it folds into the card count in the header, which opens it again, and starting over has an Undo.
- **Resonance: how well a lecture file spends its time on what is tested** (2026-12-22: "a proper accurate way to detect if or to what degree a generated file captures the concepts that would be tested on while not focusing on concepts that wouldnt be". "just my way of thinking about it … maybe there are some better metrics".) An idea to work out, not started.

- **A67 · Every change checked against your asks, the visions, other systems and past decisions** (Dec 20 call.) A gatekeeper thread checks every PR before it merges. Owner: "Check every change against your asks".
- **A69 · Your classes first: tap a class to see its lectures, no dropdowns** (Dec 20 call: "I think it should be like your classes, right? And I don't like how you can drop them down to see the lectures. I think you should have to tap it, to go to the class, to see the lectures"; "just removing the drop down isn't enough, and there needs to be some sort of like UI UX kind of change here in general.") Being designed: options as screenshots to you before anything is built (a tree view per class is one idea he floated, not the spec). Owner: "Rework home page and study plan".
- **A76 · A question about a figure the app doesn't draw shows no figure, and names its slide only after the answer** (Found Dec 21 by the prompt-against-app audit (e.g. "Which force in Figure 10.31" in Ion & Water).) PR 117 has new lectures name the figure in words instead of "Figure 10.31"; the figure still isn't shown, and existing lectures keep the old wording. Plan: name the slide with the question when the figure isn't drawn, designed and sent through the gate. Owner: "Make figures teach hard concepts well".
- **A70 · Audit the instruction files, trim CLAUDE.md, a REVIEW.md at the repo's root** (Dec 21, from your Duet chat.) PR 110, with the gatekeeper. Owner: "Audit and trim Claude's rules files". _One-off: a one-time audit; the trimmed rules it leaves are what last._
- **A71 · Judge every diagram kind and fix the weakest** (Dec 21, from your Duet chat.) Every kind drawn at phone width and tapped through, light and dark; the five weakest fixed in one PR, waiting on you; what is left is listed in that thread. Owner: "Judge and fix every diagram kind".
- **A72 · Check a BIOL 365 lecture file against its slides** (Dec 21, from your Duet chat.) Reported; PR 108 passed the gate and is merging. Owner: "Check a BIOL 365 file against slides". _One-off: one file of one course; what it teaches about checking files against slides goes into the checks._
- **A73 · Test the teaching-figures skill on 3 figures** (Dec 21, from your Duet chat.) Running. Owner: "Test the figure skill on 3 figures". _One-off: a test run; the skill it tests is what lasts._
- **A75 · Job C: the generator prompt against the app's shell, and whether making lectures moves to Opus 5.6** (Dec 21, from your Duet chat.) Findings done (/mnt/project-files/audits/2026-12-21-prompt-handoff/findings.md); PR 115 open, waiting on the gate, checks and your confirmation in Duet. Yours to decide: whether one lecture may be made on both Opus 5.5 and 5.6 to compare (after the spend check). Recommended meanwhile: lectures stay on Opus 5.5. Owner: "Decide what the course prompt should hand off". _One-off: a one-time comparison and model choice._
- **A1 · Figures as a framework: the whole rethink** (You called figures "~10% of what I want" (Dec 7); top priority since Dec 4.) Live so far: moving figures (PR 75), the Figures step (76, 77), pushes, cuts and loops (70, 87 to 89), tables in order (90). Next, planned: energy profiles, sort into bins, choose the next step, and organic chemistry polish before January. Open under this ask (found by the student critic on PR 104): a figure can't yet show a value changing along a place, so the countercurrent gradient the slide stresses is missing. Owner: "Make figures teach hard concepts well".
- **A2 · Figure labels on top of each other** (Dec 6, again Dec 14 ("never double checked").) PR 70 rebuilt how labels are placed (Dec 17); PRs 80 and 84 fixed the overlaps found by running the check on all 44 lecture files (Dec 20), and hand-drawn figures can no longer shrink to unreadable text. The check now runs on every lecture whenever figure layout changes, and steps through every moving figure (PR 104). Still open, under the same rule (CLAUDE.md "No labels on top of each other"): things passing over place names while they move. PR 104 cut it from 127 to 22 overlapping moments on Ion & Water and from 91 to 10 on Digestion (0 at rest), not yet none; lines drawn through names are being judged in the thread "Judge and fix every diagram kind". Owner: "Make figures teach hard concepts well".
- **A4 · docs/ASKS.md kept up to date with everything you say** (Dec 20: one standing page that keeps running with everything you say.) Brought up to date on Dec 20 from every message since Dec 17. From now on each new ask goes on this page and in docs/ASKS.md the day you make it. Owner: "Track every Arborous ask to an owner".
- **A10 · A fresh grading of the whole app** (Nov 3 and Nov 17.) Running on Fable 5.2, your pick, narrowed to the design and code audit. Paused at 21:10 UTC until its brief and rubric pass a freshness check; the screens are being re-shot on today's main. Owner: "Grade the whole app again". _One-off: one grading run; what it finds carries forward, the run does not._
- **A27 · Prompt follow-ups, now that PR 62 is live** (Your rants (Dec 7 to 15).) Each needs one real lecture made with the new prompt: hard questions built hard, wrong options that are real misconceptions, what is kept vs skipped, flashcards with facts found nowhere else, explanations that point to the neighbouring idea, repeated or dead rules, generation time (+75%), and why the AI swaps in stand-in terms. Owner: "Map and rework how the course prompt works".
- **A29 · "The questions are still unclear"** (Dec 15.) Started Dec 20 after your yes, judged on lectures made with the new prompt. Owner: "Map and rework how the course prompt works". _Lasting or one-off? "The questions are still unclear" (Dec 15) was said about the files made for finals; unsure whether it is a rule for every lecture or about those files._
- **A30 · The rest of the lecture accuracy plan** (Nov 27: "users can trust that the course … is very accurate".) Phase 1 is live; the quote check was dropped (PR 85: slides are pictures, 9 of 299 quotes found). Started Dec 20 after your yes, in its own thread: a new plan that works on picture slides, judged on your biology lectures. Owner: "Track every Arborous ask to an owner".
- **A31 · Readiness per class, the tree plate, quiet milestones** (docs/proposals/account.md.) Started Dec 20 after your yes; folded into the home page work so it lands with your A to D pick. Owner: "Rework home page and study plan".
- **A33 · A skill for students that makes their lectures, added to their own Claude** (Dec 15, and again on the Dec 20 call.) One ask: the make-and-fix-a-lecture skill from PR 62, turned into a skill a student adds to their own Claude. A research report from the Dec 20 call is in /mnt/project-files/research/arborous-skill-2026-12-20.md. Comes after the prompt rebuild, since it wraps the new prompt. Owner: "Map and rework how the course prompt works".

### No owner yet



## Waiting on the owner (do not start)

- **A11 · Open Arborous signed in once** (The sync fixes (PRs 55, 72).) Your account has not reached the server since Dec 17, so the new per-lecture sync is unconfirmed on your data. Owner: "Fix study-time bugs after finals". _One-off: a one-time check that sync works on your account._
- **A12 · Does the Respiration tree still freeze your PC?** ("genuinely lagging and bricking my shit" (Dec 14).) PR 71: the tree grows in as one reveal; the freeze went from 1.5 s to 0.3 s. You said on Dec 20 this one is yours to check. Owner: "Fix study-time bugs after finals".
- **A13 · Import the fixed Respiration file, after your Help backup** (Dec 16: a caption gave an answer away; "one way" instead of "unidirectional".) Both fixed in the file. You said on Dec 20 this is yours to do once your backup is made. Owner: "Ship finished app updates". _One-off: BIOL 365 is over: only if you reopen it._
- **A14 · Do the moving figures and the five Figures-step figures feel right?** (Dec 18.) Built and live; only you can judge the feel. Owner: "Make figures teach hard concepts well". _One-off: one look at figures already built._
- **A15 · Paste the project instructions draft** (Dec 17.) Draft at /mnt/project-files/workflow/project-instructions-draft.md, with the rule that Duet tests and picks content and never writes code. Owner: "Improve how we work with you". _One-off: paste once._
- **A16 · Seven product questions from the grading report** (Nov 17.) Nine technical ones answered on Dec 20 (question 5, a reminder for the second look, was already built); seven need you, in /mnt/project-files/work-with-you-2026-12-20/grading-questions.md. Owner: "Improve how we work with you". _One-off: answer once; the answers become the rules._
- **A17 · The 23 goals drafted in EXPECTATIONS.md** (Grading report question 1.) Three that clashed with what you said were reworded (PR 79). The rest need a "goals fine" or which are wrong. Owner: "Improve how we work with you". _One-off: approve once; the goals then stand._
- **A19 · Move the app to Cloudflare (PR 32)** (Duet's, Dec 14.) Off until set up; held on your 3 questions, the address among them. Owner: none yet. _One-off: one move._
- **A20 · Flashcards as a deck: Got it leaves, Hard and Missed go to the back** (Dec 6.) Try page sent; waits for your OK. Owner: none yet.
- **A21 · A daily reminder arriving on a real phone** (Nov 25 to 30.) White flashes checked on Dec 20 (none in about 230 frames); the first run passed 5 of 7 steps. Only a reminder on your own phone is left. Owner: none yet. _One-off: one check on a real phone._
- **A23 · Brain map rework** (Your Duet list, Dec 17.) No earlier record of it; needs your words on what you meant. Owner: none yet. _Lasting or one-off? Only "Brain map rework" on your Duet list (Dec 17), no earlier words: lasting if it means a redesign, one-off if a fix._
- **A24 · The AI-workflow tip screenshots** (Dec 14.) Waiting on you to send them. Owner: none yet. _One-off: one look._
- **A26 · Delete my account and everything in it; export everything** (docs/proposals/account.md.) Not built. It deletes data on the server, so it waits for your go. Owner: none yet.
- **A28 · The grading report's seven reworks: what is left** (Nov 17.) Done or partly done: 1 (each exam says what your time reaches, PR 81), 3 (home page D), 5, 6 (mostly) and 7. Waiting on your Learn answer (P2 in grading-questions.md): 2, how Learn opens a part and where typed terms go, and 4, one engine for every sitting, which you chose to build with the adaptive Learn ("wait for Learn"). Details: /mnt/project-files/work-with-you-2026-12-20/grading-questions.md. Owner: "Rebuild the order questions are taught in".
- **A32 · Your own photo of a figure, drawn into the lecture** (docs/proposals/diagrams.md phase 3.) Question with you in Duet (three options; recommended A: fold it into the slides-in-the-lecture build). Owner: "Make figures teach hard concepts well".
- Anything that needs a real study log (2026-10-15: "put anything that
  requires my real study logs on the back burner"): calibrating the
  simulator, the three-cards-per-term limit, weighting by importance.

### Parked or dropped by the owner

- **A18 · Cram mode** (Roadmap question 4 (Dec 15).) Dropped Dec 20 by your test, "clearly has its own niche": it had none the other ways to study lack. Owner: none yet. _One-off: dropped on Dec 20._
- **A22 · Parked: problem-solving classes (three picks)** (Nov 29.) The ranked build list was shaped by STAT 255, which you are not using. Reopens when you take a calculation-heavy class. Owner: none yet.
- **A25 · Parked by you: friends and groups, Brightspace on a schedule, a branch per class, free AI helpers on Cloudflare, regenerating the nutrition lectures** (Oct to Dec.) Stays parked until you say. Owner: none yet. _Lasting or one-off? A mix: friends and groups or a branch per class would last; "regenerating the nutrition lectures" is one course._
- **A34 · Scantron layout as a practice-test tick** (Nov 25, an idea for later.) Parked Dec 20 on your tap: the practice test already flips by question number, marks questions to come back to, checks before hand-in, times you and marks at the end. Reopens if one of your classes' exams uses a separate answer sheet. Owner: none yet.

## Done

- **Checked on 2026-12-20, after the owner's yes via Duet**:
  - **The prompt rework (PR 62)** (Dec 14 and Dec 17.) Merged on his yes: lectures planned in the file and checked against the plan, a key ideas deck, explanations with a recap, a make-and-fix-a-lecture skill. For lectures made from now.
  - **Grade every card, not a sample** (Dec 11, from the checklist PR 31.) The rubric's judged part reads every gradable item and reports the count (docs/rubric.md, generate-lecture skill). The Stop hook is skipped: hooks do not run in his cloud sessions.
- **Checked live on 2026-12-20, sweep of every plan in the repo** (merged Dec 18 to 20, each against `main`):
  - **Teach in the order of the lecture's ideas, the same order in every mode** (Dec 7 and Dec 14 ("fucking out of order"); Dec 17 call.) PR 69, design B (your pick): the file carries an idea plan; Learn, Practice in order and the quiz follow it. Lectures without a plan work as before.
  - **A miss brings back the ideas it builds on** (Dec 14: the web of what needs what.) PR 86, in the quiz and Today.
  - **Today by idea; the quiz carries on after a reload; "only" per kind** (Dec 14 and the quiz rebuild leftovers.) PR 78.
  - **Flow charts: how a lecture is made, and how Learn, Today, the quiz and sync pick and save** (Dec 14 and Dec 17.) https://claude.ai/artifact/EStoobTKYpXosz9uVHpcda and https://claude.ai/artifact/Kgiv1zFTXwivPj7b3QW6iB
  - **The tree grows in as one reveal** (Dec 14 freeze.) PR 71 (freeze 1.5 s to 0.3 s); your check is under Waiting on you.
  - **The glossary on every lecture, Arrange on phones, upload several files** (Dec 6, Dec 11, Dec 15.) PR 64.
  - **The word you tap keeps its colour on a phone** (Dec 17.) PR 66.
  - **The Figures step: draws a lecture's 3 to 6 key figures after it is made** (Dec 14: figures as an add-on.) PRs 76 and 77 (More, Add material, Figures).
  - **Moving figures, pushes and cuts, smoother graphs, arrows round names** (Dec 7 and Dec 14.) PRs 70, 75, 87 to 89.
  - **How we build the app with Claude and Duet** (Dec 14.) Plan doc https://claude.ai/artifact/3961zZAsQqT1mrSVRu2Vmj. You decided Duet tests and picks content, never writes code. Duet's "how the app really works" sheet done Dec 20.
  - **Asks you send through Duet reach the threads** (Dec 17.) Your Allow card now carries your own words to the project.
  - **The code tidy** (Grading rework 7.) PR 68.
  - **The prompt no longer promises a quote check** (Found Dec 20.) PR 85.
  - **A lecture check for questions asked before their term is taught** (Dec 14: the owner's Respiration example.) PR 91: the lecture check and `scripts/audit-course.mjs` flag a question that names a term defined only in a later section; 25 of 7,662 items on 64 real files. Checked live on a phone.
- **Merged 2026-12-21** (PR 109; a lecture check, nothing on screen to look at):
  - **A74 · The PSYC Test 1 hard multiple-choice rules reach generated lectures** (Dec 21, from your Duet chat.) The check found where they were ignored; a lecture whose hard questions ignore them now fails the file check.
- **Checked live on 2026-12-21** (PR 104, on the live site: Ion & Water 40 screens, Digestion 22, 0 problems):
  - **A6 · How figures get made: the two-replies design** (Dec 20: you pressed "Test it, then build".) A lecture's key figures come as a second reply in the same chat: New lecture stays open for it, Study now skips it, the Figures tab is gone, and Finish this lecture offers it later.
  - **A3 · Keep the figure notes "Add explanations" asks for** (Roadmap question 3.) PR 79 kept them; overtaken by the two-replies design, where Add explanations asks for no figures and every figure comes from the lecture's reply or its key figures.
- **Checked live on 2026-12-20** (PR merged the same day):
  - **A68 · Keep the repo's living docs current, and check them before any expensive run** (Dec 20 call: "it's ridiculous that that wasn't even checked for".) PR 101: `scripts/freshness.mjs` dates each living document against later changes to what it describes; CLAUDE.md "The keeper" (every PR updates its documents, a weekly sweep, no Fable or multi-run job on stale documents); simulator re-baselined, README, HANDOFF, RIPPLES and the simulate skill brought current. The simulator's drift is named: the tell-apart card (PR 93) takes study time from new cards (sim/FINDINGS.md), passed to the thread that built it. Checked on `main`: every living document reads current.
  - **A full answer log (every answer kept, not just a summary)** (Grading report rework 5, Nov 17.) Dec 17 (PR 67): every answer is logged on the device. Dec 20: sync carries it (a row of answers per lecture) and so does a backup file; a restore adds its answers, never removes any. Checked in the app: three answers backed up on one device were all in the log of a second after restoring, and restoring again doubled none.
  - **Figure-question message that still says "never scored"** (roadmap small fixes, Dec 15.) Dec 20: the lecture check now says a figure nothing asks about yet "is only read" until something does; the same stale line in the generator prompt and code notes fixed (docs/prompt-changelog.md).
  - **Leaves growing on each right answer** (Dec 6: "would make the app feel more alive".) Dec 20: a branch fills a leaf at a time instead of a clump at a time. On Respiration's biggest section, answers 3 to 7 each grow 5 to 7 leaves; before, every other answer grew none and the next grew a dozen.
- **Checked live on 2026-12-17** (from the asks tracker; each against `main`):
  - **Figure labels that overlap: fix the drawing engine** (Dec 6, again Dec 14 ("never double checked").) PR 70, live Dec 17: lines keep to the gaps between rows, names never break mid-word, long units are never cut; every figure of Respiration and Circulatory passes the app check, light and dark.
  - **The six figure pull requests (30, 33 to 37)** ("especially if u fixed them" (Dec 14).) Folded into PR 70 with fixes, live Dec 17; the fill-in-table questions left out under your Dec 12 rule.
  - **One saved row per lecture, so sync never grows too big again** (Dec 14: "Sync failed: canceling statement due to statement timeout".) PR 72 (merged Dec 17, your pick on the card): each lecture is its own row in a new table, and a sync sends and fetches only the lectures that changed. The old single row is read once to move it over and never written again; a copy of it is kept in the database.
  - **The tree freezes your PC on a big lecture** ("genuinely lagging and bricking my shit", Dec 14, Respiration.) PR 71 (merged Dec 17): the tree now grows in as one widening circle instead of thousands of separately drawn branches; the worst freeze on a slowed PC went from about 1.5 s to 0.3 s. Tell us if it still catches on your PC.
  - **The quiz repeats what you got right and bunches cards from one slide** (After finals.) PR 61 (merged Dec 17): a question shared by a lecture and its review file is now one card; no new question from a slide asked in the last 6.
  - **Learn jumps back to an earlier card** (After finals.) PR 61: Learn carries on from the next card, and other modes no longer replace Learn's place.
  - **Buttons lag after a tap** (After finals.) PR 61: each lecture saved on its own. Frozen time over 30 answers went from 7.4 s to 0.5 s on a slowed phone-sized page.
  - **Prove work in the real app before saying "done"** (Your after-finals ask: stop claiming things work without opening the app.) PRs 59 and 60: a script walks every study mode at phone size, light and dark, and every figure. Now the gate before anyone says done.
  - **Your repeated corrections written into the project rules, with your reasons** (Dec 15 retro: rules kept without the why get misapplied.) PR 59: in CLAUDE.md, plus docs/LESSONS.md that every session reads at start. Project instructions drafted for you to paste.
  - **Sync stops timing out** (Dec 14.) PR 55, live Dec 16. Confirming on your next sync (see Waiting on you).
  - **"% studied" on the library, class and lecture pages** (Dec 14.) PRs 46 and 52.
  - **No blue box cut off around the answer field** (Dec 14 (same as Dec 6's clipped box). It was ours.) PR 46.
  - **The lecture check stops flagging integrated questions** ("I specifically have asked for integrated concept questions" (Dec 14).) PR 47: 1 flag on your 8 finals lectures instead of 26.
  - **Use the slides' own terms; cite slide numbers, not PDF pages** (Dec 14 ("one way", "S curve", "left graph" on stacked slides).) PR 58, for lectures made from now. The file check flags both.
  - **Figure questions no longer give the answer away** (Dec 14: "that massive chunk of irrelevant text under the graphs".) PRs 57 and 58: a figure's title, notes and values wait for your answer.
  - **Hard after a miss comes back sooner than Got it** (Your scheduling note.) PR 57.
  - **A log of how each file was made** ("special vairables like being rushed" (Dec 14).) /mnt/project-files/generation-log.md; the file check adds to it.
  - **Docs match the app, plus the finals lessons; a file check before you see a file** (Dec 15.) PR 56: docs, the course-file-check skill and the repeat-flaw script.
  - **The adaptive quiz on any lecture, studied or not, one question at a time** (Dec 11 and Dec 14.) PRs 40 to 42 and 48 to 50.
  - **Better questions in new lectures: test-style forms, wrong-answer notes that teach, one title format** (Dec 11 to 13 (PSYC flaws).) PR 38. Whether files actually follow it is in the prompt thread.
  - **Interactive figures inside Learn; figures asked about in every mode; only the most illustrative drawn** (Nov 29 to Dec 7.) PRs 23, 28 and 39.
  - **Clearer graphs over time; arrow drawings without overlaps; studies drawn** (Dec 6-7.) PRs 25 and 27.
  - **The ink-and-margin look, one way forward on each screen, Enter to check** (Dec 6 ironing.) PRs 24 and 29.
  - **UI/UX craft rules for every session** (Dec 6.) PR 26 (interface-craft skill).
  - **Arrange the library; fold each class's lectures** (Nov 16, Nov 29.) PRs 18 and 19.
  - **App icon on paper; the iPhone crash on class pages** (Nov 25 and 30.) PRs 21 and 22.
  - **November design work: phone and computer layouts, Today suggestions, Settings, swipes, notifications, the first run, Testing 1 to 11** (Nov 22 to 27.) Part 4 (PR 9) and the testing rounds, all marked built in FEEDBACK.md.
  - **October and early November: narration, explanations as the "Why", shuffled options, I don't know, Learn's Read, Recall, Apply order** (Oct 20 to Nov 6.) On main since then.

- **Enter checks, Enter again moves on** (2026-12-07: "when u type a definition in, pressing enter makes it check the answer, and then pressing enter again takes you to the next question rather than having to press right arrow"). Every question type; replaces 2026-11-20's "Enter only checks" with a 350ms and key-repeat guard. Live 2026-12-07.

- **Back goes where you came from** (2026-11-29). PR #17, live 2026-11-29.

- **A first run without repeats, and a tree that keeps up** (2026-11-27:
  "dont they seem to be kinda showing the same thing? … the order of the
  onboarding should be reevaluated and also the contents of it, not only for
  the redundant stuff but also if its maybe missing anything important"; and
  three faults: lag after a tap grows leaves, a leafy branch skipped when
  sweeping, leaves that vanish and reappear before falling). Also: "to click
  a branch for it to start growing leaves, you have to click the number …
  is this intentional?" Broken down in `docs/FEEDBACK.md`; plan in
  `docs/proposals/first-run-flow.md`. Live 2026-11-28 (PR #9, part 4).

- **A phone round for Today, Learn, the lecture page, Practice and
  Progress** (2026-11-27: "i wanna go ahead with all your suggestions btw",
  on the fresh-eyes review's findings; plan in
  `docs/proposals/phone-round.md`). Before part 4's final check.
  Built on the work branch 2026-11-27; the owner kept the rows under
  Start and chose the compact Progress page. Live 2026-11-28 (PR #9, part 4).

- **The app's own words explained where they are met** (2026-11-24: "when
  I read "14 fading" it's unclear what is fading and what fading means. If
  we are gonna use new terms unique to the app, they need to be explained
  in the on-boarding or something … fading could be outlined in the
  onboarding when it shows the tree pop up and how it works and it shows
  the user what happens when they don't study and topics fade and the
  leaves fall … "cards" seems maybe specifically referring to flash cards
  so maybe items is better but like what items, the graded ones only?
  These things need to be somehow made clear and intuitive to the user by
  being elegantly integrated into the flow of the app"). With the first
  run: a list of the app's own terms, each taught where it is first met.
  2026-11-25 (P4-1): listed and decided in docs/proposals/terms.md, built
  on the branch; Live 2026-11-28 (PR #9, part 4).
- **The daily time asked in the first run** (2026-11-24, on where "Set one
  daily time" belongs: "this is something that would be good to ask in the
  onboarding"). Built on the branch 2026-11-25 (P4-1); Live 2026-11-28 (PR #9, part 4).
- **Versions follow a rule** (2026-11-24: "make it so the versions follow
  an actual rule rather than being a random string every time"; then "Why
  not make it a version number rule"). Live 2026-11-24: MAJOR.MINOR.PATCH,
  MINOR counting What's new changes, PATCH the fixes since.

- **"I missed this lecture" on New lecture** (2026-11-24, a rough idea:
  "I would consider even adding a tick box asking if the student missed
  the lecture in the prompt part and is lacking context or notes at all or
  something. this is a very rough idea with a lot of things to work out but
  that comes after first determining" what the AI would do differently).
  Answered in chat: today the prompt already writes for a student who
  missed it, so a note in the box changes little; a tick box would earn
  its place only with behaviour of its own (see the reply of 2026-11-24). 2026-11-24, the owner: only the fuller narration
  ("2"), as an opt-in tick worded by what it does ("provide more
  explanation and context"), not a default. Live: "Explain more than my
  slides do".
- **Prompt: example questions set the types, explanations explain, the
  type guide is guidance** (2026-11-22: "just make it a small rule that is
  something like if the user provides example questions, make question
  types that match the provided example question's type/style"; "make it
  so the answers to why the correct answer was correct doesnt just restate
  the question/correct answer and that it actually explains why"; "make
  sure the guide isnt too concrete … if the ai wants to use a question type
  in a way thats different to the guide that it can if it thinks its
  valuable"; "make sure you changed all the prompts accordingly and not
  just the main generating prompt"). Live 2026-11-23 (7c9d283), in the generator prompt and the Fix, even-out, new-lecture and teacher-notes texts.
- **A protocol for ripples** (2026-11-22, on the prompt describing an order
  Learn no longer used: "we need a protocol that deals with shit like
  this. any time some part of the app is changes, all the other parts of
  the app that relate to it need to be checked to see how they need to be
  changed accordingly"). Live 2026-11-22: docs/RIPPLES.md and the CLAUDE.md line.
- **The prompt tells the AI how the app works and what each thing is for**
  (2026-11-20: "gives the ai more context about how the app works and how
  all the info it's giving will be used and what it's for"). Same as the
  2026-11-17 ask above. Live 2026-11-22 (2e35940): "How the student meets what you write" in the prompt.
- **The prompt tells the AI how the app uses what it makes** (2026-11-17:
  "wouldnt it be good to make it so in the prompt it briefly explains how
  each of the question types are done in the app? maybe more info than
  that would be good too on other parts of the app … letting it know a
  little about what its making could help it make better things. im sure
  the prompt does it to some extent but would be good to look into"). Live 2026-11-22 (2e35940): "How the student meets what you write" in the prompt.
- **The prompt lean and the question types used well** (2026-11-22: "go
  to 5 options, it can be a max limit tho, I think that forcing too many
  things on the ai generating the file can force it to do suboptimal
  things. we need to emphasize the various types of questions it can and
  should make and to figure out what would be the best ways to test
  certain things … without pressuring it too hard … while not being so lax
  that it ignores most the question options and uses the same types of
  questions to test everything. … make sure the prompt is efficient, and
  that there isnt anything that is useless in there … too vague …
  contradicting details … unnecessary and go too much into detail …
  overly specific … uses specific examples from things that I gave when
  talking to the ai and planning"). With it: up to five options, both All
  and None of the other options only in a five-option question. In
  docs/proposals/prompt-rewrite.md. Live 2026-11-22 (2e35940): a prune pass, a guide to types, five options at most. Not yet tested on a generation (the owner: hold off).
- **Use what generating the PSYC midterm 2 lectures taught** (2026-11-20:
  "use the stuff learned from generating psyc midterm 2 files"). The
  chat's audit came 2026-11-22 (kept outside the repo: it names the
  course). Triaged in chat; its prompt changes go with the "prompt tells
  the AI how the app works" plan; its app fixes are listed there too. Live 2026-11-22 (2e35940): the prompt round in docs/proposals/prompt-rewrite.md.
- **The AI hands back a file, never pasted text** (2026-11-16: "another
  change that is long overdue is making it so the output is only a file
  instead of telling it to output the code as text. thus the area to copy
  paste straight code as text in the add lecture part should be removed
  too. dont do it rn just add to list"). The prompts ask for a
  downloadable .study.json file; New lecture and the Add dialogs keep only
  "upload a file". Not started: the owner is generating lectures now. Live 2026-11-22 (2e35940): the prompts ask for a file; the paste boxes are gone.
- **Wrong slides and wrong notes handled, not obeyed blindly** (2026-11-22,
  on "always obey notes you wrote to Arborous": "there are times when the
  slides have been wrong … which usually I will mark in my notes in a
  certain way … or times when my annotated note are factually wrong
  because I misheard the teacher … these are issues that should be
  addressed and actually were when I was studying for my biol midterm 2
  when the arborous files generated would be accompanied by a bunch of
  notes of like what my notes got wrong in the report"). For the prompt
  plan: a note marking the slide wrong wins; a note contradicting the slide
  or the field without such a mark is not used silently, and is reported to
  the student with the file. Live 2026-11-22 (2e35940): the prompt rule and notes_for_student, shown on import.
- **"None of the other options" and "All of the other options"** (2026-11-22,
  the owner's decision, with three PSYC files and a teacher's test as
  examples, kept outside the repo): allowed in every class. "None": right
  about half the time, every listed option right but for one detail; the
  other half one listed option is fully right. "All of the other options":
  each option one part or property of a concept, the question also asked
  in the negative, the answer All, None or one option. Still banned:
  options pointing at two others ("Both X and Y", "A and C only"). Needs
  the prompt, the lecture check (it flags all/none of the above) and the
  option shuffle (lib/sessions/optionOrder) changed. For the prompt plan. Live 2026-11-22 (2e35940): prompt, lecture check, shuffle.
- **Lectures numbered within their class** (2026-11-22: "rn the lectures on
  the main page are in a running count but they should be numbered based
  on each class, so each class starts from 1"). Live 2026-11-22 (2e35940).
- **The order in a step, with the write-the-answer cards on an unfixed
  lecture** (2026-10-26: "they now show up as flash cards but after the
  multiple choice questions … there is now another multiple choice after it
  so now I'm confused on what's happening with this order"). Nothing in the
  app turns a written question into a flashcard; an old copy shows written
  questions as plain flashcards. The multiple choice after it was a missed
  question coming back ("Again, from earlier"); it now comes back before
  the step's question to write, so writing stays last (store/session
  requeue). Live; waits on the owner's look. Closed 2026-11-22 (the owner: "sure").
- **"I don't know" on a name-the-term card with Read first** (2026-10-26:
  "I'm doing a name the term question and don't see a don't know option.
  Is it because I am on the not skip the reading mode?"). It is there in
  both modes on the live site (screenshot at phone width); the same old
  copy. Waits on the same check. Closed 2026-11-22 (the owner: "sure").
- **Answers in a new place from the very first showing** (2026-10-26: "I'm
  doing multiple choice problems for the first time and they all had the
  answer A. Make sure the answers are shuffled whenever the question is
  shown even the first time"). The live app shuffles at every showing,
  the first included (checked on the live site 2026-10-26: right answers at
  B D C D B B B A A C B A A in one sitting). The owner's phone was running
  an old copy: an iPhone home-screen app keeps the page it loaded. Fixed
  (lib/data/appUpdate): the app looks for a new version whenever it comes back
  into view and reloads where that loses nothing; Help shows the version.
  Live; waits on the owner checking Help's version after reopening. Closed 2026-11-22 (the owner: "sure").
- **Less AI explainer text in the app** (2026-11-22: "I really want this
  app to not look like vibe coded slop so reducing the signature ai
  explainer text would be great if possible"). First pass 2026-11-22: about 45 lines cut or
  shortened across the screens (Help, the first run and the tree dialog
  left for the design and onboarding work).
- **Skip the reading reworked** (2026-11-22: "whenever i pressed ive read
  it hear/teach me here instead, i never noticed a difference … the skip
  the reading/read first however I would notice a difference but I dont
  think it should apply to every lecture … it should be asked every time
  at the start or something. plus when you do click skip the reading the
  explanations still show up before questions. I dont think this should
  happen. I do however think it should show when you get a question
  wrong/when you arent sure"). Live 2026-11-22 (da8b2ad): one choice on every
  section's first card, Read it here first or Questions first.
- **Course codes always "BIOL 365", never "BIOL365"** (2026-11-22). Live 2026-11-22 (a3700de).
- **Enter only checks the answer** (2026-11-20: "make enter only be check
  answer on items that have answers checked that way you don't
  accidentally go next"). Live 2026-11-20 (8844c86).
- **Not sure after answering** (2026-11-20: "make it so you can hit I
  wasn't sure also after question is answered"). Live 2026-11-20 (8844c86).
- **Back on the pause between sections** (2026-11-20: "in between section
  pages that there is an option to go back beside next section and stop
  here"). Live 2026-11-20 (8844c86).
- **The glossary closed while a question is asked** (2026-11-17, on the
  term being asked showing in the glossary: "the specific term should be
  hidden and maybe somehow intuitively let the user know that its hidden
  so they dont feel crazy … maybe the whole glossary gets greyed out
  during questions of all types and is only available to open when ur in
  non question phases. just spit balling here"). Live 2026-11-20 (d5e26a5).
- **Going back in Learn shows the answer given** (2026-11-17: "if u go back
  to a previous question in the learn mode for example, your submitted
  answer isnt there and the question looks reset although I think the
  first answer was recorded, it can just be annoying"). Live 2026-11-20 (d5e26a5).
- **Not on exam takes a missed card out of the step's review** (2026-11-17:
  "when i hit not on exam on a question i got wrong, it shows up again in
  the review what you got wrong section of that learning block"). Live 2026-11-20 (d5e26a5).
- **Hard questions that are hard** (2026-11-17, on a question marked hard:
  "in no universe is this a hard question. ive been noticing hard
  questions usually arent hard"; and on another, a spinal cord cut
  traced through two pathways' crossing points: "this is an example of an
  actually good hard question"). Live 2026-11-20 (d5e26a5).
- **Select all that apply: a negative framing, and one true allowed**
  (2026-11-17: "idk if … any of the select all that apply questions have
  ever asked like a negative framing of like which of these dont apply …
  I am enjoying how the multi selects so far dont always have the same
  amount of correct answers, id even say to allow multi select questions
  with 1 correct answer … there were multi selects that were rutheless
  with only one correct answer which really prays on the assumption that
  because its multi select that more than 1 has to be right"). Not "all
  of the above" options in multiple choice: "I think those are kinda
  round about ways to get multi select questions". Live 2026-11-20 (d5e26a5).

- 2026-11-16 The glossary beside a sitting, on a computer (2026-11-16: "i
  dont wanna have to exit the mode"), live: Glossary in the sitting's side
  column, search and every term with its meaning; shortcuts ignore typing
  in it. (SessionGlossary)
- 2026-11-16 Lectures in the same order on the library and the class page
  (2026-11-16: "when i put midterm 2 in the title it moved to the top with
  the other one on the course page"), live: the class page sorted by full
  title, so a title beginning "BIOL 365:" jumped to the top; it now keeps
  the order lectures were added, as the library does (classExams
  lecturesOf), also in class Practice and the exam dialog.
- 2026-11-16 The prompt never drops an idea to vary a select-all's count
  (a generated lecture swapped out its only card on STOPs to vary how
  many statements were true; the owner left the call to me: "i actually
  have no clue the best way to go about ur question"), live:
  generator.md, the `multi` rules.
- 2026-11-16 The prompt fixes an overlap by rewording, never by dropping a
  card (2026-11-16: a generated lecture said "I took out cards whose
  answer was given away by another card's definition or explanation";
  the owner: "if this wasnt implemented properly i can see it removing
  questions that are otherwise good for dumb reasons … add the line"),
  live: generator.md section 4, rule 2.
- 2026-11-16 New lecture: the explainer line gone, two kinds renamed
  (2026-11-16: "that little explainer text \"Untick what you don't want.
  Fewer kinds is a shorter reply.\" i think is unnecessary and is one of the
  classic vibe coded tells … some of the question types that are not as
  common are a little unclear so maybe they need better names"), live:
  "Step-by-step examples" and, after the owner's second look,
  "Problem sets" (2026-11-16: "lets do problem sets"). Answered in chat: a
  problem is any method to carry out (calculation, code, a reaction to
  predict, a proof), organic chemistry included; a lecture with none gets
  none.
- 2026-11-11 Your own page with the heatmap (2026-11-10 heatmap ask;
  2026-11-11: an account page "organized by class", "probably the users
  name … if not then just account", leaves "fuck it do the leaves",
  friends later), live: #/account, linked from the foot of every page by
  the student's name or Account; days of study as leaves, the figures,
  time by class; Sync and Back up. A removed lecture keeps its days, class
  code and title (2026-11-11: "only make the sacrifice if we need that
  extra storage"), synced.
- 2026-11-11 Questions and decisions at the bottom of every reply
  (2026-11-11: "if there is a little question hidden in there or some
  liberty you took/decision you decided to make on your own, please make it
  so they are outlined at the bottom … this is something I want for all
  sessions"). In CLAUDE.md, so every session on this repo does it. A cloud
  session cannot write the owner's account-wide memory; for other
  projects the same line goes in the PC's ~/.claude/CLAUDE.md.
  Added 2026-11-11: a question the owner's reply leaves unanswered is
  asked again at the bottom of the next reply ("sometimes ill be partway
  through reading a message when ill read something i need to reply to …
  if I dont address something that I need to address then make sure to
  bring it up again").
- 2026-11-11 The phone sideways is no longer cut off; an iPad on its side
  gets the desktop view (2026-11-10: "make it so the app cant rotate on the
  phone"; then "adding a message overtop doesnt help because its already
  obvious … when it does the view is very cut off"). iOS gives a web page
  no rotation lock, so a phone on its side now gets the wide layouts: the
  lecture page in two columns, a sitting with the side column and its
  section picker there, no running head over a sitting; the card is on the
  first screen at 750x340 and 844x390. The iPad already had the desktop
  layout from 1024px. Real iPhone and iPad not yet tried by the owner.
- 2026-11-10 A lecture opens at the top, the tree first (2026-11-10: "make
  it so when u open a lecture u start at the top so u see the tree right
  away"), live: a page opened from a link starts at its top and Back
  returns to where you were (RootLayout ScrollRestoration). Checked on the
  build: a library scrolled 1024px down opened a lecture at 0 with the
  tree on screen; Back came back to 1024.
- 2026-11-10 Share the app with a QR code in Help (2026-11-10), live:
  Share Arborous under the welcome replay, the code dark on light paper
  in both themes, the address, Copy link and the share sheet. Decoded
  from screenshots in both themes to the right address. (ShareApp)
- 2026-11-10 What's new in Help (2026-11-10: "really concise and only
  really things that the user would care about"), live: the last section
  of Help and a link beside the version; the lines in lib/data/whatsNew.ts,
  added with each change a student would notice (CLAUDE.md).
- 2026-11-10 The tree: numbers on a touch, and look C, live (2026-11-06:
  "can we make it version 1 by default but if u do something the numbers
  pop up cleanly … when u press ur finger on a branch or swipe across them
  … and then they pop up and move with the branches"; "how its generated,
  how it moves and is interacted with and presents info, and how it looks
  (ai slop svg vs clean app defining feature)"). Planned in
  docs/proposals/tree.md. A tap, a held press or a sideways swipe on the
  lecture page's tree raises a number on every branch, each riding its
  branch; the branch under the finger is named under the tree with Open,
  and the rest set back in a flat paler ink with the touched branch drawn
  in front (the owner saw the pale leaves covering it: "it almost looks
  like the leaves stay on top of the branches"). A rest before a slow
  scroll lets the page scroll; a sweep is never a tap. Look C, chosen from
  stills ("yes, c", 2026-11-07): fewer, larger leaves each with a vein,
  limbs at uneven angles with the low ones reaching out, one hand-drawn
  ground line with the litter in a band along it. Not yet tried on a real
  iPhone.
- 2026-11-05 Multi-select questions ("Select all that apply"), live.
  Planned in docs/proposals/multi-select.md: a new item kind `multi`, marked
  all or nothing, each statement shown with why it is true or false and how
  many were judged right; the number true never given. In every mode, the
  practice test, Practice's Multiple choice, Learn's Apply; its own tick
  when making a lecture; the generator writes them where an idea has
  several things true of it, false statements built from the wrong-option
  kinds; the lecture check flags a broken key, all true, and the same
  count every time.
  - **Multi-select questions** (2026-11-04: "i had an idea i really want
    implemented but dont work on it rn since im low on usage but just mark
    it how u usually do. multi select questions"). Not started, on the
    owner's word. When it is: plan first (CLAUDE.md method). Questions to
    settle then: how one is marked (all right only, or part credit), how
    the memory model scores it, the generator's rules for writing them (what
    a "select all that apply" tests that one answer cannot), and every place
    a question is asked (Learn, Today, Practice, the practice test, Why, Not
    sure).

- 2026-11-04 The right model for each job (2026-11-04: "when it was
  generating the course to test with it used sonnet 5.5. and i think
  another one of the agents was using opus 5 instead of 5.5. how do i make
  sure it uses the right models … i feel like generating the course should
  be done how i do it"; "i genmerate courses with opus 5.5 on high effort
  or higher"). In CLAUDE.md (Models): sessions on Opus 5.5, checked before
  the first message; every agent's model named, never inherited; Sonnet
  5.5 for scoped coding, Opus 5.5 for judgment; test courses on Opus 5.5
  at high effort or more. Both session briefs say so.
- 2026-11-03 No conclusions from the owner's own study data (2026-11-03:
  "i dont use the app enough, and im afraid you will make false
  conclusions off my one off shitty data"). Both session briefs now ask
  for slides only; the sessions make the lecture files themselves with
  the current prompt (the owner: "how am i supposed to attach one real
  lecture when u just updated the prompt?"), and judge learning with the
  simulator, never the owner's log.
- 2026-11-03 Reading slides, two corrections to the prompt (2026-11-03:
  "whether a list is there to learn or to compare … I'm not quite sure of
  its wording, it seems off. For the second bullet point, a good way for
  example in my bio class is that if a pathway is shown in a diagram and
  then there are bullet points about it, that's one good way to tell that
  that complex pathway or at least those bullet points about it are things
  I need to know"). The list rule contradicted itself (comparing is
  learning); now a list of examples, which shows a category's range, or a
  list whose members are each to be known. And a diagram the slide's text
  talks about is content: the pathway, cycle or structure is to be known,
  every part the bullets name and its order, unnamed steps included; a
  diagram no text refers to is more often there to paint the picture.
- 2026-11-03 Use agents: the "one agent at a time" rule was never the
  owner's (2026-11-03: "Since when is my rule here one agent at a time? I
  swear I have said repeatedly to use agents"). It was a session's reading
  of 2026-10-21's "woah you like used all my session usage in like 10
  minutes" after five parallel agents; the owner had said on 2026-10-18
  "feel free to start paralell tasks with new agents". Corrected in
  CLAUDE.md and the grading prompt: use agents, in parallel where work
  splits, each well scoped; say before a large fan-out.
- 2026-11-03 Saying how sure: built as feedback, live. Not sure beside
  Check answer opens a right answer's why and passage; every miss shows its
  why; the test's "?" is its Not sure. "Retested sooner" was simulated and
  not built: it cost a point in 16 of 42 scenarios (sim/FINDINGS.md).
  Sureness is logged, so the owner's real log can reopen it.
  - **Say how sure you are, and let it change what happens** (2026-11-03:
    "for certain question times that it applies to, and in my mind the
    perfect example are multiple choice questions, you should be able to
    note how confident you are in your answer before locking it in or maybe
    it should be after u answered u say how hard the question was or
    something (maybe it should depend on the question type idk) and based
    on if u get it right or wrong and based on ur confidence something
    happens. like something you are confidently wrong about gets retested
    or worked on sooner. maybe there would be a special in depth
    explanation"). To plan first (CLAUDE.md method); changes the memory
    model, so the simulator first. Planned 2026-11-03 in
    docs/proposals/understanding.md: a "Not sure" mark before the pick, on
    multiple choice only; a sure miss gets its explanation and comes back
    sooner (confident errors return: Butler, Fazio & Marsh 2011), an unsure
    right answer counts as Hard. Simulator first. Simulated 2026-11-03: both
    schedule rules cost more than they gave (sim/FINDINGS.md), so built as
    feedback: Not sure beside Check answer opens the why and the passage on
    a right answer, every miss gets its why, the test's "?" is its Not sure
    with a Right, but marked ? list; sureness logged for the real log.

- 2026-11-03 The practice test turns like a paper test: the question count
  opens every question by number, Mark to come back to puts a "?" beside
  one, and ending with any blank or marked shows them first.
  - **Practice test like a paper test: mark questions to come back to, and
    move freely between them** (2026-11-03: "the practice test then should
    also let you mark questions to go back to and let u swap between
    questions to simulate a real test with pages u can flip between irl").

- 2026-11-03 Practice and the practice test, one job each, and flashcards
  the Anki way (the two asks below, planned together in
  docs/proposals/practice.md). Practice studies: ticks for kinds, which
  cards and sections, an order, ready-made sittings, Start pinned with its
  count, a row on the class page. The test rehearses: answers at the end,
  a timer if wanted, ticks for what is on it, every miss with its passage.
  Flip cards are graded Got it · Hard · Missed it, each with when the card
  comes back; the simulator found Hard helps and Easy does not (no Easy,
  sim/FINDINGS.md). The ready-made Flashcards sitting takes the cards
  already met first, then up to ten new. Not built: a typed cloze card
  (no sign yet that flip cards fall short there), and using answer time
  to temper the grade (waits on the study log).
  - **Practice: choose several of a kind at once, tick the sections, easy to
    find, and a clear use beside the practice test** (2026-11-03, on the
    class Practice page: "Rather than choosing between one option or
    another, for certain parameters, there should be like boxes to tick or
    something so multiple different things can be selected … being able to
    tick off specifically which sections to do or not. I think it's so
    useful that having it hidden is bad. I think it needs to be repositioned
    in terms of use case relative to the practice test. Maybe the practice
    test is more specifically a practice test that doesn't show u answers
    right after and maybe it has u timed … but u can still customize what
    shows on it … the other mode would be just like most to study whatever
    you want however you want from the full course, like choosing which
    question types you want … and if they are mixed or not. I'm not 100%
    sure about my suggestions so think and through"). The test's default
    was left to the design (2026-11-03: "i think the answer to the
    decision for me depends how you pull all this off"): at the end.
  - **A flashcards-only mode like Anki** (2026-10-29: "a flash cards only
    section that works similarly to how anki works with its spaced repetition
    and how their cards are structured and also their feature where you say
    how sure you were about ur answer or how fast u got it").

- 2026-11-03 The tree: a section just studied keeps its leaves (2026-11-03:
  "I tested the leaves on a section I had just studied and they immediately
  fell and like the animation would repeat if I kept swiping the
  branches"). Reproduced: six hours after studying three sections with 2 in
  5 missed, one swipe dropped 48 leaves from all three. A missed card
  counted as forgotten though it was never learned. Now a leaf falls only
  for a card once got right that has faded to where Review asks it, so the
  tree and Today give the same signal; a swipe drops each branch's lost
  leaves once, as before. The rest of "the tree needs updating" goes in the
  design audit. (lib/progress/sectionMemory heldShare)

- 2026-10-29 Problems to work out, for math, code and the like (2026-10-29:
  "my friend who is in computer science said he wouldn't find much use from
  this app … not software development classes or math centered classes …
  maybe u could think of a good new item type"; made by default for any
  problem that needs working out): a `problem` item, made wherever the
  material has a method to carry out. A number is checked however it is
  typed (unit beside the box, 1% or rounding to the figures given), a short
  answer (what code prints) matched, anything else (a proof, code to write)
  ticked step by step against the worked solution. Stuck, the steps come
  one at a time and help counts as not yet; a wrong answer a known mistake
  leads to says which. In Learn after the worked example on its method, at
  most two a step; a Problems choice in Practice; on the practice test when
  chosen; code set as code in every card. The lecture check flags an answer
  its own steps never reach. (ProblemCard, lib/grading/problemAnswer, RichText)

- 2026-10-29 Choose which item types a lecture gets (2026-10-29: "if they
  just want flash cards for example they will just get flash cards"): What
  to make, a box per kind on New lecture, Add material and More practice;
  the prompt makes only those, the lecture keeps the choice for later
  prompts, and the lecture check does not ask for a kind left out.
  (lib/prompts/makeKinds, MakeKindsField)
- 2026-10-29 The prompt screens made clear for a new user (2026-10-29:
  "massive blocks of text … confusing and not intuitive"): New lecture is
  three steps (what to make, copy the prompt, paste the reply), one line
  each, options and reasons folded; Add to a lecture the same, one line per
  tab. (PromptStep, More)

- 2026-10-29 Learn's opening not about slides (2026-10-29: "that's biased
  to me who generates with slides"): "Read this part of your own material
  first", I've read it; Learn's line, Help and the lecture check ("Check in
  your notes") say notes, not slides. (SlidesCard)

- 2026-10-26 (Superseded 2026-11-03: the test marks at the end, Practice as you go.) Practice test: answers as you go or at the end, chosen on its
  setup (2026-10-26: "MAKE IT SO U CAN CHOOSE IF U GET ANSWERS AT THE END
  OR AT START"); as you go is the default. (TestRoute Setup Answers)

- 2026-10-26 Practice test multiple choice by default, written answers only
  when chosen on its setup; a marked question shows what the other modes
  do: every wrong option's reason and the passage from the notes after a
  miss (2026-10-26: "WITH THE SAME INSIGHT AS IN THE OTHER MODES …
  BY DEFAULT ONLY MULTIPLE CHOICE"). (TestRoute Setup, Taking)

- 2026-10-26 (Superseded 2026-11-03: the test marks at the end, Practice as you go.) Practice test: right or wrong straight away (2026-10-26:
  "MAKE IT TELL YOU IF THE QUESTION IS CORRECT OR WRING RIGHT AWAY"): a
  pick or I don't know is marked at once with the right answer and why; a
  written answer's Check shows its points to tick. (TestRoute Taking)
- 2026-10-26 A miss or I don't know in a test comes back (2026-10-26:
  "Why does marking it as idk count and it never shows up again? …
  ADAPTIVE"): a new test asks first what was last got wrong, then what has
  not been on a test, then the longest ago. (TestRoute firstBy, drawTest)

- 2026-10-26 The studies treatment only when ticked (2026-10-26: "you have
  to tick a box for it to do the whole studies bullshit because so much
  usage was wasted on my nutrition files"): New lecture has "My exams ask
  about the studies on the slides", off by default; off, a study is only
  evidence for its point and nothing is filled in from outside the slides.
  Add material starts it ticked only for a lecture that already has study
  cards. (generatorSpec(studies), StudiesField)

- 2026-10-26 A new practice test asks first the questions not on a test
  yet (2026-10-26: "Yes", to the offer): then those on one longest ago, so
  tests one after another work through the pool; the setup says how many
  are new to a test. Kept across devices by sync. (practiceTest drawTest,
  ItemResult.testedAt)

- 2026-10-26 Read, Recall easy to hard, Apply in a Learn step (2026-10-26:
  "easy multiple choice shows up before writing questions that are easy and
  then in apply it goes to the more conceptual multiple choice and the
  annoying write the answer questions"): easy question, flashcards, term
  named, then the medium and hard questions, writing last; with nothing easy
  first, the term is named after the questions. The simulator gains 2 to 7
  points on the order before it (sim/FINDINGS.md). (learnSteps rankOf)
- 2026-10-26 How the practice test works and what repeating it does:
  answered in chat.

- 2026-10-26 A question that asks two things at once (2026-10-26, a
  nutrition screenshot: "Am I crazy or is the correct answer completely
  unrelated to the fucking question"; then "Ignore my question about the
  multiple choice just now I realized": the key was right, the fix stands). The key was right; the question was
  two joined ("What happens, and how else…?"). The generator now asks one
  thing per question and gives each wrong option a reason about the
  subject, not "not described as…"; the lecture check flags both, and Fix
  splits or rewrites them. (courseHealth two-questions,
  rationale-cites-source)

- 2026-10-26 Name the term after the multiple choice, not straight after
  reading (2026-10-26: "I have to go through a bunch of definitions and
  right after do name the term. It makes no sense … multiple choice helps
  the user remember and apply what they just learned"). A Learn step
  reads, asks its multiple choice, then flashcards, then the terms named,
  writing last; a step with no question whose terms a later one uses joins
  it. Checked on the live site (read ×3, multiple choice ×2, name ×3). The
  simulator scores it lower (sim/FINDINGS.md, 2026-10-26); the owner's
  order, re-baselined. (lib/sessions/learnSteps ORDER, withQuestions)

- 2026-10-26 ASTR 201 midterm: written (the owner, 2026-10-26: "I already
  did the astronomy midterm"). Lecture 1 no longer needed.

- 2026-10-26 Taught before tested, for a student who has not been to
  lecture (2026-10-26: "help the user achieve them in the first place, even
  if the user has never been to lecture"; go given the same day): a new
  `explain` card, a key idea in 2 to 4 sentences (what, why, how it follows
  from the one before), read in Learn just before the questions on it, left
  out with Skip the reading, in Review and in Practice. New lectures get
  them from the generator; an older one gets them from "Add explanations"
  on its page, a prompt for the chat that wrote it, without regenerating.
  (ExplainCard, lib/prompts/buildExplainPrompt, learnSteps)

- 2026-10-26 Export works on an iPhone (2026-10-26: "they won't download to
  my iPhone files"): a lecture's Export opens the share sheet on a phone
  (Save to Files, AirDrop, another app), as a backup does.

- 2026-10-26 From the owner's nutrition screenshots: "Name three" of five
  listed is full marks at three (it demanded all five); a list question is
  judged by whether its points explain anything, not their length (the
  design-questions and credentialed-experts cards were missed); at most two
  cards to write per section in a sitting, the rest the next.

- 2026-10-26 Write the answer only where it belongs (2026-10-26): the
  generator has a "which type for what" table and a strict rule for written
  questions (rare, a key idea the lecture explains in connected points,
  each point a sentence with its reason, never a list); the "give three"
  wording that invited lists is gone. In the app, a written answer is not
  asked again within the sitting; the lecture check flags list questions
  and crowded sections, and Fix turns them into multiple choice.

- 2026-10-26 Written questions after multiple choice, as the final, more
  thorough test (2026-10-26: "these long written questions should usually
  come after multiple choice since they are harder"): every Write the
  answer card goes in its section's last step and last in any step,
  including the next sitting's second look, which used to open with them.

- 2026-10-26 Learn picks up where it was left (2026-10-26: "if you leave in
  the middle of learn mode to go check the glossary or whatever that when
  you come back it doesn't restart"): on Back, on Learn again, and after a
  reload; Today within the same day. (store/resume resumesOnOpen)
- 2026-10-26 Nothing in the app assumes one class's exam (2026-10-26: "This
  app is supposed to work for essentially any class"): today's changes all
  switch on from what a lecture contains; three class-specific phrasings
  (generator prompt, a code note, CLAUDE.md) made general; the rule is in
  CLAUDE.md.

- 2026-10-26 Just flashcards or just multiple choice, by section, easy to
  find (2026-10-26): under Practice on the lecture page and under a
  section's Practice this section, direct links to Multiple choice,
  Flashcards, Terms (every card of that kind, started at once) and the
  Practice test. Today, Learn and Practice each say what they are for.
  Multiple choice chosen as the kind always comes with its options.
  Session headers renamed to match (Multiple choice, Everything, Mistakes).

- 2026-10-26 Written answers taught before they are asked (2026-10-26):
  with Read first, a section opens with each short or long answer it builds
  to and its points; the cards teach the parts; the answer is written last
  (in a one-step section, the next sitting). Skip the reading asks it cold,
  with I don't know. Review, Practice and the test ask it straight.

- 2026-10-26 "I don't know" on everything that tests you: flashcards and
  written answers too, in sessions and the practice test (2026-10-26). The
  answer or the points to make show, it counts as a miss, Next moves on.
  Fixed with it: a flashcard's answer longer than its question ran over the
  card's rules (the back was pinned to the front's height).

- 2026-10-26 Item counts follow importance (2026-10-14): the weight table
  and per-section density check (2026-10-15), "mentioned" only for terms
  the slides name or cover another way, and Add skipping only facts tested
  at the same depth (commit 23e637b) were all already live; confirmed on
  ASTR 201 lectures 2–6, made with the current prompt.

- 2026-10-26 Related terms answered and made useful: they are the
  neighbours to tell a term apart from; only those the lecture defines
  show, as "Compare with", and a tap opens the neighbour's meaning beside
  it (definitions, and typed terms once answered). (RelatedTerms)

- 2026-10-26 "I don't know" on multiple choice, typed terms and the
  practice test: the answer, every option's reason and the passage from
  the notes show, and it counts as a miss (2026-10-26). With Skip the
  reading, the definition and passage show at once. (McqCard, RecallCard,
  TestRoute DONT_KNOW)

- 2026-10-26 A missed question that comes back has its options in a new
  order, its right answer in a new place (2026-10-26: "when it came back
  it's multiple choice options were in the same order"). (orderForShowing)

- 2026-10-21 Wrong options that teach (2026-10-17, 10-20): a wrong pick that
  is another term of the lecture is kept as a mix-up and asked beside the
  question in Review, listed on Progress (lib/sessions/mixUps); the generator has a
  qualifier-swap wrong option (never for rarely, only for mostly); the
  lecture check flags wrong options with no reason, and Fix repairs them.

- 2026-10-21 Multiple-choice options shuffled at every showing, in
  sessions and the Practice test (asked before 2026-10-14, again
  2026-10-21). (lib/sessions/optionOrder, McqCard, TestRoute)

- 2026-10-21 Each way to study has one clear use, checked against the
  owner's picture; Practice says what each choice is for. (CLAUDE.md,
  EXPECTATIONS "Practice")
- 2026-10-21 Written answers: short and long answers are written and
  ticked point by point, in sessions and in the Practice test.
  (lib/grading/answerPoints, FlashcardCard, TestRoute)
- 2026-10-21 Mistakes: a miss stays until right on a later day. (isMistake)
- 2026-10-21 The owner's picture of the app, in CLAUDE.md, for future
  sessions to check the app against (2026-10-21: "there should be an area
  where u describe everything i tell you about how we want the app to work").
- 2026-10-21 Lecture 7 question answered from the teacher's reply.
- 2026-10-21 ASTR 201 lectures 2–6 as course files, assignments as the
  guide to question style, concepts over niche values, maths notes folded
  in (handed over, not in the repo).
- 2026-10-20 Nutrition regeneration verdict, checked properly per lecture.
- 2026-10-19 Mixed lectures closer to an exam: mixed by default in the week
  before one. (lib/sessions/practice examSoon)
- 2026-10-18 Better systems suggested and tested: mixed-lecture class
  Practice, modelled in the simulator first.
- 2026-10-17 Audit of the app's weak points. (docs/archive/audits/2026-10-17)
- 2026-10-17 iPhone header: dropped by the owner ("stop wasting time on
  it"). Do not try again unless asked.
- 2026-10-15 Practise every lecture of a class together, and a class
  practice test. (class Practice, TestRoute)
- 2026-10-15 Studies easy to reach: practise only the study cards. (lib/lecture/studies)
- 2026-10-15 Unflip a flashcard ("Flip back").
- 2026-10-15 Slides explained only in class: a cited study may be filled in
  from outside the slides, labelled. (generator.md)
- 2026-10-15 Expectations for every feature written out. (docs/EXPECTATIONS.md)
- 2026-10-14 Practice test of medium and hard questions. (TestRoute)
- 2026-10-14 The generator reasons about why the teacher showed each slide:
  objectives, summaries, titles, bullets, studies, what comes before and
  after. (generator.md, pass 1 reading map)
- 2026-10-14 Basics keep their definition cards.
- 2026-10-14 Diagrams the AI cannot read: listed as unclear figures, and
  the PDF attached. (generator.md, lecture check)

## Earlier entries (moved out of Open on 2026-12-17)

The Open entries as they stood before the 2026-12-17 rebuild, word for word.
Their statuses here are as last written and may be out of date; the current
status of each is in Open, Waiting or Done above.

- **Study-time bugs saved up through finals** (2026-12-17, via Duet: "Start everything we have been saving up"). The adaptive quiz repeating questions already got right, with coverage barely growing over about 200 questions, and bunching near-duplicates from one slide; buttons lagging now and then; Learn jumping back to the earliest section with an unstudied card; the tree freezing on Respiration on his PC. Fixed in one PR (identical questions across a lecture and its review file are one card; same-slide cards spaced; storage written a lecture at a time; Learn resumes after the card it was left on and keeps its place under other modes' bookmarks). The tree: measured, not changed, waits on whether it still freezes for him. Open until live.
- **A workflow that proves work in the real app before "done"** (2026-12-17, through Duet: "Plan and start everything with the arborous project ... Start everything we have been saving up"; the after-finals plan put this first, because the biggest cause of misses was "done" said without looking at the app). The `app-check` skill and script, his repeated content corrections in CLAUDE.md with his reasons, `docs/LESSONS.md`, and a draft of project instructions for him to paste. In a PR; open until merged and live.

- **Asks sent while usage was out, 2026-12-14** (none got a reply; the
  breakdown with evidence is in the project's `retro/backlog-2026-12-14.md`):
  - Audit how question difficulty is made: "if its that a hard question is made to be hard or the opposite, questions are made and then they are tagged with difficulty" (2026-12-14). With the chunks-vs-items thinking.
  - Is the lecture check's "asks two things at once" penalising the integrated questions he asked for? ("I specifically have asked for integrated concept questions", 2026-12-14). Checked: the check is a text pattern; on Respiration 1 of 3 flagged stems was a real recall pair, 2 were wanted (cause-then-effect, comparison). Narrow it.
  - The course's own terms, never a plain stand-in ("refers to the sigmoid as an S curve"; "unidirectional ventilation being consistently refered to as 'one way'", 2026-12-14). Use the slide's own term.
  - Figure questions that answer themselves, unclear stems, "that massive chunk of irrelevant text under the graphs" (2026-12-14). The app prints a figure's phase notes and values under its question.
  - Content "fucking out of order" (2026-12-14): part of the item-order work.
  - Learn from every generated file against the prompt that made it, noting "special vairables like being rushed" (2026-12-14): a generation log.
  - Interactive figures as an add-on made after the lecture file, to be explored, not built (2026-12-14).
  - With figures chosen, never "see page N": an important figure that can be built must be; an option to only point to the slide, for students saving usage (2026-12-14).
  - Overlapping figure labels, "never double checked" (2026-12-14; first logged 2026-12-06). Now checked: `scripts/app-check.mjs` measures every figure's labels; on 2026-12-17 it found four figures on Respiration with labels touching or cut off (cycle arrows, CO₂ transport, an axis title). The engine fix is still open.
  - Slide numbers, not PDF page numbers; stacked slides are not "left" and "right" (2026-12-14).
  - "Sync failed: canceling statement due to statement timeout" (2026-12-14). `src/lib/data/cloud.ts` saves all course files and progress as one row, rewritten whole each sync.
  - Show the lecture's "% studied" on the lecture screen (2026-12-14).
  - The blue focus ring around the answer box is cut off; "is that blue just native selection visual or is it something you added?" (2026-12-14; same as 2026-12-06's clipped input on PC).
  - "This tree is genuinely lagging and bricking my shit" on a 248-item lecture, on PC (2026-12-14).
  - How could an Arborous skill make generating files, "the only part of the app that I kind of dont like", better? To explore (2026-12-14).
  - A flow chart of the prompt (and other systems), "easy for me to follow so I can see exactly how shit is made and connected" (2026-12-14).
  - Review and update the docs on the app's history, goals and each feature's goals against the code and his newer visions, as one doc PR (2026-12-15, via Duet).

- **Question quality from PSYC 351, fixed and better, before the BIOL and STAT finals** (2026-12-13: "PLEASE ALSO MAKE SURE THE GOOD QUESTION SHIT FROM PSYC 351 THAT HAS BEEN FAILING IS FIXED AND EVEN BETTER"). Covers the logged flaws: reversal options, wrong-answer notes that diagnose, ungrounded / two-question / circular flashcards, Test 1 forms ignored, off-test filler, table-memorising questions (2026-12-12), one title pattern (2026-12-11). Each change and its reason in `docs/prompt-changelog.md`. In a PR; open until merged and live.
- **Broad UI/UX craft knowledge, beyond the motion tips** (2026-12-06:
  "How can we get some good Claude skills and tips like this on other
  general ui/ux stuff that this doesn't cover", after sending ten motion
  and interaction tips to "save for your next project"). The
  `interface-craft` skill, wired into `taste-review` and `arborous-design`;
  in a PR for the owner to merge. Applying it to the app's screens belongs
  to the ironing-out work.
- **Iron out the UI after the recent changes** (2026-12-06: "I think some more ui/ux ironing out is probably left to do after all the changes. Like how I noticed the double next buttons"; and the ten interaction tips, `docs/FEEDBACK.md`). Fixes on claude/project-thread-t2vbk3. Open until merged and live.
  2026-12-06, widened: "I think we have a lot of half assed ui/ux elements for example the buttons are all rectangles … repetitive and over used or at least not refined". Three looks (A ink and margin, B soft paper, C herbarium) shown on https://claude.ai/artifact/4isXLq91Wx9NWS1dV2HWHo; build across the app once the owner picks. A fresh-eyes student review also found, for the parked "Learn reads like a lesson": about seven reading screens before Language's first question, a section count that grows with each miss, and no time for a whole lecture.
  2026-12-06, revised: a mix (A ink base and filled picked letter, B round bar and rounded flashcard made more paper-like, square answers), shown on every state in both themes (`docs/FEEDBACK.md`).
  2026-12-06, later: picks made (letter filled before checking, whole answer after; rounded button; soft card; index-card lines maybe elsewhere). New asks the same evening: arrange by holding, not a button ("integrated and hidden away but still intuitive to find … obviously not hidden away in a settings menue"), built; the glossary not opening itself after a wrong answer ("you are allowed to open it"), built; Got it / Missed it "less dull" (ideas on https://claude.ai/artifact/VqHXtJ8fySgpJ93ZWX6mhc, awaiting pick); leaves growing on a right answer ("would make the app feel more alive"), found leaves arrive in clumps, not one per answer.
- **Graphs over time that show the change** (2026-12-07: "the most … unclear and uninsightful way to make this graph"). Built in PR 25: shared scale, change from the start, named line ends; open until merged and live.
- **Mechanism drawings without overlaps** (2026-12-06: "figuring out exactly how to place things so they don't over lap like the electrons with the molecules and bond lines"). Built: general placement and moved pieces drawn where they went; open until merged and live.
- **App icon on the page's paper** (2026-11-30: "i like the new leaf thing
  for the icon but the background is just white. if it was the paper
  texture like the background it would be much better"). In PR #21; the
  home-screen copy shows it only after removing and re-adding the app.
- **Slow loading and white flashes on the phone** (2026-11-30: "it is
  loading extremely slowly like chunk per chunk and when i scroll quickly
  the whole screen turns white"). Opened three minutes after two deploys,
  gone after a reinstall; not reproduced in a phone-sized Chromium with
  the real lectures. Open until the owner says it has not come back.
- **Interactive diagrams for any course, as a general framework** (2026-11-29: "the right way is to make a general protocol for various types of interactions that are possible with the framework of arborous, and outlining when they can work … like for psyc seeing how different aphasias affect the speach pathway … or stats graphs where u can mess with sliders … something like an action potential … you fill in the names of the various steps"). Proposal in `docs/proposals/interactive.md`; not to main before the Dec 2 midterm unless clearly safe.
- **Iron the whole app out** (2026-11-29: "we need to get the app fully
  ironed out rn because we have done a lot of changes"). Round 1 of fixes
  in PR #17. Still open from the shakedown, for the owner to decide: one
  plan to the exam across lectures (Library, class page and Today each
  suggest a different next step); the adaptive quiz draws only from what
  has been studied though it says "every lecture"; the Library suggests a
  Practice test at 3% studied when the exam is within 3 days.
- **Diagrams, end to end** (2026-11-27: "another thing I think needs
  attention in every level it is handles in this app is diagrams and how
  they are made and their quality and when they are made and why they are
  made and this leads into the interactive diagrams or sometimes when a
  diagram on the given notes is important but too complex to meaningfully
  reproduce … could the generating ai somehow include screenshots of it
  from the provided notes in the generated file? again this is last resort
  because it wouldnt match with the theme of the app so id prefer the
  imrpoving diagrams in general and making interactive illustrative
  diagrams instead"). Takes in the interactive diagrams ask below. Plan:
  docs/proposals/diagrams.md (the AI describes, the app draws and makes it
  interactive and askable; the student's own figure as the last resort).
  Phase 1 approved 2026-11-27, being built. Fill-in-the-blank diagrams
  (2026-11-27: "diagrams for example of an action potential and the user
  has to fill in the blanks of the diagram") go in phase 2, planned first.
  2026-11-29: "what about interactive diagrams? … none of the diagrams I see
  on the stats course are interactive": interactive curves for stats
  (drag z, see the area) offered on a card, recommended before the STAT 255
  midterm on Dec 2; the owner wants part-done work that helps existing
  courses live while they study.
- **A first run without repeats, and a tree that keeps up** (2026-11-27:
  "dont they seem to be kinda showing the same thing? … the order of the
  onboarding should be reevaluated and also the contents of it, not only for
  the redundant stuff but also if its maybe missing anything important"; and
  three faults: lag after a tap grows leaves, a leafy branch skipped when
  sweeping, leaves that vanish and reappear before falling). Also: "to click
  a branch for it to start growing leaves, you have to click the number …
  is this intentional?" Broken down in `docs/FEEDBACK.md`; plan in
  `docs/proposals/first-run-flow.md`. Open until live.
- **Quick fixes for studying the generated courses, while the owner studies
  for STAT 255** (2026-11-29: "anything thats part way done or whatever and
  would improve my studying with the already generated courses I want to be
  worked on while I start studying"). From the fresh-eyes review's small
  list, checked on the five STAT 255 lectures: terms no longer named the
  moment they are read, figure labels that broke mid-word, the worked
  example's filled box. Open until merged and live.

- **Lectures a student can trust** (2026-11-27: "it needs to be built in a
  way where users can trust that the course they are studying is very
  accurate to what they are meant to be studying, even if they missed
  lecture"). Plan: `docs/proposals/trust.md` (every slide accounted for and
  a slide on every card, then a check by a second AI in a fresh chat, then
  the app reading the slides itself). Open until built and live.
- **Make lectures here, and grade them** (2026-11-27: "maybe we should make
  a rubric … ways to measure the variables of the course generating …
  especially since different classes can provide wide ranges of examples").
  Rubric `docs/rubric.md`, scorer `src/lib/checks/rubric.ts`, procedure
  `.claude/skills/generate-lecture`, log `docs/rubric-log.md`. Also (same
  day) fold the four pasted session summaries into the prompt, "with a
  grain of salt" (`docs/proposals/trust.md` §6). Open until the first real
  lecture is made and graded.

- **Make how Arborous gets built work better** (2026-11-27: "while working
  on arborous I want any inefficiencies in the process of making it to be
  fixed and also like if any new skills are required then I approve.
  Anything that helps with coding, to designing user interface, especially
  since claude struggles to understand human taste and what matters to a
  human. also, an issue I faced a lot … is asking for big wider scoped
  macro updates … and then the ai goes and focuses on minute fixes or
  changes that a user would barely notice"; and "I am not a software
  developer nor a manager … help guide me and this project to be worked on
  the best way possible … if you cant download skills … tell me what
  skills would be good to get and where … I want to give claude all the
  abilities it needs to be great at coding, designing, testing, and making
  an elegant solution instead of a solution that goes backwards/feels
  cheap"). Built on claude/project-thread-dfsq36 (a PR into the work
  branch): the `scope-check` and `taste-review` skills,
  `scripts/compare-shots.mjs`, `scripts/preview.mjs`, every phone screen
  shot in dark too, a one-line-per-ask session start, `docs/WORKFLOW.md`.
  Code organisation and CI are a separate thread. Open until merged and
  the owner has seen the skills work on a real ask.
- **Take feedback in properly** (2026-11-25: "whenever I give you feedback
  on something and explain expectations, you mark them down, write what you
  did wrong, write what I'm asking, all in your own words … break down each
  one and see what I really mean"). Built: `.claude/skills/owner-feedback`,
  `docs/FEEDBACK.md`, wired into CLAUDE.md, HANDOFF, RIPPLES. Open until the
  owner has seen it work on their testing feedback.
- **Testing feedback, one screenshot at a time** (2026-11-25: "I took a lot
  of screenshots while testing I need to go over one by one with you … only
  after I have shown all of them can you begin"). Replies a line or two
  until they say to start. 2026-11-25: start given ("Fix everything in
  them"), each point broken down in docs/FEEDBACK.md, Testing 1 to 11 and
  the review page notes:
  - the find page's numbers: one marked, following the finger, the rest
    alike, the other branches faded (Testing 1, 3);
  - every leaf on a twig (Testing 2, review notes);
  - falling and fallen leaves as the tree's line art, vein, no fill
    (Testing 4);
  - a Settings place: name, theme, reminders, Help, account email and
    password; the name once on the page (Testing 5, review notes); planned
    in docs/proposals/settings.md;
  - New lecture keeps a visible "the AI chooses" choice, redesigned, no
    explainer line, how it decides in Help (Testing 6); planned in
    docs/proposals/new-lecture-screen.md;
  - New lecture's step 2 heading says prompt and notes together; the Why
    fold goes (Testing 7);
  - no specks where hidden numbers sit, dark mode (Testing 8);
  - Diagrams' sideways row obviously scrolls (Testing 9); planned in
    docs/proposals/diagrams-row.md;
  - paper grain to the bottom of every surface, and a rule on which
    surfaces are paper (Testing 10);
  - the enlarged tree sheet removed, its info card's words in Help
    (Testing 11; the owner: "remove it, and move its info card's wording
    into Help");
  - swipes turn the page in one smooth motion (review notes);
  - no bare section names in the first run: "the Evaporation section"
    (review notes).
  Then the review page and the preview rebuilt with only what is new, with
  notes boxes.
  2026-11-26, round 2 notes on that page: every leaf (on the tree too)
  filled with the paper's colour and grain, plus the vein; blue only on
  what can be tapped ("fading" under the tree goes plain); the first run's
  other branches fade on touch from its first page, and the tree never
  jumps when the words under it change ("go iron out the remaining
  things"); the grow page says a question answered right grows leaves on
  its section's branch.
  2026-11-26: the first run without the made-up lecture ("I wanted a more
  general explanation of the tree and what its parts represent"), asked
  about difficulty and cost first; and the first run's lag (measured: the
  freezes at its redraws), fix proposed. Both wait on the owner.
  2026-11-27: go-ahead given ("ill give you the full go ahead"). Built on
  the branch: the first run explains the tree in general (numbered
  sections, no topic, no questions; docs/proposals/first-run-general.md),
  and the leaves' paper is baked into one picture, so the freeze at "Skip
  ahead three weeks" went from 1.3 s to 0.25 s on a phone at quarter
  speed. Open until the owner has seen it.

- **A new app icon** (2026-11-25: "I also think the apps icon needs an
  update since the current icon I think was made once at the start and
  never touched"). Planned (docs/proposals/icon.md). 2026-11-25: the owner
  picked C, the sprig on paper.
- **Keep going until the list is clear, then check, then report**
  (2026-11-03: "dont stop until you run out of limit or the to do list is
  cleared. and even after its cleared, if there are any follow up checks or
  tests … do those too and only then stop and give me a report on the state
  of the app, what was changed/fixed, and what should be worked on next").
  Standing for this run.
- **Work through every ask, planning before building** (2026-11-03: "just
  work through the things i have asked you to do so far … if im asking you
  to reimagine something about the app or audit it or improve it, please
  make well thought out plans, and plan the plans"). Standing; the method
  is in CLAUDE.md, the plans in docs/proposals/.
- Noted 2026-11-17 (not an ask): Learn alongside the notes took far longer
  than the AI chats' study plans assumed ("they all massively
  underestimated how long it would take to go through the learn mode when
  going through the notes and considering the time it takes to double
  check and figure some things out"). Evidence for the grading run and for
  how the app sizes and tells a sitting's time.
- **A continuous mode** (2026-11-20: "make a zen/continuous/mahoraga mode
  that gives questions in batches of 10 and adapts to give questions that
  are things you haven't learned yet, things you got wrong on the last
  quiz, or things gotten wrong in the past or things that need to get
  reviewed: based on quiz prompt"). To plan first (docs/proposals). 2026-11-22, the owner's answers: marked as you
  go, "Continuous adaptive quiz", no stops between batches but planned in
  tens, Learn keeps Skip the reading. Plan revised; waits on the button
  name, what it draws new cards from, and the go-ahead. 2026-11-22: new cards mixed by
  default, not in the lecture's order ("its adaptive but when selecting
  certain questions for different parts of the batch of 10, they are
  someone randomly picked"); the button without explainer text. 2026-11-22: named "Adaptive quiz"; the
  shape in docs/proposals/ecosystem.md agreed for now ("I dont mind your
  recommendations for the four parts so far"). 2026-11-24: built on the work branch
  (not main) and shown as parts 1-3. The simulator put it a little below
  Today as the daily way in (sim/FINDINGS.md), so Today stays daily and the
  quiz is its own mode; waits on the owner's look before going live. 2026-11-25: the Missed list
  taken out (it only repeated what each answer already shows; the owner
  meant "easier than implementing a way to see them all at once", 2026-11-25).
  Held on the branch until part 4 ("Hold off again until 4 is done"); part 4 live 2026-11-28 (PR #9).
  2026-12-11/14: the owner, it must quiz any file studied or not, never teach
  first, adapt to wrong / weak / unasked and keep checking what is known, with
  ticks for which items and lectures; the batches were only the chat's limit.
  Rebuilt 2026-12-14 (docs/proposals/zen.md, "the rebuild"): one question at a
  time, picked after every answer.
- **The ways to study fit together, audited as a whole** (2026-11-22: "make
  sure it fits nicely into the ecosystem with the other modes and the daily
  things … would the daily studying be more fitting to be the learn daily
  thing we have or the continuous mode. I feel a lot of auditing the apps
  current state is probably necessary to make sure things dont feel tacked
  on and that instead everything feels like it has its own place and use
  case and they are clear and this comes down to both how they function
  and also the ui/ux … harmonious, now like features stappled on one after
  the other with overlap causing confusion"). Before the adaptive quiz is
  built. What the owner wants such audits to catch: "these are the kinds
  of things ive been wanting these audits to catch like the fable one but
  it kept focusing on the smallest things that didnt matter".
- **Today on the library, reworked** (2026-11-22: "one thing I dont see
  ever being used is the today studying all lectures. there will never be
  a day when I need to review everything I have, or even want to do so …
  the one lecture instead is the time selected divided between like all
  the lectures, so the more lectures you have the less time it is per
  lecture, which is stupid. it should be replaced with some sort of
  suggestion with what to study today").
  Built 2026-11-24 on the work branch (not main): suggestions, shown to the
  owner as change 1 of 4; waits on their look.
  The owner, 2026-11-24: "a step in the right direction functionally but I
  still think more thought and testing needs to be put into it to see if
  it really is a good way to do it and how it handles different
  scenarios"; its look is for the design update.
  2026-11-24: held on the branch until part 4 ("Hold until part 4"); part 4 live 2026-11-28 (PR #9);
  "questions to review" kept ("Happy with the wording").
- **Phone and computer each use their format; a design update with the
  onboarding** (2026-11-22: "the difference between the phone view and pc
  view is not good enough, meaning that both do not fully take advantage
  of the format … on the phone, I want it so when you open a lecture, the
  tree unfurls in the same way/shakes or something and thats when the
  leaves fall rather than when you run your fingers over them … for the pc
  view … taking better use of the space … the course page is
  innefficiently and unimaginatively using the space … in learning mode …
  the tree should be bigger and interactable in some way maybe showing it
  gain leaves as you study, the keybinds should be repositioned, the
  glossary should have its own section of the screen so it doesnt cover
  shit when it opens … intuitive and cleaner more elegant feel, everything
  should look and feel intentional. start with a plan building on my
  ideas and it will go through in the design update along with the
  onboarding"). Plan: docs/proposals/design-update.md (2026-11-23).
  2026-11-25: "The goal is to make the platforms have distinct feels,
  ui/ux, that take full advantage of the benefits and downsides of the
  form factor": every screen, and the phone as much as the computer (the
  brief had too few phone changes and screens; widened in part4-brief.md).
  2026-11-25: the screen-by-format table (design-update.md) approved as a
  whole on judgement ("yes to everything … do your best to make everything
  high quality and not look like ai slop"); feedback after the
  presentation.
  2026-11-25 (P4-1): built on the branch and shown as one page
  (part4-brief.md, "Where things stand"); waits on the owner's feedback in
  P4-2, then P4-3 and the merge.
  2026-11-25, the owner's feedback on that page (in full in
  design-update.md, "The owner's feedback on the P4-1 page"): the shake as
  a shiver in the branches, the ground still; no explainer text under the
  glossary or in the test's Questions sheet; swipes to be explored ("see if
  it's worth keeping the swiping for certain things or not"); "plate" made
  intuitive, "from A to Z" gone; a "suggested items" choice on New lecture
  and the copy step to name a stronger model on high effort; the first
  run's words rewritten ("elegant … easy to understand but worded nicely
  and concisely"), a nicer example tree, then a username and an account
  with email, and transitions between pages ("dynamic and elegant …
  impressive and intuitive").
  2026-11-25: "Finish the other things you had left to do on top of fixing
  my suggestions before saying you are done": the end of a sitting on a
  computer, the class check when a file comes back, a term in a card shown
  in the glossary column, J and K in lists.
  2026-11-25, on the first run's sample lecture: "im confused by what
  encoding and retrieval mean. they are very confusing" (the part names).
- **Notifications, and asking about them in the first run** (2026-11-25: "I
  also think the app should send notifications for various things and near
  the end of onboarding it should ask if you would like to be sent
  reminders and that you can adjust what you specifically receive
  notifications for in the settings"). To plan first
  (docs/proposals/notifications.md).
  2026-11-25, on the plan: "you missed the most obvious kind which is like a
  daily study reminder"; "yes to notifications if you can do the supabase
  stuff yourself if you are connected".
  2026-11-25: built on the branch (Supabase tables, function and minute job
  live; app side on the branch). Open until merged and a reminder is seen
  on a real phone.
- **Round 3 feedback (2026-11-25)**: the copy step's model advice "too far
  the other way … it should just be a general suggestion like for best
  results, use a more capable model on high effort"; the leaves "start
  falling when it starts shaking, not after"; the first run's study page
  "lacks context … does the user go through and try a question or
  something? … why use a specific example?"; the branches growing leaves
  not greyed out while a number is picked; "Figure 1." with a period, not
  all caps, like a science paper; the dark paper improved ("the white paper
  background is actually pretty good and its just the dark mode one that
  could be improved"); to see New lecture's two versions again; to know when
  leaves are programmed to grow.
- **Help the student choose the reminder time** (2026-11-25: "For the daily
  reminder, why not help the user choose? Maybe have a default but let them
  choose a time or something in settings"). Built 2026-11-25: times to tap
  in the first run, and "You usually start around …" on the page.
- **Round 4 feedback (2026-11-25)**: the icon: "I'd choose c since I'm not
  a big fan of the leaves falling on the tree and I think c is a good icon";
  the first run's "evaporation has grown its leaves" still disliked ("I had
  suggested that in the case you hadn't asked a question, why not just make
  it a general example": general words such as "leaves grow when you learn
  a topic or concept"); the leaves to "drop 0.1-0.2 seconds sooner. I want
  it to seem realistic rather than a step by step animations … very soon
  after it starts shaking the leaves should start falling and continuing to
  do so while the shake continues until it's finished"; New lecture: "I
  like the side by side more in terms of the actual content but I do like
  the in a stack better"; "What suits my material / Only the kinds I tick"
  "looks ugly and low effort. That whole screen honestly needs some
  reorganization especially after tacking on new things. It needs to be a
  lot more intuitive without losing function."
- **A code audit** (2026-11-22: "the code itself needs a big audit on how
  efficient it is, how many redundant or useless sections there are, how
  well its annotated for ai to understand the code, how well its
  organized, etc"). Its order is argued in docs/proposals/design-update.md:
  a removal pass before the redesign, the audit proper after.
  Removal pass done 2026-11-24 on the work branch (shown with parts 1-3);
  the audit proper comes after the design update.
- **Interactive diagrams** (2026-11-23, idea only, not to start yet: "I
  want to add one more ambitious thing, interactive diagrams. idk if we
  would give the generating ai free reign with only little guidelines for
  how to make it fit into the app or if we should be more strict. I got the
  idea when studying for psyc test and I was confused about the different
  aphasia types and how they differ so the ai spun up a diagram that shows
  the pathway of speach info and which connection or part is damaged in the
  different aphasias and what that causes. its a pretty ambitious and hard
  to tackle idea with a lot of components like when to do it and for what
  and how to do it. just mark the idea for now"). Needs its own plan:
  when a diagram earns being interactive, how free the generator is,
  how it is drawn safely (course diagrams are user content: security
  review), and how it fits the design update.
- **Build on a branch, show it, then merge** (2026-11-24: "instead of
  making mock ups, you just make it in a branch, show me the updates, take
  my feedback, and then fix it and push it to main … make sure when you
  show me the updated stuff you do so clearly because every previous time
  you did mock ups or tried showing me things it was always unclear what
  was what. Like make it like a presentation almost but don't waste too
  much usage"). Standing for the design work.
- **A scantron layout for the practice test** (2026-11-25, an idea for
  later: "it could be as a tick in the practice test settings called
  scantron multiple choice or something"; from the owner's earlier "like a
  real test where you have your scantron sheet and then your test sheet
  with several questions per page and you flip between them. Maybe that's
  doing to much tho"). Several multiple-choice questions on a page, an
  answer sheet beside them, marked at the end. A tick on the test's setup;
  fits the design update's computer layout.
- **Customize the library and courses** (2026-11-29: "a lot more
  customizing to the app and your lectures and courses. I should be able to
  go into my course and edit the order of lectures and edit the order of
  courses and various QOL things like this"). Owner chose "Arrange and
  tidy" (reorder classes and lectures, rename, move between classes, put
  away, undo). Built 2026-11-29 on claude/project-thread-uku1u9, in a PR.
  Next if wanted: per-class settings (daily time per class, pausing a class
  from Today, a full class name).
- **Rearrange lectures, and fold each class's lectures on the library**
  (2026-11-16: "also i should be able to rearrange them and also collapse
  all the lectures of each course on the home page"). Folding live
  2026-11-22 (2e35940); rearranging not started. 2026-11-22:
  "the whole thing that I asked for that I think you forgot to do about
  making the home page not show every single lecture under every course
  and so that you have to open the course to see the lectures under them".
- **Friends** (2026-11-11, from the account plan: "do friends separately
  cuz i dont have too many people using it rn so its not pressing but its
  def a cool feature I wanna have"). Ideas in docs/proposals/account.md
  (invites, sending lectures, class groups sharing lectures, fixes that
  travel, friends' days of study); a plan of its own when the owner wants
  it.
- **The first run, reworked: how it looks and what it covers** (2026-11-11:
  "i think the onboarding could definitely be updated in terms of both
  ui/ux (first impressions matter) but also in terms of the information
  that would be useful. i feel like making an account would be an obvious
  thing, i need you to brainstorm others. here is one suggestion I want
  you to take as food for thought instead of immediately accepting but
  like getting them to pre input the courses they will be using for the
  app and that way when u are generating a new course u can tick that
  classes box so that way if ur notes dont say what class they are from
  and the ai doesnt put it in the lecture file so it doesnt end up with ur
  other lectures, it would now know no matter what cuz of the ticked
  course … idk if there are better ways to solve the same issue so thats
  always for u to explore"). To plan first, options argued, in
  docs/proposals/. Planned 2026-11-11 (docs/proposals/onboarding.md). Then
  (2026-11-11): "I think a tour for the onboarding could be good if done
  right. like it really has to be clean and pulled off elegantly … a new
  user should know of some of our important QOL features and where they
  can find things … for example where to go to update/fix an already
  generated and uploaded course". Owner's decisions 2026-11-11: no sample
  lecture ("using the study stuff is the more intuitive part … we dont
  want the onboarding to take too long"); the account optional; the class
  fix built together with the first run, not first. On hold (2026-11-13: "leave
  the onboarding for now"). The owner's idea for it (2026-11-16): "it could do smth
  like opening up with like the tree branches unfurling … and the name of
  the app arborous appears and then it could like explain what the app is
  for generally and give a demonstration of moving your finger across the
  branches to show how it works … ill leave that up to you to plan and
  mess around with". For the onboarding plan when it resumes.
  2026-11-24: "really show the user what the app is about and demonstrate
  what the tree is all about … making them try things/direct their
  attention … instead of explaining in bullet points" (onboarding.md).
- **A fresh ultracode session that grades the whole app against its goals**
  (2026-11-03: "I want to eventually start a fresh ultra code session for
  this project that will go through and grade the app and every component
  of it relative to the goals of the app and each of those components and
  how much we are hitting those marks or missing them … It would then go
  through and suggest changes/fixes/improvements that would help bridge
  the gaps, even to the point of suggesting overhauling certain things if
  necessary. Idk how I should do this tho. If I just need you to make me a
  prompt and that's enough or if there is more prep required"). Prepared
  2026-11-03: the prompt in docs/archive/prompts/grade-the-app.md, drafted goals
  for the components EXPECTATIONS lacked (to confirm). Not yet: the owner
  will run it after the open changes are built (2026-11-03: "I want to do
  it after you have finished doing a bunch of the changes I've asked you
  for"). Then it waits on the owner to start it, with the slides of one
  or two real lectures; the session makes their files itself.
  2026-11-10, on Fable 5.2 ("fable 5.2 just dropped and I wanna ask you
  how we should use it"): it runs on Fable 5.2 at high effort, a fresh
  session. And widened: "include in the info we give the fable session
  all the previous like grades and stuff that has been looked at and
  changed so it can see the evolution and see if shit could have been
  better to do another way … or look at shit that humans notice and care
  about making good in an app that usually our ai app improvement
  sessions miss, because they tend to focus on more technical things … I
  want it to really give good insight in actual app ui/ux design and how
  the code should be written and organized and like the different systems
  of the app and how they were built and seeing if things can be improved
  at deeper more fundamental levels whereas usually its like little tweaks
  … i def want fine tunning too or just any improvements it can argue".
  The prompt rewritten for it the same day. The design audit's five
  directions and the tree are live, so it can run now; the second pass's
  screens are graded in it. Also 2026-11-10: tell it every feature
  shipped and what each was for ("i did a pass of the app trying to make
  two different views for the phone and for the desktop … telling it
  about all the current features and things we have shipped on the app
  and what the goal was with them so it can check them out and see if
  there was a better alternate solution ro way to pull it off or if there
  are just ways to improve it and help it better hit our mark or to exceed
  expectations and take the idea to a whole other level"), and "maybe
  double check those too": the goals in EXPECTATIONS checked against
  what shipped. And: "emphasis on design for things to be intuitive to
  find and use otherwise they wont be used properly or taken advantage
  of". After the first run (2026-11-17): "i jsut wanted the big smart ai
  to not focus on the smallest shit and instead focus on the most
  impactful improvements and fundamental reworks and updates of the app".
  Done the same day: EXPECTATIONS checked against the code and the
  Done list (three design changes marked live, a Layout and devices
  section, drafted goals for the parts with no entry), and the prompt now
  lists every feature with its goal, asks of each for a better way and how
  to take it further, and grades whether each can be found and understood.
  Started 2026-11-16, and changed by the owner as it began: "don't
  generate any lecture files. Grade the ones I actually made and am
  studying with. I'll attach them here (BIOL 365: Nervous System Parts
  2–4, Muscles and Movement Parts 1–5, and Circulatory System), with their
  slides if I can. Keep them in your scratchpad, never in the repo. Until
  they arrive, grade the rest of the app." So the session makes no file of
  its own and does not grade the made-up test lectures in their place; the
  lecture files' grade waits on the owner's files. The files and their
  slides came the same hour. Then: "Change to the brief: every judgment and
  grade is yours. Don't hand grading of a part to Opus agents. Use agents
  (Sonnet 5.5) only to gather: summarise the commit history, find code, run
  checks, take screenshots. Read the important code yourself, especially
  for the systems lens." The brief's "How to run it" says so now.
  2026-11-17, as the slide agents ran out of usage: "looking at the notes
  and comparing them to the outputs takes a lot more usage so maybe work
  on other parts of the app first". So the slides were compared closely on
  about 40 of 313, and counted on all.
  **Report written 2026-11-17: docs/proposals/grade-2026-11-16.md.** Now
  waits on the owner: reading it, the six questions at its end (the goals
  to confirm among them, still unanswered), and which gap to build first.
  Nothing in the app was changed.
  **Round two** (2026-11-17: "Second round, with a different focus. Leave
  the prompt and the lecture files out entirely: no generation, no file
  structure, no slides. Spend this round only on the app itself, and only
  on the most impactful improvements and fundamental reworks: its major
  systems and whether each rests on the right idea for what the app is for
  … how Learn, Today, Review, Practice and the practice test teach and
  schedule; the memory model; how the screens are laid out and found …;
  how the code is organised; and data and sync. Take each lecture file as
  given. For each of your top 5–7 reworks give: what's wrong at the root;
  the options, a full rework among them, argued for and against; your pick
  and why; what it unlocks for a student; rough cost; and a path that
  keeps the app working at each step. Skip small fixes. Every judgment is
  yours; agents only gather, on Sonnet 5.5. Build nothing. Add it to the
  report as a new section and push.") Written 2026-11-17 as section 10
  of the report: seven reworks (the plan runs to the exam; Learn teaches
  ideas through questions; home is the student's term; one engine for
  every sitting; keep what happened; storage and sync; code by what the
  app does), each with its root, options, pick, cost and path, and four
  more questions for the owner. Waits on the owner's reading.
- **Slides are the skeleton of a narrated lecture: the file and the app
  must fill in the narration** (2026-11-03: "the format of slides forces
  the info to be brief and in bullet points or complex diagrams with no
  explanations. The teacher and lecture fill these gaps by narrating it
  for the students and helping guide the thought process … the ai needs to
  be able to think why certain diagrams were shown, as examples to help
  paint the picture, sometimes to learn/memorize and other times just as
  an example … the bullet points give pieces of the picture, but the
  picture is only really painted when these various details are used
  together to describe something bigger or something complex or maybe
  even the differences/to compare different things … we want the app to
  be universal"). What exists: the generator maps every slide's purpose
  and where runs of slides build to, but "the map is not part of the
  output"; only explanations and questions carry it. To plan, and the
  grading session's main lens for the generator. Whatever is built must
  reach lectures made before it without losing their progress, as Add
  explanations does: the owner is generating courses now rather than
  waiting (2026-11-06: "I'm waiting for all these changes we are working on
  to go through before generating my new courses and studying for upcoming
  stuff"). Planned and built 2026-11-06 (docs/proposals/narration.md),
  live: what the lecture and each section build to (`builds_to`), opening
  each section in Learn and Today's new material and on the section and
  lecture pages; a note on each figure the lecture turns on (why it is
  shown, what to look at, to know or just to picture it, where it is in
  the student's own notes when the app has no drawing); an explanation and
  a question for each comparison the slides only imply; every handwritten
  note that says more than its slide carried into the file; a reason the
  slides do not give allowed in an explanation, labelled "Not from your
  notes", never under a scored card. Lectures made before it get it from
  Add explanations, scores kept. Tested on a real lecture, Opus 5.5 at high
  effort: figure-reading notes reached a reading card 10 times against 3,
  with as many questions as before once a rule kept narration on top of the
  cards. Waits on the owner's look at a lecture made with it.
- **Teach understanding, not memorising: use the explanations, and
  questions that test application, everywhere** (2026-11-03: "perhaps you
  could use the new like explanation things that are part of the new
  prompt to help explain different things in the app … its a new type of
  thing the generating ai is giving us and we gotta think of clever ways
  it can be used in the app to help the user learn and understand better.
  i am a firm beliver that people shouldnt memorize, they should learn,
  meaning understand why exactly the thing they are being taught is that
  way, and by being curious and learning the actual reason why things are
  ways or by making connections … thats what i want our app to focus on.
  one of the best ways i think to help with this are those multiple
  choice questions that test application, either by combining different
  or multiple concepts so they need to be integrated, or testing them on
  the nuanced details that differentiates something from something else
  that is similar, or having those tricky answers that are common
  misconceptions or the opposite of the right answer or are like mixed in
  similar terms or that test nuanced understanding of something by having
  everything but one little detail right in an answer … use it as a guide
  or inspiration to help make the app better at actually teaching").
  Standing direction as well as work: to plan first, with the ask above.
  Planned 2026-11-03 (docs/proposals/understanding.md): the explanations
  after a miss, in the test's review and folded behind a "Why?"; the
  generator to name two more kinds of question (two ideas integrated,
  right but for one detail); the lecture check to see a lecture of
  recall only. Built 2026-11-03, live: each question's explanation as its
  Why, open after a miss, folded after a right answer, in every mode and
  the test's review; the generator's two new kinds (two ideas together,
  the one detail off). Decided 2026-11-06 (docs/proposals/narration.md,
  section 8): how each section follows from the last is in its
  `builds_to`, live; the check for a lecture of mostly recall is not built,
  because the real lecture read showed no such problem (about two thirds of
  a sample applied, predicted or explained) and the app's own measure of it
  counted far too few, which is for the grading session to look at.
  Was: the lecture check for a lecture of recall
  only, after reading a real one; explanations of how each section
  follows from the last.
- **A UI/UX and design-language audit, soon** (2026-11-03: "pretty soon we
  will need a big ui/ux audit and like design language audit because we
  haven't worked on that stuff in a long time … the main use of the app …
  is good and should continue"). After the study work in hand.
  First pass done 2026-11-03 (docs/proposals/design-audit.md): the book
  language kept, the structure tightened. Faults fixed and live: a
  section's end scored the last step alone; "More practice" read as
  studying (now Add questions); class rows that looked like text; a
  repeated link; a centred back link; the screenshot check missing three
  weeks of screens. Waiting on the owner's eye, each argued there: one
  Start for the day on the library, the lecture page's first screen,
  Progress leading with what is fading, a lighter first reading card, and
  versions of the tree. Worth the highest effort setting.
  Chosen by the owner and live 2026-11-06 ("yes to all 5"): one Start for
  the day, the lecture page's first screen, Progress leading with what is
  fading, the lighter first reading card, and the tree's large version
  (the switch and the other two versions gone). Second pass not started.
  Second pass, 2026-11-17: its screens were graded in the grading session
  (docs/proposals/grade-2026-11-16.md: the first run, New lecture, Help,
  Glossary, Diagrams, Account, desktop widths; Sync and the Add dialogs
  were not exercised). Its findings wait on the owner with that report.
- **Say when a higher effort setting is worth it, before starting a task**
  (2026-10-29: "I'm wondering if there is a certain time it would be
  beneficial to put you on ultra code mode and maybe if you could suggest
  when I should do so before starting a task"). Standing: flag it before a
  task that needs it. The settings, low to high: high, extra, max,
  ultracode (2026-10-29: "max … is only one step higher than extra and
  it's one step below ultracode"). Worked problems started on max.
- **Say when to regenerate the lectures or use Fix** (2026-10-26: "Let me
  know when I'm good to regenerate the lectures or use the fix mode").
  Answered 2026-10-26: now, once the app on the phone shows the current
  version (the prompt it hands out is part of the app). Barely studied:
  regenerate. Studied: Fix, then Add explanations, which keeps the scores.
- **Look at the regenerated nutrition lectures** (2026-10-26). Waits on the
  owner sending the files here: this session cannot reach other chats.
- **Study and learning modes keep improving, effectiveness first**
  (2026-10-26: "more important than QOL is making sure the way the app
  teaches is actually effective … I don't want to have to spell everything
  out for you"). Brainstorm and test properly before building; think of the
  obvious QOL basics without being asked (shuffled options and "I don't
  know" were missed for weeks). Standing, never closed.
  Round 1 (2026-10-26, live): from reading a real Learn sitting, a worked
  example now comes before the cards that practise it, exam answers to
  write come last in their section, and long answers are asked and scored
  instead of only read. Next, from the same reading: (done 2026-10-26: a
  term is named after the questions on it, not straight after reading it);
  (done 2026-11-03: an MCQ that names only an earlier term but quotes a
  later passage waits for that passage's step; a question whose passage is
  not a definition's is not caught, as the app cannot see what it needs);
  (done 2026-11-03: a plain
  flashcard's "Got it" was the kindest grade in the app; Hard now sits
  between it and Missed it, see Done.)
- **Nutrition lectures (EPHE 155)** (2026-10-20: "let me know if … i
  should regenerate"). Answered: yes, regenerate per lecture with the
  current prompt. Waits on the owner; do not upload the old EPHE 155
  even-out file to the new lectures.
