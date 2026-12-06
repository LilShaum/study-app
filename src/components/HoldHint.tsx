/**
 * The one line that says arranging is there, under the list, until the
 * student has done it once (the owner, 2026-12-06: hidden away "but still
 * intuitive to find").
 */
export function HoldHint({ what, lecturesOnly = false }: { what: string; lecturesOnly?: boolean }) {
  return (
    <p className="mt-3 text-small text-text-3">
      Hold a lecture{lecturesOnly ? '' : ' or class'} to arrange {what}: order, names, classes, putting away.
    </p>
  );
}
