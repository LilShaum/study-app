import { useEffect, useMemo, useRef, useState } from 'react';
import {
  askAnswer,
  askChoices,
  flowsOf,
  happens,
  isAre,
  lowerFirst,
  oneWay,
  moveRoute,
  stateAt,
  stillGo,
  toPlace,
  whyNot,
  type SceneAsk,
  type SceneDiagram,
  type SceneState,
} from '@/lib/figures/scene';
import { centre, edge, layoutScene, seats, thingWidth, type Pt } from '@/lib/figures/sceneLayout';

/**
 * A scene (lib/figures/scene): places, and things that move between them
 * step by step. Taught first: Next plays a step with every move of it at
 * once, as in life, the channel it uses marked with its direction and the
 * lecture's words under it. Asked after, on the figure itself: tap where a
 * thing goes, or block an agent and say which steps still go, then watch
 * the real step play over your answer.
 */

const MOVE_MS = 1100;
/** A place named for the helper ("Carbonic anhydrase"), drawn as held while it is blocked. */
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const TONE = ['', 'var(--color-accent)', 'var(--color-warning)', 'var(--color-text-3)'];
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Motion = { tracks: Record<string, Pt[]>; made: string[]; used: Record<string, Pt>; u: number };
type Mark = Record<string, 'right' | 'wrong'>;

export function SceneView({
  diagram: scene,
  title,
  still = false,
  ask,
  onDone,
}: {
  diagram: SceneDiagram;
  title: string;
  still?: boolean;
  ask?: SceneAsk;
  onDone?: (right: boolean) => void;
}) {
  const L = useMemo(() => layoutScene(scene), [scene]);
  const ways = useMemo(() => oneWay(scene), [scene]);
  const startAt = ask && ask.mode !== 'block' ? ask.step : 0;
  const [k, setK] = useState(startAt);
  const [shown, setShown] = useState<SceneState>(() => stateAt(scene, startAt));
  const [flowStep, setFlowStep] = useState<number | null>(null);
  // The way each thing went on the step just played, drawn behind it while that step is shown.
  const [trail, setTrail] = useState<{ step: number; lines: { thing: string; pts: Pt[] }[] } | null>(null);
  const [motion, setMotion] = useState<Motion | null>(null);
  const busy = useRef(false);
  const frame = useRef(0);
  /** Ends the step playing now at its last frame (a tap on Next step mid-move is never ignored). */
  const skip = useRef<(() => void) | null>(null);
  /** Next step was tapped while stepping: play on. */
  const again = useRef(false);
  const stepping = useRef(false);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** Where each thing rests, place by place. */
  const rest = (s: SceneState): Record<string, Pt> => {
    // Each thing in its own slot of its place (sceneLayout `slot`), so nothing slides into a gap one left.
    const out: Record<string, Pt> = {};
    const placed = new Map<string, Pt[]>();
    for (const t of scene.things) {
      const p = s.at[t.id];
      const sl = p ? L.slot[p] : undefined;
      if (!p || !sl) continue;
      if (!placed.has(p)) placed.set(p, seats(L.seat[p] ?? L.box[p], sl.widths, scene.places.filter((c) => c.in === p).map((c) => L.box[c.id])));
      out[t.id] = placed.get(p)![sl.ids.indexOf(t.id)];
    }
    return out;
  };

  /** Plays step i from what is shown: every move of it at once. Resolves false when it cannot happen. */
  const play = (i: number, blocked: ReadonlySet<string> = new Set()): Promise<boolean> =>
    new Promise((done) => {
      const before = stateAt(scene, i, blocked);
      const after = stateAt(scene, i + 1, blocked);
      if (!happens(scene, i, blocked, before.at)) {
        setShown(before);
        setFlowStep(null);
        return done(false);
      }
      const from = rest(before);
      const to = rest(after);
      const tracks: Record<string, Pt[]> = {};
      for (const m of scene.steps[i].moves) {
        // Only what moved this time: a thing never made or held back further up stays put.
        if (!(m.thing in before.at) || after.at[m.thing] === before.at[m.thing]) continue;
        const r = moveRoute(scene, before.at[m.thing], m);
        tracks[m.thing] = [from[m.thing], ...r.slice(1, -1).map((p) => centre(L.box[p])), to[m.thing]].filter(Boolean);
      }
      // Everything else that shifts (a neighbour making room) slides straight there.
      for (const id of Object.keys(to)) if (!tracks[id] && from[id] && (from[id].x !== to[id].x || from[id].y !== to[id].y)) tracks[id] = [from[id], to[id]];
      const made = scene.steps[i].makes.flatMap((m) => m.into);
      const used = Object.fromEntries(scene.steps[i].makes.flatMap((m) => m.from).filter((t) => from[t]).map((t) => [t, from[t]]));
      setShown(after);
      setFlowStep(i);
      setTrail({ step: i, lines: scene.steps[i].moves.flatMap((m) => (tracks[m.thing]?.length > 1 ? [{ thing: m.thing, pts: tracks[m.thing] }] : [])) });
      // Reduced motion: things are simply where they went, no travel.
      if (reduced()) return done(true);
      const T = MOVE_MS;
      const t0 = performance.now();
      const end = () => {
        cancelAnimationFrame(frame.current);
        skip.current = null;
        setMotion(null);
        done(true);
      };
      const tick = (now: number) => {
        const u = Math.min(1, (now - t0) / T);
        setMotion({ tracks, made, used, u });
        if (u < 1) frame.current = requestAnimationFrame(tick);
        else end();
      };
      skip.current = end;
      frame.current = requestAnimationFrame(tick);
    });

  const at = rest(shown);
  const posOf = (id: string): Pt | undefined => {
    const tr = motion?.tracks[id];
    if (!tr || tr.length < 2) return motion?.used[id] ?? at[id];
    const segs = tr.slice(1).map((p, j) => Math.hypot(p.x - tr[j].x, p.y - tr[j].y));
    let want = ease(motion!.u) * segs.reduce((a, b) => a + b, 0);
    let j = 0;
    while (j < segs.length - 1 && want > segs[j]) want -= segs[j++];
    const f = segs[j] ? want / segs[j] : 1;
    return { x: tr[j].x + (tr[j + 1].x - tr[j].x) * f, y: tr[j].y + (tr[j + 1].y - tr[j].y) * f };
  };
  const opacityOf = (id: string) => {
    if (motion && id in motion.used) return Math.max(0, 1 - motion.u * 1.6);
    if (motion?.made.includes(id)) return Math.min(1, motion.u * 1.6);
    return at[id] ? 1 : 0;
  };

  // ------------------------------------------------------------- asking
  const [picked, setPicked] = useState<string | null>(null);
  const [marks, setMarks] = useState<Mark>({});
  const [answered, setAnswered] = useState(false);
  const [blockPicks, setBlockPicks] = useState<Set<number>>(new Set());
  const [blockRun, setBlockRun] = useState<Set<number> | null>(null);
  const tappable = ask && ask.mode !== 'block' && !picked ? new Set(askChoices(scene, ask)) : new Set<string>();

  const tap = async (place: string) => {
    if (!ask || ask.mode === 'block' || picked || busy.current) return;
    busy.current = true;
    const right = askAnswer(scene, ask);
    setPicked(place);
    setMarks(place === right ? { [place]: 'right' } : { [place]: 'wrong', [right]: 'right' });
    await play(ask.step);
    setK(ask.step + 1);
    setAnswered(true);
    busy.current = false;
    onDone?.(place === right);
  };

  const runBlocked = async () => {
    if (!ask || ask.mode !== 'block' || busy.current) return;
    busy.current = true;
    const blocked = new Set([ask.agent]);
    const truth = stillGo(scene, ask.agent);
    setBlockRun(truth);
    setShown(stateAt(scene, 0, blocked));
    for (let i = 0; i < scene.steps.length; i++) {
      setK(i + 1);
      await play(i, blocked);
      await new Promise((r) => setTimeout(r, reduced() ? 0 : 250));
    }
    setFlowStep(null);
    setAnswered(true);
    busy.current = false;
    const right = truth.size === blockPicks.size && [...blockPicks].every((i) => truth.has(i));
    onDone?.(right);
  };

  // ------------------------------------------------------------- teaching
  // A helper the student has blocked while learning: the run starts again without it.
  const [off, setOff] = useState<string | null>(null);
  const offSet = useMemo(() => new Set(off ? [off] : []), [off]);
  const canBlock = scene.agents.filter((a) => scene.steps.some((s) => s.by === a.name));
  // Blocking one starts the run again and plays its first step at once, so
  // the tap shows something happen (before, a tap before Start changed only
  // its own words: the figure audit, 12-21).
  const kick = useRef(false);
  const toggleBlock = (name: string) => {
    if (busy.current) return;
    const nextOff = off === name ? null : name;
    setOff(nextOff);
    setK(0);
    setShown(stateAt(scene, 0, new Set(nextOff ? [nextOff] : [])));
    setFlowStep(null);
    kick.current = !!nextOff;
  };
  const next = async () => {
    if (busy.current) {
      // Mid-move: the step lands where it was going and the next one starts.
      if (stepping.current && skip.current) {
        again.current = true;
        skip.current();
      }
      return;
    }
    if (k >= scene.steps.length) {
      setK(0);
      setShown(stateAt(scene, 0, offSet));
      setFlowStep(null);
      return;
    }
    busy.current = true;
    stepping.current = true;
    let i = k;
    do {
      again.current = false;
      // The step's words and rail change as it starts, not when its move ends.
      setK(i + 1);
      await play(i++, offSet);
    } while (again.current && i < scene.steps.length);
    again.current = false;
    stepping.current = false;
    busy.current = false;
  };
  const latestNext = useRef(next);
  useEffect(() => {
    latestNext.current = next;
  });
  useEffect(() => {
    if (!kick.current) return;
    kick.current = false;
    void latestNext.current();
  }, [off]);
  const back = () => {
    if (busy.current || k === 0) return;
    setK(k - 1);
    setShown(stateAt(scene, k - 1, offSet));
    setFlowStep(k - 1 > 0 ? k - 2 : null);
  };
  /** The helper blocked now, while learning or in the asked run. */
  const blockedNow = off ?? (ask?.mode === 'block' && blockRun ? ask.agent : null);
  const stalled = (i: number) => !!off && i < k && !stateAt(scene, i + 1, offSet).done.includes(i);

  const step = k > 0 ? scene.steps[k - 1] : undefined;
  const live = new Set<string>();
  const flows = flowStep != null ? flowsOf(scene, flowStep) : [];
  for (const f of flows) live.add([f.from, f.to].sort().join('|'));
  const toneOf = (id: string) => scene.things.find((t) => t.id === id)?.tone ?? 3;
  const dots = scene.things.filter((t) => !t.chip);
  const teaching = !ask && !still;
  const order = [...scene.places].sort((a, b) => (a.in ? 1 : 0) - (b.in ? 1 : 0));

  return (
    <div data-diagram className="mx-auto w-full max-w-[30rem]" role="group" aria-label={title}>
      {dots.length > 0 && (
        <div className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-small text-text-2">
          {dots.map((t) => (
            <span key={t.id} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="inline-grid h-4 w-4 place-items-center rounded-full font-display text-[10.5px] font-bold leading-none text-bg" style={{ background: TONE[t.tone] }}>
                {t.mark ?? ''}
              </span>
              {t.name}
            </span>
          ))}
        </div>
      )}

      <svg viewBox={`0 0 ${L.W} ${L.H}`} className="block h-auto w-full overflow-visible font-display" aria-hidden={!ask || ask.mode === 'block'}>
        {/* Channels: wide and quiet; the one in use carries the moving dashes. */}
        {L.path.map((p) => (
          <line key={p.from + p.to} x1={p.a.x} y1={p.a.y} x2={p.b.x} y2={p.b.y} stroke="var(--color-border-strong)" strokeWidth={7} strokeLinecap="round" opacity={live.has([p.from, p.to].sort().join('|')) ? 0.3 : 0.45} />
        ))}
        {order.map((p) => {
          const b = L.box[p.id];
          const r = p.shape === 'sac' ? Math.min(b.w, b.h) / 2.2 : p.shape === 'tube' ? Math.min(b.w, b.h) / 2 : p.shape === 'cell' ? 26 : 8;
          const mark = marks[p.id];
          const canTap = tappable.has(p.id);
          const held = !!blockedNow && same(p.label, blockedNow);
          const look = SHAPE_LOOK[p.shape];
          return (
            <g
              key={p.id}
              {...(canTap
                ? {
                    role: 'button',
                    tabIndex: 0,
                    'aria-label': p.label,
                    'data-place': p.id,
                    onClick: () => void tap(p.id),
                    onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), void tap(p.id)),
                    className: 'cursor-pointer outline-none [&:focus-visible_rect]:fill-[var(--color-accent-light)] [&:hover_rect]:fill-[var(--color-accent-light)]',
                  }
                : {})}
            >
              <rect
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={r}
                fill={look.fill}
                stroke={mark === 'right' ? 'var(--color-success)' : mark === 'wrong' ? 'var(--color-error)' : canTap ? 'var(--color-accent)' : held ? 'var(--color-error)' : look.stroke}
                strokeWidth={mark ? 3 : canTap || held ? 2 : look.width}
                strokeDasharray={mark ? undefined : canTap ? '6 4' : held ? undefined : look.dash}
                strokeOpacity={mark || canTap || held ? 1 : look.opacity}
                style={{ pointerEvents: canTap ? 'all' : undefined }}
              />
              {p.shape === 'organ' &&
                [1, 2, 3].map((i) => <line key={i} x1={b.x + 14} x2={b.x + b.w - 14} y1={b.y + b.h * (0.42 + i * 0.12)} y2={b.y + b.h * (0.42 + i * 0.12)} stroke="var(--color-warning)" strokeOpacity={0.35} />)}
            </g>
          );
        })}
        {/* One way through, where the steps make it true. */}
        {[...ways].map(([id, w]) => {
          const bx = L.box[id];
          const fp = edge(bx, centre(L.box[w.from]));
          const tp = edge(bx, centre(L.box[w.to]));
          const across = Math.abs(tp.x - fp.x) >= Math.abs(tp.y - fp.y);
          const on = flows.some((f) => f.from === id || f.to === id);
          const [x1, y1, x2, y2] = across
            ? fp.x < tp.x
              ? [bx.x + 16, bx.y + bx.h / 2, bx.x + bx.w - 16, bx.y + bx.h / 2]
              : [bx.x + bx.w - 16, bx.y + bx.h / 2, bx.x + 16, bx.y + bx.h / 2]
            : fp.y < tp.y
              ? [bx.x + bx.w / 2, bx.y + 24, bx.x + bx.w / 2, bx.y + bx.h - 12]
              : [bx.x + bx.w / 2, bx.y + bx.h - 12, bx.x + bx.w / 2, bx.y + 24];
          const ux = Math.sign(x2 - x1);
          const uy = Math.sign(y2 - y1);
          return (
            <g key={id} pointerEvents="none" stroke="var(--color-text-2)" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={on ? 2.2 : 1.6} opacity={on ? 1 : 0.45}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} />
              <path d={`M${x2 - ux * 9 - uy * 6},${y2 - uy * 9 - ux * 6} L${x2},${y2} L${x2 - ux * 9 + uy * 6},${y2 - uy * 9 + ux * 6}`} />
            </g>
          );
        })}
        {trail?.step === flowStep &&
          trail.lines.map(({ thing, pts }) => {
            // The whole way it went, seat to seat, the head short of where it now sits.
            const last = pts[pts.length - 1];
            const prev = pts[pts.length - 2];
            const seg = Math.hypot(last.x - prev.x, last.y - prev.y);
            const total = pts.slice(1).reduce((n, p, j) => n + Math.hypot(p.x - pts[j].x, p.y - pts[j].y), 0);
            if (total < 24) return null;
            const back = Math.min(16, seg / 2);
            const hx = last.x - ((last.x - prev.x) / (seg || 1)) * back;
            const hy = last.y - ((last.y - prev.y) / (seg || 1)) * back;
            const ang = (Math.atan2(last.y - prev.y, last.x - prev.x) * 180) / Math.PI;
            return (
              <g key={thing} stroke={TONE[toneOf(thing)]} fill="none" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" opacity={0.85}>
                <polyline points={[...pts.slice(0, -1), { x: hx, y: hy }].map((p) => `${p.x},${p.y}`).join(' ')} strokeDasharray="5 6" className="scene-march" />
                <path d="M-7,-6 L3,0 L-7,6" transform={`translate(${hx},${hy}) rotate(${ang})`} />
              </g>
            );
          })}
        {/* Names over everything drawn, each with a halo of paper so a line never cuts a letter. */}
        {scene.places.map((p) => {
          const l = L.label[p.id];
          return (
            <text key={p.id} x={l.x} y={l.y} textAnchor="middle" className={p.in ? 'text-[11.5px]' : 'text-[12.5px]'} fontWeight={p.in || p.shape === 'zone' ? 500 : 600} fill={p.shape === 'zone' ? 'var(--color-text-3)' : p.in ? 'var(--color-text-2)' : 'var(--color-text)'} stroke="var(--color-bg)" strokeWidth={3} paintOrder="stroke" strokeLinejoin="round" pointerEvents="none">
              {l.lines.map((line, i) => (
                <tspan key={i} x={l.x} dy={i ? 14 : 0}>
                  {line}
                </tspan>
              ))}
            </text>
          );
        })}
        {L.path.map((p) =>
          p.label ? (
            <text key={'l' + p.from + p.to} x={p.label.x} y={p.label.y} textAnchor="middle" className="text-[11.5px] italic" fill="var(--color-text-3)" stroke="var(--color-bg)" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round" pointerEvents="none">
              {p.label.lines
                ? p.label.lines.map((line, i) => (
                    <tspan key={i} x={p.label!.x} dy={i ? 13 : 0}>
                      {line}
                    </tspan>
                  ))
                : p.label.text}
            </text>
          ) : null,
        )}
        {scene.things.map((t) => {
          const pt = posOf(t.id);
          const o = opacityOf(t.id);
          if (!pt || o <= 0) return null;
          const text = shown.label[t.id] ?? t.chip;
          const w = thingWidth(t, shown.label[t.id]);
          return (
            <g key={t.id} transform={`translate(${pt.x},${pt.y})`} opacity={o} pointerEvents="none">
              {t.chip ? <rect x={-w / 2} y={-9} width={w} height={18} rx={9} fill={TONE[t.tone]} /> : <circle r={8.5} fill={TONE[t.tone]} />}
              <text y={t.chip ? 4 : 3.6} textAnchor="middle" className={t.chip ? 'text-[11px]' : 'text-[11px]'} fontWeight={700} fill="var(--color-bg)">
                {t.chip ? text : (t.mark ?? '')}
              </text>
            </g>
          );
        })}
      </svg>

      {!still && ask?.mode !== 'block' && (
        <ol className={'mb-1 mt-2 flex list-none gap-1.5 p-0 ' + (ask && !answered ? 'opacity-60' : '')} aria-label="Steps">
          {scene.steps.map((s, i) => {
            const asked = ask && ask.step === i && !answered;
            const now = i === k - 1;
            const stuck = stalled(i);
            return (
              <li
                key={i}
                title={s.name}
                aria-current={now ? 'step' : undefined}
                className={
                  'flex-1 border-t-[3px] pt-0.5 text-center text-xs tabular-nums transition-colors duration-200 motion-reduce:transition-none ' +
                  (asked ? 'border-dashed border-accent text-accent' : stuck ? 'border-error text-error' : now ? 'border-accent font-bold text-accent' : i < k ? 'border-border-strong text-text-2' : 'border-border-light text-text-3')
                }
              >
                {i + 1}
              </li>
            );
          })}
        </ol>
      )}

      {teaching && (
        <>
          <div aria-live="polite">
            {step ? (
              <>
                <p className={'mt-2 font-display text-[1.1rem] font-semibold leading-snug ' + (stalled(k - 1) ? 'text-text-3 line-through decoration-1' : 'text-text')}>{step.name}</p>
                {stalled(k - 1) ? (
                  <p className="mt-1 text-body text-text">
                    {scene.agents.find((a) => a.name === off)?.role === 'needed' ? 'This step stops' : 'This step slows to a trickle'}
                    {step.by === off ? `: ${lowerFirst(off!)} ${isAre(off!)} blocked.` : `: what it needs never arrives while ${lowerFirst(off!)} ${isAre(off!)} blocked.`}
                  </p>
                ) : (
                  step.note && <p className="mt-1 text-body text-text">{step.note}</p>
                )}
                {k === scene.steps.length && off && scene.blocked && (
                  <p className="mt-3 border-t border-border-light pt-3 text-body text-text">
                    <b>Blocked.</b> {scene.blocked}
                  </p>
                )}
                {k === scene.steps.length && !off && scene.point && (
                  <p className="mt-3 border-t border-border-light pt-3 text-body text-text">
                    <b>The point.</b> {scene.point}
                  </p>
                )}
              </>
            ) : (
              scene.intro && <p className="mt-2 text-body text-text-2">{scene.intro}</p>
            )}
          </div>
          <div className="mt-3 flex min-h-12 items-center justify-between">
            <button type="button" className={'press ' + (k === 0 ? 'invisible' : '')} onClick={back}>
              ← Back
            </button>
            <button type="button" className="press press-ink" onClick={() => void next()}>
              {k === 0 ? 'Start' : k < scene.steps.length ? 'Next step' : 'From the start'}
            </button>
          </div>
          {canBlock.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-x-5">
              {canBlock.map((a) => (
                <button key={a.name} type="button" aria-pressed={off === a.name} className={'press min-h-11 italic ' + (off === a.name ? 'text-error' : 'text-text-2')} onClick={() => toggleBlock(a.name)}>
                  {off === a.name ? `Unblock ${lowerFirst(a.name)}` : `What if ${lowerFirst(a.name)} ${isAre(a.name)} blocked?`}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {ask && ask.mode !== 'block' && (
        <div className="mt-2">
          {!picked && <p className="text-small text-text-3">Tap a place on the figure.</p>}
          {answered && picked && (
            <div aria-live="polite">
              {marks[picked] === 'right' ? (
                <p className="font-display text-body font-semibold text-success">Right: {toPlace(scene, picked)}.</p>
              ) : (
                <p className="font-display text-body font-semibold text-text">
                  It goes {toPlace(scene, askAnswer(scene, ask))}, <span className="text-error">not {toPlace(scene, picked)}</span>.
                </p>
              )}
              {marks[picked] !== 'right' && whyNot(scene, ask, picked) && <p className="mt-1 text-small text-text-2">{whyNot(scene, ask, picked)}</p>}
              {scene.steps[ask.step].note && <p className="mt-2 text-body text-text">{scene.steps[ask.step].note}</p>}
              {ask.mode === 'with' && scene.together && <p className="mt-2 text-body text-text">{scene.together}</p>}
            </div>
          )}
        </div>
      )}

      {ask && ask.mode === 'block' && (
        <div className="mt-2">
          <div className="grid gap-2" role="group" aria-label="Steps">
            {scene.steps.map((s, i) => {
              const on = blockPicks.has(i);
              // Each step's verdict lands as the run reaches it, never before.
              const reached = !!blockRun && i < k;
              const verdict = reached ? (blockRun.has(i) ? 'yes' : 'no') : null;
              const missed = reached && blockRun.has(i) !== on;
              const running = !!blockRun && !answered && i === k - 1;
              const speeds = scene.agents.find((a) => a.name === ask.agent)?.role !== 'needed';
              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={on}
                  disabled={!!blockRun}
                  onClick={() => setBlockPicks((prev) => {
                    const n = new Set(prev);
                    if (n.has(i)) n.delete(i);
                    else n.add(i);
                    return n;
                  })}
                  className={
                    'tap-safe min-h-12 rounded-md border bg-surface px-3 py-2 text-left font-display text-body text-text disabled:cursor-default ' +
                    (on ? 'border-accent shadow-[inset_3px_0_0_var(--color-accent)] ' : 'border-border ') +
                    (running ? '!bg-accent-light ' : '') +
                    (missed ? 'outline outline-2 outline-offset-1 outline-error' : '')
                  }
                >
                  {s.name}
                  {verdict && (
                    <span className={'ml-2 text-small italic ' + (verdict === 'yes' ? 'text-success' : 'text-error')}>
                      {verdict === 'yes' ? (speeds ? 'normal pace' : 'still happens') : speeds ? 'slows to a trickle' : 'stops'}
                      {missed && <span className="text-text-2">{on ? ', not as you said' : ', and you left it out'}</span>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!blockRun && (
            <div className="mt-3">
              <button type="button" className="press press-ink" onClick={() => void runBlocked()}>
                Run it blocked
              </button>
            </div>
          )}
          {answered && blockRun && (
            <div aria-live="polite" className="mt-3">
              <p className={'font-display text-body font-semibold ' + (blockRun.size === blockPicks.size && [...blockPicks].every((i) => blockRun.has(i)) ? 'text-success' : 'text-text')}>
                {blockRun.size === blockPicks.size && [...blockPicks].every((i) => blockRun.has(i)) ? 'Right.' : 'Not quite: the outlined steps are the ones you had wrong.'}
              </p>
              {scene.blocked && <p className="mt-1 text-body text-text">{scene.blocked}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** How each kind of place is drawn: quiet fills, so the things moving are what the eye follows. */
const SHAPE_LOOK: Record<SceneDiagram['places'][number]['shape'], { fill: string; stroke: string; width: number; dash?: string; opacity: number }> = {
  zone: { fill: 'none', stroke: 'var(--color-border-strong)', width: 1, dash: '2 4', opacity: 0.75 },
  box: { fill: 'var(--color-surface)', stroke: 'var(--color-border-strong)', width: 1.2, opacity: 1 },
  tube: { fill: 'var(--color-surface-sunken)', stroke: 'var(--color-border-strong)', width: 1.2, opacity: 0.6 },
  sac: { fill: 'color-mix(in srgb, var(--color-accent-light) 60%, var(--color-bg))', stroke: 'var(--color-accent)', width: 1.2, opacity: 0.6 },
  organ: { fill: 'color-mix(in srgb, var(--color-warning-bg) 60%, var(--color-bg))', stroke: 'var(--color-warning)', width: 1.2, opacity: 0.6 },
  cell: { fill: 'color-mix(in srgb, var(--color-error-bg) 55%, var(--color-bg))', stroke: 'var(--color-error)', width: 1.4, opacity: 0.45 },
  site: { fill: 'var(--color-bg)', stroke: 'var(--color-border-strong)', width: 1.2, dash: '3 3', opacity: 0.8 },
};

