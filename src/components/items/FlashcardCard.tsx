import { useId, useState } from 'react';
import { useReportStage, type CardStage } from '@/lib/ui/useReportStage';
import type { FlashcardItem } from '@/schema/course';
import { Icon } from '@/components/Icon';
import { answerPoints, type AnswerPoints } from '@/lib/grading/answerPoints';
import { useKeyboardShortcuts } from '@/lib/ui/useKeyboardShortcuts';
import type { Grade } from '@/lib/scheduling/memory';
import { DifficultyBadge } from './DifficultyBadge';
import { SourceNote } from './SourceNote';
import { isKeyIdeaCard } from '@/lib/lecture/keyIdeas';
import { RichText } from './RichText';

/** When the card comes back after each answer ("in 7 hours", "in 4 days"): lib/scheduling/memory inWords. */
export interface ComesBack {
  got: string;
  hard: string;
  missed: string;
}

interface FlashcardCardProps {
  item: FlashcardItem;
  /** Right; `grade` 'hard' when it was Hard (lib/scheduling/memory Grade). */
  onGot?: (grade?: Grade) => void;
  onMissed?: () => void;
  /** Shown under each grade on a flip card, as Anki does, so Hard is an informed choice. */
  comesBack?: ComesBack;
  /** Only true for the single card in a study session, never in Browse. */
  keyboardEnabled?: boolean;
  /** Learn: the passage opens after every answer, right or wrong (see SourceNote). */
  learning?: boolean;
  /** Where the card is (question side, answer showing, "I don't know"), for the keys the session lists. */
  onStage?: (stage: CardStage) => void;
}

const FACE = 'flip-face flex min-h-[220px] w-full flex-col items-center justify-center gap-4 text-center';

export function FlashcardCard(props: FlashcardCardProps) {
  const points = answerPoints(props.item);
  // Keyed, so ← → to another card starts it unflipped and unwritten.
  return points ? <WrittenCard key={props.item.id} {...props} answer={points} /> : <FlipCard key={props.item.id} {...props} />;
}

/**
 * A flip card: the question, then the answer, then how well it was known.
 * Got it · Hard · Missed it (docs/proposals/practice.md): Hard is right but
 * shaky, and comes back sooner than Got it. Before it, a near miss had only
 * Got it to go to, the kindest grade in the app; the simulator found Hard
 * wins back most of what that costs, and Anki's Easy nothing
 * (sim/FINDINGS.md, 2026-11-03). Got it and Missed it keep their places.
 */
function FlipCard({ item, onGot, onMissed, comesBack, keyboardEnabled = false, learning = false, onStage }: FlashcardCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  /** Said "I don't know": the answer shown, and it is a miss (the owner, 2026-10-26). */
  const [dontKnow, setDontKnow] = useState(false);
  const whenId = useId();
  useReportStage(!flipped ? 'front' : dontKnow ? 'dont' : 'back', onStage);

  /** The key just pressed, filled for a moment before the card moves on. */
  const [pressed, setPressed] = useState<number | null>(null);
  const settle = (got: boolean, how?: Grade) => {
    setPressed(null);
    setFlipped(false);
    setHintShown(false);
    setDontKnow(false);
    if (got) onGot?.(how);
    else onMissed?.();
  };
  const grade = (got: boolean, how?: Grade) => {
    if (pressed !== null) return;
    const key = !got ? 2 : how === 'hard' ? 1 : 0;
    // At once where nothing would be seen: reduced motion, or no screen to show it.
    if (dontKnow || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return settle(got, how);
    setPressed(key);
    window.setTimeout(() => settle(got, how), 140);
  };

  // Space flips; G/H/M grade once the answer is showing (grading blind would
  // record a result the user never actually checked).
  useKeyboardShortcuts((e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      setFlipped((f) => !f);
      return;
    }
    // Enter turns it over too, so Enter alone carries a sitting: it never turns it back.
    if (e.key === 'Enter' && !flipped && !e.repeat) {
      e.preventDefault();
      setFlipped(true);
      return;
    }
    if (!flipped) return;
    if (dontKnow) {
      if (e.key === 'Enter') {
        e.preventDefault();
        grade(false);
      }
      return;
    }
    if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      grade(true);
    } else if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      grade(true, 'hard');
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      grade(false);
    }
  }, keyboardEnabled);

  const grades = [
    { label: 'Got it', tone: 'text-success', when: comesBack?.got, act: () => grade(true) },
    { label: 'Hard', tone: '', when: comesBack?.hard, act: () => grade(true, 'hard') },
    { label: 'Missed it', tone: 'text-error', when: comesBack?.missed, act: () => grade(false) },
  ];

  return (
    <div className="paper-grain cue-card p-5 sm:p-6">
      <div className="mark mb-4 flex items-center gap-2 border-b border-border-light pb-2 text-text-3">
        Flashcard
        <DifficultyBadge difficulty={item.difficulty} />
        {/* Space flips both ways on a keyboard; a phone had no way back
            after a mis-tap. In the header, not on the answer face, which
            takes its height from the question side and has no room to
            spare. Turning back cannot hide what was seen. */}
        {flipped && !dontKnow && (
          <button type="button" onClick={() => setFlipped(false)} className="tap-safe ml-auto text-text-3 hover:text-text">
            Flip back
          </button>
        )}
      </div>

      <div className="flip-scene">
        <div className={`flip-card min-h-[220px] ${flipped ? 'is-flipped' : ''}`}>
          {/* Front */}
          <div className={FACE} aria-hidden={flipped}>
            <p className="font-display text-heading text-text"><RichText text={item.front} /></p>
            {/* A hint helps only before the answer is seen: offered here, on
                the front, for the student to ask for. It used to be printed
                on the back, under the answer it was meant to lead to. */}
            {item.hint &&
              (hintShown ? (
                <p className="flex items-center gap-1.5 text-sm text-text-2">
                  <Icon name="bulb" size={13} />
                  <RichText text={item.hint} />
                </p>
              ) : (
                <button
                  type="button"
                  tabIndex={flipped ? -1 : 0}
                  onClick={() => setHintShown(true)}
                  className="press tap-safe text-text-2"
                >
                  Show a hint
                </button>
              ))}
            <button
              type="button"
              tabIndex={flipped ? -1 : 0}
              onClick={() => setFlipped(true)}
              className="press press-ink tap-safe"
            >
              Flip card
            </button>
            <button
              type="button"
              tabIndex={flipped ? -1 : 0}
              onClick={() => {
                setDontKnow(true);
                setFlipped(true);
              }}
              className="press tap-safe text-text-2"
            >
              I don&rsquo;t know
            </button>
          </div>

          {/* Back */}
          <div className={`${FACE} flip-face--back`} aria-hidden={!flipped}>
            {/* The question stays in view above its answer, to check the one
                against the other before saying whether you got it. */}
            <p className="text-small text-text-3"><RichText text={item.front} /></p>
            <p className="font-display text-heading text-text"><RichText text={item.back} /></p>
            {dontKnow ? (
              <div className="flex flex-col items-center gap-2">
                <p className="text-small text-text-3">Counted as missed, so it comes back sooner.</p>
                <button type="button" tabIndex={flipped ? 0 : -1} onClick={() => grade(false)} className="press press-ink tap-safe">
                  Next
                </button>
              </div>
            ) : (
              // Three soft keys on the card, each with when the card comes back under it
              // (the owner liked the rounded card and its keys, 2026-12-06).
              <div className={`grades ${pressed !== null ? 'is-graded' : ''}`}>
                {grades.map((g, k) => (
                  <button
                    key={g.label}
                    type="button"
                    tabIndex={flipped ? 0 : -1}
                    onClick={g.act}
                    aria-describedby={g.when ? `${whenId}-${k}` : undefined}
                    className={`grade ${g.tone} ${pressed === k ? 'is-pressed' : ''}`}
                  >
                    <span className="grade-pill">{g.label}</span>
                    {g.when && (
                      // Read as the button's description, not its name.
                      <span id={`${whenId}-${k}`} aria-hidden="true" className="grade-note">
                        {g.when}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {flipped && <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={learning || dontKnow} />}
    </div>
  );
}

/**
 * A short- or long-answer question (lib/grading/answerPoints): write the answer,
 * then tick each point of the model answer it made. Got it only with every
 * point, as full marks; the student sees which points were missing. Writing
 * is optional, for a phone on a bus: the points are ticked against what
 * would have been said.
 */
function WrittenCard({
  item,
  answer,
  onGot,
  onMissed,
  keyboardEnabled = false,
  learning = false,
  onStage,
}: FlashcardCardProps & { answer: AnswerPoints }) {
  const [written, setWritten] = useState('');
  const [shown, setShown] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const [ticked, setTicked] = useState<boolean[]>(() => answer.points.map(() => false));
  /** Said "I don't know": the model answer shown, nothing to tick, a miss. */
  const [dontKnow, setDontKnow] = useState(false);
  const fieldId = useId();
  useReportStage(!shown ? 'front' : dontKnow ? 'dont' : 'back', onStage);
  const one = answer.points.length === 1;
  // "Name three" of five listed: three is full marks (lib/grading/answerPoints need).
  const need = answer.need;
  const some = need < answer.points.length;
  const made = ticked.filter(Boolean).length;

  const grade = (got: boolean) => {
    setWritten('');
    setShown(false);
    setHintShown(false);
    setTicked(answer.points.map(() => false));
    setDontKnow(false);
    if (got) onGot?.();
    else onMissed?.();
  };
  const toggle = (k: number) => setTicked((t) => t.map((v, i) => (i === k ? !v : v)));

  // Outside the box (lib/ui/useKeyboardShortcuts): Space shows the answer, a
  // number ticks that point, Enter is Done.
  useKeyboardShortcuts((e) => {
    if (!shown) {
      if (e.code === 'Space' || (e.key === 'Enter' && !e.repeat)) {
        e.preventDefault();
        setShown(true);
      }
      return;
    }
    if (dontKnow) {
      if (e.key === 'Enter') {
        e.preventDefault();
        grade(false);
      }
      return;
    }
    const k = Number(e.key) - 1;
    if (!one && k >= 0 && k < answer.points.length) {
      e.preventDefault();
      toggle(k);
    } else if (!one && e.key === 'Enter') {
      e.preventDefault();
      grade(made >= need);
    } else if (one && (e.key === 'g' || e.key === 'G' || e.key === 'm' || e.key === 'M')) {
      e.preventDefault();
      grade(e.key.toLowerCase() === 'g');
    }
  }, keyboardEnabled);

  return (
    <div className="paper-grain cue-card p-5 sm:p-6">
      <div className="mark mb-4 flex items-center gap-2 border-b border-border-light pb-2 text-text-3">
        {isKeyIdeaCard(item) ? `Key idea: ${answer.points.length} points to recall` : 'Write the answer'}
        <DifficultyBadge difficulty={item.difficulty} />
      </div>

      {!shown ? (
        <div>
          <p className="font-display text-heading text-text"><RichText text={item.front} /></p>
          {item.hint &&
            (hintShown ? (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-text-2">
                <Icon name="bulb" size={13} />
                <RichText text={item.hint} />
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setHintShown(true)}
                className="press tap-safe mt-3 text-text-2"
              >
                Show a hint
              </button>
            ))}
          <label htmlFor={fieldId} className="sr-only">
            Your answer
          </label>
          <textarea
            id={fieldId}
            value={written}
            onChange={(e) => setWritten(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                setShown(true);
              }
            }}
            rows={5}
            placeholder="Write it as you would in the exam, or answer in your head"
            className="field mt-4 block w-full resize-y text-body"
          />
          <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
            <button type="button" onClick={() => setShown(true)} className="press press-ink tap-safe">
              Show the answer
            </button>
            <button
              type="button"
              onClick={() => {
                setDontKnow(true);
                setShown(true);
              }}
              className="press tap-safe text-text-2"
            >
              I don&rsquo;t know
            </button>
          </div>
        </div>
      ) : (
        <div>
          {/* A key idea's name stays big: it is what the points are ticked against. */}
          <p className={isKeyIdeaCard(item) ? 'font-display text-heading text-text' : 'text-small text-text-3'}><RichText text={item.front} /></p>
          {written.trim() && (
            <div className="mt-3 border-l-2 border-border-strong pl-3">
              <p className="mark text-text-3">You wrote</p>
              <p className="mt-1 whitespace-pre-wrap text-small text-text-2">{written.trim()}</p>
            </div>
          )}
          {answer.lead && <p className="mt-4 text-body text-text"><RichText text={answer.lead} /></p>}
          {dontKnow ? (
            <>
              {one ? (
                <p className="mt-4 font-display text-heading text-text"><RichText text={answer.points[0]} /></p>
              ) : (
                <>
                  <p className="mark mt-4 text-text-3">
                    The points to make{some && ` (any ${need} of these ${answer.points.length})`}
                  </p>
                  <ol className="mt-1 border-y border-border">
                    {answer.points.map((point, k) => (
                      <li key={k} className="flex gap-3 border-b border-border py-2.5 text-body text-text last:border-b-0">
                        <span className="shrink-0 tabular-nums text-text-3">{k + 1}.</span>
                        <span><RichText text={point} /></span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <div className="mt-5 flex flex-wrap items-baseline gap-3">
                <button type="button" onClick={() => grade(false)} className="press press-ink tap-safe">
                  Next
                </button>
                <span className="text-small text-text-3">Counted as missed, so it comes back sooner.</span>
              </div>
            </>
          ) : one ? (
            <>
              <p className="mt-4 font-display text-heading text-text"><RichText text={answer.points[0]} /></p>
              <div className="grades mt-5">
                <button type="button" onClick={() => grade(true)} className="grade text-success">
                  <span className="grade-pill">Got it</span>
                </button>
                <button type="button" onClick={() => grade(false)} className="grade text-error">
                  <span className="grade-pill">Missed it</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="mark mt-4 text-text-3">
                {written.trim() ? 'Tick each point you made' : 'Tick each point you would have made'}
                {some && ` (any ${need} of these ${answer.points.length})`}
              </p>
              <ul className="mt-1 border-y border-border">
                {answer.points.map((point, k) => (
                  <li key={k} className="border-b border-border last:border-b-0">
                    <label className="flex cursor-pointer items-start gap-3 py-2.5 text-body text-text">
                      <input
                        type="checkbox"
                        checked={!!ticked[k]}
                        onChange={() => toggle(k)}
                        className="tap-safe mt-1.5 shrink-0 accent-accent"
                      />
                      <span><RichText text={point} /></span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap items-baseline gap-3">
                <button
                  type="button"
                  onClick={() => grade(made >= need)}
                  className={`press tap-safe ${made >= need ? 'press-yes' : 'press-ink'}`}
                >
                  Done: {Math.min(made, need)} of {need}
                </button>
                <span className="text-small text-text-3">
                  {made >= need ? (some ? `${need} of them: counted as got it.` : 'Every point: counted as got it.') : 'Short of full marks, it comes back sooner.'}
                </span>
              </div>
            </>
          )}
          <SourceNote excerpt={item.source_excerpt} page={item.source_page} open={learning || dontKnow} />
        </div>
      )}
    </div>
  );
}
