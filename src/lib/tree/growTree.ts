/* ============================================================
   GROW TREE — a course, drawn.

   CONSTRUCTION CONTRACT (hold this; it is why the drawing reads as
   drawn rather than generated):

   1. No primitives. Every mark is a path of placed curves. There is no
      <circle>, <rect> or <ellipse> anywhere in the output — nothing a
      person draws is a perfect circle, and a circle-plus-rectangle tree
      is the clip-art tell.
   2. No mirror symmetry. Sides alternate imperfectly, angles and lengths
      carry seeded jitter, and even a single leaf is asymmetric about its
      own midrib. A shape that is exactly its own reflection reads as
      machinery.
   3. Three weights, never one: TRUNK heaviest, BRANCH lighter, TWIG and
      LEAF lightest. This is what makes a flat line drawing sit in front
      of itself. A leaf's vein, a mark inside it, is lighter again: half
      the leaf's weight.
   4. `currentColor` everywhere, so the drawing belongs to whatever theme
      it is rendered in. The WOOD is stroke-only like the icon set. The
      FOLIAGE is filled with the surface colour so it occludes the branches
      behind it — an earlier version made every leaf a transparent outline
      and the result was that a tree in full leaf still read as a bare
      winter skeleton with leaves stuck on, because nothing ever hid
      anything.
   5. Deterministic. The same course always grows the same tree; only
      what the student has learned changes.

   Taper is done by splitting a spine into consecutive sub-paths of
   decreasing stroke width rather than by filling an outline, because a
   filled silhouette would break rule 4.
   ============================================================ */

export type LimbKind = 'trunk' | 'branch' | 'twig' | 'leaf';

export interface Limb {
  d: string;
  /** Stroke width in viewBox units. */
  weight: number;
  kind: LimbKind;
  /**
   * True for marks that must HIDE what is behind them rather than tint it.
   * The renderer fills these with the surface colour.
   *
   * Without this every leaf was a transparent outline with branches showing
   * straight through it, so a tree in full leaf still read as a bare winter
   * skeleton with decoration attached. Draw order alone does not occlude.
   */
  solid?: boolean;
  /** The section this limb grew from, for hit-testing and highlighting. */
  sectionId?: string;
  /**
   * True for the limbs on a section's MAIN LINE — the unbroken chain from
   * where it leaves the trunk out to its own tip.
   *
   * `kind` cannot stand in for this, because kind comes from depth: a
   * section's depth-3 limb and every depth-2 child it throws are all
   * `branch`, so a section is about nine separate strokes fanning across
   * the crown. Sampling all of them for hit-testing made a section's
   * target a wide, ragged region that overlapped its neighbours' — aiming
   * at one branch could land two over. The main line is one stroke, which
   * is what a person means when they point at a branch.
   */
  spine?: boolean;
  /**
   * A filled shape in the line colour rather than a stroke. Only the trunk:
   * a stroke cannot widen toward its end, and a trunk that does not widen
   * into the ground is a pole stuck in it.
   */
  ink?: boolean;
  /**
   * A leaf this section has lost to forgetting, drawn where it grew. Not
   * shown as such: the renderer uses these to animate the loss — the leaves
   * falling from their places when the section is selected.
   */
  ghost?: boolean;
  /**
   * Which leaf this is, stable across every state of the tree: section,
   * clump and place in the clump. A leaf that falls and grows back has the
   * same key on the branch, as a ghost, and on the branch again — which is
   * how the end of a session can tell a leaf regrown from a leaf new.
   */
  leafKey?: string;
  /** A lost leaf lying on the ground under the branch it fell from. */
  fallen?: boolean;
  /**
   * A leaf's vein: its midrib, one fine line from the stalk most of the way
   * to the tip. Part of the leaf, not a limb of its own: a limb of its own is
   * wood to the renderer, drawn under every leaf and hidden by their paper.
   * So the renderer draws it straight after its leaf, at half the leaf's
   * weight, and it moves, dims and comes to the front with its section as
   * the leaf does. Every leaf has one, on the branch, falling or lying on
   * the ground: a fallen leaf is the same leaf (the owner, 2026-11-25,
   * Testing 4).
   */
  vein?: string;
}

export interface Tree {
  width: number;
  height: number;
  limbs: Limb[];
}

export interface TreeSection {
  id: string;
  /** Relative size — drives how long and thick this branch is. */
  weight: number;
  /**
   * 0..1, how much of this section is held NOW — what it has learned, times
   * how much of that it would still recall today. Drives the leaves on the
   * tree, and only foliage.
   */
  mastery: number;
  /**
   * 0..1, how much of it was ever learned. The gap between this and `mastery`
   * is what has faded: those leaves lie on the ground under the section, and
   * the ones next to fall droop. Defaults to `mastery` — nothing faded.
   */
  learned?: number;
}

/**
 * How this tree grows.
 *
 * One set of traits, not four. There were four "species" — Winter, Banyan,
 * Fig and a default — and they could not be told apart, because a line
 * drawing with no colour has only silhouette to work with and silhouette
 * alone cannot carry a species. Six attempts produced a scribble, a fishbone,
 * a five-pointed star and a rosette before that was accepted.
 *
 * The variety that matters survives and is better: every course grows its own
 * tree, seeded from the course, and what the student has learned decides how
 * much of it is in leaf.
 */
const TRAITS = {
  /** Attachment angle from vertical, at the base of the trunk and at the crown. */
  spread: [70, 38] as [number, number],
  /** Positive curves a limb back toward vertical as it rises. */
  lift: 0.3,
  /**
   * Apical dominance. High means one leader dominates and the tree is
   * upright; low means the trunk dissolves into equals and the crown
   * spreads.
   */
  leader: 0.55,
  /** How many limbs come off a limb, at the coarse and fine scales. */
  children: [3, 2] as [number, number],
  /** Trunk length before the crown begins. */
  bole: [84, 14] as [number, number],
  /** How many clumps of foliage a fully-known section carries. */
  clumps: 5,
  /** Leaves packed into one clump — this is what turns marks into mass. */
  clumpDensity: 16,
  /** Radius of a clump, in viewBox units. */
  clumpSize: 11,
  leafLength: 7.5,
};

type SpeciesTraits = typeof TRAITS;

/**
 * This course's habit: the same traits, moved along the axes a person reads
 * a tree's shape by, by amounts the seed decides.
 *
 * Not species again. Named species failed because each had to be told apart
 * from the others by silhouette alone; here nothing has to be named. Two
 * axes, each continuous, each kept inside the range where the drawing still
 * reads as a tree:
 *
 * - upright ↔ spreading: a strong leader, steep limbs and a taller bole
 *   against a weak leader, wide limbs and a short bole. These move together
 *   because they do in real trees — an oak is not a tall, narrow tree with
 *   level branches.
 * - fine ↔ broad foliage: smaller, denser leaves in tighter clumps against
 *   larger, looser ones.
 *
 * Drawn from a stream of its own, so the crown's own jitter is untouched by
 * how many draws this takes.
 */
function habitFor(seed: string): SpeciesTraits {
  const h = rng(hashSeed(`${seed}/habit`));
  // Pushed away from the middle a little, so most courses are visibly one
  // kind or the other rather than all being the average tree.
  const lean = (x: number) => 0.5 + Math.sign(x - 0.5) * Math.pow(Math.abs(x - 0.5) * 2, 0.7) / 2;
  const upright = lean(h());
  const fine = lean(h());
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return {
    spread: [mix(80, 54, upright), mix(48, 26, upright)],
    lift: mix(0.18, 0.42, upright),
    leader: mix(0.38, 0.78, upright),
    children: TRAITS.children,
    bole: [mix(70, 98, upright) + (h() - 0.5) * 8, 14],
    clumps: TRAITS.clumps,
    clumpDensity: Math.round(mix(13, 19, fine)),
    clumpSize: mix(12.5, 9.5, fine),
    leafLength: mix(8.8, 6.2, fine),
  };
}

/** Cheap, stable string hash — the same course id always seeds the same tree. */
function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 — small, fast, good enough spread for jitter. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Pt {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 10) / 10;

/**
 * A smooth path through points, as a Catmull-Rom spline converted to cubic
 * beziers. Straight line segments are what make a generated branch look like
 * a wire diagram; a spline through jittered points looks like it was drawn in
 * one stroke.
 */
function smooth(points: Pt[], before?: Pt, after?: Pt): string {
  if (points.length < 2) return '';
  if (points.length === 2 && !before && !after) {
    return `M${round(points[0].x)} ${round(points[0].y)}L${round(points[1].x)} ${round(points[1].y)}`;
  }
  let d = `M${round(points[0].x)} ${round(points[0].y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    // The points either side of a piece, when it is part of a longer line,
    // so the piece leaves and arrives on the line's own curve.
    const p0 = points[i - 1] ?? before ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? after ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${round(c1.x)} ${round(c1.y)},${round(c2.x)} ${round(c2.y)},${round(p2.x)} ${round(p2.y)}`;
  }
  return d;
}

/** The most one piece of a taper may be thinner than the last, in viewBox units: under half a pixel at phone size. */
export const TAPER_STEP = 0.25;

/**
 * One spine drawn as several sub-paths of decreasing width.
 *
 * This is how a stroke-only drawing tapers. Overlapping the segments by a
 * point and using round caps hides the joins, so it reads as one continuous
 * limb that thins toward its tip.
 *
 * Only if the steps are small. Three pieces down a main limb stepped by more
 * than half a unit each, and a wide piece's round cap stood out past the
 * narrower one after it: a notch and a bump at every join, worst where the
 * trunk carries on into the leader (the coordinator, 2026-11-06). So a limb
 * is cut into as many pieces as its taper needs to keep each step under
 * TAPER_STEP, and each piece is drawn on the whole line's curve, so the
 * pieces meet without a kink.
 */
export function taperedLimb(
  points: Pt[],
  from: number,
  to: number,
  kind: LimbKind,
  sectionId?: string,
  spine?: boolean,
): Limb[] {
  // A twig is a hair at phone size, and the most numerous mark there is:
  // twice the step there is still under half a pixel, at a fraction of the paths.
  const step = kind === 'twig' ? TAPER_STEP * 2 : TAPER_STEP;
  const pieces = Math.min(points.length - 1, Math.max(2, Math.ceil(Math.abs(from - to) / step) + 1));
  const out: Limb[] = [];
  const per = (points.length - 1) / pieces;
  // Each piece ends on the point the next begins on: on one curve, they need
  // no overlap to hide the join.
  const at = (i: number) => Math.round(i * per);
  for (let i = 0; i < pieces; i++) {
    const start = at(i);
    const end = at(i + 1);
    const slice = points.slice(start, end + 1);
    if (slice.length < 2) continue;
    const t = pieces === 1 ? 0 : i / (pieces - 1);
    out.push({ d: smooth(slice, points[start - 1], points[end + 1]), weight: Math.round((from + (to - from) * t) * 100) / 100, kind, sectionId, spine });
  }
  return out;
}

/**
 * Leaves, in two shapes — a narrow pointed one and a broad blunt one —
 * varied further by size and by how many a limb carries.
 *
 * There was a third, a lobed fig leaf, and it is gone. Three attempts drew a
 * five-pointed star, then a rosette, then crumpled paper: at the ~19px a leaf
 * actually renders at, lobe geometry has no room to read. A shape only
 * identifiable at 4x zoom was not doing a job here.
 *
 * Both are asymmetric about their own midrib. Two mirrored arcs give the
 * pointed oval every generated plant drawing uses; pulling one side fuller
 * than the other is the difference between a leaf and a lens.
 */
function leafPath(
  at: Pt,
  angle: number,
  length: number,
  rand: () => number,
): string {
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  // Leaf-local frame: u runs along the midrib, v across it.
  const to = (u: number, v: number): Pt => ({
    x: at.x + dx * length * u - dy * length * v,
    y: at.y + dy * length * u + dx * length * v,
  });
  const P = (p: Pt) => `${round(p.x)} ${round(p.y)}`;

  const belly = 0.32 + rand() * 0.1;
  const tipU = 0.97 + rand() * 0.03;
  const shoulder = 0.46 + rand() * 0.08;
  const skew = 0.66 + rand() * 0.2;
  return (
    `M${P(to(0, 0))}` +
    `Q${P(to(shoulder, belly))},${P(to(tipU, 0))}` +
    `Q${P(to(shoulder, -belly * skew))},${P(to(0, 0))}`
  );
}

/**
 * A leaf's vein (Limb.vein): its midrib, straight from the stalk three
 * quarters of the way to the tip, on the line the outline is drawn about,
 * as in the stills the owner chose it from.
 */
function veinPath(at: Pt, angle: number, length: number): string {
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  return `M${round(at.x)} ${round(at.y)}L${round(at.x + dx * length * 0.74)} ${round(at.y + dy * length * 0.74)}`;
}

const RAD = Math.PI / 180;

/** The nearest point on any of these runs of wood, or null when there are none. */
function nearestOnWood(p: Pt, runs: Pt[][]): Pt | null {
  let best: Pt | null = null;
  let bestD = Infinity;
  for (const run of runs) {
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1];
      const b = run[i];
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const len2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2));
      const q = { x: a.x + vx * t, y: a.y + vy * t };
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
  }
  return best;
}

/**
 * A number from 0 to 1 that belongs to a point of the drawing, for a trait
 * that may follow the drawing but must not take a draw from the seeded
 * stream: one draw more there moves every limb after it, and every course's
 * tree would change shape.
 *
 * Integers only. The usual hash, the fraction of sin(x) times 43758,
 * multiplies sin's last bits by forty thousand, and those bits are where
 * browsers' sines can differ: the same course could curve its twigs one way
 * in Safari and another in Chrome. Here the point is taken to 0.01 first, so
 * no difference that small reaches the result, and mixed with Math.imul, a
 * 32-bit integer multiply that every engine computes exactly alike.
 */
export function hashUnit(p: Pt): number {
  let h = Math.imul(Math.round(p.x * 100), 0x9e3779b1) ^ Math.imul(Math.round(p.y * 100) ^ 0x632be5ab, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** How wide the leader starts, and so how wide the trunk ends: one width where they meet. */
export const LEADER_WIDTH = 2.6;

/**
 * The leaves the owner chose (2026-11-07, look C of docs/proposals/tree.md
 * §3): a clump carries this share of the leaves it has room for, each this
 * many times the habit's leaf, with a vein. A crown of a few drawn leaves,
 * where it was a pile of seeds.
 */
const LEAF_SHARE = 0.45;
const LEAF_SCALE = 1.55;
/** A leaf on the ground, smaller than on the branch, so the litter stays a thin band. */
const FALLEN_SCALE = 1.1;

interface Anchor {
  at: Pt;
  angle: number;
}

/**
 * One limb, drawn, and then the limbs that come off it.
 *
 * Recursive and self-similar, because that is what separates a tree from a
 * fishbone. The first attempt had three fixed tiers — trunk, branch, twig —
 * and produced regular spacing and a triangular silhouette no amount of
 * jitter could rescue. Here every limb is grown by the same routine at a
 * smaller scale, which is how real branching actually works.
 *
 * Children are never a symmetric pair: one takes the lead and continues near
 * the parent's direction, the other departs at a wider angle and is shorter.
 * That single asymmetry does more for realism than any other parameter.
 */
function grow(
  ctx: {
    limbs: Limb[];
    anchors: Anchor[];
    /** The outer runs of the limbs that bear leaves, where a leaf's stalk sits (nearestOnWood). */
    twigs: Pt[][];
    rand: () => number;
    traits: SpeciesTraits;
    sectionId?: string;
  },
  origin: Pt,
  angle: number,
  length: number,
  width: number,
  depth: number,
  /** Whether this limb continues its section's main line. */
  spine = false,
): void {
  const { rand, traits } = ctx;

  // The habit the owner chose (2026-11-07, docs/proposals/tree.md §1 and
  // §5). The last twigs are shorter: at full length they stood out past the
  // leaves like a broom (finding 7).
  if (depth === 0) length *= 0.72;
  // The fine limbs each curve their own way, as a twig drawn by hand does.
  // The bend comes from where the limb starts, not from the seeded stream,
  // so no limb after it moves.
  const bend = depth <= 1 ? (hashUnit(origin) - 0.5) * 0.9 : 0;
  // A section's main limb, and the leader, rise less toward the vertical
  // than the limbs off them, so the crown opens out instead of nesting into
  // a fan of Vs (finding 8).
  const lift = depth >= 3 ? traits.lift * 0.45 : traits.lift;

  // Walk the limb as a curve, bending back toward vertical as it rises.
  const STEPS = depth >= 3 ? 6 : 4;
  const pts: Pt[] = [origin];
  let p = origin;
  let a = angle;
  for (let i = 1; i <= STEPS; i++) {
    a *= 1 - lift / STEPS;
    a += (rand() - 0.5) * 0.06;
    a += bend / STEPS;
    const step = length / STEPS;
    p = {
      x: p.x + Math.sin(a) * step + (rand() - 0.5) * width * 0.5,
      y: p.y - Math.cos(a) * step,
    };
    pts.push(p);
  }

  const kind: LimbKind = depth >= 4 ? 'trunk' : depth >= 2 ? 'branch' : 'twig';
  ctx.limbs.push(...taperedLimb(pts, width, Math.max(0.55, width * 0.55), kind, ctx.sectionId, spine));

  const tip = pts[pts.length - 1];
  if (depth <= 0 || length < 7) {
    ctx.anchors.push({ at: tip, angle: a });
    ctx.twigs.push(pts);
    return;
  }

  // A leader that carries on, and one or two departures. Their angles and
  // lengths are drawn from the seed, never mirrored.
  const [coarse, fine] = traits.children;
  const base = depth >= 3 ? coarse : fine;
  const children = Math.max(1, base + (rand() < 0.4 ? 1 : 0) - (rand() < 0.2 ? 1 : 0));
  const spread = (traits.spread[1] * 0.55 + rand() * traits.spread[1] * 0.5) * RAD;
  let side = rand() < 0.5 ? -1 : 1;

  for (let c = 0; c < children; c++) {
    const lead = c === 0;
    // Apical dominance: a strong leader makes a conical, upright tree; a weak
    // one lets the limb dissolve into equals and the crown spread. This is
    // what makes the four species read as different trees rather than the
    // same tree with different leaf counts.
    const off = lead
      ? (rand() - 0.5) * spread * (1.1 - traits.leader)
      : side * spread * (0.7 + rand() * 0.6);
    const ratio = lead
      ? 0.6 + traits.leader * 0.3 + rand() * 0.08
      : 0.44 + (1 - traits.leader) * 0.3 + rand() * 0.16;
    // Departures leave from partway down the limb, not all from the tip —
    // every child sharing one origin is the other machinery tell.
    const fromIdx = lead ? pts.length - 1 : Math.max(1, Math.round((0.55 + rand() * 0.4) * (pts.length - 1)));
    grow(ctx, pts[fromIdx], a + off, length * ratio, Math.max(0.6, width * 0.62), depth - 1, spine && lead);
    side *= -1;
  }

  // Leaf anchors along the outer part of any limb thin enough to bear them.
  if (depth <= 2) {
    ctx.twigs.push(pts.slice(Math.ceil(pts.length * 0.5) - 1));
    for (let i = Math.ceil(pts.length * 0.5); i < pts.length; i++) {
      ctx.anchors.push({ at: pts[i], angle: a + (rand() - 0.5) * 0.7 });
    }
  }
}

/**
 * Grows the tree for one course.
 *
 * Structure comes from the course — a limb per section, its scale set by how
 * much that section holds — so the silhouette is a property of the material
 * and does not move as you study. What study changes is foliage: a section
 * you have never opened is a bare branch, and that is the honest signal the
 * picture exists to give.
 */
/**
 * The trunk as one filled outline: the spine offset either side by a width
 * that tapers from foot to crown and swells in the last few units above the
 * ground — each side by its own amount, because a real flare is lopsided.
 */
function trunkOutline(spine: Pt[], foot: number, top: number, flareL: number, flareR: number): Limb {
  // Resampled finer than the spine: the flare happens in the lowest few
  // units, and the spine's first segment alone is longer than that.
  const pts: Pt[] = [];
  const PER = 4;
  for (let i = 0; i < spine.length - 1; i++) {
    for (let j = 0; j < PER; j++) {
      const t = j / PER;
      pts.push({
        x: spine[i].x + (spine[i + 1].x - spine[i].x) * t,
        y: spine[i].y + (spine[i + 1].y - spine[i].y) * t,
      });
    }
  }
  pts.push(spine[spine.length - 1]);

  const base = spine[0];
  const left: Pt[] = [];
  const right: Pt[] = [];
  pts.forEach((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    const len = Math.hypot(q.x - o.x, q.y - o.y) || 1;
    // Unit normal to the spine, pointing to its left.
    const nx = -(q.y - o.y) / len;
    const ny = (q.x - o.x) / len;
    const along = i / (pts.length - 1);
    const half = (foot + (top - foot) * along) / 2;
    const rise = Math.max(0, base.y - p.y);
    // The swell dies away over about six units: wide at the ground, trunk
    // width by the height of a person's knee on a tree this size.
    const swell = Math.exp(-rise / 2.6);
    left.push({ x: p.x - nx * (half + flareL * swell), y: p.y - ny * (half + flareL * swell) });
    right.push({ x: p.x + nx * (half + flareR * swell), y: p.y + ny * (half + flareR * swell) });
  });

  const tip = spine[spine.length - 1];
  const ring = [...left, { x: tip.x, y: tip.y - top * 0.35 }, ...right.reverse()];
  // Weight is the width at the foot: not stroked, but still the heaviest
  // mark in the drawing, and what anything comparing weights should see.
  return { d: `${smooth(ring)}Z`, weight: foot, kind: 'trunk', ink: true };
}

/**
 * Trees already grown, by everything that shapes them. Growing is pure (the
 * same seed and sections always give the same tree, see the contract above),
 * and the library grows one per lecture on every visit: about 90 ms for the
 * owner's eleven at full speed, several times that on a phone. A tree is
 * only read, never changed, so the same one can be handed out again.
 */
const grown = new Map<string, Tree>();
const GROWN_MAX = 64;

export function growTree(seed: string, sections: TreeSection[]): Tree {
  // Memory drifts by the minute, so the fractions are taken to two places,
  // for the key and for the drawing alike: a visit later the same hour finds
  // the same tree, and no leaf turns on a difference that small.
  const steady = sections.map((s) => {
    const out: Record<string, unknown> = { ...s };
    for (const [k, v] of Object.entries(out)) if (typeof v === 'number' && !Number.isInteger(v)) out[k] = Math.round(v * 100) / 100;
    return out as unknown as TreeSection;
  });
  const key = `${seed}\u0000${JSON.stringify(steady)}`;
  const hit = grown.get(key);
  if (hit) {
    // Most recently used last, so the trees in use are the ones kept.
    grown.delete(key);
    grown.set(key, hit);
    return hit;
  }
  const tree = growTreeFresh(seed, steady);
  if (grown.size >= GROWN_MAX) grown.delete(grown.keys().next().value!);
  grown.set(key, tree);
  return tree;
}

function growTreeFresh(seed: string, sections: TreeSection[]): Tree {
  const traits = habitFor(seed);
  const rand = rng(hashSeed(seed));
  const width = 200;
  const height = 260;
  const baseY = height - 14;
  const baseX = width / 2 + (rand() - 0.5) * 6;

  const limbs: Limb[] = [];

  /* ---- trunk: leans, and dissolves into the crown rather than ending in a
     spike. It is short, because in a mature tree most of the height is
     branching, not bole. ---- */
  // Enough bole that it reads as a tree rather than a bouquet — the first
  // recursive pass started branching almost at the ground. How much is a
  // species trait: a banyan is nearly all crown, a winter tree nearly all
  // trunk.
  const trunkLen = traits.bole[0] + rand() * traits.bole[1];
  const trunkLean = (rand() - 0.5) * 0.22;
  const trunkPts: Pt[] = [];
  const TSTEPS = 7;
  let tp: Pt = { x: baseX, y: baseY };
  let ta = trunkLean;
  for (let i = 0; i <= TSTEPS; i++) {
    trunkPts.push(tp);
    ta += (rand() - 0.5) * 0.09 - trunkLean * 0.06;
    tp = { x: tp.x + Math.sin(ta) * (trunkLen / TSTEPS), y: tp.y - Math.cos(ta) * (trunkLen / TSTEPS) };
  }
  /* ---- the base ----

     The first version drew the trunk as four strokes of stepping width
     standing on two stick roots that left it partway up: a pole on a tripod,
     with a round cap poking out underneath and notches down its length where
     the widths changed. A trunk is one mass that swells into the ground, so
     it is drawn as one filled outline, flaring at the foot; surface roots run
     out of that swelling along the ground, and a broken ground line gives it
     something to stand on.

     All of it draws from a stream of its own. The four draws the old roots
     took from the main stream are still taken, in the same order, so the
     crown above — seeded from that stream — is exactly the tree it was. ---- */
  const kept = [rand(), rand(), rand(), rand()];
  const br = rng(hashSeed(`${seed}/base`));
  // Narrowing to the leader's own width at the top, so the trunk carries on
  // into it without a step (it ended 3.1 wide under a leader 2.6 wide).
  limbs.push(trunkOutline(trunkPts, 5.2, LEADER_WIDTH, 3.4 + br() * 2.4, 3.4 + br() * 2.4));

  const footW = 5.2 / 2;
  /** Where the ground line runs: a fraction below the foot, so the trunk sits in it. */
  const GROUND = baseY + 0.4;
  for (const [n, dir] of [
    [0, -1],
    [1, 1],
  ] as const) {
    // Reach and dip come from the old roots' own draws, so a course keeps the
    // proportions its roots always had.
    const reach = (11 + kept[n * 2] * 8) * dir;
    const dip = kept[n * 2 + 1];
    // Out of the swelling, arching a little above the ground, and sinking
    // into it at the end — a root lying flat along the ground reads as part
    // of the ground line.
    limbs.push(
      ...taperedLimb(
        [
          { x: baseX + dir * (footW + 0.4), y: baseY - 2.8 },
          { x: baseX + reach * 0.4, y: baseY - 1.3 - dip * 0.4 },
          { x: baseX + reach * 0.75, y: baseY - 0.3 },
          { x: baseX + reach, y: GROUND },
        ],
        2.0,
        0.45,
        'trunk',
      ),
    );
  }
  // A third, shorter root on one side only: two matched roots are a pair of
  // feet. It never goes below the ground line — one that did read as a stray
  // tick rather than a root.
  {
    const dir = br() < 0.5 ? -1 : 1;
    const reach = (6 + br() * 4) * dir;
    limbs.push(
      ...taperedLimb(
        [
          { x: baseX + dir * footW * 0.7, y: baseY - 1.6 },
          { x: baseX + reach * 0.55, y: baseY - 0.5 },
          { x: baseX + reach, y: GROUND },
        ],
        1.3,
        0.4,
        'trunk',
      ),
    );
  }

  // The ground: one line drawn by hand, rising and dipping a little along
  // its length, never ruled. It was three broken dashes (docs/proposals/
  // tree.md, finding 7). They were the last marks to draw from the base's
  // stream, so the line drawing nothing from it moves nothing else.
  {
    const pts: Pt[] = [];
    for (let i = 0; i <= 10; i++) pts.push({ x: baseX - 52 + i * 10.6, y: GROUND + Math.sin(i * 1.7) * 0.35 });
    limbs.push({ d: smooth(pts), weight: 0.6, kind: 'twig' });
  }

  const totalWeight = sections.reduce((n, s) => n + Math.max(1, s.weight), 0) || 1;
  const anchorsBySection = new Map<string, Anchor[]>();
  const twigsBySection = new Map<string, Pt[][]>();

  /* Attachment heights are irregular on purpose: some sections cluster, some
     stand alone. Evenly spaced branches are the strongest machinery tell
     there is, and the first pass had exactly that. */
  const heights = sections.map((_, i) => {
    const even = sections.length === 1 ? 0.5 : i / (sections.length - 1);
    return Math.min(0.99, Math.max(0.55, 0.55 + even * 0.45 + (rand() - 0.5) * 0.14));
  });

  let side = rand() < 0.5 ? -1 : 1;
  // The last section is the crown: it grows as the leader, the trunk's own
  // continuation upward, rather than as one more limb off the side. The
  // leader used to belong to no section — it could not be selected, never
  // dimmed with the rest, and leafed on the whole course's average — so the
  // most prominent branch on every tree was the one that meant nothing.
  const crown = sections.length ? sections[sections.length - 1] : null;
  sections.forEach((section, i) => {
    if (section === crown) return;
    const t = heights[i];
    const idx = Math.min(trunkPts.length - 1, Math.max(2, Math.round(t * TSTEPS)));
    const origin = trunkPts[idx];

    const share = Math.max(1, section.weight) / totalWeight;
    const vigour = 0.6 + Math.min(1, share * sections.length * 0.85) * 0.5;

    // Lower limbs leave the trunk nearer the horizontal and are longer; upper
    // ones are steeper and shorter. That is what gives a crown its shape
    // instead of a triangle. Each leaves at its own angle, up to 17 degrees
    // either way, and the lowest open out further still: within 8 degrees
    // of each other the limbs nested into a fan of Vs (finding 8).
    const spread = traits.spread[0] + (traits.spread[1] - traits.spread[0]) * t;
    const angle = side * (spread + (rand() - 0.5) * 34 + (1 - t) * 14) * RAD;
    const length = (30 + 18 * vigour) * (1.2 - 0.45 * t);

    const anchors: Anchor[] = [];
    const twigs: Pt[][] = [];
    grow(
      { limbs, anchors, twigs, rand, traits, sectionId: section.id },
      origin,
      angle,
      length,
      2.4 * vigour,
      3,
      true,
    );
    anchorsBySection.set(section.id, anchors);
    twigsBySection.set(section.id, twigs);

    // Mostly alternate, occasionally repeat a side — a strict alternation is
    // a pattern the eye reads immediately.
    side = rand() < 0.22 ? side : -side;
  });

  /* ---- the leader: the trunk carries on upward as the last section, so
     the crown closes over instead of leaving a bare spike ---- */
  const leaderAnchors: Anchor[] = [];
  const leaderTwigs: Pt[][] = [];
  grow(
    { limbs, anchors: leaderAnchors, twigs: leaderTwigs, rand, traits, sectionId: crown?.id },
    trunkPts[trunkPts.length - 1],
    ta + (rand() - 0.5) * 0.3,
    36 + rand() * 10,
    LEADER_WIDTH,
    3,
    !!crown,
  );
  if (crown) {
    anchorsBySection.set(crown.id, leaderAnchors);
    twigsBySection.set(crown.id, leaderTwigs);
  }

  /* ---- foliage: the only thing study changes ----

     Built as CLUMPS, not as scattered leaves. A canopy is mass: many marks
     packed tightly enough to read as tone and to hide the wood behind them.

     Every clump a section could ever carry is laid out first, from a random
     stream of its OWN, and how well the section is held decides how many of
     them show. Two reasons. Leaves drawn from the tree's shared stream moved
     every time any section's count changed — one answer re-scattered the
     whole canopy. And a leaf that falls has to grow back where it fell from,
     or regrowth is not visibly the reverse of loss. ---- */
  const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

  const leafy = (
    key: string,
    anchors: Anchor[],
    twigs: Pt[][],
    minClumps: number,
    held: number,
    learned: number,
    sectionId: string | undefined,
    sizes: [number, number],
  ) => {
    if (!anchors.length || learned <= 0) return;
    const r = rng(hashSeed(`${seed}/leaves/${key}`));
    const capacity = Math.max(minClumps, Math.round(anchors.length / 3));
    // A section that has been studied is never bare: forgetting thins it to
    // its last clump, and the ground under it says what it had.
    // Counted in clumps but filled a leaf at a time: whole clumps made a right
    // answer grow nothing, then a dozen leaves at once a few answers later
    // (the owner, 2026-12-06: leaves growing on a right answer "would make
    // the app feel more alive").
    const shown = Math.min(capacity, Math.max(1, held * capacity));
    const reached = Math.min(capacity, Math.max(shown, learned * capacity));
    const had = Math.ceil(reached - 1e-9);
    /** How many of clump c's n leaves a level reaches: the clumps before it full, then this one leaf by leaf. */
    const upTo = (level: number, c: number, n: number) => Math.max(0, Math.min(n, Math.round((level - c) * n)));
    // How far along it is in losing the next clump — 0 when nothing has
    // faded, which is what keeps a small, freshly studied section upright.
    const fading = clamp01(((learned - held) * capacity) / 1.5);

    const order = anchors.map((a) => ({ a, k: r() })).sort((x, y) => x.k - y.k);
    for (let c = 0; c < had; c++) {
      const host = order[c % order.length].a;
      const spreadR = traits.clumpSize * (sizes[0] + r() * sizes[1]);
      // Only the runs of wood near this clump can be nearest to its leaves:
      // searching every twig of the section for every leaf made a tree a
      // third slower to grow.
      const reachR = spreadR * 1.3 + 4;
      const near = twigs.filter((run) => run.some((p) => Math.abs(p.x - host.at.x) < reachR * 2 && Math.abs(p.y - host.at.y) < reachR * 2));
      // Fewer leaves than the clump has room for, each larger (LEAF_SCALE):
      // packed at full density, a crown of outlined leaves read as a pile of
      // seeds at phone size (docs/proposals/tree.md §3).
      const leaves = Math.max(3, Math.round((traits.clumpDensity + Math.floor(r() * traits.clumpDensity * 0.6)) * LEAF_SHARE));
      const onBranch = upTo(shown, c, leaves);
      const grown = upTo(reached, c, leaves);
      // The last clumps still on the branch are the next to go; they droop,
      // the outermost most.
      const droop = onBranch ? fading * clamp01(1 - (shown - 1 - c) / 1.5) : 0;
      for (let k = 0; k < leaves; k++) {
        // Pack toward the centre so a clump has a dense middle and a ragged
        // edge, the way a mass of leaves actually reads.
        const fill = Math.sqrt(r());
        const radius = spreadR * fill * (0.6 + r() * 0.7);
        const theta = r() * Math.PI * 2;
        // Leaves in a clump fan outward from its centre, with enough scatter
        // that no two sit parallel. Larger toward the outside: the big leaves
        // draw the silhouette, the small ones pack the shaded core.
        const tangent = theta + Math.PI / 2 + (r() - 0.5) * 2.4;
        const length = traits.leafLength * (0.5 + fill * 0.5 + r() * 0.4);
        const shape = r();
        const fallX = r();
        const fallY = r();
        const fallTurn = r();
        // Every leaf consumes the same draws whether it shows, droops or
        // lies on the ground, so no state moves any other leaf.
        const leafRand = rng(hashSeed(`${key}/${c}/${k}/${shape}`));
        // Not grown yet: its draws are taken all the same, so it grows later where they put it.
        if (k >= grown) continue;
        const onTree = k < onBranch;
        // Where the clump puts this leaf: a point in the air round its twig.
        const toward = { x: host.at.x + Math.cos(theta) * radius, y: host.at.y + Math.sin(theta) * radius * 0.85 };
        // The leaf grows FROM the wood toward that point: its stalk on the
        // nearest twig, its blade pointing out to where the clump wants it. A
        // leaf drawn at the point itself hung in the air beside its twig (the
        // owner, 2026-11-25, Testing 2: "very frequently aren't
        // attached/touching any branch"). No draw from the stream, so nothing
        // else moves.
        const at = nearestOnWood(toward, near.length ? near : twigs) ?? host.at;
        const gap = Math.hypot(toward.x - at.x, toward.y - at.y);
        const own = gap > 1.5 ? Math.atan2(toward.x - at.x, at.y - toward.y) + (hashUnit(toward) - 0.5) * 0.6 : tangent;
        const size = length * LEAF_SCALE;

        if (!onTree) {
          // Where it grew, unturned and at its size there: the outline of
          // what was known, and the leaf that falls when its branch is picked.
          limbs.push({
            d: leafPath(at, own, size, rng(hashSeed(`${key}/${c}/${k}/${shape}`))),
            // It falls as the leaf it was, vein and all (Testing 4).
            vein: veinPath(at, own, size),
            weight: 0.7,
            kind: 'leaf',
            ghost: true,
            leafKey: `${key}/${c}/${k}`,
            sectionId,
          });
        }

        if (onTree) {
          // Droop turns each leaf part of the way from ITS OWN angle toward
          // hanging straight down. Not a shared rotation: a clump of leaves
          // all swung to one angle reads as a clump drawn upside down.
          const down = Math.PI;
          const delta = Math.atan2(Math.sin(down - own), Math.cos(down - own));
          const angle = own + delta * 0.7 * droop;
          limbs.push({
            d: leafPath(at, angle, size, leafRand),
            vein: veinPath(at, angle, size),
            weight: 0.7,
            kind: 'leaf',
            solid: true,
            leafKey: `${key}/${c}/${k}`,
            sectionId,
          });
        } else if (k % 8 === 0) {
          // Fallen: one leaf in eight, lying flat in a thin band along the
          // ground under the branch it fell from, drawn a little toward the
          // trunk, the way leaves gather under a tree. Enough to read as leaf
          // litter, not so many that a badly-faded course is a carpet — one
          // in four was. Scattered down the paper below the ground, they read
          // as confetti (finding 7).
          // Spread wider along the ground and less alike in their lie than
          // when they were filled: as line art, a tight pile of outlines read
          // as one grey tangle.
          const x = Math.min(width - 8, Math.max(8, host.at.x * 0.85 + baseX * 0.15 + (fallX - 0.5) * 26));
          const y = baseY + 0.6 + fallY * 2.4;
          const lie = (fallTurn < 0.5 ? -1 : 1) * (Math.PI / 2 + (fallTurn - 0.5) * 0.45);
          limbs.push({
            d: leafPath({ x, y }, lie, length * FALLEN_SCALE, leafRand),
            // The same leaf as on the branch: outline and vein, no fill
            // (Testing 4: "line art like the trees … a line in the middle").
            vein: veinPath({ x, y }, lie, length * FALLEN_SCALE),
            weight: 0.7,
            kind: 'leaf',
            solid: true,
            fallen: true,
            leafKey: `${key}/${c}/${k}`,
            sectionId,
          });
        }
      }
    }
  };


  sections.forEach((section) => {
    const held = clamp01(section.mastery);
    const learned = Math.max(held, clamp01(section.learned ?? held));
    leafy(section.id, anchorsBySection.get(section.id) ?? [], twigsBySection.get(section.id) ?? [], traits.clumps, held, learned, section.id, [0.75, 0.55]);
  });

  /* ---- fit: a broad habit can reach past the drawing's edges, and the
     edge would cut it off. Narrow the whole tree about its trunk just enough
     to fit, judged by the wood plus a clump's reach so that the measure never
     depends on how much is in leaf — a tree must not change width as it is
     learned. The reach is a clump's at the old leaf size, plus what its
     largest leaf grew by at LEAF_SCALE: without it, a quarter of trees in
     full leaf ran leaves past the sheet's side, cut off by its edge in the
     large tree (docs/proposals/tree.md §5). ---- */
  const PAIR = /(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g;
  const xs = limbs.filter((l) => l.kind !== 'leaf').flatMap((l) => [...l.d.matchAll(PAIR)].map((m) => Number(m[1])));
  const reach = traits.clumpSize * 1.3 + traits.leafLength * 1.4 * (LEAF_SCALE - 1);
  const left = baseX - (Math.min(...xs) - reach);
  const right = Math.max(...xs) + reach - baseX;
  const k = Math.min(1, (baseX - 2) / left, (width - 2 - baseX) / right);
  if (k < 1) {
    const narrow = (_: string, x: string, y: string) => `${round(baseX + (Number(x) - baseX) * k)} ${y}`;
    for (const limb of limbs) {
      limb.d = limb.d.replace(PAIR, narrow);
      // A vein narrows with its leaf, or it would stand off the leaf it is drawn in.
      if (limb.vein) limb.vein = limb.vein.replace(PAIR, narrow);
      // The strokes narrow with the outlines. Narrowing the trunk's outline
      // and not the leader's stroke left the leader wider than the trunk it
      // grows from: the bulge where they meet, on every tree broad enough to
      // be fitted (the coordinator, 2026-11-06).
      limb.weight = Math.round(limb.weight * k * 100) / 100;
    }
  }

  return { width, height, limbs };
}
