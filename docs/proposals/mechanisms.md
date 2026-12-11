# Reaction mechanisms good enough for Orgo 2 (2026-12-11)

The owner, 2026-12-11: "another type of diagram I really liked … was the
ochem reaction mechanisms … I have ochem 2 coming up next semester which is
rly soon and I also need it for the mcat … it needs A LOT of polishing".
Earlier, 2026-12-06: "figuring out exactly how to place things so they
don't over lap like the electrons with the molecules and bond lines". The
plan in brief sits in `figure-foundation.md` §12; this file decides the
first stage, the molecules themselves, and builds it.

## How to decide

**What the figure is for.** A mechanism teaches where electrons go, step
by step, on molecules that look like the ones on the slides and in the
textbook, so the student recognises them on an exam. The checking engine
(`lib/figures/mechanism.ts`) already makes the student push the arrows and
marks them by what they do. What lets it down is what the student looks at.

**Who meets it.** An Orgo 2 or MCAT student, on a phone, who sees skeletal
structures in every lecture: rings drawn as regular hexagons, chains as
zigzags at 120°, hydrogens left out except the ones that react, heteroatoms
written with their hydrogens (OH, NH₂).

**What the evidence says.**
- Every atom's place is written by hand in the file (`at: [x, y]` on a
  grid). A model writing coordinates gets angles and rings wrong; that is
  the jank, and it is the heaviest part of the mechanism's prompt.
- Every hydrogen on a reacting carbon has to be written, or lone pairs
  come out as half numbers and the whole mechanism is rejected. With a
  30-atom cap, benzene alone (12 atoms with its hydrogens) leaves room for
  little else, so aromatic substitution, Diels–Alder or an aldol could not
  be written at all.
- Every carbon is drawn with its letter, so a ring is a ring of C's with
  H's fanned around it: a Lewis drawing, not what Orgo 2 slides show.
- Placement of marks (lone pairs, charges, arrows) was made general on
  2026-12-06 and works for any coordinates. It is not the problem.

## The options

**Who places the atoms.**
1. *The generator, better told* (today, with more rules). Cheapest, but it
   is the owner's "shell in the app, prompt light" turned around, and
   models stay poor at geometry however they are told. Rejected.
2. *A chemistry library computes coordinates.* Measured 2026-12-11 by
   downloading each: RDKit's minimal build is 7.5 MB (2.4 MB gzipped),
   OpenChemLib 1.1 MB (343 KB gzipped), smiles-drawer 530 KB (102 KB
   gzipped) but its layout lives inside its own drawing. Good on hard
   cases (bridged rings), but even OpenChemLib would add about 14% to
   what the app keeps offline, for one kind of figure, and the layout has
   to stay steady from step to step, which none of them does for us.
3. *The app lays the molecule out itself.* Rings as regular polygons,
   fused rings sharing an edge, chains at 120°, branches spread into the
   widest gap, crowding fixed by flipping a branch over its bond. About
   400 lines, no new dependency, and it can keep each step's drawing where
   the last one was. Weak spot: bridged rings (norbornene from a
   cyclopentadiene Diels–Alder), which get a fair but not textbook shape.

**Pick: 3.** It does the whole job for the molecules Orgo 2 draws most
(chains, six-membered rings, fused rings, carbonyl chemistry), keeps the
app light offline, and is the only option that can hold the drawing still
between steps. If bridged rings turn out to be common in his course, a
library can be added later behind the same function, loaded only when a
mechanism is on screen. The file's coordinates, where given, are kept as a
hint for which way the molecule faces, never for its shape.

**Hydrogens.**
1. *Every hydrogen written* (today). Rejected above.
2. *The file says how many hidden hydrogens each atom has.* Exact, but one
   more number per atom for the model to get wrong.
3. *The app works them out* from the element, its bonds and its charge, as
   a chemist does: carbon makes four bonds less one for a charge;
   nitrogen, oxygen and the halogens make their usual number plus the
   charge (ammonium four, alkoxide one). Hydrogens that take part in a step
   are still written as atoms, because arrows need them.
**Pick: 3.** It is what every chemist reads off a skeletal drawing, it
needs nothing new in the file, and files that already write every
hydrogen read exactly as before (none are left over to add).

**How it is drawn.**
1. *Lewis, every letter* (today).
2. *Skeletal*: carbons are corners and line ends, with no letter, unless a
   carbon has no other carbon or heteroatom to attach to (a lone CH₃⁺);
   other elements are written with their hidden hydrogens (OH, NH₂, H₃O);
   lone pairs and charges on a carbon sit at its corner.
**Pick: 2,** because it is what the slides and the exam show; recognising
a skeletal structure is part of what the student is practising.

## Build plan, stage 1 (this PR)

Built 2026-12-11 on claude/molecule-layout, with two additions found on
the pictures: a bridged pair of rings (norbornane, from a cyclopentadiene
Diels–Alder) is drawn as its outer ring with the bridge bowed across, and
a first step that closes a ring starts the molecules bent the way the ring
closes (the diene faces its dienophile instead of lying straight).

1. `lib/figures/molecule2d.ts`: rings found (smallest set), ring systems
   laid out as polygons, chains and branches placed, crowding resolved,
   the result turned to match the file's hint; separate molecules set side
   by side, the atoms that react facing each other.
2. Steps: each step's drawing keeps every part of a molecule that did not
   change where it was; only what was joined, cut or moved is placed
   again, toward where it came from. This replaces the old `settle`.
3. Hidden hydrogens in the engine (counted for lone pairs and charges,
   never moved by an arrow), and labels with them.
4. Skeletal drawing in `MechanismView`, with marks placed around a corner
   as well as around letters.
5. Prompt: `at` optional, hydrogens only where they react; the 30-atom cap
   now fits real Orgo 2 molecules.
6. Checked on made-up but textbook mechanisms of the kinds Orgo 2 teaches
   (SN2, E2, carbonyl addition, aromatic substitution, Diels–Alder, an
   aldol), in tests and in pictures at phone width.

## Later stages (from §12)

Wedges and dashes; arrows a student draws with a finger; naming each step
from its arrows; SN1/SN2 and E1/E2 as tables of facts; a reaction roadmap
as a pathway (Cut and send for synthesis); resonance and stereochemistry
checks. Each its own PR, in that order, after this one is used.
