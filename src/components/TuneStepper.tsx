import { TUNES, type Tune } from '@/lib/sessions/adaptivePick';
import { tuneIn, useQuizTune } from '@/store/quizTune';

/** Turn one lecture or section of the adaptive quiz down or up: − normal +. */
export function TuneStepper({ courseId, sectionId, title }: { courseId: string; sectionId: string | null; title: string }) {
  const now = useQuizTune((s) => tuneIn(s.byPart, courseId, sectionId));
  const turn = useQuizTune((s) => s.turn);
  const at = TUNES.indexOf(now);
  const down: Tune | undefined = TUNES[at - 1];
  const up: Tune | undefined = TUNES[at + 1];
  const button = (to: Tune | undefined, sign: string, label: string) => (
    <button
      type="button"
      disabled={!to}
      onClick={() => to && turn(courseId, sectionId, to)}
      aria-label={`${label}: ${title}`}
      className="tap-safe group flex items-center justify-center"
    >
      {/* The whole square takes the tap; the ring stays small beside a title. */}
      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-border-strong text-small leading-none text-text transition-colors group-hover:border-text group-disabled:border-border group-disabled:text-text-3 group-disabled:opacity-60">
        {sign}
      </span>
    </button>
  );
  return (
    <span role="group" aria-label={`How often: ${title}`} className="flex shrink-0 items-center">
      {button(down, '−', 'Ask less')}
      <span aria-live="polite" className={`w-14 shrink-0 whitespace-nowrap text-center text-xs ${now === 'normal' ? 'text-text-3' : 'font-semibold text-text'}`}>
        {now}
      </span>
      {button(up, '+', 'Ask more')}
    </span>
  );
}
