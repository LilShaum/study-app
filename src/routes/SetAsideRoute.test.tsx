import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Course, StudyItem } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { SetAsideRoute } from './SetAsideRoute';

// A made-up lecture: one card set aside as wrong, one question on a figure set aside by itself.
const course = {
  schema_version: '1.0',
  metadata: { title: 'Tides' },
  sections: [
    {
      id: 's1',
      title: 'Waves',
      items: [
        { id: 'q1', type: 'mcq', question: 'What pulls the tide?', options: ['The Moon', 'The wind'], correct_index: 0, set_aside: { reason: 'wrong', at: 1 } },
        {
          id: 'g1',
          type: 'graphic',
          title: 'Height over a day',
          asks_aside: { 'g1~sketch-0': { reason: 'not-needed', at: 1, question: 'Sketch how the height changes over the day.' } },
        },
      ],
    },
  ],
} as unknown as Course;

afterEach(cleanup);

function renderPage() {
  useCoursesStore.setState({ courses: { t: course } });
  return render(
    <MemoryRouter initialEntries={['/study/t/set-aside']}>
      <Routes>
        <Route path="/study/:id/set-aside" element={<SetAsideRoute />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('the Set aside page', () => {
  it('lists a question on a figure under its figure, and puts back only that question', () => {
    renderPage();
    expect(screen.getByText('Sketch how the height changes over the day.')).toBeTruthy();
    expect(screen.getByText(/Question on “Height over a day”/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Put back' })).toHaveLength(2);
    const row = screen.getByText('Sketch how the height changes over the day.').closest('li')!;
    fireEvent.click(row.querySelector('button')!);
    const items = useCoursesStore.getState().courses.t.sections[0].items as StudyItem[];
    const fig = items.find((i) => i.id === 'g1') as Extract<StudyItem, { type: 'graphic' }>;
    expect(fig.asks_aside).toBeUndefined();
    expect(items.find((i) => i.id === 'q1')?.set_aside).toBeTruthy();
  });

  it('offers Fix only for cards from the lecture, not for a question the app asked', () => {
    useCoursesStore.setState({ courses: { t: course } });
    renderPage();
    expect(screen.getByRole('button', { name: 'Fix these with the AI' })).toBeTruthy();
    const onlyAsk = { ...course, sections: [{ ...course.sections[0], items: [{ ...course.sections[0].items[1], asks_aside: { 'g1~sketch-0': { reason: 'wrong', at: 1, question: 'Sketch it.' } } }] }] } as unknown as Course;
    cleanup();
    useCoursesStore.setState({ courses: { t: onlyAsk } });
    render(
      <MemoryRouter initialEntries={['/study/t/set-aside']}>
        <Routes>
          <Route path="/study/:id/set-aside" element={<SetAsideRoute />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('button', { name: 'Fix these with the AI' })).toBeNull();
    expect(screen.getByText(/Fix leaves it/)).toBeTruthy();
  });
});
