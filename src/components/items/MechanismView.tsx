import { useState } from 'react';
import { applyStep, charge, sameStep, type Arrow, type MechanismDiagram, type Molecule } from '@/lib/figures/mechanism';
import { RichText } from './RichText';

/**
 * A reaction mechanism as curved arrows (docs/proposals/figure-pipeline.md,
 * decided 2026-12-05). Read: the molecule with each step's arrows drawn,
 * stepped through with the lecture's note. Practised: the student draws the
 * arrows for each step (tap where a pair of electrons starts, a lone pair or
 * a bond, then where it goes) and the engine marks what the arrows *do*, in
 * any order, explaining a step that breaks chemistry ("carbon would hold
 * five pairs") rather than only saying no.
 */

const U = 46; // one bond length
const PAD = 30;

type Pick = { lp: string } | { bond: [string, string] } | null;

function layout(stages: Molecule[]) {
  const all = stages.flatMap((m) => m.atoms);
  const xs = all.map((a) => a.x);
  const ys = all.map((a) => a.y);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return {
    w: (Math.max(...xs) - x0) * U + PAD * 2,
    h: (Math.max(...ys) - y0) * U + PAD * 2 + 14,
    X: (x: number) => (x - x0) * U + PAD,
    Y: (y: number) => (y - y0) * U + PAD + 14,
  };
}

function MoleculeSvg({
  mol,
  arrows,
  box,
  pick,
  onAtom,
  onBond,
  title,
}: {
  mol: Molecule;
  arrows: Arrow[];
  box: ReturnType<typeof layout>;
  pick?: Pick;
  onAtom?: (id: string) => void;
  onBond?: (a: string, b: string) => void;
  title: string;
}) {
  const at = (id: string) => mol.atoms.find((a) => a.id === id)!;
  const P = (id: string) => ({ x: box.X(at(id).x), y: box.Y(at(id).y) });
  const tappable = !!onAtom;
  const arrowD = (ar: Arrow, k: number) => {
    const s = 'lp' in ar.from ? { ...P(ar.from.lp), y: P(ar.from.lp).y - 12 } : (() => { const p = P(ar.from.bond[0]); const q = P(ar.from.bond[1]); return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; })();
    const t = 'atom' in ar.to ? P(ar.to.atom) : P(ar.to.lp);
    const e = { x: t.x, y: t.y - 14 };
    const lift = 30 + k * 8;
    return `M${s.x.toFixed(1)},${s.y.toFixed(1)} Q${((s.x + e.x) / 2).toFixed(1)},${(Math.min(s.y, e.y) - lift).toFixed(1)} ${e.x.toFixed(1)},${e.y.toFixed(1)}`;
  };
  return (
    <svg viewBox={`0 0 ${box.w} ${box.h}`} className="mx-auto block w-full max-w-[420px] select-none overflow-visible text-text" role="img" aria-label={title}>
      <defs>
        <marker id="mech-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M1,1 L9,5 L1,9" fill="none" stroke="var(--color-accent)" strokeWidth="1.6" />
        </marker>
      </defs>
      {mol.bonds.map((b) => {
        const p = P(b.a);
        const q = P(b.b);
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        // Lines stop short of the letters, as a chemist draws them.
        const cut = 12 / len;
        const on = !!pick && 'bond' in pick && pick.bond.includes(b.a) && pick.bond.includes(b.b);
        return (
          <g key={`${b.a}-${b.b}`}>
            {Array.from({ length: b.order }, (_, k) => {
              const off = (k - (b.order - 1) / 2) * 4.5;
              return <line key={k} x1={p.x + dx * cut + nx * off} y1={p.y + dy * cut + ny * off} x2={q.x - dx * cut + nx * off} y2={q.y - dy * cut + ny * off} stroke="currentColor" strokeWidth={on ? 2.6 : 1.4} className={on ? 'text-accent' : ''} />;
            })}
            {tappable && (
              <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="transparent" strokeWidth={16} pointerEvents="stroke" className="cursor-pointer" onClick={() => onBond?.(b.a, b.b)}>
                <title>{`${at(b.a).el}–${at(b.b).el} bond`}</title>
              </line>
            )}
          </g>
        );
      })}
      {mol.atoms.map((a) => {
        const { x, y } = P(a.id);
        const q = charge(mol, a.id);
        const on = !!pick && 'lp' in pick && pick.lp === a.id;
        // Lone pairs above, below, left, right: the sides away from the atom's bonds first.
        const bonded = mol.bonds.filter((b) => b.a === a.id || b.b === a.id).map((b) => P(b.a === a.id ? b.b : b.a));
        const sides = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const)
          .map((d) => ({ d, crowd: bonded.reduce((s, o) => s + Math.max(0, ((o.x - x) * d[0] + (o.y - y) * d[1]) / Math.hypot(o.x - x, o.y - y)), 0) }))
          .sort((m, n) => m.crowd - n.crowd)
          .map((s) => s.d);
        return (
          <g key={a.id} onClick={tappable ? () => onAtom?.(a.id) : undefined} className={tappable ? 'cursor-pointer' : ''}>
            {tappable && <circle cx={x} cy={y} r={20} fill="transparent" />}
            <text x={x} y={y + 5} textAnchor="middle" className={'font-display text-[15px] ' + (on ? 'fill-accent font-semibold' : 'fill-text')}>
              {a.el}
            </text>
            {q !== 0 && (
              <text x={x + 10} y={y - 6} className="fill-text font-display text-[13px] font-semibold">
                {Math.abs(q) > 1 ? Math.abs(q) : ''}
                {q > 0 ? '+' : '−'}
              </text>
            )}
            {Array.from({ length: a.lp }, (_, k) => {
              const [ux, uy] = sides[k % 4];
              const cx = x + ux * 15;
              const cy = y + uy * 15 + (uy === 0 ? -1 : 0);
              return [-2.6, 2.6].map((s) => <circle key={`${k}${s}`} cx={cx + (uy ? s : 0)} cy={cy + (ux ? s : 0)} r={1.5} className={on ? 'fill-accent' : 'fill-text'} />);
            })}
          </g>
        );
      })}
      {arrows.map((ar, k) => (
        <path key={k} d={arrowD(ar, k)} fill="none" stroke="var(--color-accent)" strokeWidth={1.6} markerEnd="url(#mech-head)" />
      ))}
    </svg>
  );
}

/** Reading: each step's molecule with its arrows, stepped through. */
export function MechanismView({ diagram, title }: { diagram: MechanismDiagram; title: string }) {
  const [step, setStep] = useState(0);
  const box = layout(diagram.stages);
  const last = diagram.steps.length;
  const done = step >= last;
  return (
    <div data-diagram className="w-full">
      <MoleculeSvg mol={diagram.stages[step]} arrows={done ? [] : diagram.steps[step].arrows} box={box} title={title} />
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <span className="mark text-text-3">{done ? 'Product' : `Step ${step + 1} of ${last}`}</span>
        <span className="flex gap-4">
          <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className="tap-safe text-small text-accent disabled:text-text-3">
            ← Step back
          </button>
          <button type="button" disabled={done} onClick={() => setStep(step + 1)} className="tap-safe text-small text-accent disabled:text-text-3">
            {step + 1 < last ? 'Next step' : 'See the product'}
          </button>
        </span>
      </div>
      {!done && diagram.steps[step].note && (
        <p className="mt-1 text-small text-text">
          <RichText text={diagram.steps[step].note!} />
        </p>
      )}
    </div>
  );
}

/**
 * Practice: the student pushes the arrows, step by step. `onDone` gets
 * whether every step was right first time, without being shown.
 */
export function PushArrows({ diagram, title, onDone }: { diagram: MechanismDiagram; title: string; onDone?: (allRight: boolean) => void }) {
  const [step, setStep] = useState(0);
  const [drawn, setDrawn] = useState<Arrow[]>([]);
  const [pick, setPick] = useState<Pick>(null);
  const [missed, setMissed] = useState(false);
  const [tries, setTries] = useState(0);
  const [msg, setMsg] = useState<{ text: string; tone: '' | 'good' | 'bad' }>({ text: 'Tap where a pair of electrons starts (a lone pair or a bond), then where it goes.', tone: '' });
  const box = layout(diagram.stages);
  const last = diagram.steps.length;
  const finished = step >= last;
  const mol = diagram.stages[step];
  const at = (id: string) => mol.atoms.find((a) => a.id === id)!;

  const add = (ar: Arrow) => {
    const next = [...drawn, ar];
    setDrawn(next);
    setPick(null);
    // A step that breaks chemistry is said at once, so the student sees why while the arrow is fresh.
    const r = applyStep(mol, next);
    setMsg(r.ok ? { text: `${next.length} arrow${next.length > 1 ? 's' : ''} drawn. Add another, or check the step.`, tone: '' } : { text: `${next.length} arrow${next.length > 1 ? 's' : ''} drawn. Check the step when you are done.`, tone: '' });
  };
  const onAtom = (id: string) => {
    if (finished) return;
    if (!pick) {
      if (at(id).lp < 1) return setMsg({ text: `That ${at(id).el} has no lone pair to give. Start from a lone pair or a bond.`, tone: 'bad' });
      setPick({ lp: id });
      return setMsg({ text: 'Now tap where that pair goes.', tone: '' });
    }
    if ('lp' in pick) {
      if (pick.lp === id) return setPick(null);
      return add({ from: pick, to: { atom: id } });
    }
    const [p, q] = pick.bond;
    // Onto one of the bond's own atoms: it keeps the pair. To a third atom: the bond's other end forms the new bond.
    if (id === p || id === q) return add({ from: { bond: [id === p ? q : p, id] }, to: { lp: id } });
    const near = Math.hypot(at(p).x - at(id).x, at(p).y - at(id).y) <= Math.hypot(at(q).x - at(id).x, at(q).y - at(id).y) ? p : q;
    add({ from: { bond: [near, near === p ? q : p] }, to: { atom: id } });
  };
  const onBond = (a: string, b: string) => {
    if (finished) return;
    if (pick) return setMsg({ text: 'Tap an atom for where the pair goes.', tone: '' });
    setPick({ bond: [a, b] });
    setMsg({ text: 'Now tap where that pair goes: onto one of its two atoms, or to another atom.', tone: '' });
  };
  const advance = (wasMissed: boolean) => {
    const n = step + 1;
    setStep(n);
    setDrawn([]);
    setTries(0);
    if (n >= last) onDone?.(!wasMissed);
  };
  const check = () => {
    if (!drawn.length) return setMsg({ text: 'Draw at least one arrow first.', tone: '' });
    const r = applyStep(mol, drawn);
    if (r.ok && sameStep(mol, drawn, diagram.stages[step + 1])) {
      setMsg({ text: diagram.steps[step].note ?? 'Right.', tone: 'good' });
      return advance(missed);
    }
    setMissed(true);
    setTries(tries + 1);
    setDrawn([]);
    setMsg({ text: r.ok ? 'Those arrows can happen, but they don’t make what this step makes. Try again.' : r.why, tone: 'bad' });
  };
  const show = () => {
    setMissed(true);
    setMsg({ text: diagram.steps[step].note ?? 'These are the arrows for this step.', tone: '' });
    setDrawn(diagram.steps[step].arrows);
    setPick(null);
  };

  const shown = drawn === diagram.steps[step]?.arrows;
  return (
    <div data-diagram className="w-full">
      <MoleculeSvg mol={mol} arrows={drawn} box={box} pick={pick} onAtom={finished || shown ? undefined : onAtom} onBond={finished || shown ? undefined : onBond} title={title} />
      <p className="mark mt-2 text-text-3">{finished ? 'Product' : `Step ${step + 1} of ${last}`}</p>
      <p aria-live="polite" className={'mt-1 min-h-[2.75em] text-small ' + (msg.tone === 'good' ? 'text-success' : msg.tone === 'bad' ? 'text-error' : 'text-text-2')}>
        <RichText text={msg.text} />
      </p>
      {!finished && (
        <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-2">
          {shown ? (
            <button type="button" onClick={() => advance(true)} className="press press-ink tap-safe">
              {step + 1 < last ? 'Next step' : 'See the product'}
            </button>
          ) : (
            <>
              <button type="button" onClick={check} disabled={!drawn.length} className="press press-ink tap-safe">
                Check this step
              </button>
              {drawn.length > 0 && (
                <button type="button" onClick={() => { setDrawn([]); setPick(null); }} className="tap-safe text-small text-text-3 underline-offset-4 hover:text-text hover:underline">
                  Clear arrows
                </button>
              )}
              <button type="button" onClick={show} className="tap-safe text-small text-text-3 underline-offset-4 hover:text-text hover:underline">
                {tries > 0 ? 'Show me' : 'I don’t know'}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
