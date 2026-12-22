# Rubric log

One entry per lecture made and graded (docs/rubric.md), newest first:
the date, the prompt's commit, the source's profile, the measured scorecard,
the judged scores with the ids of every 0, the time and size, and what it
changed. Numbers and ids only: no lecture content, no slide text.

## 2026-12-21 · Hard questions only: do the PSYC test 1 rules reach the file?

Every hard MCQ read (122, no sample) in six lectures. "Joined" is one
reader's judgement: no, when one of its passages alone answers it.

| | PSYC slice, Dec 13 prompt | Respiration, live prompt | Digestion, live prompt | Respiration, rebuild draft | Digestion, rebuild draft | Digestion, finals file (no plan) |
|---|---|---|---|---|---|---|
| Hard / MCQs | 13 / 52 | 17 / 66 | 25 / 96 | 24 / 97 | 21 / 82 | 22 / 86 |
| Two passages quoted | 10 | 17 | 25 | 24 | 21 | 14 |
| Joined, read by eye | 10 | 15 | 20 | 18 | 17 | 11 |
| Right answer the longest | 0 | 0 | 0 | 0 | 0 | 0 |
| Listed: right option may be alone in the slides' words | 0 | 0 | 1 | 0 | 0 | 1 |

Hard is 25 or 26% in all six, the prompt's floor to the question. With Test
1 pasted, the PSYC slice used its forms at 15 to 40% of the test's rate
(blanks 6 of 52 against 7 of 16; NOT 5 against 4; None or All 3 against 3;
five options 4 against 8). Changed: `scripts/audit-course.mjs`. The prompt is
untouched.

## 2026-12-13 · PSYC Social Cognition pages 1–16: before/after the question-quality changes

Source: the student's own notes (slides with handwriting), pages 1–16 of 45, one slice to save usage. Studies on, study guide and Test 1 key pasted, as on 2026-12-06. Before: the 2026-12-06 raw file (prompt `1e21297`), its items from pages 1–16. After: the PR on `claude/project-thread-17lfox`, Opus 5.5, PDF read as page images, raw reply untouched, 12 min. No OCR in the container this time, so quotes were not looked up word for word.

| | Before | After |
|---|---|---|
| Items (MCQ / multi / flashcard / definition / explain / figure) | 114 (45 / 3 / 18 / 21 / 17 / 10) | 127 (52 / 8 / 18 / 23 / 16 / 10) |
| Wrong-answer notes that diagnose ("picked by…") | 121 of 135 | 0 of 159 |
| Test 1 forms in MCQs: blanks / NOT-EXCEPT / None-All / five options | 0 / 0 / 1 / 0 | 6 / 5 / 3 / 4 |
| Studies with a "describe the study" written card | 2 of 7 | 5 of 5 |
| Flashcards asking two things | 2 (f_phil_horses, f_nac_imaging) | 0 |
| Cards on the scene-setting philosophers slide | 4 (2 MCQ, 2 flashcards) | 0 (one explain) |
| Reversed option whose stem did not make direction matter | 1 (q_morris_compare) | 0 |
| Circular or side-remark "why" flashcards | 4 (f_adrenal_cortex, f_olfactory, f_amygdala_nuclei, f_scr_why) | 2 (f_adrenal_cortex, f_scr_humans) |
| "Pick the longest" right | n/a (slice) | 9% |
| Difficulty easy / medium / hard | | 8% / 67% / 25% |
| App findings | | 1 None-option with an empty note (q_threat_not) |

Changed: `docs/prompt-changelog.md` 2026-12-13. Still open: the two why-cards above (a handwritten "since it's more reliable" and an etymology note became why-cards).

## 2026-12-06 · PSYC test 3: three lectures with the results chart prompt, raw

Source: three PSYC lectures. Two are the student's own notes (slides with
handwriting, exported as one very tall page each, split here into one
slide a page before generating, since a single tall page is shrunk past
reading); one is a classmate's typed notes for a missed class. Studies on,
study guide and Test 1 key pasted (the classmate's lecture also says so).
Opus 5.5, PDFs read as page images, raw replies untouched. Prompt as on
PR 27 (`1e21297` for the first two; the third adds the answer-index
wording). Quotes looked up in OCR (tesseract), which cannot read
handwriting, so "found word for word" undercounts the notes.

| | Lecture A (own notes) | Lecture B (own notes) | Lecture C (classmate's notes) |
|---|---|---|---|
| Slides | 46 | 45 | 39 |
| Time | 14 min | 20 min | 12 min |
| Items / sections | 166 / 10 | 231 / 13 | 161 / 11 |
| Figures (drawn) | 14 (11) | 23 (22) | 19 (17) |
| Results charts | 2 | 2 | 6 |
| Quotes found word for word (OCR) | 69% | 62% | 76% |
| On the slide they name | 96% | 98% | 100% |
| Slides accounted for | 46 of 46 | 45 of 45 | 39 of 39 |
| "Pick the longest" right | 38% | 5% | 17% |
| Easy / hard MCQs | 15% / 25% | 5% / 26% | 8% / 26% |
| Sections with nothing beyond recall | 0 | 2 | 1 |
| Outside the slides | 0 | 3 | 1 |
| Lecture check: to fix | 1 (length-tell) | 0 | 0 |

**Judged by eye:** every results chart checked against its slide: values
read within a tick, gaps left as gaps, the finding and meaning match the
slide text and notes. Hard MCQs join slides the way the study guide says
the exam does ("which region is in both"), and the handwritten notes
(including the teacher's "only the ones brought up later") are used. The
classmate's lecture lists four places where the typed notes disagree with
the slide and follows the slide.

**Faults:** `predict.answer` written as an option's index (0) in A and B:
the app now reads an index, the prompt asks for the text. Two charts in C
flatten a second factor into eight or six conditions (bars thin on a
phone, still readable). A's longest-option rate is one run's; B and C are
well under chance.

**Changed:** results kind and prompt (PR 27); answer-index leniency for
results and model predictions.

## 2026-11-27 · Language, new prompt, raw (two runs)

Source: PSYC Language, 25 slides with text, typed notes and a few marked
questions, studies taught. Both runs on Opus 5.5 at high effort, the PDF
read as page images, raw replies untouched.

| | Run A (this branch) | Run B (diagrams branch) | Owner's file (old prompt, hand-revised) |
|---|---|---|---|
| Settings | studies on, study guide and Test 1 key pasted (prompt as at `caf2f52` but for its two study-tag clarifications) | studies off, nothing pasted | studies on, both pasted |
| Time | 18 min | 18 min | about 18 hours with revisions |
| Items / sections | 130 / 8 | 115 / 10 | 163 / 9 |
| Size (≈ output tokens) | 32k | 32k | 44k |
| Quotes found word for word | 99% | 99% | 89% |
| On the slide they name | 100% | 100% | 97% (by section) |
| Cards naming their slide | 100% | 100% | 4% |
| Slides accounted for | 25 of 25 | 25 of 25 | not recorded |
| "Pick the longest" right | 16% | 49% | 34% |
| Easy / hard MCQs | 4% / 26% | 15% / 30% | 8% / 29% |
| Lecture check: to fix | 1 (two-questions) | 3 | 2 |
| Notes for the student | 4 | n/a | 0 |

**Judged (run A, 9 items: 4 hard MCQs, 2 labelled reasons, 3 definitions):**
all 2 on Accurate and Answer key; wrong options are neighbours and
reversals from the lecture; the hard MCQs join two slides. Its notes for
the student flag the left-hander note against the Wada table, the note
that clashes with the other one on how often Wada is used, and answer the
student's marked questions; the left-hander slip is the one the owner's
hand revision found after the fact. Not yet judged: the whole lecture
against the study guide's model and study emphasis.

**Read:** run B's 49% used the prompt's older "as long … in words"; run A
counts characters and came in at 16%. One run each, so a hint, not proof;
the next lectures will show whether it holds.

## 2026-11-27 · Baseline: five lectures the owner made with the old prompt

Made before this log, with an older prompt (`ARBOROUS_PROMPT.txt`, before
slide accounting) on Opus 5.5, then revised by hand over long sessions, so
these are the best the old way reached, not raw replies. Scored by the
measured rubric (with `source_page` missing, quotes were looked up on their
section's slides). BIOL slides are pictures only: their text was read with
tesseract, which cannot read handwriting, so a quote of a note shows as
not found.

| | PSYC Language | PSYC Learning & Memory | BIOL Circulatory | BIOL Muscles | BIOL Nervous system |
|---|---|---|---|---|---|
| Profile | 25 slides, text, typed notes, studies taught | 52 slides + 2nd-half notes, text, studies taught | 43 pages (2 slides each), pictures + handwriting | 76 pages, pictures + handwriting | 64 pages, pictures + handwriting, 2 deck versions |
| Items / sections | 163 / 9 | 172 / 12 | 300 / 15 | 267 / 9 | 227 / 10 |
| Size (≈ output tokens) | 44k | 50k | 71k | 59k | 53k |
| Quotes found word for word | 89% | 75% | 72% (OCR) | 76% (OCR) | 79% (OCR) |
| Quotes on their section's slides | 97% | 92% | n/a (several files) | n/a | n/a |
| Cards naming their slide | 4% | 8% | 6% | 6% | 10% |
| Slides accounted for | not recorded | not recorded | not recorded | not recorded | not recorded |
| "Pick the longest" right | 34% | 38% | 27% | 34% | 11% |
| Easy / hard MCQs | 8% / 29% | 11% / 38% | 7% / 29% | 7% / 28% | 10% / 35% |
| Sections with nothing beyond recall | 0 | 2 | 4 | 0 | 2 |
| Lecture check: to fix | 2 | 3 | 0 | 1 | 0 |

**Read by eye:** Language's 15 quotes not found are not invented: they are
labelled working notes ("Note (slide 3): …", "Slide 13: '…'; slide 17:
'…'") stitching several slides into one excerpt, which a word-for-word
lookup cannot match and a student cannot check at a glance. The new
prompt's one clean quote and one `source_page` per card is aimed at this.
PSYC MCQs match the Test 1 style (None of the other options in 8 to 9 per
lecture, the answer in half; NOT questions; 11 to 14 written answers).

**Changed:** the rubric's slide lookup (an item with no slide of its own
falls back to its section's); the prompt edits in `docs/proposals/trust.md`
§6, from the owner's session summaries.
