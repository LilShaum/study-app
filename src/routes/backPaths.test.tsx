import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import type { Course } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { useProgressStore } from '@/store/progress';
import { useResumeStore } from '@/store/resume';
import { LibraryRoute } from './LibraryRoute';
import { ClassRoute } from './ClassRoute';
import { CourseRoute } from './CourseRoute';
import { SessionRoute } from './SessionRoute';
import { PracticeRoute } from './PracticeRoute';

// Made up: two lectures in one class, one on its own.
const mcq = (id: string) => ({ id, type: 'mcq', question: `${id}?`, options: ['a', 'b', 'c', 'd'], correct_index: 0, source_excerpt: 'x' });
const lecture = (title: string, code?: string) =>
  ({
    schema_version: '1.0',
    metadata: { title, ...(code ? { course_code: code } : {}) },
    sections: [{ id: 's', title: 'S', items: [mcq('q1'), mcq('q2')] }],
  }) as unknown as Course;

const go = (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/', element: <LibraryRoute /> },
      { path: '/class/:code', element: <ClassRoute /> },
      { path: '/class/:code/practice', element: <PracticeRoute /> },
      { path: '/study/:id/practice', element: <PracticeRoute /> },
      { path: '/study/:id', element: <CourseRoute /> },
      { path: '/session/:id/:mode', element: <SessionRoute /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
};

afterEach(() => {
  cleanup();
  useCoursesStore.setState({ courses: {} });
  useProgressStore.setState({ byCourse: {} });
  useResumeStore.setState({ byCourse: {} });
});

describe('Back goes where the student came from (the owner, 2026-11-29)', () => {
  it('class page, then a lecture, then Back: lands on the class, not the Library', () => {
    useCoursesStore.setState({ courses: { a: lecture('Sets 10-12', 'STAT 255'), b: lecture('Sets 13-14', 'STAT 255') } });
    const router = go('/class/STAT%20255');
    fireEvent.click(screen.getAllByRole('link', { name: /Sets 13-14/ })[0]);
    expect(router.state.location.pathname).toBe('/study/b');
    fireEvent.click(screen.getByRole('link', { name: '← STAT 255' }));
    expect(router.state.location.pathname).toBe('/class/STAT%20255');
    // And the class page still goes up to the Library.
    fireEvent.click(screen.getByRole('link', { name: '← Library' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it('a lecture in no class still goes back to the Library', () => {
    useCoursesStore.setState({ courses: { c: lecture('Loose') } });
    go('/study/c');
    expect(screen.getByRole('link', { name: '← Library' }).getAttribute('href')).toBe('/');
  });

  it("Today and the adaptive quiz started on the class page lead back to the class page", () => {
    useCoursesStore.setState({ courses: { a: lecture('Sets 10-12', 'STAT 255'), b: lecture('Sets 13-14', 'STAT 255') } });
    const router = go('/class/STAT%20255');
    fireEvent.click(screen.getByRole('link', { name: 'Adaptive quiz' }));
    // Its short setup first (the owner, 2026-12-14), then Start.
    expect(router.state.location.search).toContain('for=adaptive');
    fireEvent.click(screen.getAllByRole('link', { name: 'Start' })[0]);
    expect(router.state.location.pathname).toMatch(/\/adaptive$/);
    expect(router.state.location.search).toContain('from=class');
    // The sitting's own Back.
    fireEvent.click(screen.getAllByRole('link', { name: /Back/ })[0]);
    expect(router.state.location.pathname).toBe('/class/STAT%20255');
  });

  it('a sitting started from the Library leads back to the Library', () => {
    useCoursesStore.setState({ courses: { a: lecture('Sets 10-12', 'STAT 255') } });
    const router = go('/session/a/learn?from=library');
    fireEvent.click(screen.getAllByRole('link', { name: /Back/ })[0]);
    expect(router.state.location.pathname).toBe('/');
  });

  it('an old link with no from keeps going to its lecture', () => {
    useCoursesStore.setState({ courses: { a: lecture('Sets 10-12', 'STAT 255') } });
    const router = go('/session/a/quiz');
    fireEvent.click(screen.getAllByRole('link', { name: /Back/ })[0]);
    expect(router.state.location.pathname).toBe('/study/a');
  });
});

describe('?about=1 opens the AI\'s notes (the import toast\'s Read)', () => {
  it('opens About this lecture only when asked', () => {
    const notes = { ...lecture('Sets 10-12', 'STAT 255'), metadata: { title: 'Sets 10-12', course_code: 'STAT 255', notes_for_student: ['Page 87 is read only.'] } } as unknown as Course;
    useCoursesStore.setState({ courses: { a: notes } });
    go('/study/a?about=1');
    expect(screen.getByText('Page 87 is read only.').closest('details')!.open).toBe(true);
    cleanup();
    go('/study/a');
    expect(screen.getByText('Page 87 is read only.').closest('details')!.open).toBe(false);
  });
});
