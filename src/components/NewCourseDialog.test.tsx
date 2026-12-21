import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useCoursesStore } from '@/store/courses';
import { useToastStore } from '@/store/toast';
import { NewCourseDialog } from './NewCourseDialog';
import { keyFiguresPending } from '@/lib/prompts/figuresReply';
import { kindsOf } from '@/lib/prompts/makeKinds';

afterEach(() => {
  cleanup();
  useCoursesStore.setState({ courses: {} });
});

/** The file the AI handed back, uploaded as the only way in. */
const upload = async (text: string) => {
  fireEvent.change(screen.getByLabelText('Upload the file'), {
    target: { files: [new File([text], 'lecture.study.json', { type: 'application/json' })] },
  });
  await waitFor(() => expect((screen.getByRole('button', { name: 'Add lecture' }) as HTMLButtonElement).disabled).toBe(false));
};

const reply = JSON.stringify({
  schema_version: '1.0',
  metadata: { title: 'Made up' },
  sections: [{ id: 's1', title: 'One', items: [{ id: 'f1', type: 'flashcard', front: 'Q?', back: 'A.' }] }],
});

describe('NewCourseDialog: the file is the way in', () => {
  it('has no paste box', () => {
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('textbox', { name: /reply/i })).toBeNull();
    expect(screen.queryByPlaceholderText(/Paste the AI/)).toBeNull();
  });

  it('shows the AI\'s notes as a line in the key-figures step, never a toast over it or the next screen', async () => {
    useToastStore.setState({ toasts: [] });
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    await upload(JSON.stringify({ ...JSON.parse(reply), metadata: { title: 'Made up', notes_for_student: ['Slide 4 was blank.', 'Two figures were unreadable.'] } }));
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    // A line in the sheet with a way to the notes, which the lecture page holds (shakedown, 2026-11-29).
    expect(screen.getByText(/The AI left 2 notes on what it left out and what to check/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'read them' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Study now' }));
    // Never also a toast (the fresh-eyes test, 2026-12-21: it covered the buttons below it).
    expect(useToastStore.getState().toasts.filter((t) => t.message.startsWith('The AI left'))).toHaveLength(0);
  });

  it('still toasts the AI\'s notes for a lecture made without figures, which has no second step', async () => {
    useToastStore.setState({ toasts: [] });
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByLabelText('Diagrams'));
    await upload(JSON.stringify({ ...JSON.parse(reply), metadata: { title: 'Made up', notes_for_student: ['Slide 4 was blank.'] } }));
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    const notes = useToastStore.getState().toasts.filter((t) => t.message.startsWith('The AI left'));
    expect(notes).toHaveLength(1);
    expect(notes[0].actionLabel).toBe('Read');
  });

  it('says nothing when the file has no notes', async () => {
    useToastStore.setState({ toasts: [] });
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    await upload(reply);
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    expect(useToastStore.getState().toasts.some((t) => t.message.startsWith('Notes from the AI'))).toBe(false);
  });
});

describe('NewCourseDialog: what to make', () => {
  it('keeps the kinds chosen on the lecture, for its later prompts', async () => {
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByLabelText('Multiple choice'));
    await upload(reply);
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    const [added] = Object.values(useCoursesStore.getState().courses);
    // Select all that apply has its own tick, left ticked: unticking Multiple choice leaves it.
    expect(added.metadata.make).toEqual(['multi', 'flashcard', 'terms', 'written', 'explain', 'example', 'problem', 'graphic']);
  });

  it('keeps nothing when every kind is left ticked', async () => {
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    await upload(reply);
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    const [added] = Object.values(useCoursesStore.getState().courses);
    expect(added.metadata.make).toBeUndefined();
  });
});

describe('NewCourseDialog: which class', () => {
  it('stamps the class picked on the lecture, whatever the AI wrote (the owner, 2026-11-11)', async () => {
    const existing = JSON.parse(reply);
    useCoursesStore.setState({ courses: { old: { ...existing, metadata: { title: 'Old', course_code: 'PSYC 351' } } } });
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'PSYC 351' }));
    await upload(JSON.stringify({ ...existing, metadata: { title: 'New', course_code: 'BIOL 365' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    const added = Object.values(useCoursesStore.getState().courses).find((c) => c.metadata.title === 'New')!;
    expect(added.metadata.course_code).toBe('PSYC 351');
  });

  it('takes a class not yet in the library, typed', async () => {
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Type its code' }));
    fireEvent.change(screen.getByLabelText('Another class'), { target: { value: 'CHEM 200' } });
    await upload(reply);
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    const [added] = Object.values(useCoursesStore.getState().courses);
    expect(added.metadata.course_code).toBe('CHEM 200');
  });

  it('asks once when the class in the file is a typo away from one in the library', async () => {
    const existing = JSON.parse(reply);
    useCoursesStore.setState({ courses: { old: { ...existing, metadata: { title: 'Old', course_code: 'PSYC 351' } } } });
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => {}} />
      </MemoryRouter>,
    );
    await upload(JSON.stringify({ ...existing, metadata: { title: 'New', course_code: 'PSYC351C' } }));
    expect(screen.getByRole('radio', { name: 'Put it with PSYC 351' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    const added = Object.values(useCoursesStore.getState().courses).find((c) => c.metadata.title === 'New')!;
    expect(added.metadata.course_code).toBe('PSYC 351');
  });
});

describe('NewCourseDialog: the second reply, its key figures', () => {
  it('stays open once the lecture is in, and brings the figures back into it', async () => {
    let closed = false;
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => (closed = true)} />
      </MemoryRouter>,
    );
    await upload(reply);
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    // The lecture is saved already, so "Study now" loses nothing.
    expect(Object.values(useCoursesStore.getState().courses)).toHaveLength(1);
    expect(screen.getByText('For its key figures, give the same chat this second prompt')).toBeTruthy();
    expect(closed).toBe(false);
    const figures = { sections: [{ id: 's1', items: [{ id: 'fig1', type: 'graphic', title: 'Where it goes', why: 'Follow it.', purpose: 'know' }, { id: 'x', type: 'flashcard', front: 'F', back: 'B' }] }] };
    fireEvent.change(screen.getByLabelText('Upload the file'), { target: { files: [new File([JSON.stringify(figures)], 'figures.json')] } });
    await waitFor(() => expect((screen.getByRole('button', { name: 'Add the figures' }) as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByText('Left out 1 item that is not a figure.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add the figures' }));
    const [lecture] = Object.values(useCoursesStore.getState().courses);
    expect(lecture.sections[0].items.map((i) => i.id)).toEqual(['f1', 'fig1']);
    expect(lecture.metadata.figures_drawn).toBeTruthy();
    expect(lecture.metadata.figures_waiting).toBeUndefined();
    expect(closed).toBe(true);
  });

  it('“Study now” leaves the lecture as it came, still waiting for its figures', async () => {
    let closed = false;
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => (closed = true)} />
      </MemoryRouter>,
    );
    await upload(reply);
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Study now' }));
    expect(closed).toBe(true);
    // Still waiting: the lecture check says so, and Finish this lecture offers them first.
    const [lecture] = Object.values(useCoursesStore.getState().courses);
    expect(lecture.metadata.figures_waiting).toBe(true);
    expect(keyFiguresPending(lecture, kindsOf(lecture))).toBe(true);
  });

  it('skips it for a lecture made without figures', async () => {
    let closed = false;
    render(
      <MemoryRouter>
        <NewCourseDialog onClose={() => (closed = true)} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByLabelText('Diagrams'));
    await upload(reply);
    fireEvent.click(screen.getByRole('button', { name: 'Add lecture' }));
    expect(closed).toBe(true);
  });
});
