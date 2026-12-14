import type { Standing } from "@/lib/sessions/adaptivePick";

/**
 * The adaptive quiz's line above the card (docs/proposals/zen.md, the
 * rebuild of 2026-12-14): how the cards the student chose stand, after
 * every answer. Not asked yet, shaky (missed, unsure, or fading since),
 * solid. The owner's quiz "covers the whole file": this is where that shows,
 * as a hairline that inks in, in the page's own voice, not a game's meter.
 */
export function AdaptiveBar({
  cover,
  onStop,
}: {
  cover: Record<Standing, number> | null;
  onStop: () => void;
}) {
  if (!cover) return null;
  const total = cover.new + cover.shaky + cover.solid;
  if (!total) return null;
  const pct = (n: number) => `${(n / total) * 100}%`;
  return (
    <div className="mb-4 border-b border-border pb-2" data-adaptive-bar>
      <div
        className="flex h-1.5 w-full rounded-full overflow-hidden bg-border"
        aria-hidden="true"
      >
        <div
          className="h-full bg-text transition-[width] duration-300 ease-out"
          style={{ width: pct(cover.solid) }}
        />
        <div
          className="h-full bg-accent transition-[width] duration-300 ease-out"
          style={{ width: pct(cover.shaky) }}
        />
      </div>
      <div className="mt-1.5 flex items-baseline gap-3">
        <p className="flex min-w-0 flex-1 flex-wrap gap-x-3 text-xs tabular-nums text-text-3">
          <span>
            <span className="text-text">{cover.solid}</span> known
          </span>
          <span>
            <span className="text-accent">{cover.shaky}</span> to revisit
          </span>
          <span>{cover.new} new</span>
        </p>
        {/* It never runs out: stopping is the way to its end, which says what moved. */}
        <button
          type="button"
          onClick={onStop}
          className="tap-safe shrink-0 text-xs text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text"
        >
          Stop here
        </button>
      </div>
    </div>
  );
}
