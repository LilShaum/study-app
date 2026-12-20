import { afterEach, describe, expect, it } from 'vitest';
import { minutesWord } from '@/lib/scheduling/examPlan';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Course } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { useProgressStore } from '@/store/progress';
import { usePlanStore } from '@/store/plan';
import { ExamRoute } from './ExamRoute';

const inTen = new Date(Date.now() + 10 * 864e5);
const date = `${inTen.getFullYear()}-${String(inTen.getMonth() + 1).padStart(2, '0')}-${String(inTen.getDate()).padStart(2, '0')}`;

/** A lecture of `n` sections of fifteen flashcards each, on the class final. */
const lecture = (title: string, n: number) =>
  ({
    schema_version: '1.0',
    metadata: { title, course_code: 'BIOL 365', exams: [{ id: 'fin', name: 'Final', date }] },
    sections: Array.from({ length: n }, (_, s) => ({
      id: `s${s}`,
      title: `Part ${s + 1}`,
      items: Array.from({ length: 15 }, (_, i) => ({ id: `${title}-${s}-${i}`, type: 'flashcard', front: `q${i}?`, back: 'b', source_excerpt: 'x' })),
    })),
  }) as unknown as Course;

const open = (minutes: number | null) => {
  useCoursesStore.setState({ courses: { a: lecture('Alpha', 3), b: lecture('Beta', 3) } });
  usePlanStore.setState({ total: minutes });
  return render(
    <MemoryRouter initialEntries={['/class/BIOL%20365/exam/fin']}>
      <Routes>
        <Route path="/class/:code/exam/:examId" element={<ExamRoute />} />
      </Routes>
    </MemoryRouter>,
  );
};

afterEach(() => {
  cleanup();
  useCoursesStore.setState({ courses: {} });
  useProgressStore.setState({ byCourse: {} });
  usePlanStore.setState({ total: null });
});

describe('the exam page', () => {
  it('with time enough, every lecture fits and there is no line where it runs out', () => {
    open(120);
    expect(screen.getByRole('heading', { name: 'BIOL 365 Final' })).toBeTruthy();
    expect(screen.getAllByText(/· fits$/)).toHaveLength(2);
    expect(screen.queryByText(/reach to here/)).toBeNull();
    expect(screen.getByText(/Your 2 hours a day cover all of it\./)).toBeTruthy();
    // Nothing studied yet, so today's sitting starts the first lecture.
    expect(screen.getByRole('link', { name: 'Start' }).getAttribute('href')).toMatch(/^\/session\/[ab]\/today\?class=BIOL%20365&from=class$/);
  });

  it('with too little for any of it, draws the line over the first lecture', () => {
    open(1);
    const items = screen.getAllByRole('listitem');
    expect(items[0]!.textContent).toMatch(/reach to here/);
    expect(screen.getAllByText(/won't fit/)).toHaveLength(2);
    expect(screen.getByText(/cover none of it\. All of it takes about/)).toBeTruthy();
  });

  it('with some, draws the line under what the time reaches and says what will not fit', () => {
    open(5);
    const items = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    const at = items.findIndex((t) => /reach to here/.test(t));
    expect(at).toBeGreaterThan(0);
    expect(items[at - 1]).not.toMatch(/won't fit/);
    expect(items.slice(at + 1).every((t) => /won't fit/.test(t))).toBe(true);
    expect(screen.getAllByText(/won't fit/).length).toBeGreaterThan(0);
    expect(screen.getByText(/cover about \d+% of it\. All of it takes about/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: /60 min/ }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('link', { name: /Practice test for this exam/ }).getAttribute('href')).toBe('/class/BIOL%20365/test?exam=fin');
  });

  it('with no daily time chosen, speaks of the time Today plans, the sum of each lecture\'s own', () => {
    open(null);
    const day = usePlanStore.getState().minutesFor('a') + usePlanStore.getState().minutesFor('b');
    expect(screen.getByText(new RegExp(`^Your ${minutesWord(day)} a day cover`))).toBeTruthy();
    expect(screen.queryByRole('radio', { checked: true })).toBeNull();
  });

  it('says so when the exam is not there', () => {
    useCoursesStore.setState({ courses: {} });
    render(
      <MemoryRouter initialEntries={['/class/BIOL%20365/exam/nope']}>
        <Routes>
          <Route path="/class/:code/exam/:examId" element={<ExamRoute />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/passed or isn't set/)).toBeTruthy();
  });
});
