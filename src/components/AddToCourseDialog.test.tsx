import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Course } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { AddToCourseDialog } from './AddToCourseDialog';

/** The file the AI handed back, uploaded as the only way in. */
const upload = (text: string) =>
  fireEvent.change(screen.getByLabelText('Upload the file'), {
    target: { files: [new File([text], 'items.json', { type: 'application/json' })] },
  });

const course = {
  schema_version: '1.0',
  metadata: { title: 'Bio' },
  sections: [{ id: 's1', title: 'Signals', items: [{ id: 'q1', type: 'mcq', question: 'Why?', options: ['a', 'b', 'c', 'd'], correct_index: 0, explanation: 'x' }] }],
} as unknown as Course;

describe('AddToCourseDialog, explanations', () => {
  beforeEach(() => useCoursesStore.setState({ courses: { bio: course } }));
  afterEach(cleanup);

  it('adds only the explanations in a reply, and says what it left out', async () => {
    render(<AddToCourseDialog courseId="bio" course={course} initialMode="explain" onClose={() => {}} />);
    const reply = {
      sections: [
        {
          id: 's1',
          items: [
            { id: 'exp1_a', type: 'explain', title: 'Why the signal lasts', text: 'It is not broken down.' },
            { id: 'exp1_b', type: 'mcq', question: 'Check: why?', options: ['a', 'b', 'c', 'd'], correct_index: 0, explanation: 'x' },
            { id: 'g_new', type: 'graphic', title: 'The cascade', why: 'Each step amplifies the last.', purpose: 'know', where: 'Slide 4' },
          ],
        },
      ],
    };
    upload(JSON.stringify(reply));
    // The prompt asks for no figures (they come from the key-figures reply),
    // so a figure slipped in is left out like the question.
    expect(await screen.findByText('Left out 2 items that are not explanations.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 item' }));
    const items = useCoursesStore.getState().courses.bio.sections[0].items;
    expect(items.map((i) => i.id)).toEqual(['q1', 'exp1_a']);
  });

  it('refuses a reply of figures with no explanations', async () => {
    render(<AddToCourseDialog courseId="bio" course={course} initialMode="explain" onClose={() => {}} />);
    upload(JSON.stringify({ sections: [{ id: 's1', items: [{ id: 'g_new', type: 'graphic', title: 'The cascade', why: 'x', purpose: 'know' }] }] }));
    expect(await screen.findByText(/no explanations in it/)).toBeTruthy();
  });

  it('says so when a reply has no explanations at all', async () => {
    render(<AddToCourseDialog courseId="bio" course={course} initialMode="explain" onClose={() => {}} />);
    const reply = { sections: [{ id: 's1', items: [{ id: 'x', type: 'flashcard', front: 'F', back: 'B' }] }] };
    upload(JSON.stringify(reply));
    expect(await screen.findByText(/no explanations in it/)).toBeTruthy();
  });
});

describe('AddToCourseDialog, Finish this lecture: the key figures', () => {
  const withFigure = {
    ...course,
    sections: [{ ...course.sections[0], items: [...course.sections[0].items, { id: 'g1', type: 'graphic', title: 'The signal', why: 'Old boxes.' }] }],
  } as unknown as Course;
  beforeEach(() => useCoursesStore.setState({ courses: { bio: withFigure } }));
  afterEach(cleanup);

  it('adds new figures, redraws one the lecture has under its own id, and keeps nothing else', async () => {
    render(<AddToCourseDialog courseId="bio" course={withFigure} initialMode="fix" onClose={() => {}} />);
    fireEvent.click(screen.getByRole('radio', { name: 'The key figures' }));
    const reply = {
      sections: [
        {
          id: 's1',
          items: [
            { id: 'fig1_a', type: 'graphic', title: 'Where the signal goes', why: 'Follow it.', purpose: 'know' },
            { id: 'fig1_b', type: 'flashcard', front: 'F', back: 'B' },
          ],
        },
      ],
      corrections: [{ id: 'g1', type: 'graphic', title: 'The signal', why: 'Redrawn.', purpose: 'know' }],
    };
    upload(JSON.stringify(reply));
    expect(await screen.findByText('Left out 1 item that is not a figure.')).toBeTruthy();
    // Said as New lecture says it, never as a list of ids.
    expect(screen.getByText('2 figures that move')).toBeTruthy();
    expect(screen.getByText('1 in place of a still one, 1 new')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add the figures' }));
    const items = useCoursesStore.getState().courses.bio.sections[0].items;
    expect(items.map((i) => i.id)).toEqual(['q1', 'g1', 'fig1_a']);
    expect((items[1] as { why?: string }).why).toBe('Redrawn.');
    // Stamped, so Finish this lecture stops offering them.
    expect(useCoursesStore.getState().courses.bio.metadata.figures_drawn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('offers the key figures first while they wait, and only what the check found once they are drawn', () => {
    const waiting = { ...withFigure, metadata: { ...withFigure.metadata, figures_waiting: true } } as Course;
    render(<AddToCourseDialog courseId="bio" course={waiting} initialMode="fix" onClose={() => {}} />);
    expect(screen.getByRole('radio', { name: 'The key figures' }).getAttribute('aria-checked')).toBe('true');
    cleanup();
    // A lecture made before the second reply existed: offered, but what the check found comes first.
    render(<AddToCourseDialog courseId="bio" course={withFigure} initialMode="fix" onClose={() => {}} />);
    expect(screen.getByRole('radio', { name: 'The key figures' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('radio', { name: 'What the check found' }).getAttribute('aria-checked')).toBe('true');
    cleanup();
    const drawn = { ...withFigure, metadata: { ...withFigure.metadata, figures_drawn: '2026-12-20' } } as Course;
    render(<AddToCourseDialog courseId="bio" course={drawn} initialMode="fix" onClose={() => {}} />);
    expect(screen.queryByRole('radio', { name: 'The key figures' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Figures' })).toBeNull();
  });

  it('says so when a reply has no figures', async () => {
    render(<AddToCourseDialog courseId="bio" course={withFigure} initialMode="fix" onClose={() => {}} />);
    fireEvent.click(screen.getByRole('radio', { name: 'The key figures' }));
    upload(JSON.stringify({ sections: [{ id: 's1', items: [{ id: 'x', type: 'flashcard', front: 'F', back: 'B' }] }] }));
    expect(await screen.findByText(/no figures in it/)).toBeTruthy();
  });
});

describe('AddToCourseDialog, what to make', () => {
  beforeEach(() => useCoursesStore.setState({ courses: { bio: course } }));
  afterEach(cleanup);

  it('offers select all that apply as its own tick, ticked by default, for new material and for more practice', () => {
    for (const initialMode of ['material', 'practice'] as const) {
      render(<AddToCourseDialog courseId="bio" course={course} initialMode={initialMode} onClose={() => {}} />);
      const tick = screen.getByRole('checkbox', { name: 'Select all that apply' }) as HTMLInputElement;
      expect(tick.checked).toBe(true);
      fireEvent.click(tick);
      expect(tick.checked).toBe(false);
      cleanup();
    }
  });

  it('leaves it unticked on a lecture made without it', () => {
    const chosen = { ...course, metadata: { ...course.metadata, make: ['mcq', 'flashcard'] } } as Course;
    render(<AddToCourseDialog courseId="bio" course={chosen} initialMode="practice" onClose={() => {}} />);
    expect((screen.getByRole('checkbox', { name: 'Select all that apply' }) as HTMLInputElement).checked).toBe(false);
  });
});
