import { describe, expect, it, vi } from 'vitest';
import { growTree, hashUnit, type Limb, type TreeSection, LEADER_WIDTH, TAPER_STEP, taperedLimb } from './growTree';

const sections = (n: number, mastery = 0): TreeSection[] =>
  Array.from({ length: n }, (_, i) => ({ id: `s${i}`, weight: 8 + i, mastery }));

const allPaths = (t: ReturnType<typeof growTree>) => t.limbs.map((l) => l.d).join(' ');

describe('growTree — the construction contract', () => {
  /**
   * These are the rules the file states at the top. A stated rule without a
   * test is a wish, and every one of these is a rule whose violation is
   * exactly what makes generated illustration look generated.
   */
  it('draws with curves only — no primitives anywhere', () => {
    const t = growTree('bioc301', sections(9, 1));
    // Every limb is a path; the renderer emits <path> and nothing else.
    expect(t.limbs.every((l) => /^M[-\d.]/.test(l.d))).toBe(true);
    // Curve commands present, and no primitive-shape markup could exist here.
    expect(allPaths(t)).toMatch(/[CQ]/);
    expect(allPaths(t)).not.toMatch(/circle|rect|ellipse/i);
  });

  it('uses three distinct weights, not one', () => {
    const t = growTree('bioc301', sections(9, 1));
    const kinds = new Set(t.limbs.map((l) => l.kind));
    expect(kinds.has('trunk')).toBe(true);
    expect(kinds.has('branch')).toBe(true);
    expect(new Set(t.limbs.map((l) => l.weight)).size).toBeGreaterThan(4);
  });

  it('tapers: the trunk is heavier than anything in the crown', () => {
    const t = growTree('bioc301', sections(9, 1));
    const heaviestTrunk = Math.max(...t.limbs.filter((l) => l.kind === 'trunk').map((l) => l.weight));
    const heaviestLeaf = Math.max(...t.limbs.filter((l) => l.kind === 'leaf').map((l) => l.weight));
    expect(heaviestTrunk).toBeGreaterThan(heaviestLeaf * 3);
  });

  it('grows the same tree for the same course, every time', () => {
    const a = growTree('bioc301', sections(9, 0.5));
    const b = growTree('bioc301', sections(9, 0.5));
    expect(allPaths(a)).toEqual(allPaths(b));
  });

  it('grows a different tree for a different course', () => {
    const a = growTree('bioc301', sections(9, 0.5));
    const b = growTree('phys101', sections(9, 0.5));
    expect(allPaths(a)).not.toEqual(allPaths(b));
  });

  it('is not mirror-symmetric', () => {
    // A tree whose left and right halves carry equal ink is machinery.
    const t = growTree('bioc301', sections(9, 1));
    const xs = allPaths(t).match(/M([-\d.]+) /g)!.map((m) => parseFloat(m.slice(1)));
    const left = xs.filter((x) => x < 100).length;
    const right = xs.filter((x) => x >= 100).length;
    expect(Math.abs(left - right)).toBeGreaterThan(0);
  });
});

describe('growTree — what study changes', () => {
  it('bears no leaves on a course never opened', () => {
    const t = growTree('bioc301', sections(9, 0));
    expect(t.limbs.filter((l) => l.kind === 'leaf')).toHaveLength(0);
  });

  it('bears more leaves the better the course is known', () => {
    const counts = [0, 0.3, 0.7, 1].map(
      (m) => growTree('bioc301', sections(9, m)).limbs.filter((l) => l.kind === 'leaf').length,
    );
    expect(counts[0]).toBeLessThan(counts[1]);
    expect(counts[1]).toBeLessThan(counts[2]);
    expect(counts[2]).toBeLessThan(counts[3]);
  });

  it('leaves an unstudied section bare while its neighbours are in leaf', () => {
    // The honest signal the picture exists to give.
    const mixed: TreeSection[] = [
      { id: 'known', weight: 10, mastery: 1 },
      { id: 'avoided', weight: 10, mastery: 0 },
    ];
    const t = growTree('bioc301', mixed);
    const leaves = t.limbs.filter((l) => l.kind === 'leaf');
    expect(leaves.some((l) => l.sectionId === 'known')).toBe(true);
    expect(leaves.some((l) => l.sectionId === 'avoided')).toBe(false);
  });

  it('keeps the same skeleton however much you study — only foliage moves', () => {
    const bare = growTree('bioc301', sections(9, 0));
    const full = growTree('bioc301', sections(9, 1));
    const wood = (t: ReturnType<typeof growTree>) =>
      t.limbs.filter((l) => l.kind !== 'leaf').map((l) => l.d).join(' ');
    expect(wood(bare)).toEqual(wood(full));
  });

  it('gives every section a limb of its own', () => {
    const t = growTree('bioc301', sections(6, 0.5));
    const withSection = new Set(t.limbs.map((l) => l.sectionId).filter(Boolean));
    expect(withSection.size).toBe(6);
  });

  it('survives a course with one section, and with none', () => {
    expect(() => growTree('x', sections(1, 1))).not.toThrow();
    expect(growTree('x', []).limbs.length).toBeGreaterThan(0);
  });
});

describe('growTree — foliage is mass, not decoration', () => {
  /**
   * The complaint these exist for: every species still read as a bare winter
   * skeleton however well the course was known, because foliage was a few
   * dozen transparent outlines and nothing ever hid the wood behind it.
   */
  it('carries enough leaves to read as a canopy, not a scatter', () => {
    const t = growTree('bioc301', sections(9, 1));
    expect(t.limbs.filter((l) => l.kind === 'leaf').length).toBeGreaterThan(300);
  });

  it('marks foliage as solid, so it occludes the branches behind it', () => {
    const t = growTree('bioc301', sections(9, 1));
    const leaves = t.limbs.filter((l) => l.kind === 'leaf');
    expect(leaves.every((l) => l.solid)).toBe(true);
    // Wood stays stroke-only, the same language as the icon set.
    expect(t.limbs.filter((l) => l.kind !== 'leaf').every((l) => !l.solid)).toBe(true);
  });

  it('draws foliage after the wood, so paint order can occlude', () => {
    const t = growTree('bioc301', sections(9, 1));
    const lastWood = t.limbs.map((l) => l.kind).lastIndexOf('branch');
    const firstLeaf = t.limbs.findIndex((l) => l.kind === 'leaf');
    expect(firstLeaf).toBeGreaterThan(lastWood);
  });


});

describe('growTree — fading', () => {
  const leavesOf = (t: ReturnType<typeof growTree>, id: string) =>
    t.limbs.filter((l) => l.kind === 'leaf' && l.sectionId === id).map((l) => l.d);
  const one = (mastery: number, learned?: number): TreeSection[] => [
    { id: 'a', weight: 10, mastery, learned },
    { id: 'b', weight: 10, mastery: 0.6 },
  ];

  it('moves no leaf in one section when another section changes', () => {
    const before = leavesOf(growTree('c', one(0.2)), 'b');
    const after = leavesOf(growTree('c', one(0.9)), 'b');
    expect(after).toEqual(before);
  });

  it('regrows exactly the leaves that fell', () => {
    const fresh = growTree('c', one(1, 1));
    const faded = growTree('c', one(0.3, 1));
    const reviewed = growTree('c', one(1, 1));
    expect(leavesOf(reviewed, 'a')).toEqual(leavesOf(fresh, 'a'));
    expect(leavesOf(faded, 'a')).not.toEqual(leavesOf(fresh, 'a'));
  });

  it('never goes bare once studied, however faded', () => {
    const t = growTree('c', one(0, 0.8));
    const onTree = t.limbs.filter((l) => l.kind === 'leaf' && l.sectionId === 'a');
    expect(onTree.length).toBeGreaterThan(0);
  });

  it('puts what faded on the ground, and nothing there when nothing has', () => {
    const ground = (t: ReturnType<typeof growTree>) =>
      t.limbs.filter((l) => l.kind === 'leaf' && l.sectionId === 'a' && Number(/^M-?[\d.]+ (-?[\d.]+)/.exec(l.d)![1]) > t.height - 14);
    expect(ground(growTree('c', one(0.8)))).toHaveLength(0);
    expect(ground(growTree('c', one(0.1, 0.8))).length).toBeGreaterThan(0);
  });

  it('draws a section never studied as bare wood', () => {
    expect(leavesOf(growTree('c', one(0)), 'a')).toHaveLength(0);
  });
});

describe('growTree — the base', () => {
  const t = growTree('base', sections(6, 0.5));

  it('draws the trunk as one filled outline, not a stack of strokes', () => {
    const ink = t.limbs.filter((l) => l.ink);
    expect(ink).toHaveLength(1);
    expect(ink[0].d.endsWith('Z')).toBe(true);
  });

  it('keeps every root and the ground line at or above the ground', () => {
    // The first roots left the trunk partway up and a small one dipped under
    // the ground line: a tripod with a stray tick.
    const ys = t.limbs
      .filter((l) => !l.sectionId && !l.solid && !l.ink)
      .flatMap((l) => [...l.d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => Number(m[2])));
    expect(Math.max(...ys)).toBeLessThanOrEqual(t.height - 14 + 1);
  });
});

describe('growTree — the outline of what was known', () => {
  const secs = (held: number, learned: number): TreeSection[] => [
    { id: 'a', weight: 12, mastery: held, learned },
    { id: 'b', weight: 10, mastery: 0.5 },
  ];
  const of = (t: ReturnType<typeof growTree>, pick: (l: Limb) => boolean | undefined) =>
    t.limbs.filter((l) => l.sectionId === 'a' && pick(l));

  it('has no outline where nothing has faded', () => {
    expect(of(growTree('g', secs(0.9, 0.9)), (l) => l.ghost)).toHaveLength(0);
  });

  it('outlines exactly the leaves that fell, where they grew', () => {
    const fresh = growTree('g', secs(0.9, 0.9));
    const faded = growTree('g', secs(0.3, 0.9));
    const onTree = (t: ReturnType<typeof growTree>) => of(t, (l) => l.solid && !l.fallen);
    const ghosts = of(faded, (l) => l.ghost);
    expect(ghosts.length).toBeGreaterThan(0);
    // Every leaf of the fresh crown is either still on the faded tree or
    // outlined in its place — and an outline is the leaf as it was.
    expect(onTree(faded).length + ghosts.length).toBe(onTree(fresh).length);
    const freshPaths = new Set(onTree(fresh).map((l) => l.d));
    for (const g of ghosts) expect(freshPaths.has(g.d)).toBe(true);
  });
});

describe('growTree — every branch is a section', () => {
  it('grows no leaf that belongs to no section', () => {
    const t = growTree('lead', sections(5, 0.8));
    expect(t.limbs.filter((l) => l.kind === 'leaf' && !l.sectionId)).toHaveLength(0);
  });

  it('grows the last section as the leader, with a main line that can be selected', () => {
    const t = growTree('lead', sections(5, 0.8));
    const spine = t.limbs.filter((l) => l.sectionId === 's4' && l.spine && l.kind === 'branch');
    expect(spine.length).toBeGreaterThan(0);
  });
});

describe('each course grows its own habit', () => {
  // Horizontal reach of the bare crown, from the path coordinates.
  const reach = (seed: string) => {
    const t = growTree(seed, Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, weight: 20, mastery: 0 })));
    const xs = t.limbs
      .filter((l) => l.kind !== 'leaf')
      .flatMap((l) => [...l.d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1])));
    return Math.max(...xs) - Math.min(...xs);
  };

  it('some courses are upright and narrow, others broad', () => {
    const widths = Array.from({ length: 20 }, (_, i) => reach(`course-${i}`));
    // Look C (2026-11-07) opens every crown out, the narrowest of these from
    // 105 units to about 129, and the broadest are fitted to the sheet with
    // room for the larger leaves: the spread is about 34 where it was 62.
    expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(28);
  });

  it('stays inside the drawing', () => {
    for (let i = 0; i < 40; i++) expect(reach(`course-${i}`)).toBeLessThanOrEqual(200);
  });
});

describe('the joins (the coordinator, 2026-11-06: a bulge where the trunk meets the leader)', () => {
  const sections = Array.from({ length: 11 }, (_, i) => ({ id: `s${i}`, weight: 6 + ((i * 7) % 11), mastery: 0.5 }));

  it('ends the trunk as wide as the leader starts', () => {
    for (const seed of ['bioc301', 'lecture-a', 'motion']) {
      const tree = growTree(seed, sections);
      // The trunk is one outline: down its left side, a point over the top,
      // up its right. Its anchors either side of the top give its width there.
      const anchors = [...tree.limbs.find((l) => l.ink)!.d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)(?=[CZ]|$)/g)].map((m) => ({
        x: Number(m[1]),
        y: Number(m[2]),
      }));
      const topIndex = anchors.reduce((best, p, i) => (p.y < anchors[best].y ? i : best), 0);
      const width = Math.hypot(anchors[topIndex - 1].x - anchors[topIndex + 1].x, anchors[topIndex - 1].y - anchors[topIndex + 1].y);
      // Narrowed to fit or not, the trunk ends as wide as the leader's stroke.
      const leader = tree.limbs.find((l) => l.sectionId === 's10' && l.spine)!;
      expect(leader.weight).toBeLessThanOrEqual(LEADER_WIDTH);
      expect(Math.abs(width - leader.weight)).toBeLessThan(0.15);
    }
  });

  it('tapers a limb in steps too small to see, its pieces meeting on one curve', () => {
    const points = Array.from({ length: 7 }, (_, i) => ({ x: 100 + i * 6 + i * i * 0.8, y: 200 - i * 9 }));
    for (const [from, to] of [
      [2.6, 1.43],
      [1.6, 0.88],
      [1.0, 0.55],
    ]) {
      const pieces = taperedLimb(points, from, to, 'branch');
      for (let i = 1; i < pieces.length; i++) {
        expect(Math.abs(pieces[i - 1].weight - pieces[i].weight)).toBeLessThanOrEqual(TAPER_STEP + 1e-9);
        // Where one piece ends the next begins, leaving in the same direction:
        // the last control point, the join and the next first control point in a line.
        const prev = (pieces[i - 1].d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
        const next = (pieces[i].d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
        const join = { x: prev.at(-2)!, y: prev.at(-1)! };
        expect({ x: next[0], y: next[1] }).toEqual(join);
        const into = { x: join.x - prev.at(-4)!, y: join.y - prev.at(-3)! };
        const out = { x: next[2] - join.x, y: next[3] - join.y };
        const turn = Math.abs(Math.atan2(into.x * out.y - into.y * out.x, into.x * out.x + into.y * out.y));
        expect(turn).toBeLessThan(0.05);
      }
    }
  });
});

describe('the look the owner chose (2026-11-07, look C of docs/proposals/tree.md)', () => {
  const numbers = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  // A section well learned and mostly forgotten: leaves on the branch, lost
  // ones outlined where they grew, and fallen ones on the ground.
  const faded = growTree('c', [
    { id: 'a', weight: 12, mastery: 0.2, learned: 1 },
    { id: 'b', weight: 10, mastery: 0.6 },
  ]);

  it('gives every leaf a vein, on the branch, lost or lying on the ground (Testing 4), and no wood one', () => {
    const onTree = faded.limbs.filter((l) => l.kind === 'leaf' && l.solid && !l.fallen);
    const fallen = faded.limbs.filter((l) => l.fallen);
    const ghosts = faded.limbs.filter((l) => l.ghost);
    expect(onTree.length).toBeGreaterThan(0);
    expect(fallen.length).toBeGreaterThan(0);
    expect(ghosts.length).toBeGreaterThan(0);
    // A leaf falling is drawn from its ghost: the same leaf, vein and all.
    expect([...onTree, ...fallen, ...ghosts].every((l) => l.vein)).toBe(true);
    expect(faded.limbs.filter((l) => l.kind !== 'leaf').some((l) => l.vein)).toBe(false);
  });

  it('roots every leaf on the branch on its section’s wood: none hangs in the air (Testing 2)', () => {
    // Each leaf's stalk, the first point of its outline, must lie on a stroke
    // of its own section's wood (within that stroke's half-width and a hair),
    // over many trees, narrowed ones included.
    const PAIR = /(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g;
    const pointsOf = (d: string) => [...d.matchAll(PAIR)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
    const distToRun = (p: { x: number; y: number }, run: { x: number; y: number }[]) => {
      let best = Infinity;
      for (let i = 1; i < run.length; i++) {
        const a = run[i - 1];
        const b = run[i];
        const vx = b.x - a.x;
        const vy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy || 1)));
        best = Math.min(best, Math.hypot(a.x + vx * t - p.x, a.y + vy * t - p.y));
      }
      return best;
    };
    let checked = 0;
    let worst = 0;
    for (const id of ['bioc301', 'psyc351', 'ephe155', 'arborous:first-run:4', 'x1', 'x2', 'x3', 'x4']) {
      const t = growTree(id, sections(7, 1));
      for (const leaf of t.limbs.filter((l) => l.kind === 'leaf' && l.solid && !l.fallen)) {
        const stalk = pointsOf(leaf.d)[0]!;
        const wood = t.limbs.filter((l) => l.kind !== 'leaf' && !l.ink && l.sectionId === leaf.sectionId);
        const d = Math.min(...wood.map((w) => distToRun(stalk, pointsOf(w.d)) - w.weight / 2));
        worst = Math.max(worst, d);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(500);
    // A smoothed stroke runs a little off the points it was drawn through.
    expect(worst).toBeLessThan(0.8);
  });

  it('runs a vein from its leaf’s stalk along its middle, three quarters of the way, in a narrowed tree too', () => {
    // These are broad enough to be narrowed to their sheet: a vein left
    // unnarrowed would stand off the leaf it is drawn in.
    for (const seed of ['bioc301', 'lecture-a', 'motion']) {
      const tree = growTree(seed, sections(11, 1));
      const leaves = tree.limbs.filter((l) => l.vein);
      expect(leaves.length).toBeGreaterThan(100);
      for (const leaf of leaves) {
        // M stalk Q control, tip Q control, stalk.
        const [sx, sy, , , tx, ty] = numbers(leaf.d);
        const [vx0, vy0, vx1, vy1] = numbers(leaf.vein!);
        expect([vx0, vy0]).toEqual([sx, sy]);
        const len = Math.hypot(tx - sx, ty - sy);
        const along = ((vx1 - sx) * (tx - sx) + (vy1 - sy) * (ty - sy)) / (len * len);
        const off = Math.abs((vx1 - sx) * (ty - sy) - (vy1 - sy) * (tx - sx)) / len;
        expect(along).toBeGreaterThan(0.68);
        expect(along).toBeLessThan(0.8);
        expect(off).toBeLessThan(0.25);
      }
    }
  });

  it('draws the ground as one line, under the tree and out either side of it', () => {
    for (const seed of ['bioc301', 'base', 'lecture-a']) {
      const tree = growTree(seed, sections(6, 0.5));
      const ground = tree.limbs.filter((l) => !l.sectionId && l.kind === 'twig');
      expect(ground).toHaveLength(1);
      expect(ground[0].d.match(/M/g)).toHaveLength(1);
      const pts = numbers(ground[0].d);
      const xs = pts.filter((_, i) => i % 2 === 0);
      const ys = pts.filter((_, i) => i % 2 === 1);
      // The trunk's foot: the lowest points of its outline.
      const trunk = numbers(tree.limbs.find((l) => l.ink)!.d);
      const lowest = Math.max(...trunk.filter((_, i) => i % 2 === 1));
      const foot = trunk.filter((_, i) => i % 2 === 0 && trunk[i + 1] > lowest - 1);
      const footX = foot.reduce((n, x) => n + x, 0) / foot.length;
      expect(Math.min(...xs)).toBeLessThan(footX - 35);
      expect(Math.max(...xs)).toBeGreaterThan(footX + 35);
      // At the foot of the trunk, and drawn, not ruled: it rises and dips.
      for (const y of ys) expect(Math.abs(y - (tree.height - 14))).toBeLessThan(1);
      expect(new Set(ys).size).toBeGreaterThan(3);
    }
  });

  it('lays fallen leaves flat in a thin band along the ground, not scattered down the paper', () => {
    const fallen = faded.limbs.filter((l) => l.fallen);
    for (const leaf of fallen) {
      const [sx, sy, , , tx, ty] = numbers(leaf.d);
      expect(sy).toBeGreaterThanOrEqual(faded.height - 14);
      expect(sy).toBeLessThanOrEqual(faded.height - 11);
      // Lying, not standing: much longer than it is tall.
      expect(Math.abs(ty - sy)).toBeLessThan(Math.abs(tx - sx) * 0.3);
    }
  });

  it('takes the twigs’ curve from a point by integers alone, the same in every browser', () => {
    // fract(sin(x) * 43758) multiplies sin's last bits, which browsers do
    // not agree on, by forty thousand.
    const sin = vi.spyOn(Math, 'sin');
    const cos = vi.spyOn(Math, 'cos');
    const v = hashUnit({ x: 12.34, y: 56.78 });
    expect(sin).not.toHaveBeenCalled();
    expect(cos).not.toHaveBeenCalled();
    sin.mockRestore();
    cos.mockRestore();
    // Pinned, because every twig of every course's tree curves by these.
    expect(v).toBe(2375698910 / 2 ** 32);
    expect(hashUnit({ x: 0, y: 0 })).toBe(3972407871 / 2 ** 32);
    expect(hashUnit({ x: -3.5, y: 200.01 })).toBe(4157180131 / 2 ** 32);
    // Below a hundredth, the noise two engines' sines and cosines leave in a
    // point does not reach it; a hundredth does.
    expect(hashUnit({ x: 12.34 + 1e-9, y: 56.78 - 1e-9 })).toBe(v);
    expect(hashUnit({ x: 12.35, y: 56.78 })).not.toBe(v);
    // From 0 to 1, and spread across it.
    const many = Array.from({ length: 2000 }, (_, i) => hashUnit({ x: (i % 50) * 3.7, y: Math.floor(i / 50) * 5.3 }));
    expect(Math.min(...many)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...many)).toBeLessThan(1);
    for (let tenth = 0; tenth < 10; tenth++) {
      const share = many.filter((x) => Math.floor(x * 10) === tenth).length / many.length;
      expect(share).toBeGreaterThan(0.06);
      expect(share).toBeLessThan(0.14);
    }
  });

  it('grows a few leaves for each right answer, not a clump every few answers, and moves none already there', () => {
    // A 20-card section, one card at a time: what a right answer adds to it.
    const on = (mastery: number) =>
      new Map(
        growTree('bioc301', [{ id: 'one', weight: 20, mastery }, ...sections(4, 0.5)])
          .limbs.filter((l) => l.sectionId === 'one' && l.kind === 'leaf' && l.solid && !l.fallen)
          .map((l) => [l.leafKey!, l.d]),
      );
    const steps = Array.from({ length: 21 }, (_, n) => on(n / 20));
    const added = steps.slice(1).map((t, n) => t.size - steps[n].size);
    // Once past the first clump (which the first right answer grows whole),
    // every answer grows something, fewer than a clump. Whole clumps grew 12
    // leaves on every other answer and none on the rest.
    expect(added.slice(2).every((n) => n > 0 && n < 12)).toBe(true);
    // A leaf, once grown, stays where it grew.
    for (let n = 1; n < steps.length; n++) for (const [key, d] of steps[n - 1]) expect(steps[n].get(key)).toBe(d);
  });
});
