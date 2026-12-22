import { RichText } from './RichText';
import { useMemo, useState } from 'react';
import type { DiagramPart, FlowDiagram } from '@/schema/diagram';
import type { DecisionTree } from '@/lib/lecture/diagram';

/**
 * A tree set down the page instead of across it, since a tree spreads
 * sideways faster than a phone is wide (eight ends in three questions). The
 * whole tree is an outline, so its shape can be learned at a glance; a key
 * of questions can also be walked one question at a time, to quiz yourself
 * through it (the owner's pick, 2026-11-29).
 */
export function TreeView({ diagram, tree, title, still }: { diagram: FlowDiagram; tree: DecisionTree; title: string; still: boolean }) {
  const byId = useMemo(() => new Map(diagram.parts.map((p) => [p.id, p])), [diagram.parts]);
  const [walking, setWalking] = useState(false);
  const canWalk = tree.decision && !still;
  return (
    <div data-diagram role="group" aria-label={title} className="w-full">
      {walking ? <Walk tree={tree} byId={byId} /> : <Branches tree={tree} byId={byId} still={still} />}
      {canWalk && (
        <button type="button" className="press mt-5" onClick={() => setWalking((w) => !w)}>
          {walking ? 'See the whole tree' : 'Walk through it'}
        </button>
      )}
    </div>
  );
}

type Props = { tree: DecisionTree; byId: Map<string, DiagramPart> };

const isEnd = (tree: DecisionTree, id: string) => (tree.branches.get(id) ?? []).length === 0;

/* One question at a time, the way the teacher would ask it. */
function Walk({ tree, byId }: Props) {
  const [path, setPath] = useState<{ at: string; answer: string }[]>([]);
  const at = path.length ? (tree.branches.get(path[path.length - 1].at)!.find((b) => b.answer === path[path.length - 1].answer)!.to) : tree.root;
  const part = byId.get(at)!;
  const end = isEnd(tree, at);
  const ends = useMemo(() => [...tree.branches.keys()].filter((id) => isEnd(tree, id)).length, [tree]);

  return (
    <div>
      {path.length > 0 && (
        <ol className="flex flex-wrap gap-x-3 gap-y-1 text-small text-text-3">
          {path.map((s, i) => (
            <li key={i}>
              <button type="button" className="tap-safe py-1 text-accent hover:text-accent-hover" onClick={() => setPath(path.slice(0, i))}>
                <RichText text={byId.get(s.at)!.label} /> <span className="text-text-2">{s.answer}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <div aria-live="polite" className="mt-3 border-t border-border pt-4">
        {end ? (
          <>
            <p className="mark text-text-3">So it is</p>
            <p className="mt-1 font-display text-title font-semibold text-text"><RichText text={part.label} /></p>
            {part.note && <p className="mt-2 text-small text-text-2"><RichText text={part.note} /></p>}
            <button type="button" className="press mt-5" onClick={() => setPath([])}>
              Start again
            </button>
          </>
        ) : (
          <>
            <p className="font-display text-title font-semibold text-text"><RichText text={part.label} /></p>
            {part.note && <p className="mt-1 text-small text-text-2"><RichText text={part.note} /></p>}
            <div className="mt-4 flex flex-wrap gap-3">
              {tree.branches.get(at)!.map((b) => (
                <button key={b.to} type="button" className="press min-w-[6rem]" onClick={() => setPath([...path, { at, answer: b.answer }])}>
                  {b.answer}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <p className="mt-4 text-micro text-text-3">
        {path.length === 0 ? `${ends} possible answers` : end ? `${path.length} questions` : `question ${path.length + 1}`}
      </p>
    </div>
  );
}

/* The whole tree, indented, every branch visible. */
function Branches({ tree, byId, still }: Props & { still: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const node = (id: string, answer: string | null, depth: number) => {
    const part = byId.get(id)!;
    const end = isEnd(tree, id);
    const label = end ? (
      still ? (
        <span className="font-display text-text"><RichText text={part.label} /></span>
      ) : (
        <button type="button" onClick={() => setOpen((o) => (o === id ? null : id))} className={'tap-safe py-0.5 text-left font-display text-accent hover:text-accent-hover ' + (open === id ? 'underline decoration-accent decoration-2 underline-offset-4' : '')}>
          <RichText text={part.label} />
        </button>
      )
    ) : (
      <span className="font-display font-semibold text-text"><RichText text={part.label} /></span>
    );
    return (
      <li key={id} className={depth ? "relative pl-4 before:absolute before:left-0 before:top-[0.8em] before:w-3 before:border-t before:border-border-strong" : ''}>
        <p className="py-0.5 text-small leading-snug">
          {answer && tree.decision && <span className="mr-1.5 text-text-3">{answer}</span>}
          {label}
        </p>
        {open === id && part.note && <p className="mb-1 border-l-2 border-border-strong pl-3 text-small text-text-2"><RichText text={part.note} /></p>}
        {!end && (
          <ul className="ml-1 border-l border-border-strong">
            {tree.branches.get(id)!.map((b) => node(b.to, b.answer, depth + 1))}
          </ul>
        )}
      </li>
    );
  };
  return (
    <ul>{node(tree.root, null, 0)}</ul>
  );
}
