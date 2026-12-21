import { describe, it, expect } from 'vitest';
import { boxEdgePoint, crossesParts, drawsAsRing, flowRows, labelLines, laneShape, lineGap, linkShape, placeLabels, ringPositions, whatIfEffect, type Rect } from '@/lib/lecture/diagram';
import type { DiagramWhatIf, FlowDiagram } from '@/schema/diagram';

/** Builds a flow from part ids and `a>b` link specs (`a|b` makes a blocks link). */
function make(ids: string[], links: string[]): FlowDiagram {
  return {
    kind: 'flow',
    parts: ids.map((id) => ({ id, label: id })),
    links: links.map((s) => {
      const blocks = s.includes('|');
      const [from, to] = s.split(blocks ? '|' : '>');
      return { id: `${from}>${to}`, from, to, kind: blocks ? ('blocks' as const) : ('leads' as const) };
    }),
    what_ifs: [],
  };
}

const wi = (breaks: string[], affects?: string[]): DiagramWhatIf => ({ ask: 'q', breaks, ...(affects ? { affects } : {}), then: 't' });
const sorted = (s: Set<string>) => [...s].sort();

describe('whatIfEffect', () => {
  const chain = make(['A', 'B', 'C', 'D'], ['A>B', 'B>C', 'C>D']);

  it('breaking a part affects everything downstream and not upstream', () => {
    const e = whatIfEffect(chain, wi(['B']));
    expect(sorted(e.brokenParts)).toEqual(['B']);
    expect(sorted(e.affected)).toEqual(['C', 'D']);
  });

  it('breaking a link affects the target and what follows', () => {
    const e = whatIfEffect(chain, wi(['B>C']));
    expect(e.brokenParts.size).toBe(0);
    expect(sorted(e.brokenLinks)).toEqual(['B>C']);
    expect(sorted(e.affected)).toEqual(['C', 'D']);
  });

  it('breaking a part also marks its outgoing links broken', () => {
    const e = whatIfEffect(chain, wi(['B']));
    expect(sorted(e.brokenLinks)).toEqual(['B>C']);
  });

  it('explicit affects overrides the walk and excludes broken parts', () => {
    const e = whatIfEffect(chain, wi(['B'], ['B', 'D']));
    expect(sorted(e.affected)).toEqual(['D']);
    expect(sorted(e.brokenParts)).toEqual(['B']);
    const none = whatIfEffect(chain, wi(['B'], []));
    expect(none.affected.size).toBe(0);
  });

  it('a part fed by another working link is not affected', () => {
    const d = make(['A', 'B', 'C'], ['A>C', 'B>C']);
    const e = whatIfEffect(d, wi(['A']));
    expect(e.affected.size).toBe(0);
    // Break both feeders and C goes.
    const both = whatIfEffect(d, wi(['A', 'B']));
    expect(sorted(both.affected)).toEqual(['C']);
  });

  it('a blocks link carries no loss forward', () => {
    const d = make(['A', 'B', 'C'], ['A|B', 'B>C']);
    const e = whatIfEffect(d, wi(['A']));
    expect(e.affected.size).toBe(0);
    expect(sorted(e.brokenLinks)).toEqual(['A>B']);
  });
});

describe('flowRows', () => {
  it('puts an outside input beside what it acts on, not at the top of the figure', () => {
    // Calcium out of a muscle cell: three pumps act on the fourth step of a chain.
    const { rows } = flowRows(make(['start', 'a', 'b', 'c', 'end', 'pump1', 'pump2', 'pump3'], ['start>a', 'a>b', 'b>c', 'c>end', 'pump1|c', 'pump2|c', 'pump3|c']));
    expect(rows[0]).toEqual(['start']);
    // Three a row at most, so the third stops a row higher.
    expect(rows[2]).toEqual(expect.arrayContaining(['b', 'pump1', 'pump2']));
    expect(rows[1]).toEqual(expect.arrayContaining(['a', 'pump3']));
  });

  it('sets two inputs either side of the part they join, not both to its right', () => {
    const { rows } = flowRows(make(['gen', 'enzyme', 'a0', 'b0', 'a', 'b'], ['gen>enzyme', 'enzyme>a', 'enzyme>b', 'a0>a', 'b0>b']));
    expect(rows[1]).toEqual(['a0', 'enzyme', 'b0']);
    expect(rows[2]).toEqual(['a', 'b']);
  });

  it('keeps the first part written on top, and never draws an input level with or below what it feeds', () => {
    const d = make(['first', 'other', 'x', 'y', 'z'], ['first>z', 'other>x', 'x>y', 'y>z']);
    const { rows } = flowRows(d);
    const at = (id: string) => rows.findIndex((r) => r.includes(id));
    expect(at('first')).toBe(0);
    for (const l of d.links) expect(at(l.from)).toBeLessThan(at(l.to));
    expect(rows.every((r) => r.length > 0)).toBe(true);
  });

  it('puts a chain one part per row in order', () => {
    const { rows, backLinks } = flowRows(make(['A', 'B', 'C'], ['A>B', 'B>C']));
    expect(rows).toEqual([['A'], ['B'], ['C']]);
    expect(backLinks.size).toBe(0);
  });

  it('lays a branch out as A / B C / D', () => {
    const { rows } = flowRows(make(['A', 'B', 'C', 'D'], ['A>B', 'A>C', 'B>D', 'C>D']));
    expect(rows).toEqual([['A'], ['B', 'C'], ['D']]);
  });

  it('marks the closing link of a loop as a back link and still ranks the parts', () => {
    const { rows, backLinks } = flowRows(make(['A', 'B', 'C'], ['A>B', 'B>C', 'C>A']));
    expect([...backLinks]).toEqual(['C>A']);
    expect(rows).toEqual([['A'], ['B'], ['C']]);
  });

  it('puts unlinked parts all in row 0', () => {
    const { rows, backLinks } = flowRows(make(['A', 'B', 'C'], []));
    expect(rows).toEqual([['A', 'B', 'C']]);
    expect(backLinks.size).toBe(0);
  });

  it('ranks a part below its deepest feeder', () => {
    const { rows } = flowRows(make(['A', 'B', 'C'], ['A>B', 'B>C', 'A>C']));
    expect(rows).toEqual([['A'], ['B'], ['C']]);
  });
});

describe('boxEdgePoint', () => {
  const box = { x: 10, y: 20, w: 100, h: 40 }; // centre (60, 40)

  it('exits on the right edge plus pad when the target is to the right', () => {
    const p = boxEdgePoint(box, 500, 40, 3);
    expect(p.x).toBeCloseTo(60 + 50 + 3);
    expect(p.y).toBeCloseTo(40);
  });

  it('exits on the bottom edge when the target is below', () => {
    const p = boxEdgePoint(box, 60, 500, 3);
    expect(p.x).toBeCloseTo(60);
    expect(p.y).toBeCloseTo(40 + 20 + 3);
  });

  it('returns the centre when the target is the centre', () => {
    expect(boxEdgePoint(box, 60, 40)).toEqual({ x: 60, y: 40 });
  });

  it('defaults pad to 3', () => {
    expect(boxEdgePoint(box, 500, 40).x).toBeCloseTo(113);
  });

  it('works with zero pad on a diagonal', () => {
    const p = boxEdgePoint({ x: 0, y: 0, w: 20, h: 20 }, 100, 100, 0);
    expect(p.x).toBeCloseTo(20);
    expect(p.y).toBeCloseTo(20);
  });
});

describe('drawsAsRing', () => {
  it('draws a web where each part feeds the others as a ring (the owner’s triangle, 2026-12-06)', () => {
    const web = make(['emotion', 'cognition', 'physiology'], ['emotion>cognition', 'cognition>emotion', 'cognition>physiology', 'physiology>cognition', 'physiology>emotion', 'emotion>physiology']);
    expect(drawsAsRing(web)).toBe(true);
  });
  it('draws a feedback loop with an inhibitor as a ring', () => {
    expect(drawsAsRing(make(['h', 'p', 'g'], ['h>p', 'p>g', 'g|h']))).toBe(true);
  });
  it('keeps a pathway, a branch and a loop hanging off a chain as rows', () => {
    expect(drawsAsRing(make(['a', 'b', 'c', 'd'], ['a>b', 'b>c', 'c>d']))).toBe(false);
    expect(drawsAsRing(make(['a', 'b', 'c'], ['a>b', 'a>c']))).toBe(false);
    // d is fed by the loop but never feeds back: not every part reaches every other.
    expect(drawsAsRing(make(['a', 'b', 'c', 'd'], ['a>b', 'b>c', 'c>a', 'c>d']))).toBe(false);
  });
  it('keeps a web too big for a ring as rows, and two parts as a line', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    expect(drawsAsRing(make(ids, ids.map((id, i) => `${id}>${ids[(i + 1) % ids.length]}`)))).toBe(false);
    expect(drawsAsRing(make(['a', 'b'], ['a>b', 'b>a']))).toBe(false);
  });
});

describe('labelLines', () => {
  it('keeps a short label whole and breaks a long one at the space nearest its middle', () => {
    expect(labelLines('triggers')).toEqual(['triggers']);
    expect(labelLines('rationalize or regulate')).toEqual(['rationalize', 'or regulate']);
    expect(labelLines('raises heart rate and breathing')).toEqual(['raises heart rate', 'and breathing']);
  });
});

/**
 * The labels round a ring, measured: each label's box (as the app sizes it,
 * the face's letters at a generous 6.7px) checked against every part, every
 * other label and every point of every line, the way the owner looks at a
 * drawing on a phone. Rings of 3 to 6 parts, one way round and both ways,
 * at the widths a phone and a narrow window give the drawing.
 */
describe('placeLabels round a ring', () => {
  const LABELS = ['colours', 'can impair', 'rationalize or regulate', 'bodily changes', 'felt as emotion', 'triggers', 'is read as', 'releases Ca2+', 'binds', 'raises heart rate and breathing'];
  const hit = (r: Rect, o: Rect) => r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h;

  function ring(n: number, W: number, twoWay: boolean, labels: string[]) {
    const { points, slot, height } = ringPositions(n, W, twoWay);
    const parts: Rect[] = points.map((p, i) => {
      const w = Math.min(slot, 60 + (i % 3) * 25);
      return { x: p.x - w / 2, y: p.y - 15, w, h: 30 };
    });
    const links: { from: number; to: number; label: string }[] = [];
    let k = 0;
    for (let i = 0; i < n; i++) {
      links.push({ from: i, to: (i + 1) % n, label: labels[k++ % labels.length] });
      if (twoWay) links.push({ from: (i + 1) % n, to: i, label: labels[k++ % labels.length] });
    }
    const center = { x: W / 2, y: height / 2 };
    const shapes = links.map((l) => linkShape(parts[l.from], parts[l.to], { center, twoWay }));
    const sized = links.map((l, i) => {
      const size = (lines: string[]) => ({ w: Math.max(...lines.map((x) => x.length)) * 6.7, h: lines.length * 14 });
      return { id: String(i), shape: shapes[i], sizes: [size(labelLines(l.label)), size(labelLines(l.label, 8))] };
    });
    const placed = [...placeLabels(sized, parts, { w: W, h: height }).values()];
    const rects = placed.map((p) => p.rect);
    return rects.map((r, i) => ({
      onLine: !!placed[i].onLine,
      label: links[i].label,
      part: parts.some((p) => hit(r, p)),
      label2: rects.some((o, j) => j !== i && hit(r, o)),
      // A label set on its own line breaks that line; every other line stays clear of it.
      line: shapes.some((s, j) => !(placed[i].onLine && j === i) && s.line.some((p) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h)),
      out: r.x < 0 || r.y < 0 || r.x + r.w > W || r.y + r.h > height,
      // Nearer another line than its own: a reader cannot tell which it names.
      unclear: shapes.some((s, j) => j !== i && lineGap(r, s.line) < lineGap(r, shapes[i].line) + 4),
    }));
  }

  it('sets every label clear of parts, labels, lines and the edge, one way round', () => {
    for (const n of [3, 4, 5, 6]) for (const W of [300, 340, 390, 430]) {
      const bad = ring(n, W, false, LABELS).filter((x) => x.part || x.label2 || x.line || x.out || x.unclear);
      expect(bad, `${n} parts at ${W}px`).toEqual([]);
    }
  });

  // Six parts with every link both ways is twelve labels round one ring:
  // clear at the width of a big phone, too many for a small one, where the
  // next test still holds (nothing lands on a part or another label).
  it('sets every label clear when the parts are linked both ways, at phone widths', () => {
    const usual = LABELS.filter((l) => l.length <= 24);
    for (const [n, W] of [3, 4, 5].flatMap((n) => [340, 390, 430].map((W) => [n, W])).concat([[6, 430]])) {
      const bad = ring(n, W, true, usual).filter((x) => x.part || x.label2 || x.line || x.out || x.unclear);
      expect(bad, `${n} parts both ways at ${W}px`).toEqual([]);
    }
  });

  it('never sets a label on a part or another label, even with long labels both ways', () => {
    for (const n of [3, 4, 5, 6]) for (const W of [340, 390, 430]) {
      const bad = ring(n, W, true, LABELS).filter((x) => x.part || x.label2);
      expect(bad, `${n} parts both ways at ${W}px`).toEqual([]);
    }
  });

  it('draws the two lines of a two-way pair apart, not on top of each other', () => {
    const a = { x: 0, y: 0, w: 60, h: 30 };
    const b = { x: 200, y: 0, w: 60, h: 30 };
    const center = { x: 130, y: 120 };
    const there = linkShape(a, b, { center, twoWay: true });
    const back = linkShape(b, a, { center, twoWay: true });
    const gap = Math.abs(there.line[20].y - back.line[20].y);
    expect(gap).toBeGreaterThan(20);
  });
});

describe('ringPositions keeps the two bottom parts of an odd ring apart', () => {
  // Five steps at a phone's width once sat 6px apart, and the arrow between
  // the two at the bottom pointed back the way the cycle runs.
  it.each([
    [5, 320],
    [5, 350],
    [7, 350],
    [5, 600],
  ])('%i parts at %ipx', (n, W) => {
    const { points, slot } = ringPositions(n, W);
    const box = (i: number): Rect => ({ x: points[i].x - slot / 2, y: points[i].y - 20, w: slot, h: 40 });
    const [a, b] = [Math.floor(n / 2), Math.floor(n / 2) + 1];
    expect(box(a).x - (box(b).x + slot)).toBeGreaterThanOrEqual(n === 7 ? 25 : 38);
    const shape = linkShape(box(a), box(b), { center: { x: W / 2, y: 150 } });
    expect(shape.dir.x).toBeLessThan(0);
  });
});

describe('lines that keep to the gaps', () => {
  // Breathing control, 2026-12-17: a line from the top row to the third ran
  // slantwise through "Carotid and aortic body chemoreceptors" in the row between.
  const top: Rect = { x: 200, y: 0, w: 140, h: 40 };
  const between: Rect = { x: 120, y: 80, w: 150, h: 60 };
  const waypoint: Rect = { x: 282, y: 98, w: 12, h: 24 };
  const bottom: Rect = { x: 60, y: 180, w: 160, h: 40 };

  it('a straight line through the waypoint still cuts the part beside it', () => {
    const direct = linkShape(top, bottom, { via: [{ x: waypoint.x + waypoint.w / 2, y: waypoint.y + waypoint.h / 2 }] });
    expect(crossesParts(direct.line, [between])).toBe(true);
  });

  it('the lane goes down the gaps and past the part, into the top of its target', () => {
    const lane = laneShape(
      top,
      bottom,
      { from: { top: 0, bottom: 40 }, to: { top: 180, bottom: 220 } },
      [{ x: waypoint.x + waypoint.w / 2, top: 80, bottom: 140 }],
    );
    expect(crossesParts(lane.line, [between])).toBe(false);
    expect(lane.end.y).toBeLessThan(bottom.y);
    expect(lane.dir.y).toBeGreaterThan(0);
  });
});

describe('a label whose only clear place is far from its line', () => {
  it('is set on its own line instead, so it is not read as another one’s', () => {
    const part = (x: number, y: number, w: number) => ({ x, y, w, h: 24 });
    const [top, left, right] = [part(100, 0, 140), part(0, 70, 130), part(262, 70, 78)];
    const at = (b: Rect) => linkShape(top, b, {});
    const shapes = [at(left), at(right)];
    // Words too wide for the gaps beside the short arrow.
    const placed = placeLabels([{ id: 'r', shape: shapes[1], sizes: [{ w: 52, h: 14 }] }], [top, left, right, part(300, 24, 40)], { w: 340, h: 200 }, shapes.map((s) => s.line));
    const l = placed.get('r')!;
    expect(lineGap(l.rect, shapes[1].line)).toBeLessThanOrEqual(14);
  });
});

describe('a label on its own short arrow', () => {
  it('never covers the arrow: its head and some of its line stay in sight', () => {
    const [parent, child] = [{ x: 92, y: 0, w: 79, h: 28 }, { x: 19, y: 72, w: 133, h: 28 }];
    const shape = linkShape(parent, child, {});
    const { rect: r } = placeLabels([{ id: 'l', shape, sizes: [{ w: 62, h: 28 }] }], [parent, child], { w: 340, h: 110 }).get('l')!;
    const hidden = shape.line.filter((p) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h);
    expect(hidden.length / shape.line.length).toBeLessThan(0.5);
  });
});
