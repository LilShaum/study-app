# How an interactive figure should travel: prompt, lecture file, app

Written 2026-12-04 after the owner asked how much thought had gone into the
path a figure takes, not how it looks: what the generator is told, what the
lecture file holds, and how the app (the shell) turns that into something a
student can use. Their examples (the app has the figure built in and the
file only fills it in; the file writes equations and the app gives sliders)
were seeds, so this starts from the goals instead.

**Decided 2026-12-05 (owner, after talking it through):** build on
today's figure kinds, each figure still chosen and made on purpose, and add
(a) **shared names**: figures in a lecture name the same things the same
way, so the app can ask questions that join slides, and (b) **checking
engines** for organic chemistry and code. Section 6's first recommendation
(one description of the lecture, many figures made from it) was dropped
after two fair doubts from the owner: a plain description is thinner than
today's figures, and many figures from one description would be samey
filler that breaks the "only where it must" rule.

## 1. What a figure has to achieve

The owner's list, and what each one asks of the design:

| Goal | What it asks of the design |
|---|---|
| **Many kinds, any class** | Biology, psychology, stats, organic chemistry, maths, physics, coding, economics… without app code for every new figure. |
| **High quality** | Laid out and moving like something made with care, in the book's style, on a phone. |
| **Fits what they study** | The lecture's own example, terms, numbers and emphasis, not a generic textbook widget. |
| **Makes hard ideas intuitive** | The student causes something and sees the consequence; randomness, feedback loops, chains of cause become visible. |
| **New ways to explore** | More than one way into the same idea: poke it, see it as a map, as a timeline, as a graph. |
| **New ways to practise and master** | The figure becomes questions in Learn, Review, Practice and the test, marked by the app, with fresh cases so it is understanding, not memory of one picture. |

And the rules that already stand: a student must be able to **trust** it
(nothing beyond what the slides say, no extra AI step to check it); a course
is **one long generation**, so the format must be easy to get right; the
prompt is already long; files are **shared by link**, so nothing in a file
may run as code; and the app must keep its **one look**.

## 2. The real question underneath

Every figure has three parts, and each design is a choice about who
supplies each:

1. **What is true**: the parts, how they connect, what depends on what, the
   order of events. Only the lecture knows this, so it must come from the
   generator.
2. **How it looks and moves**: layout, drawing, motion. The app does this
   well and consistently; an AI does it unevenly.
3. **What the student does with it**: predict, build, order, break,
   explain, and how that is marked. The learning research says this part
   matters most: a figure helps when the student commits to a prediction or
   builds something, and little when they only watch or fiddle.

Today the three are bundled per figure type: a `flow` holds its parts,
draws itself one way and carries its own what-ifs; a `model` holds formulas,
draws a plot and carries its own prediction. Each new kind of figure needs
all three built again.

## 3. The ways it could be built

Nine genuinely different approaches, from tools and research well beyond
graphing calculators.

**1. Hand-built simulations; the file picks one and fills it in.**
PhET, Labster, ExploreLearning Gizmos. Experts spend months on each one.
Highest quality there is, but only for what has been built: it can never
be "any class".

**2. Figure types the AI fills in (what Arborous has now).**
Flow, cycle, process over time, formula model, comparison table, decision
tree. The app draws each type well; the AI supplies the content in that
type's shape. Solid for those shapes; a figure that is none of them stays a
still picture, and each type has its own questions.

**3. The AI describes the subject; the app makes the figures from it.**
The file holds a small model of what the lecture says, in a few general
forms: things and how they act on each other (this raises that, this
blocks that), quantities and which way they move together (or their
formula where the slides give one), sequences and states, categories and
what tells them apart. The app then shows that one model several ways (a
pathway, a map of causes, a timeline, a graph, a table) and makes the
activities from it: cut a link and predict, follow a chain of causes
across several slides, put the steps in order, build the map yourself and
have it checked. Prior art: Betty's Brain (students teach an agent by
building a cause-and-effect map, which is then quizzed), qualitative
reasoning tools such as DynaLearn, system-dynamics tools (stocks and
flows), and SimStep (2025), which found AI-made simulations go better when
the AI first writes the concepts and goals and only then the figure.

**4. Each field's own notation, with a small engine for it in the app.**
Chemists write molecules as SMILES strings, programmers write code,
geneticists write crosses, engineers write circuits as netlists,
mathematicians write LaTeX. AIs write these very reliably because they are
everywhere in their training. The app carries a small engine per notation
that draws it and *checks it*: the molecule really has those atoms, the
code really prints that, the cross really gives 3:1. That gives trust with
no AI checking step, and the skill-type exams (push the arrows, trace the
code, solve the cross) become things the student does and is marked on.
One engine serves a whole discipline.

**5. Rules for many small things, run by the app.**
NetLogo, StarLogo, PhET's particle sims. The file gives a few things and
their rules; the app runs hundreds of them. This is what makes randomness
and emergence intuitive: draw a sample again and again and watch the
sampling distribution build up; molecules spread by diffusion; a disease
moves through a population; selection changes a gene's share. Narrow (only
processes made of many small events) but nothing else does it.

**6. A drawing language.**
Shapes whose size and place depend on formulas or controls: GeoGebra,
Desmos, Vega, TikZ, Manim. Covers geometry, vectors, forces and anything
spatial. But the AI does the layout, so quality varies, and the app sees
shapes, not meaning, so it can't make questions from it unless told.

**7. The AI writes a small program per figure; the app runs it sealed off.**
Claude's own artifacts, Observable notebooks, Bret Victor and Nicky Case's
explorables (those by hand). No limit on what it can show. But a shared
file would run code the student didn't write, each figure looks different,
a broken one is found mid-study, and the app can't see inside to ask
questions or schedule it.

**8. An AI tutor that draws at study time.**
A figure made on the spot for the student's exact confusion. Costs money
per use, needs a connection, is slower, and adds the AI step the owner
doesn't want.

**9. The student's own slide pictures with interactions laid on top.**
Cover the labels on an anatomy plate and name them; tap where a lesion
is. Uses what the app can't draw. Set aside on 2026-12-04 at the owner's
choice; it can return later as a view.

## 4. How they compare

Scores from 1 (poor) to 5 (best), argued in section 5.

| | Kinds, any class | Quality | Fits the lecture | Intuitive | Explore | Practise | Easy to generate | Safe, one look |
|---|---|---|---|---|---|---|---|---|
| 1 Hand-built | 1 | 5 | 2 | 5 | 4 | 4 | 5 | 5 |
| 2 Figure types (now) | 3 | 4 | 4 | 3 | 3 | 3 | 4 | 5 |
| 3 Describe the subject | 4 | 3–4 | 5 | 4 | 5 | 5 | 4 | 5 |
| 4 Field notations | 3 per field | 5 | 5 | 4 | 4 | 5 | 5 | 5 |
| 5 Rules for many things | 2 | 4 | 3 | 5 | 5 | 3 | 3 | 5 |
| 6 Drawing language | 4 | 2–4 | 4 | 4 | 4 | 2 | 2 | 4 |
| 7 AI-written code | 5 | 2–5 | 4 | 4 | 4 | 1 | 2 | 1 |
| 8 Tutor at study time | 4 | 3 | 5 | 4 | 3 | 3 | n/a | 2 |
| 9 Slide pictures | 3 | 3 | 5 | 2 | 2 | 4 | 4 | 4 |

They are not all rivals. 4, 5 and 9 add to any foundation. The real
choice is the **foundation**: 2, 3, 6 or 7.

## 5. Arguing it out

**Against 7 (AI code).** Widest range on paper, but it fails the standing
rules: it runs code from shared files, every figure is its own look, the
app can't make questions from it, and the owner already distrusts AI
output; unverifiable AI code is more of that. Off the table as the
foundation.

**Against 6 (drawing language) as the foundation.** It answers "what can
be drawn", which is not the bottleneck. The bottleneck is what the student
does, and a drawing the app doesn't understand gives it nothing to ask.
It also hands layout to the AI, the weakest part of its work. Worth having
later as a fallback for spatial figures, not as the base.

**For staying with 2 (figure types).** It works, it's built, the
questions on figures already reach every mode. Against: every new kind of
figure is a new type with its own questions; figures are islands (the
lecture's chain of causes across five slides is five separate figures, and
nothing asks the student to connect them, which is the tutor's job the
owner described); and a type is chosen per figure, so content that doesn't
fit a shape gets no interaction.

**For 3 (describe the subject).** It puts each part where it is done best:
the lecture's knowledge from the generator, in forms it states reliably
(slides say "vasoconstriction profoundly decreases blood flow", a direction
and a cause, rarely an equation); looks and motion from the app; activities
from one general set that works on anything the model holds. One
description gives several views and many questions, including ones that
cross slides ("sympathetic activity rises: what happens to flow, and
through what?"). Trust is better, not worse: a relation is either in the
slides or not, and the app can point to the slide it came from. The
current types are not thrown away; they become views of this model (a flow
is a view of things acting on things, a process is a view of a sequence, a
formula model is a view of quantities).
**Against 3, honestly:** automatic layout of a map of causes can look
generic, so the app needs good layouts and the generator may give simple
hints (order, rows); spatial figures (anatomy, geometry, molecules) are not
covered and need 4, 6 or 9; and it is a bigger change to the prompt and the
file than adding another type, though old files keep working.

**Why 4 goes with it.** The classes the owner worried about (organic
chemistry, coding, maths) test a skill, and their skills live in their
notations. Engines that check the notation give those classes real practice
with marking the student can trust, which no general model can.

## 6. Recommendation

Make **3 the foundation** (the file describes what the lecture says; the
app makes the views and the activities), keep today's figure types as its
views, and add **4, one field at a time** (organic chemistry and code
first, since the gallery already showed them). Add **5** (repeated random
samples) when stats needs it, and keep **6** as a later fallback for
spatial figures. Not 7.

**What it would look like, on a lecture that is not one of the examples**
(BIOL 365 circulatory system, part 4). The generator is told, in a short
paragraph, to record what the slides say acts on what. The file holds
lines like: sympathetic activity raises vasoconstriction; vasoconstriction
lowers vessel radius; resistance rises as radius falls, "proportional to
1/radius⁴"; resistance lowers flow; stretch of the arteriole wall raises
vasoconstriction (the slides' feedback loop), each with its slide. The app
then offers a map of those causes the student can poke (raise sympathetic
activity, watch the chain light up), the radius relationship as a graph
because a formula was given, "put the chain in order", "which way does
flow go, and why", and later "build the chain yourself", all marked, all
in Review when it fades.

**Cost.** The thinking is done. The next spend would be two small proofs
on real lectures from different subjects (the describe-the-subject
foundation on one, a notation engine on another), each shown from prompt
to file to app, before any building. PR 23 (questions on figures) stays in
draft; its questions would move onto the new foundation.

## Sources

- SimStep, chain of abstractions for AI-made simulations (2025): https://arxiv.org/abs/2507.09664
- Physics simulations generated with AI for teaching (2024): https://arxiv.org/html/2412.07482v1
- PhET, implicit scaffolding in simulations: https://arxiv.org/pdf/1306.6544
- Ainsworth, DeFT framework for multiple representations: https://oro.open.ac.uk/34586
- Betty's Brain: https://www.vanderbilt.edu/oele/bettys-brain/
- DynaLearn qualitative reasoning: https://ivi.fnwi.uva.nl/tcs/QRgroup/DynaLearn//PublicationsPublic/LiemEtAlQR2010.pdf
