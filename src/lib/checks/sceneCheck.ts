import { moveRoute, normalizeScene, stateAt } from '../figures/scene';

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/**
 * What a moving figure (a scene, lib/figures/scene) says that the app will
 * not show, in words the AI that wrote it can fix. The app drops what it
 * cannot draw rather than drawing it wrong, so a scene can lose a move, a
 * step or a helper without anything on screen saying so; the figure pass's
 * reply is checked here before the student studies it.
 */
export function sceneFaults(raw: unknown): string[] {
  const d = obj(raw);
  if (d.kind !== 'scene') return [];
  const scene = normalizeScene(d);
  if (!scene) return [whyUndrawable(d)];
  const out: string[] = [];
  const places = new Set(scene.places.map((p) => p.id));
  const things = new Set(scene.things.map((t) => t.id));
  const agents = new Set(scene.agents.map((a) => a.name));

  for (const p of arr(d.places).map(obj)) {
    if (str(p.in) && !scene.places.find((q) => q.id === str(p.id))?.in) out.push(`place "${str(p.id)}" is not within "${str(p.in)}", so it is drawn on its own`);
  }
  arr(d.steps)
    .map(obj)
    .forEach((s, i) => {
      const name = str(s.name) || `step ${i + 1}`;
      const kept = scene.steps.some((k) => k.name === str(s.name));
      const before = out.length;
      for (const m of arr(s.moves).map(obj)) {
        if (!things.has(str(m.thing))) out.push(`"${name}" moves "${str(m.thing)}", which is not one of the things`);
        else if (!places.has(str(m.to))) out.push(`"${name}" moves ${str(m.thing)} to "${str(m.to)}", which is not one of the places`);
        else if (str(m.via) && !places.has(str(m.via))) out.push(`"${name}" sends ${str(m.thing)} via "${str(m.via)}", which is not one of the places`);
      }
      if (str(s.by) && !agents.has(str(s.by))) out.push(`"${name}" is done by "${str(s.by)}", which is not one of the agents, so blocking cannot reach it`);
      if (!kept) out.push(`"${name}" is left out of the figure${out.length > before ? ', for the reasons above' : ': it has no name or nothing in it the figure can show'}`);
    });

  // A move between places no path joins is drawn straight across, over whatever lies between.
  scene.steps.forEach((s, i) => {
    const before = stateAt(scene, i).at;
    for (const m of s.moves) {
      const from = before[m.thing];
      if (!from) {
        out.push(`"${s.name}" moves ${m.thing}, which is not anywhere yet (give it a start, or make it in an earlier step)`);
        continue;
      }
      const r = moveRoute(scene, from, m);
      for (let j = 1; j < r.length; j++) {
        const joined = scene.paths.some((p) => (p.from === r[j - 1] && p.to === r[j]) || (p.from === r[j] && p.to === r[j - 1]));
        if (!joined) out.push(`"${s.name}" moves ${m.thing} from ${r[j - 1]} to ${r[j]} with no path between them`);
      }
    }
  });
  for (const t of scene.things) {
    const placed = !!scene.start[t.id] || scene.steps.some((s) => s.makes.some((m) => m.into.includes(t.id)));
    if (!placed) out.push(`thing "${t.id}" has no start and no step makes it, so it is never shown`);
  }
  for (const a of scene.agents) if (!scene.steps.some((s) => s.by === a.name)) out.push(`agent "${a.name}" does no step, so it cannot be blocked`);
  if (str(d.blocked) && !scene.agents.length) out.push('it says what blocking does, but names no agent to block');
  return [...new Set(out)];
}

/** Why a scene could not be drawn at all, the first reason found. */
function whyUndrawable(d: Raw): string {
  const g = arr(d.grid);
  const [cols, rows] = [Number(g[0]), Number(g[1])];
  if (!(cols >= 1 && rows >= 1 && cols <= 6 && rows <= 6)) return 'its grid must be between 1 and 6 cells each way';
  const cells = new Map<string, string>();
  for (const p of arr(d.places).map(obj)) {
    const at = arr(p.at).map(Number);
    const span = arr(p.span).length === 2 ? arr(p.span).map(Number) : [1, 1];
    if (at.length !== 2 || at[0] < 0 || at[1] < 0 || at[0] + span[0] > cols || at[1] + span[1] > rows) return `place "${str(p.id)}" sits off the ${cols} by ${rows} grid`;
    if (str(p.in)) continue;
    for (let c = at[0]; c < at[0] + span[0]; c++)
      for (let r = at[1]; r < at[1] + span[1]; r++) {
        const other = cells.get(`${c},${r}`);
        if (other) return `places "${other}" and "${str(p.id)}" share a cell without one being inside the other`;
        cells.set(`${c},${r}`, str(p.id));
      }
  }
  return 'it needs at least two places, one thing and one step the app can show';
}
