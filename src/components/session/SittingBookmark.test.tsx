import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { act } from 'react';
import type { Course } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { useProgressStore } from '@/store/progress';
import { useResumeStore } from '@/store/resume';
import { useSessionStore } from '@/store/session';
import { useToastStore } from '@/store/toast';
import { SessionRoute } from '@/routes/SessionRoute';

// Made up: two lectures of five questions each.
const mcq = (id: string) => ({ id, type: 'mcq', question: `${id}?`, options: [`${id} a`, `${id} b`, `${id} c`, `${id} d`], correct_index: 0, source_excerpt: 'x' });
const lecture = (p: string) =>
  ({ schema_version: '1.0', metadata: { title: p }, sections: [{ id: 's', title: 'S', items: [1, 2, 3, 4, 5].map((n) => mcq(`${p}${n}`)) }] }) as unknown as Course;

afterEach(() => {
  cleanup();
  useCoursesStore.setState({ courses: {} });
  useProgressStore.setState({ byCourse: {} });
  useResumeStore.setState({ byCourse: {} });
});

describe("opening a sitting never overwrites another lecture's bookmark (shakedown, 2026-11-29)", () => {
  it("keeps B's Continue when B is opened right after a sitting in A", () => {
    useCoursesStore.setState({ courses: { a: lecture('a'), b: lecture('b') } });
    const saved = { mode: 'quiz' as const, sectionId: null, kind: null, study: null, practice: null, classCode: null, single: false, itemId: 'b3', index: 2, total: 5, updatedAt: 1 };
    useResumeStore.setState({ byCourse: { b: saved } });
    const router = createMemoryRouter([{ path: '/session/:id/:mode', element: <SessionRoute /> }], { initialEntries: ['/session/a/quiz'] });
    render(<RouterProvider router={router} />);
    // Three cards into A.
    act(() => {
      useSessionStore.getState().next();
      useSessionStore.getState().next();
      useSessionStore.getState().next();
    });
    expect(useResumeStore.getState().byCourse.a?.itemId).toMatch(/^a/);
    // Now B's Learn, without moving.
    act(() => {
      void router.navigate('/session/b/learn');
    });
    const b = useResumeStore.getState().byCourse.b;
    expect(b?.itemId).toBe('b3');
    expect(b?.mode).toBe('quiz');
  });
});

describe('a sitting picked up again keeps its count (shakedown, 2026-11-29)', () => {
  it('ends with every answer, not only the ones after Continue', () => {
    useCoursesStore.setState({ courses: { a: lecture('a') } });
    const router = createMemoryRouter([{ path: '/session/:id/:mode', element: <SessionRoute /> }], { initialEntries: ['/session/a/quiz'] });
    render(<RouterProvider router={router} />);
    act(() => {
      const s = useSessionStore.getState();
      s.record(true);
      s.next();
      useSessionStore.getState().record(false);
      useSessionStore.getState().next();
    });
    expect(useResumeStore.getState().byCourse.a?.score).toEqual({ got: 1, missed: 1 });
    cleanup();
    useSessionStore.setState({ courseId: null, mode: null, items: [], index: 0, score: { got: 0, missed: 0 } });
    const again = createMemoryRouter([{ path: '/session/:id/:mode', element: <SessionRoute /> }], { initialEntries: ['/session/a/quiz?resume=1'] });
    render(<RouterProvider router={again} />);
    expect(useSessionStore.getState().resumed).toBe(true);
    expect(useSessionStore.getState().score).toEqual({ got: 1, missed: 1 });
    // The note that it was picked up closes, and the sitting carries on as it was.
    const note = () => screen.queryByText('Picked up where you left off.') ?? screen.queryByText('You’re partway through.');
    const { items, index } = useSessionStore.getState();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(note()).toBeNull();
    expect(useSessionStore.getState()).toMatchObject({ items, index, score: { got: 1, missed: 1 } });
    // Changed their mind: the count brings it back.
    fireEvent.click(screen.getByRole('button', { name: /^Your place/ }));
    expect(note()).toBeTruthy();
    // From the beginning, and back again.
    fireEvent.click(screen.getByRole('button', { name: 'Start from the beginning' }));
    expect(useSessionStore.getState().index).toBe(0);
    expect(screen.queryByRole('button', { name: /^Your place/ })).toBeNull();
    act(() => useToastStore.getState().toasts.at(-1)!.onAction!());
    expect(useSessionStore.getState()).toMatchObject({ index, score: { got: 1, missed: 1 } });
    // Left open, it goes with the next card.
    act(() => useSessionStore.setState({ resumed: true }));
    expect(note()).toBeTruthy();
    act(() => void useSessionStore.getState().next());
    expect(note()).toBeNull();
  });
});
