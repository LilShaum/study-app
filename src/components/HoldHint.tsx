/**
 * The one line that says arranging is there, under the list, until the
 * student has done it once (the owner, 2026-12-06: hidden away "but still
 * intuitive to find"). Worded for the hand in use: on a computer a still
 * hold is not what a mouse tries first, so it names dragging and the right
 * click too (the owner, on a PC: "I tried it every way I intuitively thought
 * and it didnt work").
 */
export function HoldHint({ what, lecturesOnly = false }: { what: string; lecturesOnly?: boolean }) {
  const thing = `a lecture${lecturesOnly ? '' : ' or class'}`;
  return (
    <p className="mt-3 text-small text-text-3">
      <span className="on-touch">Hold {thing}</span>
      <span className="on-mouse">Drag, hold or right-click {thing}</span> to arrange {what}: order, names, classes, putting away.
    </p>
  );
}
