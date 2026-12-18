import type { SceneDiagram, ScenePlace, SceneThing } from './scene';

/**
 * Where a scene's places, labels and things go, worked out by the app from
 * the grid alone (lib/figures/scene). Everything is in the drawing's own
 * units, `W` wide, scaled to the screen.
 */
const SCENE_W = 360;
const PAD = 4;
const CELL_H = 82;
/** Line height of a place's name. */
const LINE = 14;

export type Box = { x: number; y: number; w: number; h: number };
export type Pt = { x: number; y: number };

type SceneLayout = {
  W: number;
  H: number;
  box: Record<string, Box>;
  /** Each place's name, broken to fit, and where its first line sits (centred on x). */
  label: Record<string, { lines: string[]; x: number; y: number; small: boolean }>;
  /** Each path's ends on the edges of its places, and where its words go. */
  path: { from: string; to: string; a: Pt; b: Pt; label?: { text: string; x: number; y: number } }[];
};

export const centre = (b: Box): Pt => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** Where the line from a box's centre toward a point leaves the box. */
export function edge(b: Box, to: Pt): Pt {
  const c = centre(b);
  const dx = to.x - c.x;
  const dy = to.y - c.y;
  const s = Math.min(dx ? b.w / 2 / Math.abs(dx) : Infinity, dy ? b.h / 2 / Math.abs(dy) : Infinity);
  return Number.isFinite(s) ? { x: c.x + dx * s, y: c.y + dy * s } : c;
}

/**
 * About how wide text sets in the scene's serif, per character, as a share of
 * its size: close enough to seat chips side by side without measuring, and the
 * same number draws the chip, so the two always agree.
 */
export function textWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += /[₀-₉⁰-⁹⁺⁻]/.test(ch) ? 0.42 : /[A-Z]/.test(ch) ? 0.68 : /[·.,:;il]/.test(ch) ? 0.3 : 0.55;
  return w * size;
}

/** A name broken into lines of at most `max` characters, at spaces. */
function wrapWords(text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    if (line && (line + ' ' + w).length > max) {
      out.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function layoutScene(scene: SceneDiagram): SceneLayout {
  const [cols, rows] = scene.grid;
  const cw = (SCENE_W - 2 * PAD) / cols;
  const H = rows * CELL_H + 2 * PAD;
  const box: Record<string, Box> = {};
  for (const p of scene.places) {
    const inset = p.in ? 7 : p.shape === 'tube' ? 8 : 5;
    const b = { x: PAD + p.at[0] * cw + inset, y: PAD + p.at[1] * CELL_H + inset, w: p.span[0] * cw - 2 * inset, h: p.span[1] * CELL_H - 2 * inset };
    if (p.shape === 'tube') {
      // A tube runs the long way of its cells, 30 across.
      if (b.h > b.w) {
        b.x += (b.w - 30) / 2;
        b.w = 30;
      } else {
        b.y += (b.h - 30) / 2;
        b.h = 30;
      }
    }
    box[p.id] = b;
  }

  const label: SceneLayout['label'] = {};
  for (const p of scene.places) {
    const b = box[p.id];
    const small = !!p.in;
    const size = small ? 11.5 : 12.5;
    const children = scene.places.filter((q) => q.in === p.id);
    // A place with places inside it names itself in a cell none of them covers.
    const free = children.length ? freeCell(p, children) : undefined;
    const room = free ? cw - 12 : p.shape === 'tube' && b.h > b.w ? 200 : b.w - 10;
    const lines = wrapWords(p.label, Math.max(5, Math.floor(room / (size * 0.55))));
    if (free) {
      const cx = PAD + (free[0] + 0.5) * cw;
      const cy = PAD + (free[1] + 0.5) * CELL_H;
      label[p.id] = { lines, x: cx, y: cy - ((lines.length - 1) * LINE) / 2 + 4, small };
    } else if (p.shape === 'tube') {
      const c = centre(b);
      label[p.id] = { lines, x: c.x, y: c.y + 4 - ((lines.length - 1) * LINE) / 2, small };
    } else {
      label[p.id] = { lines, x: b.x + b.w / 2, y: b.y + 16, small };
    }
  }

  // Every channel first, so a path's name can keep clear of all of them.
  const ends = scene.paths.map((p) => {
    const A = box[p.from];
    const B = box[p.to];
    return { a: edge(A, centre(B)), b: edge(B, centre(A)) };
  });
  const names: Box[] = scene.places.map((p) => {
    const l = label[p.id];
    const size = l.small ? 11.5 : 12.5;
    const w = Math.max(...l.lines.map((line) => textWidth(line, size)));
    return { x: l.x - w / 2, y: l.y - size, w, h: l.lines.length * LINE + 2 };
  });
  const taken: Box[] = [];
  const path: SceneLayout['path'] = [];
  scene.paths.forEach((p, i) => {
    const { a, b } = ends[i];
    let words: { text: string; x: number; y: number } | undefined;
    if (p.label) {
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
      const n = { x: -u.y, y: u.x };
      const w = textWidth(p.label, 11.5);
      const rect = (t: Pt): Box => ({ x: t.x - w / 2 - 2, y: t.y - 11, w: w + 4, h: 15 });
      // Beside the line first; where the gap is too narrow for the words, just
      // inside the place the path enters, where it still reads as the path's name.
      const tries: Pt[] = [];
      for (const f of [0.5, 0.35, 0.65]) for (const d of [12, -12, 22, -22, 34, -34]) tries.push({ x: a.x + (b.x - a.x) * f + n.x * d, y: a.y + (b.y - a.y) * f + n.y * d + 4 });
      for (const [e, dir] of [[b, 1], [a, -1]] as const) for (const d of [12, -12, 24, -24]) tries.push({ x: e.x + u.x * dir * (w / 2 + 10) + n.x * d, y: e.y + u.y * dir * (w / 2 + 10) + n.y * d + 4 });
      // What a name may not touch: a place's outline (inside or out is fine), any
      // place's name, any channel, another path's name, or the edge of the figure.
      const cost = (t: Pt) => {
        const r = rect(t);
        let c = r.x < 0 || r.x + r.w > SCENE_W || r.y < 0 || r.y + r.h > H ? 1e6 : 0;
        for (const q of scene.places) {
          const bx = box[q.id];
          if (overlap(r, bx) && !containsAll(bx, r)) c += area(r, bx);
          // The row along a place's lower part where its things sit (`seats`):
          // a name there hides under them ("capillary wall" under three CO₂).
          const row = { x: bx.x, y: bx.y + bx.h - 26, w: bx.w, h: 22 };
          if (overlap(r, row)) c += area(r, row) * 2;
        }
        for (const nb of [...names, ...taken]) if (overlap(r, nb)) c += area(r, nb) * 2;
        for (const e of ends) c += crossing(r, e.a, e.b) * 40;
        return c;
      };
      let best = tries[0];
      let bestCost = Infinity;
      for (const t of tries) {
        const c = cost(t);
        if (c < bestCost) {
          best = t;
          bestCost = c;
        }
        if (c === 0) break;
      }
      words = { text: p.label, x: best.x, y: best.y };
      taken.push(rect(best));
    }
    path.push({ from: p.from, to: p.to, a, b, ...(words ? { label: words } : {}) });
  });
  return { W: SCENE_W, H, box, label, path };
}

const area = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** How many points along a channel (7 wide) fall in a box: 0 when it stays clear. */
function crossing(r: Box, a: Pt, b: Pt): number {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  let hits = 0;
  for (let d = 0; d <= len; d += 3) {
    const x = a.x + ((b.x - a.x) * d) / (len || 1);
    const y = a.y + ((b.y - a.y) * d) / (len || 1);
    if (x > r.x - 3.5 && x < r.x + r.w + 3.5 && y > r.y - 3.5 && y < r.y + r.h + 3.5) hits++;
  }
  return hits;
}

const containsAll = (outer: Box, inner: Box) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

/** The first cell of a place that none of its inside places covers, top row first. */
function freeCell(p: ScenePlace, children: ScenePlace[]): [number, number] | undefined {
  for (let r = p.at[1]; r < p.at[1] + p.span[1]; r++)
    for (let c = p.at[0]; c < p.at[0] + p.span[0]; c++)
      if (!children.some((q) => c >= q.at[0] && c < q.at[0] + q.span[0] && r >= q.at[1] && r < q.at[1] + q.span[1])) return [c, r];
  return undefined;
}

/** How wide a thing is drawn: a dot, or a chip that fits its words. */
export function thingWidth(t: SceneThing, label?: string): number {
  if (!t.chip) return 18;
  return Math.max(24, Math.ceil(textWidth(label ?? t.chip, 11)) + 14);
}

/**
 * Where each thing rests in a place: in rows along its lower part, left to
 * right, a new row above when one is full, so things never sit on each other.
 */
export function seats(whole: Box, widths: number[], inside: Box[] = []): Pt[] {
  const b = seatRow(whole, inside);
  const gap = 4;
  const rows: number[][] = [[]];
  let used = 0;
  widths.forEach((w, j) => {
    if (used && used + gap + w > b.w - 8) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(j);
    used += (used ? gap : 0) + w;
  });
  const out: Pt[] = [];
  rows.forEach((row, r) => {
    const total = row.reduce((a, j) => a + widths[j], 0) + gap * (row.length - 1);
    let x = b.x + b.w / 2 - total / 2;
    for (const j of row) {
      out[j] = { x: x + widths[j] / 2, y: b.y + b.h - 15 - r * 22 };
      x += widths[j] + gap;
    }
  });
  return out;
}

/**
 * The part of a place's lower row that no place inside it covers: things sit
 * there, never on an enzyme's site drawn in the corner (H₂O on carbonic
 * anhydrase, figure step run, 12-18). The widest free stretch wins.
 */
function seatRow(b: Box, inside: Box[]): Box {
  const band = { y: b.y + b.h - 28, h: 26 };
  const cuts = inside
    .filter((c) => c.y < band.y + band.h && band.y < c.y + c.h)
    .map((c) => [c.x - 4, c.x + c.w + 4] as const)
    .sort((x, y) => x[0] - y[0]);
  if (!cuts.length) return b;
  let best = { from: b.x, to: b.x };
  let at = b.x;
  for (const [l, r] of [...cuts, [b.x + b.w, b.x + b.w] as const]) {
    if (l - at > best.to - best.from) best = { from: at, to: Math.min(l, b.x + b.w) };
    at = Math.max(at, r);
  }
  return best.to - best.from < 30 ? b : { ...b, x: best.from, w: best.to - best.from };
}
