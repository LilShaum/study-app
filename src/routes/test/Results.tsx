/**
 * A handed-in practice test: the score, by section, and every question marked.
 */
import { isFigureMcq } from '@/lib/figures/questions';
import { FigureQuestion } from '@/components/items/FigureQuestion';
import { useMemo, useState, type ReactNode } from 'react';
import { useCoursesStore } from '@/store/courses';
import { answeredRight, DONT_KNOW, isMulti, isProblem, isWritten, scoreTest, type TestAnswer, type TestQuestion } from '@/lib/sessions/practiceTest';
import { multiKey, multiReasons, statementsRight } from '@/lib/grading/multiKey';
import { checkAnswer, shownAnswer } from '@/lib/grading/problemAnswer';
import { answerPoints } from '@/lib/grading/answerPoints';
import { normalisedRationale } from '@/lib/grading/mcqRationale';
import { SourceNote } from '@/components/items/SourceNote';
import { IdeaNote } from '@/components/items/IdeaNote';
import { explanationFor } from '@/lib/sessions/learnSteps';
import type { SessionItem } from '@/lib/sessions/buildSessionItems';
import { CodeBlock, RichText } from '@/components/items/RichText';
import { SolutionSteps } from '@/components/items/ProblemCard';
import { MultiStatements } from '@/components/items/MultiCard';
import { useMediaQuery, WIDE } from '@/lib/ui/useMediaQuery';

const SECTIONS_SHOWN = 5;

export function Results({
  header,
  test,
  answers,
  marks,
  flagged,
  onRetakeMissed,
  onNew,
}: {
  header: ReactNode;
  test: TestQuestion[];
  answers: TestAnswer[];
  marks: (boolean[] | null)[];
  /** Still marked "?" when handed in: not sure. */
  flagged: boolean[];
  onRetakeMissed: (missed: TestQuestion[]) => void;
  onNew: () => void;
}) {
  const courses = useCoursesStore((st) => st.courses);
  /** The explanation each missed question rests on, from its section (lib/sessions/learnSteps explanationFor). */
  const ideaOf = (q: TestQuestion) => {
    const section = courses[q.courseId]?.sections.find((sec) => sec.items.some((it) => it.id === q.item.id));
    const ex = section ? explanationFor(q.item as SessionItem, section.items as SessionItem[]) : null;
    return ex ? { title: ex.title, text: ex.text } : null;
  };
  const unsureRight = test.flatMap((q, n) =>
    (q.item.type === 'mcq' || q.item.type === 'multi') && flagged[n] && answeredRight(q.item, answers[n] ?? null) ? [{ q, chose: answers[n] }] : [],
  );
  const result = useMemo(() => scoreTest(test, answers, marks), [test, answers, marks]);
  const pct = result.total ? Math.round((result.got / result.total) * 100) : 0;
  const lectures = new Set(test.map((q) => q.courseId)).size;
  // Most missed first, then the lowest share: a section missed four times
  // says more than one missed once. A short test touches many sections once
  // each, so only the first few show until asked.
  const sections = [...result.bySection].sort((a, b) => b.total - b.got - (a.total - a.got) || a.got / a.total - b.got / b.total);
  const [allSections, setAllSections] = useState(false);
  const shown = allSections ? sections : sections.slice(0, SECTIONS_SHOWN);
  const actions = (
    <div className="flex flex-wrap items-center gap-3">
      {result.missed.length > 0 && (
        <button type="button" onClick={() => onRetakeMissed(result.missed.map((m) => m.q))} className="press press-ink tap-safe">
          Retake the {result.missed.length} missed
        </button>
      )}
      <button type="button" onClick={onNew} className="press tap-safe">
        New test
      </button>
    </div>
  );
  const wide = useMediaQuery(WIDE);
  const [sel, setSel] = useState(0);
  const pick = Math.min(sel, Math.max(0, result.missed.length - 1));
  /** A question's first words, for the list. */
  const stem = (q: TestQuestion) => (isWritten(q.item) ? q.item.front : 'question' in q.item ? q.item.question : '').replace(/[*_`$\\]/g, '').trim();
  const missedBody = ({ q, chose, ticks }: (typeof result.missed)[number]) => {
              const where = (
                <div className="text-xs text-text-3">
                  {lectures > 1 ? `${q.lecture} · ` : ''}
                  {q.section}
                </div>
              );
              if (isWritten(q.item)) {
                const points = answerPoints(q.item)?.points ?? [];
                const wrote = typeof chose === 'string' ? chose.trim() : '';
                return (
                  <>
                    {where}
                    <div className="prose-set mt-1 text-body text-text">
                      <RichText text={q.item.front} />
                    </div>
                    <div className="mt-2 whitespace-pre-wrap border-l-2 border-border-strong pl-3 text-small text-text-2">
                      {chose === DONT_KNOW ? 'You didn’t know' : wrote || 'Nothing written'}
                    </div>
                    <ul className="mt-2 space-y-1">
                      {points.map((point, k) => (
                        <li key={k} className={`text-small ${ticks?.[k] ? 'text-success' : 'text-error'}`}>
                          {ticks?.[k] ? '✓' : '✗'} <RichText text={point} />
                        </li>
                      ))}
                    </ul>
                    <IdeaNote idea={ideaOf(q)} open />
                    <SourceNote excerpt={q.item.source_excerpt} page={q.item.source_page} open />
                  </>
                );
              }
              if (isProblem(q.item)) {
                const typed = typeof chose === 'string' ? chose.trim() : '';
                const verdict = chose === DONT_KNOW || !typed ? null : checkAnswer(q.item, typed);
                return (
                  <>
                    {where}
                    <div className="prose-set mt-1 text-body text-text">
                      <RichText text={q.item.question} />
                    </div>
                    {q.item.code?.trim() && <CodeBlock code={q.item.code} />}
                    <div className="mt-2 text-small text-error">{chose === DONT_KNOW ? 'You didn’t know' : typed ? `✗ ${typed}` : 'No answer'}</div>
                    {verdict?.mistake && (
                      <div className="mt-1 border-l-2 border-error pl-3 text-small text-text-2">
                        <RichText text={verdict.mistake} />
                      </div>
                    )}
                    <div className="mt-2 text-small text-success">✓ {shownAnswer(q.item)}</div>
                    <SolutionSteps steps={q.item.steps ?? []} />
                    <SourceNote excerpt={q.item.source_excerpt} page={q.item.source_page} open />
                  </>
                );
              }
              if (isMulti(q.item)) {
                const key = multiKey(q.item);
                const ticked = Array.isArray(chose) ? chose : [];
                const n = q.item.options.length;
                return (
                  <>
                    {where}
                    <div className="prose-set mt-1 text-body text-text"><RichText text={q.item.question} /></div>
                    <div className="mt-2 text-small text-error">
                      {chose === DONT_KNOW
                        ? 'You didn’t know'
                        : !ticked.length || !key
                          ? 'No answer'
                          : `✗ ${statementsRight(key, ticked, n)} of ${n} statements right`}
                    </div>
                    <div className="mt-2">
                      <MultiStatements
                        options={q.item.options}
                        question={q.item.question}
                        trueOnes={key}
                        picked={new Set(ticked)}
                        marked
                        reasons={multiReasons(q.item)}
                        dontKnow={!ticked.length}
                      />
                    </div>
                    {q.item.explanation && (
                      <div className="mt-2 text-small text-text-2">
                        <RichText text={q.item.explanation} />
                      </div>
                    )}
                    <IdeaNote idea={ideaOf(q)} open />
                    <SourceNote excerpt={q.item.source_excerpt} page={q.item.source_page} open />
                  </>
                );
              }
              const why = typeof chose === 'number' ? normalisedRationale(q.item)?.[chose] : undefined;
              return (
                <>
                  {where}
                  <div className="prose-set mt-1 text-body text-text"><RichText text={q.item.question} /></div>
                  {isFigureMcq(q.item) && (
                    <div className="mt-3">
                      <FigureQuestion figure={q.item.figure} revealed />
                    </div>
                  )}
                  <div className="mt-2 text-small text-error">
                    {typeof chose !== 'number' ? 'No answer' : chose === DONT_KNOW ? 'You didn’t know' : `✗ ${q.item.options[chose]}`}
                  </div>
                  {why && <div className="mt-1 border-l-2 border-error pl-3 text-small text-text-2"><RichText text={why} /></div>}
                  <div className="mt-2 text-small text-success">✓ {q.item.options[q.item.correct_index]}</div>
                  {q.item.explanation && (
                    <div className="mt-1 text-small text-text-2">
                      <RichText text={q.item.explanation} />
                    </div>
                  )}
                  <IdeaNote idea={ideaOf(q)} open />
                  <SourceNote excerpt={q.item.source_excerpt} page={q.item.source_page} open />
                </>
              );
  };
  const bySection = (
      <section className="mt-8">
        <h2 className="mark mb-2 text-text-3">By section</h2>
        <ul className="border-t border-border">
          {shown.map((r) => (
            <li key={r.key} className="flex items-baseline gap-3 border-b border-border py-2.5">
              <span className="min-w-0 flex-1 text-small text-text">
                {r.section}
                {lectures > 1 && <span className="block text-xs text-text-3">{r.lecture}</span>}
              </span>
              <span className={`shrink-0 text-small tabular-nums ${r.got < r.total ? 'text-text' : 'text-text-3'}`}>
                {r.got} / {r.total}
              </span>
            </li>
          ))}
        </ul>
        {sections.length > SECTIONS_SHOWN && (
          <button type="button" onClick={() => setAllSections((v) => !v)} className="tap-safe mt-1 text-small text-text-3 hover:text-text">
            {allSections ? 'Fewer sections' : `All ${sections.length} sections`}
          </button>
        )}
      </section>
  );
  const unsureBlock = (
    <>
      {unsureRight.length > 0 && (
        <section className="mt-8">
          <h2 className="mark mb-1 text-text-3">Right, but marked ?</h2>
          {/* Feedback on a right answer given unsure doubled what was kept of
              it (Butler, Karpicke & Roediger 2008): the why, as for a miss. */}
          <ol className="border-t border-border">
            {unsureRight.map(({ q, chose }) => (
              <li key={`${q.courseId}/${q.item.id}`} className="border-b border-border py-4">
                <div className="text-xs text-text-3">{q.section}</div>
                <div className="prose-set mt-1 text-body text-text">
                  <RichText text={q.item.type === 'mcq' || q.item.type === 'multi' ? q.item.question : ''} />
                </div>
                {q.item.type === 'mcq' && (
                  <div className="mt-2 text-small text-success">✓ {q.item.options[q.item.correct_index]}</div>
                )}
                {/* Every statement with why it is true or false: each was a judgement, and each was right. */}
                {q.item.type === 'multi' && (
                  <div className="mt-2">
                    <MultiStatements
                      options={q.item.options}
                      question={q.item.question}
                      trueOnes={multiKey(q.item)}
                      picked={new Set(Array.isArray(chose) ? chose : [])}
                      marked
                      reasons={multiReasons(q.item)}
                    />
                  </div>
                )}
                {(q.item.type === 'mcq' || q.item.type === 'multi') && q.item.explanation && (
                  <div className="mt-1 text-small text-text-2">
                    <RichText text={q.item.explanation} />
                  </div>
                )}
                <IdeaNote idea={ideaOf(q)} open />
                <SourceNote excerpt={q.item.source_excerpt} page={q.item.source_page} open />
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
  return (
    <div>
      {header}
      <div className="mt-6 border-y border-border py-5">
        <div className="font-display text-display font-semibold text-text">
          {result.got} of {result.total}
        </div>
        <div className="mt-1 text-small text-text-2">
          {pct}% right
          {result.missed.length > 0 && `. ${result.missed.length} to go over below.`}
        </div>
        <div className="mt-4">{actions}</div>
      </div>

      {!wide && bySection}
      {wide && result.missed.length > 0 ? (
        <section className="mt-8">
          <h2 className="mark mb-2 text-text-3">What you missed</h2>
          <div className="flex gap-10">
            <ol aria-label="Missed questions" className="sticky top-6 max-h-[calc(100vh-3rem)] w-[18rem] shrink-0 self-start overflow-y-auto border-t border-border [scrollbar-width:thin]">
              {result.missed.map((m, n) => (
                <li key={`${m.q.courseId}/${m.q.item.id}`} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => setSel(n)}
                    aria-current={n === pick ? 'true' : undefined}
                    className={`tap-safe flex w-full items-baseline gap-3 py-2 text-left text-small ${n === pick ? 'text-accent' : 'text-text-2 hover:text-text'}`}
                  >
                    <span className="mark w-5 shrink-0 tabular-nums">{n + 1}</span>
                    <span className={`line-clamp-2 min-w-0 flex-1 ${n === pick ? 'underline decoration-accent decoration-2 underline-offset-4' : ''}`}>{stem(m.q) || m.q.section}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="min-w-0 flex-1 border-l border-border pl-10">{missedBody(result.missed[pick])}</div>
          </div>
        </section>
      ) : (
        result.missed.length > 0 && (
        <section className="mt-8">
          <h2 className="mark mb-2 text-text-3">What you missed</h2>
          <ol className="border-t border-border">
            {result.missed.map((m) => (
              <li key={`${m.q.courseId}/${m.q.item.id}`} className="border-b border-border py-4">
                {missedBody(m)}
              </li>
            ))}
          </ol>
        </section>
        )
      )}
      {wide && bySection}
      {unsureBlock}

      {result.missed.length > 0 && <div className="mt-6">{actions}</div>}
    </div>
  );
}

/**
 * The end of a test with written questions: each one's answer beside the
 * model answer's points, to tick the ones made, before the score. Ticked
 * here once, then fixed: the score and the record follow from it.
 */
export function Marking({
  header,
  test,
  answers,
  marks,
  checked,
  onTick,
  onDone,
}: {
  header: ReactNode;
  test: TestQuestion[];
  answers: TestAnswer[];
  marks: (boolean[] | null)[];
  checked: boolean[];
  onTick: (question: number, point: number) => void;
  onDone: () => void;
}) {
  // Those already marked as they were answered are done.
  const written = test.flatMap((q, i) => (isWritten(q.item) && !checked[i] ? [{ q, i, item: q.item }] : []));
  return (
    <div>
      {header}
      <p className="mt-4 max-w-prose text-small text-text-2">
        Tick each point of the model answer your answer made.
      </p>
      <ol className="mt-6 border-t border-border">
        {written.map(({ q, i, item }) => {
          const points = answerPoints(item)?.points ?? [];
          const lead = answerPoints(item)?.lead;
          const wrote = typeof answers[i] === 'string' ? (answers[i] as string).trim() : '';
          const made = (marks[i] ?? []).filter(Boolean).length;
          // Nothing to tick: the points are shown to read, and it is a miss.
          const unknown = answers[i] === DONT_KNOW;
          return (
            <li key={`${q.courseId}/${item.id}`} className="border-b border-border py-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="mark text-text-3">Question {i + 1}</span>
                <span className="text-xs tabular-nums text-text-3">
                  {made} of {answerPoints(item)?.need ?? points.length}
                </span>
              </div>
              <div className="prose-set mt-1 text-body text-text"><RichText text={item.front} /></div>
              <div className="mt-2 whitespace-pre-wrap border-l-2 border-border-strong pl-3 text-small text-text-2">
                {unknown ? 'You didn’t know.' : wrote || 'Nothing written. Tick what you would have said, if anything.'}
              </div>
              {lead && <p className="mt-3 text-small text-text">{lead}</p>}
              <ul className="mt-2">
                {points.map((point, k) => (
                  <li key={k}>
                    <label className="flex cursor-pointer items-start gap-3 py-1.5 text-small text-text">
                      {unknown ? (
                        <span className="mt-0.5 shrink-0 tabular-nums text-text-3">{k + 1}.</span>
                      ) : (
                        <input
                          type="checkbox"
                          checked={!!marks[i]?.[k]}
                          onChange={() => onTick(i, k)}
                          className="tap-safe mt-1 shrink-0 accent-accent"
                        />
                      )}
                      <span><RichText text={point} /></span>
                    </label>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={onDone} className="press press-ink tap-safe mt-6">
        See my score
      </button>
    </div>
  );
}
