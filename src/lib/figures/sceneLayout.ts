import { stateAt, type SceneDiagram, type ScenePlace, type SceneThing } from './scene';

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
/** One row of things resting in a place (`seats`). */
const ROW = 22;
/** The least room a lying tube's things need beside its name. */
const BESIDE = 40;
/** The room a lying tube of this width leaves its things beside its name. */
const besideRoom = (p: ScenePlace, w: number) => w - textWidth(p.label, 12.5) - 28;
/** Between two rows of places joined by a named path: room for the name ("basolateral membrane"). */
const GUTTER = 18;

export type Box = { x: number; y: number; w: number; h: number };
export type Pt = { x: number; y: number };

type SceneLayout = {
  W: number;
  H: number;
  box: Record<string, Box>;
  /** Each place's name, broken to fit, and where its first line sits (centred on x). */
  label: Record<string, { lines: string[]; x: number; y: number; small: boolean }>;
  /** Each path's ends on the edges of its places, and where its words go (one line, or two when one has no room). */
  path: { from: string; to: string; a: Pt; b: Pt; label?: { text: string; x: number; y: number; lines?: string[] } }[];
  /** Where a place's things rest, when not its whole box: a lying tube keeps its name at one end. */
  seat: Record<string, Box>;
  /** Each place's slots, in order: every thing that ever rests there, and how wide it is drawn at its widest. */
  slot: Record<string, { ids: string[]; widths: number[] }>;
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
  const insetOf = (p: ScenePlace) => (p.in ? 7 : p.shape === 'tube' ? 8 : 5);
  // Which way a tube runs is set by its cells before any row grows, so growing never turns it.
  const lying = (p: ScenePlace) => p.shape === 'tube' && p.span[0] * cw > p.span[1] * CELL_H;
  const standing = (p: ScenePlace) => p.shape === 'tube' && !lying(p);
  const parentOf = (p: ScenePlace) => (p.in ? scene.places.find((q) => q.id === p.in) : undefined);
  const childrenOf = (p: ScenePlace) => scene.places.filter((q) => q.in === p.id);

  // Each place's name, broken to fit its width (which the grid alone sets).
  const nameLines: Record<string, string[]> = {};
  for (const p of scene.places) {
    const size = p.in ? 11.5 : 12.5;
    const w = p.span[0] * cw - 2 * insetOf(p);
    const free = childrenOf(p).length ? freeCell(p, childrenOf(p)) : undefined;
    // A standing tube is 30 across, so its name takes the width of its cells.
    const room = free ? cw - 12 : standing(p) ? p.span[0] * cw - 8 : w - 10;
    nameLines[p.id] = wrapWords(p.label, Math.max(5, Math.floor(room / (size * 0.55))));
  }

  // Each place's slots: every thing that ever rests there, in the file's
  // order, each with the widest it is drawn (its chip or a later label). A
  // thing keeps its slot while others come and go, so an arrow from where it
  // was never starts at a neighbour that slid into its place (Cl⁻ seeming to
  // turn into glucose, 12-20). Every step is counted, with each agent
  // blocked too, so a place is tall enough for all of them and its things
  // never climb onto its name (300 mOsm over "Proximal tubule").
  const slot: SceneLayout['slot'] = {};
  const widest = new Map<string, number>();
  const blocks = [undefined, ...scene.agents.map((a) => a.name)];
  for (const b of blocks)
    for (let k = 0; k <= scene.steps.length; k++) {
      const st = stateAt(scene, k, b ? new Set([b]) : new Set());
      for (const t of scene.things) {
        const at = st.at[t.id];
        if (!at) continue;
        widest.set(t.id, Math.max(widest.get(t.id) ?? 0, thingWidth(t, st.label[t.id])));
        const sl = (slot[at] ??= { ids: [], widths: [] });
        if (!sl.ids.includes(t.id)) sl.ids.push(t.id);
      }
    }
  const most: Record<string, number> = {};
  for (const [id, sl] of Object.entries(slot)) {
    const order = scene.things.map((t) => t.id);
    sl.ids.sort((x, y) => order.indexOf(x) - order.indexOf(y));
    sl.widths = sl.ids.map((t) => widest.get(t)!);
    const p = scene.places.find((q) => q.id === id);
    if (!p) continue;
    const beside = besideRoom(p, p.span[0] * cw - 2 * insetOf(p));
    const width = lying(p) && beside >= BESIDE ? beside : seatWidth(p, childrenOf(p), cw) - 2 * insetOf(p);
    most[id] = packRows(width, sl.widths).length;
  }

  // Rows of the grid grow to hold their places; a named path between two
  // rows opens a gutter for its name.
  const rowH = Array.from({ length: rows }, () => CELL_H);
  const gap = Array.from({ length: rows }, () => 0);
  for (const path of scene.paths) {
    if (!path.label) continue;
    const a = scene.places.find((q) => q.id === path.from);
    const b = scene.places.find((q) => q.id === path.to);
    if (!a || !b || a.in || b.in) continue;
    const across = a.at[0] < b.at[0] + b.span[0] && b.at[0] < a.at[0] + a.span[0];
    const [top, low] = a.at[1] < b.at[1] ? [a, b] : [b, a];
    if (across && top.at[1] + top.span[1] === low.at[1]) gap[low.at[1] - 1] = GUTTER;
  }
  const need = (p: ScenePlace): number => {
    const r = most[p.id] ?? 0;
    // A lying tube too short for its name and its things carries its name above it.
    // Beside its name, things that fill it stack above it: the row grows for them too.
    if (lying(p)) {
      if (!r) return 0;
      if (besideRoom(p, p.span[0] * cw - 2 * insetOf(p)) >= BESIDE) return r > 1 ? 30 + 2 * ((r - 1) * ROW + 4) + 2 * insetOf(p) : 0;
      return 30 + 2 * (nameLines[p.id].length * LINE + 10 + (r - 1) * ROW) + 2 * insetOf(p);
    }
    const lines = nameLines[p.id].length;
    const kids = childrenOf(p);
    // A place with places inside it names itself in a free cell; its things share its lower row.
    const nameH = kids.length ? 0 : 20 + (lines - 1) * LINE + 6;
    const own = r ? nameH + 24 + (r - 1) * ROW : nameH + 10;
    return own + 2 * insetOf(p) + (parentOf(p) ? 2 * insetOf(parentOf(p)!) : 0);
  };
  const order = [...scene.places].sort((a, b) => a.span[1] - b.span[1]);
  for (const p of order) {
    const r0 = p.at[1];
    const r1 = Math.min(rows, r0 + p.span[1]);
    let have = 0;
    for (let r = r0; r < r1; r++) have += rowH[r] + (r < r1 - 1 ? gap[r] : 0);
    const short = need(p) - have;
    if (short > 0) for (let r = r0; r < r1; r++) rowH[r] += short / (r1 - r0);
  }
  const top: number[] = [];
  let y = PAD;
  for (let r = 0; r < rows; r++) {
    top.push(y);
    y += rowH[r] + gap[r];
  }
  const H = y - gap[rows - 1] + PAD;

  const box: Record<string, Box> = {};
  for (const p of scene.places) {
    const inset = insetOf(p);
    const r1 = Math.min(rows, p.at[1] + p.span[1]) - 1;
    const b = { x: PAD + p.at[0] * cw + inset, y: top[p.at[1]] + inset, w: p.span[0] * cw - 2 * inset, h: top[r1] + rowH[r1] - top[p.at[1]] - 2 * inset };
    if (p.shape === 'tube') {
      // A tube runs the long way of its cells, 30 across.
      if (!lying(p)) {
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
  const seat: SceneLayout['seat'] = {};
  for (const p of scene.places) {
    const b = box[p.id];
    const small = !!p.in;
    const lines = nameLines[p.id];
    const kids = childrenOf(p);
    const free = kids.length ? freeCell(p, kids) : undefined;
    if (free) {
      const cx = PAD + (free[0] + 0.5) * cw;
      const cy = top[free[1]] + rowH[free[1]] / 2;
      label[p.id] = { lines, x: cx, y: cy - ((lines.length - 1) * LINE) / 2 + 4, small };
    } else if (lying(p)) {
      // Its name at the near end, its things along the rest.
      const w = textWidth(p.label, 12.5);
      const c = centre(b);
      if (besideRoom(p, b.w) >= BESIDE) {
        label[p.id] = { lines: [p.label], x: b.x + 14 + w / 2, y: c.y + 4, small };
        seat[p.id] = { ...b, x: b.x + w + 24, w: b.w - w - 28 };
      } else if (most[p.id]) {
        // Too short for both: its name above it, its things along all of it.
        // Its things stack above it when they fill it, so the name goes above them.
        label[p.id] = { lines, x: c.x, y: b.y - 7 - (lines.length - 1) * LINE - (most[p.id] - 1) * ROW, small };
      } else label[p.id] = { lines, x: c.x, y: c.y + 4 - ((lines.length - 1) * LINE) / 2, small };
    } else {
      label[p.id] = { lines, x: b.x + b.w / 2, y: b.y + 16, small };
      // A standing tube's things sit across it, as wide as its cells: chips wider than the tube.
      if (standing(p)) seat[p.id] = { ...b, x: PAD + p.at[0] * cw + 4, w: p.span[0] * cw - 8 };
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
    let words: { text: string; x: number; y: number; lines?: string[] } | undefined;
    if (p.label) {
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
      const n = { x: -u.y, y: u.x };
      // What a name may not touch: a place's outline (inside or out is fine), any
      // place's name, where its things rest, any channel, another path's name,
      // or the edge of the figure.
      const cost = (r: Box) => {
        let c = r.x < 0 || r.x + r.w > SCENE_W || r.y < 0 || r.y + r.h > H ? 1e6 : 0;
        for (const q of scene.places) {
          const bx = box[q.id];
          if (overlap(r, bx) && !containsAll(bx, r)) c += area(r, bx);
          // The rows along a place's lower part where its things sit at its
          // busiest (`seats`): a name there hides under them ("capillary wall"
          // under three CO₂; "basolateral membrane" under Na⁺, 12-20).
          const sb = seat[q.id] ?? bx;
          const n = Math.max(1, most[q.id] ?? 0);
          const row = { x: sb.x, y: sb.y + sb.h - 6 - n * ROW, w: sb.w, h: n * ROW + 2 };
          if (overlap(r, row)) c += area(r, row) * 2;
        }
        for (const nb of [...names, ...taken]) if (overlap(r, nb)) c += area(r, nb) * 2;
        for (const e of ends) c += crossing(r, e.a, e.b) * 40;
        return c;
      };
      // One line first; when no place leaves it clear, two shorter lines.
      const split = p.label.includes(' ') ? halves(p.label) : undefined;
      let best: { t: Pt; r: Box; lines?: string[] } | undefined;
      let bestCost = Infinity;
      for (const lines of split ? [undefined, split] : [undefined]) {
        if (best && bestCost === 0) break;
        const w = Math.max(...(lines ?? [p.label]).map((l) => textWidth(l, 11.5)));
        const h = lines ? 28 : 15;
        const rect = (t: Pt): Box => ({ x: t.x - w / 2 - 2, y: t.y - 11, w: w + 4, h });
        // Beside the line first; where the gap is too narrow for the words, just
        // inside the place the path enters, where it still reads as the path's name.
        const tries: Pt[] = [];
        for (const f of [0.5, 0.35, 0.65]) for (const d of [12, -12, 22, -22, 34, -34]) tries.push({ x: a.x + (b.x - a.x) * f + n.x * d, y: a.y + (b.y - a.y) * f + n.y * d + 4 });
        for (const [e, dir] of [[b, 1], [a, -1]] as const) for (const d of [12, -12, 24, -24]) tries.push({ x: e.x + u.x * dir * (w / 2 + 10) + n.x * d, y: e.y + u.y * dir * (w / 2 + 10) + n.y * d + 4 });
        for (const t of tries) {
          const c = cost(rect(t));
          if (c < bestCost) {
            best = { t, r: rect(t), ...(lines ? { lines } : {}) };
            bestCost = c;
          }
          if (c === 0) break;
        }
      }
      if (best) {
        words = { text: p.label, x: best.t.x, y: best.t.y, ...(best.lines ? { lines: best.lines } : {}) };
        taken.push(best.r);
      }
    }
    path.push({ from: p.from, to: p.to, a, b, ...(words ? { label: words } : {}) });
  });
  return { W: SCENE_W, H, box, label, path, seat, slot };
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

/** A path's name in two lines, broken at the space nearest its middle. */
function halves(text: string): string[] {
  const mid = text.length / 2;
  let at = -1;
  for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i;
  return [text.slice(0, at), text.slice(at + 1)];
}

/** How wide a place's row of things can be, in grid units: its lower row less the cells its inside places cover. */
function seatWidth(p: ScenePlace, children: ScenePlace[], cw: number): number {
  if (!children.length) return p.span[0] * cw;
  const r = p.at[1] + p.span[1] - 1;
  let best = 0;
  let run = 0;
  for (let c = p.at[0]; c < p.at[0] + p.span[0]; c++) {
    const covered = children.some((q) => c >= q.at[0] && c < q.at[0] + q.span[0] && r >= q.at[1] && r < q.at[1] + q.span[1]);
    run = covered ? 0 : run + 1;
    best = Math.max(best, run);
  }
  return Math.max(best, 1) * cw;
}

/** Things packed left to right into rows no wider than `width` (less a margin), a new row when one is full. */
function packRows(width: number, widths: number[]): number[][] {
  const gap = 4;
  const rows: number[][] = [[]];
  let used = 0;
  widths.forEach((w, j) => {
    if (used && used + gap + w > width - 8) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(j);
    used += (used ? gap : 0) + w;
  });
  return rows;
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
  const rows = packRows(b.w, widths);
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
