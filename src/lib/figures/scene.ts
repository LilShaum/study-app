/**
 * A scene: places, the paths between them, and things that move along the
 * paths step by step (docs/proposals/figure-scenes.md). Air through a bird's
 * sacs and lungs, carbon dioxide into a red blood cell, ions across a
 * membrane, data through a program's parts. The generator names the places
 * on a small grid, the paths, the things and the steps; the app sizes and
 * draws it, plays each step with everything that happens at once moving at
 * once, and asks on it from the steps alone, so the generator writes no
 * coordinates, options or consequences.
 *
 * Places sit on grid cells, never coordinates, so nothing the file says can
 * land a place on another: the overlap fix is in the format.
 */

export type SceneShape = 'zone' | 'box' | 'tube' | 'sac' | 'organ' | 'cell' | 'site';
const SHAPES: readonly SceneShape[] = ['zone', 'box', 'tube', 'sac', 'organ', 'cell', 'site'];

export type ScenePlace = {
  id: string;
  label: string;
  /** In a sentence ("the lungs"), when the label is long or formal. */
  short?: string;
  /** How a move there is said ("out of the bird"); default "to the {short}". */
  to?: string;
  at: [number, number];
  span: [number, number];
  shape: SceneShape;
  /** The place it sits inside (a site in a cell). */
  in?: string;
  /** Draw the one way things cross it, when the steps make that true. */
  showDirection: boolean;
  /** Not offered as an answer (the place things start from, a container). */
  notChoice: boolean;
};
export type ScenePath = { from: string; to: string; label?: string };
export type SceneThing = { id: string; name: string; chip?: string; mark?: string; tone: 1 | 2 | 3 };
export type SceneStep = {
  name: string;
  /** What happens, without naming where anything goes: asked as "Then {cue}." */
  cue?: string;
  note?: string;
  /** `via`: a place it must pass through on the way (out through the exchanger, not straight across). */
  moves: { thing: string; to: string; via?: string }[];
  makes: { from: string[]; into: string[]; at: string }[];
  becomes: { thing: string; label: string }[];
  /** The agent this step needs (an enzyme, a valve). */
  by?: string;
};
export type SceneAgent = { name: string; role: 'speeds' | 'needed' };
export type SceneDiagram = {
  kind: 'scene';
  grid: [number, number];
  places: ScenePlace[];
  paths: ScenePath[];
  things: SceneThing[];
  start: Record<string, string>;
  steps: SceneStep[];
  /** Named as they read after "Block": "carbonic anhydrase", "the sodium pump". */
  agents: SceneAgent[];
  intro?: string;
  point?: string;
  /** The thing the questions follow. */
  focus?: string;
  /** Why two moves happen together, said after the "at the same time" question. */
  together?: string;
  /** What blocking the agent does, said after the block question. */
  blocked?: string;
};

const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const int = (v: unknown): number | undefined => (typeof v === 'number' && Number.isInteger(v) ? v : undefined);
const pair = (v: unknown): [number, number] | undefined => {
  const a = arr(v);
  const x = int(a[0]);
  const y = int(a[1]);
  return a.length === 2 && x != null && y != null ? [x, y] : undefined;
};

/**
 * Reads what the generator wrote, or `undefined` when it cannot be drawn
 * honestly. Places off the grid, or two places (not one inside the other)
 * sharing a cell, drop the scene rather than draw a picture with things on
 * top of each other. Steps that name an unknown thing or place lose that
 * part; a scene with no step left is not a scene.
 */
export function normalizeScene(d: Record<string, unknown>): SceneDiagram | undefined {
  const g = pair(d.grid);
  if (!g || g[0] < 1 || g[1] < 1 || g[0] > 6 || g[1] > 6) return undefined;
  const grid: [number, number] = g;

  const places: ScenePlace[] = [];
  const ids = new Set<string>();
  for (const raw of arr(d.places)) {
    const p = obj(raw);
    const id = str(p.id, 40);
    const label = str(p.label, 60);
    const at = pair(p.at);
    if (!id || !label || !at || ids.has(id)) continue;
    const span = pair(p.span) ?? [1, 1];
    if (span[0] < 1 || span[1] < 1 || at[0] < 0 || at[1] < 0 || at[0] + span[0] > grid[0] || at[1] + span[1] > grid[1]) return undefined;
    const shape = (SHAPES as readonly unknown[]).includes(p.shape) ? (p.shape as SceneShape) : 'box';
    ids.add(id);
    places.push({
      id,
      label,
      ...(str(p.short, 40) ? { short: str(p.short, 40) } : {}),
      ...(str(p.to, 60) ? { to: str(p.to, 60) } : {}),
      at,
      span,
      shape,
      ...(str(p.in, 40) ? { in: str(p.in, 40) } : {}),
      showDirection: p.showDirection === true,
      notChoice: p.notChoice === true,
    });
  }
  // A place inside another must name one that is there and lie within it.
  for (const p of places) {
    if (!p.in) continue;
    const parent = places.find((q) => q.id === p.in);
    if (!parent || !within(p, parent)) delete p.in;
  }
  // No two places on one cell, unless one sits inside the other.
  for (let i = 0; i < places.length; i++)
    for (let j = i + 1; j < places.length; j++) {
      const a = places[i];
      const b = places[j];
      if (a.in === b.id || b.in === a.id) continue;
      if (a.in && a.in === b.in && !cellsMeet(a, b)) continue;
      if (cellsMeet(a, b)) return undefined;
    }
  if (places.length < 2) return undefined;

  const paths: ScenePath[] = [];
  for (const raw of arr(d.paths)) {
    const p = obj(raw);
    const from = str(p.from, 40);
    const to = str(p.to, 40);
    if (!from || !to || from === to || !ids.has(from) || !ids.has(to)) continue;
    paths.push({ from, to, ...(str(p.label, 40) ? { label: str(p.label, 40) } : {}) });
  }

  const things: SceneThing[] = [];
  const thingIds = new Set<string>();
  const focus = str(d.focus, 40);
  for (const raw of arr(d.things)) {
    const t = obj(raw);
    const id = str(t.id, 40);
    const name = str(t.name, 50);
    if (!id || !name || thingIds.has(id)) continue;
    thingIds.add(id);
    const look = t.look === 'main' ? 1 : t.look === 'second' ? 2 : 3;
    things.push({ id, name, ...(str(t.chip, 10) ? { chip: str(t.chip, 10) } : {}), ...(str(t.mark, 2) ? { mark: str(t.mark, 2) } : {}), tone: id === focus ? 1 : look });
  }

  const start: Record<string, string> = {};
  for (const [t, p] of Object.entries(obj(d.start))) if (thingIds.has(t) && typeof p === 'string' && ids.has(p)) start[t] = p;

  const agents: SceneAgent[] = [];
  for (const raw of arr(d.agents)) {
    const a = obj(raw);
    const name = str(a.name, 50);
    if (name && !agents.some((x) => x.name === name)) agents.push({ name, role: a.role === 'needed' ? 'needed' : 'speeds' });
  }

  const steps: SceneStep[] = [];
  for (const raw of arr(d.steps)) {
    const s = obj(raw);
    const name = str(s.name, 90);
    if (!name) continue;
    const moves = arr(s.moves)
      .map(obj)
      .flatMap((m) => (typeof m.thing === 'string' && thingIds.has(m.thing) && typeof m.to === 'string' && ids.has(m.to) ? [{ thing: m.thing, to: m.to, ...(typeof m.via === 'string' && ids.has(m.via) && m.via !== m.to ? { via: m.via } : {}) }] : []));
    const makes = arr(s.makes)
      .map(obj)
      .flatMap((m) => {
        const from = arr(m.from).filter((x): x is string => typeof x === 'string' && thingIds.has(x));
        const into = arr(m.into).filter((x): x is string => typeof x === 'string' && thingIds.has(x));
        return into.length && typeof m.at === 'string' && ids.has(m.at) ? [{ from, into, at: m.at }] : [];
      });
    const becomes = arr(s.becomes)
      .map(obj)
      .flatMap((c) => (typeof c.thing === 'string' && thingIds.has(c.thing) && str(c.label, 12) ? [{ thing: c.thing, label: str(c.label, 12)! }] : []));
    if (!moves.length && !makes.length && !becomes.length) continue;
    const by = str(s.by, 50);
    steps.push({
      name,
      ...(str(s.cue, 90) ? { cue: str(s.cue, 90) } : {}),
      ...(str(s.note, 600) ? { note: str(s.note, 600) } : {}),
      moves,
      makes,
      becomes,
      ...(by && agents.some((a) => a.name === by) ? { by } : {}),
    });
  }
  if (!steps.length || !things.length) return undefined;

  return {
    kind: 'scene',
    grid,
    places,
    paths,
    things,
    start,
    steps,
    agents,
    ...(str(d.intro, 300) ? { intro: str(d.intro, 300) } : {}),
    ...(str(d.point, 500) ? { point: str(d.point, 500) } : {}),
    ...(focus && thingIds.has(focus) ? { focus } : {}),
    ...(str(d.together, 400) ? { together: str(d.together, 400) } : {}),
    ...(str(d.blocked, 500) ? { blocked: str(d.blocked, 500) } : {}),
  };
}

function within(p: ScenePlace, q: ScenePlace): boolean {
  return p.at[0] >= q.at[0] && p.at[1] >= q.at[1] && p.at[0] + p.span[0] <= q.at[0] + q.span[0] && p.at[1] + p.span[1] <= q.at[1] + q.span[1];
}
function cellsMeet(a: ScenePlace, b: ScenePlace): boolean {
  return a.at[0] < b.at[0] + b.span[0] && b.at[0] < a.at[0] + a.span[0] && a.at[1] < b.at[1] + b.span[1] && b.at[1] < a.at[1] + a.span[1];
}

// ------------------------------------------------------------------ steps

export type SceneState = { at: Record<string, string>; label: Record<string, string>; done: number[] };

/**
 * What of step i can happen from where things are: none of it when its agent
 * is blocked. A thing moves only if it is there and got where it usually is
 * by now (blocked further back, the value never left the disk, so the cache
 * cannot fill). Things that cross through the same carrier (a site they go
 * `via`) move together or not at all:
 * SGLT-1 takes no Na⁺ without glucose, the exchanger no Cl⁻ without HCO₃⁻.
 * Anything else carries along whatever arrived (the stomach passes on starch
 * though no oligosaccharides were made). Something is made from whatever of its
 * sources is there: pancreatic amylase still has starch when salivary
 * amylase is blocked (the figure audit, 12-21, where blocking one helper
 * slowed everything after it).
 */
function stepPart(scene: SceneDiagram, i: number, blocked: ReadonlySet<string>, at: Record<string, string>) {
  const s = scene.steps[i];
  const none = { moves: [] as SceneStep['moves'], makes: [] as SceneStep['makes'], becomes: [] as SceneStep['becomes'] };
  if (s.by && blocked.has(s.by)) return none;
  const usual = blocked.size ? stateAt(scene, i).at : at;
  const ready = (m: SceneStep['moves'][number]) => m.thing in at && at[m.thing] === usual[m.thing];
  const carrier = (m: SceneStep['moves'][number]) => (m.via && scene.places.find((q) => q.id === m.via)?.shape === 'site' ? m.via : null);
  const moves = s.moves.filter((m) => {
    const c = carrier(m);
    return c ? s.moves.filter((n) => carrier(n) === c).every(ready) : ready(m);
  });
  const makes = s.makes.filter((m) => !m.from.length || m.from.some((f) => f in at)).map((m) => ({ ...m, from: m.from.filter((f) => f in at) }));
  const becomes = s.becomes.filter((c) => c.thing in at);
  const did = moves.length + makes.length + becomes.length;
  return did ? { moves, makes, becomes } : none;
}

/** Whether any of step i happens from where things are, with these agents blocked. */
export function happens(scene: SceneDiagram, i: number, blocked: ReadonlySet<string>, at: Record<string, string>): boolean {
  const p = stepPart(scene, i, blocked, at);
  return p.moves.length + p.makes.length + p.becomes.length > 0;
}

/** Where everything is after steps 0..k-1, with these agents blocked. */
export function stateAt(scene: SceneDiagram, k: number, blocked: ReadonlySet<string> = new Set()): SceneState {
  const at = { ...scene.start };
  const label: Record<string, string> = {};
  const done: number[] = [];
  for (let i = 0; i < Math.min(k, scene.steps.length); i++) {
    const s = stepPart(scene, i, blocked, at);
    if (!s.moves.length && !s.makes.length && !s.becomes.length) continue;
    for (const m of s.makes) {
      for (const f of m.from) delete at[f];
      for (const t of m.into) at[t] = m.at;
    }
    for (const m of s.moves) at[m.thing] = m.to;
    for (const c of s.becomes) label[c.thing] = c.label;
    done.push(i);
  }
  return { at, label, done };
}

/** The places a thing passes on its way, along the paths (fewest hops); straight there if no path joins them. */
/** The places a move crosses, from where the thing is: by way of its `via` when it names one. */
export function moveRoute(scene: SceneDiagram, from: string, m: SceneStep['moves'][number]): string[] {
  return m.via && m.via !== from ? [...route(scene, from, m.via), ...route(scene, m.via, m.to).slice(1)] : route(scene, from, m.to);
}

/**
 * The ways between places: its paths, and each place to the one it is `in`.
 * Leaving an enzyme's site inside a cell is leaving through the cell, so that
 * needs no path of its own (the figure step's first real run moved
 * bicarbonate from carbonic anhydrase straight to the plasma, 12-18).
 */
function links(scene: SceneDiagram): [string, string][] {
  return [...scene.paths.map((p): [string, string] => [p.from, p.to]), ...scene.places.flatMap((p): [string, string][] => (p.in ? [[p.id, p.in]] : []))];
}

/** Whether two places are next to each other: a path, or one inside the other. */
export function joined(scene: SceneDiagram, a: string, b: string): boolean {
  return links(scene).some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

export function route(scene: SceneDiagram, from: string, to: string): string[] {
  const adj = new Map<string, string[]>();
  for (const [a, b] of links(scene)) {
    adj.set(a, [...(adj.get(a) ?? []), b]);
    adj.set(b, [...(adj.get(b) ?? []), a]);
  }
  const prev = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const v = queue.shift()!;
    if (v === to) break;
    for (const w of adj.get(v) ?? [])
      if (!prev.has(w)) {
        prev.set(w, v);
        queue.push(w);
      }
  }
  if (!prev.has(to)) return [from, to];
  const out: string[] = [];
  for (let v: string | null = to; v != null; v = prev.get(v) ?? null) out.unshift(v);
  return out;
}

/** Each stretch travelled on step i, in the order travelled, with the thing that travels it. */
export function flowsOf(scene: SceneDiagram, i: number): { from: string; to: string; thing: string }[] {
  const before = stateAt(scene, i).at;
  return scene.steps[i].moves.flatMap((m) => {
    const r = before[m.thing] ? moveRoute(scene, before[m.thing], m) : [];
    return r.slice(1).map((p, j) => ({ from: r[j], to: p, thing: m.thing }));
  });
}

/**
 * The places crossed one way only: everything that goes through enters from
 * one neighbour and leaves to one other, on every step. Drawn only where the
 * file asks (`showDirection`) and the steps make it true, so the arrow is
 * never a guess.
 */
export function oneWay(scene: SceneDiagram): Map<string, { from: string; to: string }> {
  const ins = new Map<string, Set<string>>();
  const outs = new Map<string, Set<string>>();
  scene.steps.forEach((_, i) => {
    for (const f of flowsOf(scene, i)) {
      outs.set(f.from, (outs.get(f.from) ?? new Set()).add(f.to));
      ins.set(f.to, (ins.get(f.to) ?? new Set()).add(f.from));
    }
  });
  const out = new Map<string, { from: string; to: string }>();
  for (const p of scene.places) {
    const a = ins.get(p.id);
    const b = outs.get(p.id);
    if (!p.showDirection || !a || !b || a.size !== 1 || b.size !== 1) continue;
    const [from] = a;
    const [to] = b;
    if (from !== to) out.set(p.id, { from, to });
  }
  return out;
}

// ------------------------------------------------------------------ words

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/**
 * A name set mid-sentence: lower case first, unless its first word is an
 * acronym or a symbol ("SGLT-1", "Na⁺/K⁺ ATPase"), which "sGLT-1" broke.
 */
export const lowerFirst = (s: string) => {
  const first = s.split(/\s/)[0];
  return /[A-Z0-9⁺⁻₀-₉]/.test(first.slice(1)) ? s : s.charAt(0).toLowerCase() + s.slice(1);
};
/** "is" or "are" after a helper's name: "aquaporins are", "carbonic anhydrase is". */
export const isAre = (name: string) => (/[a-z]s$/.test(name.trim()) && !/(ss|us|is|as)$/.test(name.trim()) ? 'are' : 'is');
const placeOf = (scene: SceneDiagram, id: string) => scene.places.find((p) => p.id === id);
const thingOf = (scene: SceneDiagram, id: string) => scene.things.find((t) => t.id === id);
const placeName = (scene: SceneDiagram, id: string) => {
  const p = placeOf(scene, id);
  return p ? (p.short ?? lowerFirst(p.label)) : id;
};
/** How a move there is said: "to the lungs", or the file's own "out of the bird". */
export const toPlace = (scene: SceneDiagram, id: string) => placeOf(scene, id)?.to ?? `to the ${placeName(scene, id)}`;

// ------------------------------------------------------------------ asking

export type SceneAsk =
  /** Where does the thing go on this step? Asked by the step's cue, never its name. */
  | { mode: 'next'; step: number; thing: string }
  /** One move of the step is given: where does the thing go at the same time? */
  | { mode: 'with'; step: number; thing: string; given: string }
  /** Block an agent: which steps still go (at their normal pace)? */
  | { mode: 'block'; agent: string };

/** The thing the questions follow: the file's focus, else the one that moves on the most steps. */
function focusOf(scene: SceneDiagram): string | undefined {
  if (scene.focus) return scene.focus;
  let best: string | undefined;
  let most = 0;
  for (const t of scene.things) {
    const n = scene.steps.filter((s) => s.moves.some((m) => m.thing === t.id)).length;
    if (n > most) {
      best = t.id;
      most = n;
    }
  }
  return best;
}

/**
 * The questions a scene asks, made from its steps alone (at most three):
 * where next (a cue that does not give the answer away), at the same time
 * (two moves joined, the integrated question), and block an agent. A step's
 * question needs somewhere wrong to tap, so a scene of two places asks none.
 */
export function sceneAsks(scene: SceneDiagram): SceneAsk[] {
  const out: SceneAsk[] = [];
  const f = focusOf(scene);
  if (f) {
    const choices = (i: number) => scene.places.filter((p) => !p.notChoice && p.id !== stateAt(scene, i).at[f]).length;
    const asks = (i: number) => {
      const s = scene.steps[i];
      return !!s.cue && s.moves.some((m) => m.thing === f) && !!stateAt(scene, i).at[f] && choices(i) >= 2 && !said(s.cue, scene, s.moves.find((m) => m.thing === f)!.to);
    };
    // Past the first step where there is one: by then the student has a picture to reason from.
    const steps = scene.steps.map((_, i) => i);
    const n = steps.find((i) => i > 0 && asks(i)) ?? steps.find(asks) ?? -1;
    if (n >= 0) out.push({ mode: 'next', step: n, thing: f });
    const joins = (i: number) => i !== n && scene.steps[i].moves.length >= 2 && scene.steps[i].moves.some((m) => m.thing === f) && !!stateAt(scene, i).at[f] && choices(i) >= 2;
    // Later than the first question where it can be, so the two build.
    const w = steps.find((i) => i > n && joins(i)) ?? steps.find(joins) ?? -1;
    if (w >= 0) {
      const given = scene.steps[w].moves.find((m) => m.thing !== f)!;
      out.push({ mode: 'with', step: w, thing: f, given: given.thing });
    }
  }
  const agent = scene.agents.find((a) => scene.steps.some((s) => s.by === a.name));
  if (agent) out.push({ mode: 'block', agent: agent.name });
  return out;
}

/** A cue that names where the thing ends up asks nothing. */
function said(cue: string, scene: SceneDiagram, place: string): boolean {
  const p = placeOf(scene, place);
  const words = [p?.label, p?.short].filter(Boolean).map((w) => w!.toLowerCase());
  return words.some((w) => cue.toLowerCase().includes(w));
}

/** The question, in words. */
export function askText(scene: SceneDiagram, ask: SceneAsk): string {
  if (ask.mode === 'block') {
    const a = scene.agents.find((x) => x.name === ask.agent);
    return a?.role === 'needed' ? `Block ${lowerFirst(ask.agent)}. Tap each step that still happens.` : `Block ${lowerFirst(ask.agent)}. Tap each step that still goes at its normal pace.`;
  }
  const s = scene.steps[ask.step];
  const thing = thingOf(scene, ask.thing)?.name ?? ask.thing;
  if (ask.mode === 'next') {
    const where = stateAt(scene, ask.step).at[ask.thing];
    return `${cap(thing)} is in the ${placeName(scene, where)}. Then ${s.cue}. Where does it go?`;
  }
  const given = s.moves.find((m) => m.thing === ask.given)!;
  return `${cap(thingOf(scene, ask.given)?.name ?? ask.given)} goes ${toPlace(scene, given.to)}. At the same time, where does ${thing} go?`;
}

/** Where the thing really goes on the asked step. */
export function askAnswer(scene: SceneDiagram, ask: SceneAsk & { mode: 'next' | 'with' }): string {
  return scene.steps[ask.step].moves.find((m) => m.thing === ask.thing)!.to;
}

/** The places a student may tap: every place but where the thing already is and those the file keeps out. */
export function askChoices(scene: SceneDiagram, ask: SceneAsk & { mode: 'next' | 'with' }): string[] {
  const here = stateAt(scene, ask.step).at[ask.thing];
  return scene.places.filter((p) => !p.notChoice && p.id !== here).map((p) => p.id);
}

/**
 * What a wrong place really is, worked out from the steps: where something
 * else goes on this step, or where this thing goes later or went before.
 */
export function whyNot(scene: SceneDiagram, ask: SceneAsk & { mode: 'next' | 'with' }, picked: string): string | undefined {
  const name = thingOf(scene, ask.thing)?.name ?? ask.thing;
  const other = scene.steps[ask.step].moves.find((m) => m.to === picked && m.thing !== ask.thing);
  if (other) return `That is where ${thingOf(scene, other.thing)?.name ?? other.thing} goes on this step.`;
  const other2 = scene.steps.findIndex((s, i) => i !== ask.step && s.moves.some((m) => m.thing === ask.thing && m.to === picked));
  if (other2 >= 0) return `${cap(name)} goes ${toPlace(scene, picked)} ${other2 > ask.step ? 'later' : 'earlier'}, at step ${other2 + 1} (${lowerFirst(scene.steps[other2].name)}).`;
  // Something else passes through it on this step: the tempting answer, named.
  const before = stateAt(scene, ask.step);
  const passing = scene.steps[ask.step].moves.find((m) => m.thing !== ask.thing && before.at[m.thing] && moveRoute(scene, before.at[m.thing], m).slice(1, -1).includes(picked));
  if (passing) return `${cap(thingOf(scene, passing.thing)?.name ?? passing.thing)} passes through there on this step, on its way ${toPlace(scene, passing.to)}.`;
  return undefined;
}

/** The steps that still go with this agent blocked. */
export function stillGo(scene: SceneDiagram, agent: string): Set<number> {
  return new Set(stateAt(scene, scene.steps.length, new Set([agent])).done);
}
