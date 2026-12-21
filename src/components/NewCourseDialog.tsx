/**
 * The sheet that hands a student the generator prompt and opens the lecture file it produces.
 */
import { closeClass, normalizeCourseCode } from '@/lib/lecture/courseCode';
import { classOf } from '@/lib/progress/classExams';
import { useMemo, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Course } from '@/schema/course';
import { parseCourse } from '@/schema/parseCourse';
import { buildNewCoursePrompt } from '@/lib/prompts/buildNewCoursePrompt';
import { buildFiguresPrompt } from '@/lib/prompts/buildFiguresPrompt';
import { figuresAddedSay, markFiguresDrawn, readFiguresReply } from '@/lib/prompts/figuresReply';
import { useCoursesStore } from '@/store/courses';
import { persisted } from '@/lib/data/safeStorage';
import { toast } from '@/store/toast';
import { Icon } from './Icon';
import { TeacherNotesField } from './TeacherNotesField';
import { MoreContextField, StudiesField } from './StudiesField';
import { MakeKindsField } from './MakeKindsField';
import { PromptBody, PromptStep, Row, Rows } from './PromptStep';
import { Sheet } from './Sheet';
import { ALL_KINDS, storedKinds, type MakeKind } from '@/lib/prompts/makeKinds';
import { cutMessage, readReply } from '@/lib/prompts/readReply';
import { notesFromAI, toastNotesFromAI } from '@/lib/lecture/notesFromAI';
import { KeyFiguresPreview } from './KeyFiguresPreview';
import { plural } from '@/lib/ui/plural';

const STORAGE_FULL =
  "Browser storage is full, so this wasn't saved. It will disappear when you reload. Export a lecture you've finished and remove it, then try again.";

interface NewCourseDialogProps {
  onClose: () => void;
  /** Adding a lecture to a class: the lecture gets this class code, whatever the file says. */
  classCode?: string;
}

const TYPE_LABELS: Record<string, string> = {
  mcq: 'MCQ',
  multi: 'select-all question',
  flashcard: 'flashcard',
  definition: 'definition',
  example: 'example',
  explain: 'explanation',
  problem: 'problem',
  graphic: 'diagram',
};

/**
 * "New course" — the missing first step.
 *
 * The app could always open a `.study.json`, but never said where one comes
 * from: the empty state told you to upload a file and the generator spec
 * existed only as a file in the repo, so you had to already know about
 * prompts/generator.md to get started at all. This hands you the prompt.
 *
 * Step 3 takes the file the AI made; the prompt asks it to hand one back.
 */
export function NewCourseDialog({ onClose, classCode }: NewCourseDialogProps) {
  const [pasted, setPasted] = useState('');
  const [notes, setNotes] = useState('');
  const [studies, setStudies] = useState(false);
  const [moreContext, setMoreContext] = useState(false);
  // The AI chooses the kinds, unless the student picks "Only these" (lib/prompts/makeKinds).
  const [aiChooses, setAiChooses] = useState(true);
  const [ticked, setKinds] = useState<MakeKind[]>(ALL_KINDS);
  const kinds = aiChooses ? ALL_KINDS : ticked;
  const [copied, setCopied] = useState(false);
  // The second reply (docs/proposals/figure-system.md): once the lecture is
  // in, the same chat, which still has the slides, draws its key figures.
  const [made, setMade] = useState<{ id: string; title: string; course: Course } | null>(null);
  const [reply, setReply] = useState('');
  const mergeIntoCourse = useCoursesStore((s) => s.mergeIntoCourse);
  const updateCourse = useCoursesStore((s) => s.updateCourse);
  const lectures = useCoursesStore((s) => s.courses);
  // In a class, the lecture added last is the likeliest one this deck follows.
  const [after, setAfter] = useState(() => {
    if (!classCode) return '';
    const inClass = Object.entries(lectures).filter(([, c]) => classOf(c) === normalizeCourseCode(classCode));
    return inClass.at(-1)?.[0] ?? '';
  });
  const addCourse = useCoursesStore((s) => s.addCourse);
  const navigate = useNavigate();
  /*
   * Which class it belongs to, asked here and stamped on the lecture whatever
   * the AI wrote: notes often never say their class, and a lecture with the
   * AI's guess, or none, landed away from its class (the owner, 2026-11-11:
   * "it would now know no matter what"). From a class's page it is set already.
   */
  const classes = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const c of Object.values(lectures)) {
      const code = c.metadata.course_code?.trim();
      const key = classOf(c);
      if (code && key && !byKey.has(key)) byKey.set(key, code);
    }
    return [...byKey.values()].sort();
  }, [lectures]);
  const [klass, setKlass] = useState<string>('');
  const [typing, setTyping] = useState(false);
  const picked = classCode ?? (klass.trim() || undefined);
  // The file's own code, when no class was picked, checked against the
  // library's: "PSYC351C" from the AI for the student's "PSYC 351" is the
  // same class, asked about once in the preview (onboarding.md, option C).
  const [keepOwn, setKeepOwn] = useState(false);

  // Parsed on every keystroke so the preview and the error both track the box.
  const result = useMemo((): { course: Course; cut: string | null } | { error: string } | null => {
    if (!pasted.trim()) return null;
    // Finds the JSON in a whole copied reply, and keeps what came before a
    // cut-off (lib/prompts/readReply).
    const read = readReply(pasted);
    if (!read.ok) return { error: read.error };
    const parsed = parseCourse(read.json);
    return parsed.ok ? { course: parsed.course, cut: read.cut ? cutMessage(read.cut) : null } : { error: parsed.error };
  }, [pasted]);

  const course = result && 'course' in result ? result.course : null;

  const copyText = async (prompt: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard (insecure context, permission denied) — don't strand the
      // user with nothing; give them the text to copy by hand.
      toast('Clipboard blocked, so the prompt opened in a new tab instead.', { type: 'info' });
      const w = window.open('', '_blank');
      if (w) {
        w.document.write(
          `<pre style="white-space:pre-wrap;font:13px/1.5 system-ui;padding:16px">${prompt.replace(
            /[<&]/g,
            (c) => (c === '<' ? '&lt;' : '&amp;'),
          )}</pre>`,
        );
        w.document.close();
      }
    }
  };
  const copyPrompt = () => copyText(buildNewCoursePrompt(notes, after ? lectures[after] : undefined, studies, kinds, moreContext));

  const openCourse = (id: string, title: string, saved: boolean, notesCourse?: Course) => {
    // Never announce a save that didn't happen — see safeStorage.persisted.
    if (saved) toast(`"${title || 'Lecture'}" added.`, { type: 'success' });
    else toast(STORAGE_FULL, { type: 'error', duration: 12000 });
    if (notesCourse) toastNotesFromAI(notesCourse, id);
    onClose();
    navigate(`/study/${id}`);
  };

  const nearClass = !picked && course ? closeClass(course.metadata.course_code, classes) : null;
  const stamped = picked ?? (nearClass && !keepOwn ? nearClass : undefined);

  const confirmPaste = () => {
    if (!course) return;
    const placed = {
      ...course,
      metadata: {
        ...course.metadata,
        ...(stamped ? { course_code: stamped } : {}),
        // Written before the prompt was copied; kept for every later prompt.
        ...(notes.trim() ? { student_notes: notes.trim() } : {}),
        // What it was made with, so Add material, More practice and Fix keep to it.
        ...(storedKinds(kinds) ? { make: storedKinds(kinds) } : {}),
        // Waits for its key figures (the second reply) until they come back.
        // Only lectures made here wait: an older lecture is never told it lacks them.
        ...(kinds.includes('graphic') ? { figures_waiting: true } : {}),
      },
    };
    const { result: id, ok } = persisted(() => addCourse(placed));
    // Made with figures: the dialog stays for the second reply. "Study now" leaves it.
    // Its success is said in the sheet, not a toast over the next step; the AI's notes wait until it closes.
    if (ok && kinds.includes('graphic')) {
      setCopied(false);
      setMade({ id, title: course.metadata.title || 'Lecture', course });
      return;
    }
    openCourse(id, course.metadata.title, ok, course);
  };

  const stored = made ? lectures[made.id] : undefined;
  const figures = useMemo(() => (stored && reply.trim() ? readFiguresReply(stored, reply) : null), [stored, reply]);
  // The AI's notes are a line in the sheet, not a toast over the next screen
  // (the fresh-eyes test, 2026-12-21: it covered the buttons it rose over).
  const studyNow = (about = false) => {
    if (!made) return;
    onClose();
    navigate(`/study/${made.id}${about ? '?about=1' : ''}`);
  };
  const aiNotes = made ? notesFromAI(made.course).length : 0;
  const addFigures = () => {
    if (!made || !figures || 'error' in figures) return;
    const { ok } = persisted(() => {
      mergeIntoCourse(made.id, figures.plan);
      const latest = useCoursesStore.getState().courses[made.id];
      if (latest) updateCourse(made.id, markFiguresDrawn(latest));
    });
    studyNow();
    if (ok) toast(figuresAddedSay(figures.redrawn + figures.added, made.title), { type: 'success' });
    else toast(STORAGE_FULL, { type: 'error', duration: 12000 });
  };

  // The file's text goes through the same reader as a copied reply did
  // (lib/prompts/readReply), so the student sees the same preview before adding.
  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPasted(await file.text());
  };

  const counts: Record<string, number> = {};
  let itemTotal = 0;
  if (course) {
    for (const section of course.sections) {
      for (const item of section.items) {
        counts[item.type] = (counts[item.type] ?? 0) + 1;
        itemTotal++;
      }
    }
  }

  const copyButton = (
    <button type="button" onClick={copyPrompt} disabled={!kinds.length} className="press">
      <Icon name={copied ? 'check-circle' : 'clipboard'} size={14} />
      {copied ? 'Prompt copied' : 'Copy the prompt'}
    </button>
  );

  if (made && stored) {
    return (
      <Sheet label={`The key figures of ${made.title}`} title="Its key figures" onClose={() => studyNow()} width="2xl">
        <p role="status" className="flex items-baseline gap-2 px-5 pt-4 text-sm text-text-2">
          <span className="self-center text-success">
            <Icon name="check-circle" size={15} />
          </span>
          <span>
            <span className="text-text">{made.title}</span> is in your library, ready to study now.
            {aiNotes > 0 && (
              <>
                {' '}
                The AI left {aiNotes === 1 ? 'a note' : `${aiNotes} notes`} on what it left out and what to check:{' '}
                <button type="button" onClick={() => studyNow(true)} className="press">
                  read {aiNotes === 1 ? 'it' : 'them'}
                </button>
                .
              </>
            )}
          </span>
        </p>
        <PromptBody
          left={
            <PromptStep n={4} title="For its key figures, give the same chat this second prompt">
              <button type="button" onClick={() => void copyText(buildFiguresPrompt(stored))} className="press">
                <Icon name={copied ? 'check-circle' : 'clipboard'} size={14} />
                {copied ? 'Prompt copied' : 'Copy the prompt'}
              </button>
              <p className="mt-2 text-sm text-text-2">
                It draws the figures the lecture rests on so they move: what travels where, a loop, a pathway. That chat still has your slides.
              </p>
            </PromptStep>
          }
          right={
            <>
              <PromptStep n={5} title="Bring back the file it makes">
                <label className="press tap-safe inline-flex cursor-pointer">
                  <Icon name="upload" size={13} />
                  Upload the file
                  <input
                    type="file"
                    accept=".json,.study.json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) setReply(await file.text());
                    }}
                  />
                </label>
              </PromptStep>
              {figures && 'error' in figures && (
                <div role="alert" className="whitespace-pre-wrap border-l-2 border-error py-2 pl-3 text-sm text-error">
                  {figures.error}
                </div>
              )}
              {figures && 'plan' in figures && <KeyFiguresPreview redrawn={figures.redrawn} added={figures.added} cut={figures.cut} note={figures.note} />}
            </>
          }
        />
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <button type="button" onClick={() => studyNow()} className="press">
            Study now
          </button>
          <button type="button" onClick={addFigures} disabled={!figures || 'error' in figures} className="press press-ink">
            Add the figures
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      label="Create a new lecture"
      title={classCode ? `New lecture for ${classCode}` : 'New lecture'}
      onClose={onClose}
      width="2xl"
    >
      <PromptBody
        left={
          <>
            <PromptStep n={1} title="Choose what to make">
              <Rows>
                {!classCode && (
                  <Row label="Class">
                    <div role="radiogroup" aria-label="Which class is it for?" className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                      {classes.map((c) => (
                        <button
                          key={c}
                          type="button"
                          role="radio"
                          aria-checked={!typing && klass === c}
                          onClick={() => {
                            setTyping(false);
                            setKlass(klass === c ? '' : c);
                          }}
                          className={`tap-safe text-sm ${
                            !typing && klass === c ? 'text-accent underline decoration-accent decoration-2 underline-offset-4' : 'text-text-2 hover:text-text'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                      {typing ? (
                        <input
                          autoFocus
                          value={klass}
                          onChange={(e) => setKlass(e.target.value)}
                          placeholder="Class code, e.g. PSYC 351"
                          aria-label="Another class"
                          className="field w-48 text-sm"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setTyping(true);
                            setKlass('');
                          }}
                          className="tap-safe text-sm text-text-3 hover:text-text"
                        >
                          {classes.length ? 'Another' : 'Type its code'}
                        </button>
                      )}
                    </div>
                  </Row>
                )}
                <Row label="Make">
                  <MakeKindsField value={ticked} onChange={setKinds} ai={aiChooses} onAi={setAiChooses} />
                </Row>
                <Row label="Also">
                  <StudiesField checked={studies} onChange={setStudies} />
                  <MoreContextField checked={moreContext} onChange={setMoreContext} />
                </Row>
                <Row label="More">
                  <details>
                    <summary className="tap-safe cursor-pointer text-sm text-text-2 hover:text-text">
                      {Object.keys(lectures).length > 0 ? 'Your teacher\u2019s notes, or the lecture it follows' : 'Your teacher\u2019s notes'}
                    </summary>
                    <div className="mt-3 space-y-3 text-sm text-text-2">
                      <TeacherNotesField value={notes} onChange={setNotes} />
                      {Object.keys(lectures).length > 0 && (
                        <label className="block">
                          <span className="mark mb-1 block text-text-3">Follows on from</span>
                          <span className="mb-1.5 block text-sm text-text-2">
                            If this starts with slides from the end of another lecture, pick it, so they aren&rsquo;t made twice.
                          </span>
                          <select value={after} onChange={(e) => setAfter(e.target.value)} className="field w-full text-sm">
                            <option value="">None</option>
                            {Object.entries(lectures).map(([id, c]) => (
                              <option key={id} value={id}>
                                {c.metadata.title}
                                {c.metadata.course_code ? ` · ${c.metadata.course_code}` : ''}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  </details>
                </Row>
              </Rows>
            </PromptStep>

            {/* The heading is the whole task, the attaching included; the
                button only names its action (the owner, 2026-11-25, Testing 7:
                "the title for step 2 should be something like give the prompt
                and the lecture notes you want to use to the ai"). Why attach
                them, and how the prompt works, are in Help. */}
            <PromptStep n={2} title="Give the AI the prompt and your slides or notes, in one message">
              {copyButton}
              <p className="mt-2 text-sm text-text-3">For the best results, use a more capable model on high effort.</p>
            </PromptStep>
          </>
        }
        right={
          <>
            <PromptStep n={3} title="Bring back the file it makes">
              <label className="press tap-safe inline-flex cursor-pointer">
                <Icon name="upload" size={13} />
                Upload the file
                <input type="file" accept=".json,.study.json" className="hidden" onChange={handleFile} />
              </label>
            </PromptStep>

            {result && 'error' in result && (
              <div
                role="alert"
                className="whitespace-pre-wrap border-l-2 border-error py-2 pl-3 text-sm text-error"
              >
                {result.error}
              </div>
            )}

            {result && 'cut' in result && result.cut && (
              <div role="status" className="border-l-2 border-warning py-2 pl-3 text-sm text-text-2">
                {result.cut}
              </div>
            )}

            {course && (
              <div className="border-l-2 border-border-strong py-2 pl-3 text-sm">
                <div className="font-medium text-text">
                  {course.metadata.title || 'Untitled lecture'}
                  {course.metadata.course_code && (
                    <span className="font-normal text-text-3"> · {course.metadata.course_code}</span>
                  )}
                </div>
                {nearClass && (
                  <div role="radiogroup" aria-label="Which class" className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-text-2">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!keepOwn}
                      onClick={() => setKeepOwn(false)}
                      className={`tap-safe ${!keepOwn ? 'text-accent underline decoration-accent decoration-2 underline-offset-4' : 'hover:text-text'}`}
                    >
                      Put it with {nearClass}
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={keepOwn}
                      onClick={() => setKeepOwn(true)}
                      className={`tap-safe ${keepOwn ? 'text-accent underline decoration-accent decoration-2 underline-offset-4' : 'hover:text-text'}`}
                    >
                      Keep {course.metadata.course_code}
                    </button>
                  </div>
                )}
                <div className="mt-0.5 text-text-2">
                  {plural(course.sections.length, 'section')}, {plural(itemTotal, 'item')}
                  {Object.keys(counts).length > 0 && (
                    <span className="text-text-3">
                      {' '}
                      ({Object.entries(counts)
                        .map(([type, n]) => plural(n, TYPE_LABELS[type] ?? type))
                        .join(', ')})
                    </span>
                  )}
                </div>
              </div>
            )}
          </>
        }
      />

        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <button type="button" onClick={onClose} className="rounded px-3 py-1.5 text-sm text-text-2 hover:text-text">
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmPaste}
            disabled={!course}
            className="press press-ink"
          >
            Add lecture
          </button>
        </div>
    </Sheet>
  );
}

