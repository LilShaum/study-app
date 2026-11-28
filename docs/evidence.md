# Evidence behind the learning design

Arborous makes claims in its interface — that reviewing works better than
rereading, that a gap between sittings beats a block of them — and those
claims drive real behaviour: what Learn serves next, when an item is due,
how full a branch looks. This file is where those decisions cite something
checkable.

**The rule for this file: nothing goes in unless it was read from the source
itself.** A confident paragraph from a search-results summary is not a
citation, and the section on what could NOT be verified is as load-bearing
as the rest. It exists because the first pass at this research took a
figure from a web summary that attributed it to the wrong paper — see
"Attributed but not verified" below.

Sources retrieved from PubMed. DOI links are the primary record.

---

## Verified from the source abstract

### Testing beats restudying, and producing beats recognising

Rowland, C. A. (2014). *The effect of testing versus restudy on retention: a
meta-analytic review of the testing effect.* Psychological Bulletin.
[10.1037/a0037559](https://doi.org/10.1037/a0037559)

> "Key results indicate support for the role of effortful processing as a
> contributor to the testing effect, with **initial recall tests yielding
> larger testing benefits than recognition tests**."

**What it licenses in the app.** Two things.

First, retrieval outranks reading, which is the basis for treating the 50%
of a generated course that is definitions, examples and diagrams as a
problem rather than as content — see the `low-gradable` check.

Second, and more specifically: a **recall** test is a stronger learning
event than a **recognition** test. Multiple choice is recognition. Every
gradable item the app currently has is either an MCQ or a self-graded
flashcard flip, so nothing makes the student produce an answer from nothing.
That is the argument for typed-recall and cloze formats, and it is an
argument about *learning*, not only about matching the exam.

**What it does not license.** The abstract reports a direction, not a
number. Do not quote an effect size for the testing effect from this file.

### A gap helps, and the right gap depends on how far off the exam is

Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006).
*Distributed practice in verbal recall tasks: A review and quantitative
synthesis.* Psychological Bulletin.
[10.1037/0033-2909.132.3.354](https://doi.org/10.1037/0033-2909.132.3.354)

Scale, from the abstract: **839 assessments across 317 experiments in 184
articles.**

> "Analyses suggest that **ISI and retention interval operate jointly** to
> affect final-test retention; specifically, **the ISI producing maximal
> retention increased as retention interval increased**."

ISI is the inter-study interval — the gap between two sittings on the same
material. The retention interval is the gap between the last sitting and
the test.

**What it licenses in the app.** The scheduler cannot have one correct gap.
The interval that maximises retention *depends on when the exam is*, and
grows as the exam moves further away. So "how long until you need this"
is an input to scheduling, not a detail — which is why the app should ask
for an exam date rather than infer one, and why a single fixed ladder of
intervals would be wrong for a paper three months out and a quiz on Friday.

**What it does not license.** A specific ratio. See below.

### Interleaving helps with categories, not with words or prose

Brunmair, M., & Richter, T. (2019). *Similarity matters: A meta-analysis of
interleaved learning and its moderators.* Psychological Bulletin.
[10.1037/bul0000209](https://doi.org/10.1037/bul0000209)

Scale, from the abstract: **59 studies, 238 effect sizes, 158 samples.**

> "A multilevel meta-analysis revealed a moderate overall interleaving effect
> (Hedges' g = 0.42) … Results for studies using mathematical tasks revealed
> a small interleaving effect (g = 0.34), whereas **results for expository
> texts and tastes were ambiguous** with nonsignificant overall effects. **An
> advantage of blocking compared with interleaving was found for studies
> based on words (g = −0.39).**"

It also finds larger effects when categories are *similar to each other* and
the material is complex.

**What it licenses in the app.** Not what the old plan assumed. The plan was
to make Learn interleave sections instead of walking them in order. For this
app's material — terms and expository notes — the meta-analysis finds no
reliable benefit, and for words a reliable cost. So Learn keeps teaching a
section as a block. Interleaving is not the same thing as spacing: reviewing
old material later, mixed together, is spaced retrieval and is supported
above. What the similarity finding does support is narrow and targeted:
putting two *easily confused* items next to each other, which is what the
confusion pairs proposal does.

**What it does not license.** "Interleave everything", in either direction.

### Mixing topics in retrieval practice: helps when they are alike, and students think it does not

Read 2026-10-18 for the class Practice's "Mixed together" (sim/FINDINGS.md,
same date). All from the PubMed abstracts.

Sana, F., & Yan, V. X. (2022). *Interleaving retrieval practice promotes
science learning.* Psychological Science.
[10.1177/09567976211057507](https://doi.org/10.1177/09567976211057507)

> "Questions on each quiz were either blocked by concept or interleaved
> with different concepts. A month after the final quiz, students were
> tested on the concepts covered in the 4-week period. … Interleaved
> quizzes led to even greater benefits: Participants performed better on
> concepts that had been on interleaved quizzes … than on concepts that had
> been on blocked quizzes"

155 students in grades 9 to 12; means of 63% against 54%, an effect size of
0.35, as the abstract gives them. The closest study to the app's Practice found: retrieval questions in a
real course, mixed across concepts or not, tested a month later. Concepts
from one week, not lectures from several, and school, not university.

Carvalho, P. F., & Goldstone, R. L. (2014). *Putting category learning in
order: category structure and temporal arrangement affect the benefit of
interleaved over blocked study.* Memory & Cognition.
[10.3758/s13421-013-0371-0](https://doi.org/10.3758/s13421-013-0371-0)

> "interleaved study results in better generalization for categories with
> high within- and between-category similarity, whereas blocked
> presentation results in better generalization for categories with low
> within- and between-category similarity."

Birnbaum, M. S., Kornell, N., Bjork, E. L., & Bjork, R. A. (2013). *Why
interleaving enhances inductive learning: the roles of discrimination and
retrieval.* Memory & Cognition.
[10.3758/s13421-012-0272-7](https://doi.org/10.3758/s13421-012-0272-7)

> "temporal spacing was harmful when it interrupted the juxtaposition of
> interleaved categories, even when total spacing was held constant,
> supporting the discriminative-contrast hypothesis."

Foster, N. L., Mueller, M. L., Was, C., Rawson, K. A., & Dunlosky, J.
(2019). *Why does interleaving improve math learning? The contributions of
discriminative contrast and distributed practice.* Memory & Cognition.
[10.3758/s13421-019-00918-4](https://doi.org/10.3758/s13421-019-00918-4)

> "Standard interleaving enhanced performance compared to blocked practice
> but did not produce enhanced performance compared to remote
> interleaving … a finding that supports the distributed-practice
> hypothesis."

Samani, J., & Pan, S. C. (2021). *Interleaved practice enhances memory and
problem-solving ability in undergraduate physics.* npj Science of
Learning. [10.1038/s41539-021-00110-x](https://doi.org/10.1038/s41539-021-00110-x)

> "Despite benefiting more from interleaved practice, students tended to
> rate the technique as more difficult and incorrectly believed that they
> learned less from it."

**What it licenses in the app.** Offering a class's Practice with its
lectures mixed in one sitting, for lectures whose ideas are alike (two
disorders, two pathways, two methods taught in different lectures), with
the cards from different lectures side by side rather than in runs
(`lib/sessions/mixLectures.ts`). Saying on the page why: students judge mixing
worse than it is.

**What it does not license.** Making it the default for every class. For
material that is not alike (Carvalho & Goldstone) and for words (Brunmair
& Richter, above), blocks did as well or better; in one maths study the
whole gain was the spacing that mixing brings (Foster et al.), which the
app's scheduler already gives across days. No size for a university
student mixing lectures: none of these measured that.

### Quizzing in real classes works, with feedback and repeats

Yang, C., Luo, L., Vadillo, M. A., Yu, R., & Shanks, D. R. (2021).
*Testing (quizzing) boosts classroom learning: A systematic and
meta-analytic review.* Psychological Bulletin.
[10.1037/bul0000309](https://doi.org/10.1037/bul0000309)

> "The current review integrated 48,478 students' data, extracted from 222
> independent studies … overall testing (quizzing) raises student academic
> achievement to a medium extent (g = 0.499). The magnitude of the effect is
> modulated by a variety of factors, including … test format consistency,
> material matching, provision of corrective feedback, number of test
> repetitions …"

**What it licenses in the app.** The testing effect holds up outside the
laboratory, in classes, at a medium size. That is the case for Learn asking
right after it teaches, not reading first and asking fifty cards later.
Feedback and the number of repeats are named as moderators, so a missed
question comes back in the same sitting with its answer shown.

**What it does not license.** The abstract names these moderators but gives
no direction or size for them. It gives no number for how many repeats,
and no evidence for any particular order of reading and asking.

### One correct recall is enough in a sitting, when there will be another

Vaughn, K. E., Dunlosky, J., & Rawson, K. A. (2016). *Effects of successive
relearning on recall: Does relearning override the effects of initial
learning criterion?* Memory & Cognition.
[10.3758/s13421-016-0606-y](https://doi.org/10.3758/s13421-016-0606-y)

> "Experiments 1 and 2 revealed that the substantial benefits of learning to
> a higher initial criterion during the first session do not persist across
> relearning sessions … if relearning is to occur, using extra time to learn
> to a higher initial learning criterion is not efficient. Instead, students
> should devote their time to subsequent spaced relearning sessions."

**What it licenses in the app.** Learn's stopping rule: an item missed in a
sitting comes back until it is answered right **once**, then leaves. Getting
it right three times in the first sitting buys nothing that lasts once
Review brings it back on later days. Review is the relearning session.

**What it does not license.** These were Swahili–English word pairs, which
is closest to the app's typed terms and furthest from its application
questions. It is also a single paper with two experiments, not a
meta-analysis.

### The first test should wait a little

Karpicke, J. D., & Roediger, H. L. (2007). *Expanding retrieval practice
promotes short-term retention, but equally spaced retrieval enhances
long-term retention.* J Exp Psychol Learn Mem Cogn.
[10.1037/0278-7393.33.4.704](https://doi.org/10.1037/0278-7393.33.4.704)

> "Delaying the first test improved long-term retention, regardless of how
> the repeated tests were spaced. The important factor for promoting
> long-term retention is delaying initial retrieval to make it more
> difficult."

Karpicke, J. D., & Roediger, H. L. (2010). *Is expanding retrieval a
superior method for learning text materials?* Memory & Cognition.
[10.3758/MC.38.1.116](https://doi.org/10.3758/MC.38.1.116)

> "(1) repeated testing enhanced retention more than did taking a single
> test, (2) testing with feedback (restudying the passages) produced better
> retention than testing without feedback, but most importantly (3) there
> were no differences between expanding and equally spaced schedules."

**What it licenses in the app.** Asking a card two or three cards after its
answer was shown is the weakest form of a first test: the answer is still
in mind. The first ask in Learn should come later in the sitting (the end
of the step, or after the next one), and the passage should be shown after
an answer, not only before. The 2010 paper used short texts, which is
closer to lecture notes than word pairs.

**What it does not license.** A number of cards or minutes to wait.

### Trying before being told helps, even when the try fails

Kornell, N., Hays, M. J., & Bjork, R. A. (2009). *Unsuccessful retrieval
attempts enhance subsequent learning.* J Exp Psychol Learn Mem Cogn.
[10.1037/a0015729](https://doi.org/10.1037/a0015729)

> "In the test condition, participants attempted to answer the question
> before being shown the answer; in the read-only condition, the question
> and answer were presented together. Unsuccessful retrieval attempts
> enhanced learning with both types of materials."

**What it licenses in the app.** Where the student has just met the
material somewhere else (their slides, the lecture), Learn should ask first
and show the answer after, as Anki does, rather than show the answer
first.

**What it does not license.** Quizzing on material never seen anywhere.
The materials were fictional trivia and weak word associates; nothing here
says a cold guess at a lecture fact the student has never met teaches
anything.

### Spacing that adapts to each item beats a fixed ladder

Mettler, E., Massey, C. M., & Kellman, P. J. (2016). *A comparison of
adaptive and fixed schedules of practice.* J Exp Psychol Gen.
[10.1037/xge0000170](https://doi.org/10.1037/xge0000170)

> "adaptive scheduling outperformed fixed conditions at immediate and
> delayed tests of retention. No evidence was found for differences between
> expanding and equal spacing. Yoked conditions showed that learning gains
> were due to adaptation to individual items and learners."

**What it licenses in the app.** The per-item memory model, rather than
Anki's older fixed multipliers. It used response time as well as accuracy;
the app records time per card and could use it.

### Anki in medical school: helps on board exams, mixed on course exams

Frappa, N., et al. (2026). *Anki Use and Academic Performance in Medical
Education: A Systematic Review.* Medical Science Educator.
[10.1007/s40670-026-02643-5](https://doi.org/10.1007/s40670-026-02643-5)

> "Three studies demonstrated a consistent positive association between
> regular Anki use and USMLE Step 1 performance … Evidence for
> university-administered exams was more mixed … These discrepancies may
> reflect differences in deck quality, usage consistency, and shorter
> preparation timelines for in-course exams … evidence is largely
> observational."

Also read: Gilbert et al. 2023, a cohort of 130 first-years, Anki users
6–7% higher on course finals
([10.1007/s40670-023-01826-8](https://doi.org/10.1007/s40670-023-01826-8));
Deng et al. 2015, unique Anki cards seen predicted Step 1 score
([10.1007/s40037-015-0220-x](https://doi.org/10.1007/s40037-015-0220-x)).

**What it licenses in the app.** Anki's core (retrieval, per-card spacing,
a daily habit) is worth copying, and it is already the app's core. The
weak spot the review names, short timelines for course exams, is the one
an exam-aware scheduler and a cram mode are for.

**What it does not license.** Causation. Students who use Anki daily may
simply be the diligent ones.

### Problems: worked examples first, then practice spread out and mixed

Ngu, B. H., & Phan, H. P. (2022). *Developing Problem-Solving Expertise for
Word Problems.* Frontiers in Psychology (a review of five studies).
[10.3389/fpsyg.2022.725280](https://doi.org/10.3389/fpsyg.2022.725280)

> "It is well-documented that worked examples are effective in facilitating
> the acquisition of problem-solving skills … a diagram portrays the
> problem structure, coupled with either study worked examples or complete
> multiple example-problem pairs, facilitates the formation of an equation
> to solve words problems efficiently."

Hartwig, M. K., Rohrer, D., & Dedrick, R. F. (2022). *Scheduling math
practice: Students' underappreciation of spacing and interleaving.* J Exp
Psychol Appl. [10.1037/xap0000391](https://doi.org/10.1037/xap0000391)

> "Many randomized controlled experiments in the classroom have found that
> mathematics learning is improved dramatically when practice problems of
> one kind are distributed across multiple assignments (spaced) and mixed
> with other kinds of problems (interleaved)."

Rohrer, D., Dedrick, R. F., & Burgess, K. (2014). *The benefit of
interleaved mathematics practice is not limited to superficially similar
kinds of problems.* Psychon Bull Rev.
[10.3758/s13423-014-0588-3](https://doi.org/10.3758/s13423-014-0588-3)

> "students know the appropriate strategy before they read each problem
> [in a block of one kind] … In an alternative approach, different kinds of
> problems appear in an interleaved order, which requires students to
> choose the strategy on the basis of the problem itself … The mean test
> scores were greater for material learned by interleaved practice rather
> than by blocked practice (72 % vs. 38 %, d = 1.05)." (Grade 7, n = 140,
> an unannounced test two weeks later.)

And against: Huang, X., Zheng, S., Yu, Z., & Chen, S. (2023). *Retrieval
practice may not benefit mathematical word-problem solving.* Frontiers in
Psychology. [10.3389/fpsyg.2023.1093653](https://doi.org/10.3389/fpsyg.2023.1093653)

> "compared with restudying examples (SSSS), the example-problem pairs
> (STST) did not promote delayed test performance … there may be no
> retrieval practice effect on acquiring problem-solving skills from
> worked examples."

**What it licenses in the app.** The `problem` item and where Learn puts
it: the worked example of a method is read first, and the problem on it
comes after (the example-problem pair). A step works at most two problems
at its first meeting and the rest come the next sitting, and Review brings
each back on its own schedule mixed with the rest of the lecture: problems
of one kind spread over sittings and mixed with other kinds. The generator
does not name the method in a problem's question, so the student chooses
it, as interleaved practice asks.

**What it does not license.** That working a problem beats studying its
worked example: Huang et al. found it did not, on a delayed test of word
problems. So the app never trades the worked example for problems, and
every problem shows its whole worked solution after the answer, right or
wrong, and step by step to a student who is stuck. The size of the
interleaving effect (d = 1.05) is one classroom's on maths, not a
promise for every subject.

---

### Feedback at the end of a test teaches as well as after each answer

Butler, A. C., Karpicke, J. D., & Roediger, H. L. (2007). *The effect of
type and timing of feedback on learning from multiple-choice tests.*
Journal of Experimental Psychology: Applied.
[10.1037/1076-898X.13.4.273](https://doi.org/10.1037/1076-898X.13.4.273)

> "The results indicated that delayed feedback led to superior final test
> performance relative to immediate feedback. … This research suggests that
> delaying the presentation of feedback after a test is beneficial to
> learning because of the spaced presentation of information."

Metcalfe, J., Kornell, N., & Finn, B. (2009). *Delayed versus immediate
feedback in children's and adults' vocabulary learning.* Memory &
Cognition.
[10.3758/MC.37.8.1077](https://doi.org/10.3758/MC.37.8.1077)

> "With college students learning GRE-level words, however, delayed
> feedback produced better performance than did immediate feedback (and
> both were better than no feedback) when lag to test was uncontrolled, but
> there was no difference between the delayed and immediate feedback
> conditions when the lag to test was controlled."

Butler, A. C., & Roediger, H. L. (2008). *Feedback enhances the positive
effects and reduces the negative effects of multiple-choice testing.*
Memory & Cognition.
[10.3758/mc.36.3.604](https://doi.org/10.3758/mc.36.3.604)

> "In comparison with the no-feedback condition, both immediate and delayed
> feedback increased the proportion of correct responses and reduced the
> proportion of intrusions (i.e., lure responses from the initial
> multiple-choice test) on a delayed cued recall test."

Carpenter, S. K., Haynes, C. L., Corral, D., & Yeung, K. L. (2018).
*Hypercorrection of high-confidence errors in the classroom.* Memory.
[10.1080/09658211.2018.1477164](https://doi.org/10.1080/09658211.2018.1477164)

> "college students in an introductory horticulture class answered
> questions about the course content, rated their confidence in their
> answers, received feedback of the correct answers, and then later
> completed a posttest. Results revealed a significant hypercorrection
> effect"

**What it licenses in the app.** The practice test holds every answer to
the end, as an exam does, at no cost to what it teaches: for adults the
delay was as good as feedback after each answer once the gap to the final
test was equal, and better when it was not. Feedback of some kind, never
none: the end shows every miss with the right answer, its reasons and the
passage, which also undoes the wrong options a multiple-choice test plants
(Butler & Roediger). A confident wrong answer is the one most worth
showing (Carpenter et al.), so the end lists every miss, not a score
alone.

**What it does not license.** That holding answers back is better for
studying in general: these are single tests followed by a later test, and
Practice, where a student is still learning the material, marks each
answer as it is given. Nothing here about timing a test; the timer is
there because the exam is timed, not because the evidence asks for it.

---

## Attributed but not verified

These are claims I have seen stated confidently, and could not confirm from
a primary source I actually read. **They must not be used to set a constant
in the scheduler.**

- **"The optimal gap is 10–20% of the retention interval."** Widely
  attributed to Cepeda et al. 2006. It is not in that abstract, which gives
  the direction of the interaction and no ratio. The figure appears to come
  from a later experiment by an overlapping group, which is a different
  paper with a different evidence base, and the distinction matters if a
  number is going to be multiplied by a user's exam date.
- **d ≈ 0.71 for spacing over massing**, and **g ≈ 0.50–0.61 for testing
  over reading.** Plausible and frequently quoted; not read from source
  here.
- **Expanding intervals beat uniform ones.** Quoted as a Cepeda 2006
  finding. The abstract says expanding ISI effects "were examined" and does
  not state the direction in the text available here. Two single
  experiments by one group are the best found so far, and they disagree
  with the simple claim: an expanding schedule won in one
  ([10.1080/09658211.2014.944916](https://doi.org/10.1080/09658211.2014.944916)),
  and the follow-up found the advantage **only after weak initial learning,
  not after practice testing with feedback**
  ([10.3758/s13421-018-0815-7](https://doi.org/10.3758/s13421-018-0815-7)),
  attributing it to whether the earlier study is still retrievable at the
  next one. That points away from a fixed expanding ladder and toward
  spacing each item by how well *it* is currently remembered — which is what
  a stability model does. No meta-analysis found.
- **Segmenting a lesson into learner-paced pieces helps** (Rey et al. 2019,
  Educational Psychology Review, 10.1007/s10648-018-9456-4; reported as 56
  investigations, small to medium effects on retention and transfer).
  Found through search summaries only. The publisher and ERIC are blocked
  from this environment and PubMed does not index it. Learn's steps are
  **not** justified by this paper. They are justified by what was measured
  on a real course: runs of 37 definitions to read before any question,
  and recall arriving 50 to 60 cards after the reading it tests.
- **Pretesting / prequestions.** Reported as a large effect on the
  questions asked beforehand (g ≈ 0.54) and almost none on other material
  (St. Hilaire et al., 10.3758/s13423-023-02353-8). Also search summaries
  only. Even as reported, it helps only with the exact questions asked, so
  Learn does not ask before it teaches.
- **Practice tests beat restudying across many conditions** (Adesope,
  Trevisan & Sundararajan 2017, Review of Educational Research,
  10.3102/0034654316689306). Search summary only. Yang et al. 2021, above,
  covers the same ground and was read from source.

## Not yet searched

- Feedback in multiple choice: whether it reduces the risk that a student
  retains the lure they picked.
- Matching as a format. It is cheap to derive from the definitions a course
  already has, which makes it tempting — and that is exactly why it needs
  evidence before it is leaned on.

## A caveat about the search itself

PubMed indexes biomedical and life sciences literature. Educational
psychology sits at its edge: the two meta-analyses above are both in
Psychological Bulletin and are indexed, but a search for distributed
practice returned only two records in total, and a search for retrieval
practice returned an intensive-care symposium and a review of AI in primary
care among its top hits. Absence from these results is not evidence that a
literature does not exist.
