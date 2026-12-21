import { plural } from '@/lib/ui/plural';

/**
 * What a key-figures reply will do, said the same way wherever it comes back
 * (New lecture's second step, Finish this lecture): how many figures will
 * move, and how many replace a still one. The fresh-eyes test of 2026-12-21
 * found the same result worded three ways, one of them a list of ids.
 */
export function KeyFiguresPreview({ redrawn, added, cut, note }: { redrawn: number; added: number; cut?: string | null; note?: string }) {
  return (
    <div className="border-l-2 border-border-strong py-2 pl-3 text-sm">
      <div className="font-medium text-text">{plural(redrawn + added, 'figure')} that {redrawn + added === 1 ? 'moves' : 'move'}</div>
      <div className="mt-0.5 text-text-2">
        {[redrawn > 0 && `${redrawn} in place of ${redrawn === 1 ? 'a still one' : 'still ones'}`, added > 0 && `${added} new`].filter(Boolean).join(', ')}
      </div>
      {cut && <div className="mt-1 text-text-2">{cut}</div>}
      {note && <div className="mt-1 text-text-3">{note}</div>}
    </div>
  );
}

