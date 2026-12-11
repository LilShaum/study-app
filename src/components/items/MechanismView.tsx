import { useState } from 'react';
import { applyStep, sameStep, type Arrow, type MechanismDiagram, type Molecule } from '@/lib/figures/mechanism';
import { frame, placeMolecule } from '@/lib/figures/mechanismLayout';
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

type Pick = { lp: string } | { bond: [string, string] } | null;

/** One frame for all of a mechanism's stages (with the lecture's arrows), so the drawing holds still as it steps. */
const viewBoxOf = (d: MechanismDiagram) => frame(d.stages.map((m, i) => placeMolecule(m, d.steps[i]?.arrows ?? [], d.stages[i + 1])));

function MoleculeSvg({
  mol,
  arrows,
  next,
  viewBox,
  pick,
  onAtom,
  onBond,
  title,
}: {
  mol: Molecule;
  arrows: Arrow[];
  next?: Molecule;
  viewBox: string;
  pick?: Pick;
  onAtom?: (id: string) => void;
  onBond?: (a: string, b: string) => void;
  title: string;
}) {
  const g = placeMolecule(mol, arrows, next ?? (arrows.length ? (() => { const r = applyStep(mol, arrows); return r.ok ? r.molecule : undefined; })() : undefined));
  const tappable = !!onAtom;
  const width = Number(viewBox.split(' ')[2]);
  return (
    <svg viewBox={viewBox} style={{ maxWidth: Math.min(420, width * 1.15) }} className="mx-auto block w-full select-none overflow-visible text-text" role="img" aria-label={title}>
      <defs>
        <marker id="mech-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M1,1 L9,5 L1,9" fill="none" stroke="var(--color-accent)" strokeWidth="1.6" />
        </marker>
      </defs>
      {g.bonds.map((b) => {
        const on = !!pick && 'bond' in pick && pick.bond.includes(b.a) && pick.bond.includes(b.b);
        const p = g.atoms.find((a) => a.id === b.a)!;
        const q = g.atoms.find((a) => a.id === b.b)!;
        return (
          <g key={`${b.a}-${b.b}`}>
            {b.lines.map(([s, e], k) => (
              <line key={k} x1={s.x} y1={s.y} x2={e.x} y2={e.y} stroke="currentColor" strokeWidth={on ? 2.6 : 1.4} className={on ? 'text-accent' : ''} />
            ))}
            {tappable && (
              <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="transparent" strokeWidth={16} pointerEvents="stroke" className="cursor-pointer" onClick={() => onBond?.(b.a, b.b)}>
                <title>{`${p.el}–${q.el} bond`}</title>
              </line>
            )}
          </g>
        );
      })}
      {g.atoms.map((a) => {
        const on = !!pick && 'lp' in pick && pick.lp === a.id;
        return (
          <g key={a.id} onClick={tappable ? () => onAtom?.(a.id) : undefined} className={tappable ? 'cursor-pointer' : ''}>
            {tappable && <circle cx={a.x} cy={a.y} r={20} fill="transparent" />}
            {a.label.show ? (
              <text x={a.x} y={a.y + 5} textAnchor="middle" className={'font-display text-[15px] ' + (on ? 'fill-accent font-semibold' : 'fill-text')}>
                {a.el}
              </text>
            ) : (
              on && <circle cx={a.x} cy={a.y} r={3} className="fill-accent" />
            )}
            {a.label.hAt && (
              <text x={a.label.hAt.x} y={a.label.hAt.y} textAnchor={a.label.hAt.anchor} className={'font-display text-[15px] ' + (on ? 'fill-accent' : 'fill-text')}>
                H
                {a.label.h > 1 && (
                  <tspan dy={3.5} className="text-[10px]">
                    {a.label.h}
                  </tspan>
                )}
              </text>
            )}
            {a.chargeAt && (
              <text x={a.chargeAt.x} y={a.chargeAt.y + 4.5} textAnchor="middle" className="fill-text font-display text-[13px] font-semibold">
                {Math.abs(a.charge) > 1 ? Math.abs(a.charge) : ''}
                {a.charge > 0 ? '+' : '−'}
              </text>
            )}
            {a.lp.map((l, k) =>
              [-2.6, 2.6].map((s) => <circle key={`${k}${s}`} cx={l.x - l.uy * s} cy={l.y + l.ux * s} r={1.5} className={on ? 'fill-accent' : 'fill-text'} />),
            )}
          </g>
        );
      })}
      {g.arrows.map((ar, k) => (
        <path key={k} d={ar.d} fill="none" stroke="var(--color-accent)" strokeWidth={1.6} markerEnd="url(#mech-head)" />
      ))}
    </svg>
  );
}

/** Reading: each step's molecule with its arrows, stepped through. */
export function MechanismView({ diagram, title }: { diagram: MechanismDiagram; title: string }) {
  const [step, setStep] = useState(0);
  const viewBox = viewBoxOf(diagram);
  const last = diagram.steps.length;
  const done = step >= last;
  return (
    <div data-diagram className="w-full">
      <MoleculeSvg mol={diagram.stages[step]} next={diagram.stages[step + 1]} arrows={done ? [] : diagram.steps[step].arrows} viewBox={viewBox} title={title} />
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
  const viewBox = viewBoxOf(diagram);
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
      <MoleculeSvg mol={mol} arrows={drawn} viewBox={viewBox} pick={pick} onAtom={finished || shown ? undefined : onAtom} onBond={finished || shown ? undefined : onBond} title={title} />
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
                <button type="button" onClick={() => { setDrawn([]); setPick(null); }} className="press tap-safe text-text-2">
                  Clear arrows
                </button>
              )}
              <button type="button" onClick={show} className="press tap-safe text-text-2">
                {tries > 0 ? 'Show me' : 'I don’t know'}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
