import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import type { Course } from '@/schema/course';
import { dayKey, useStudyLogStore, type CourseLog } from '@/store/studyLog';
import { useCoursesStore } from '@/store/courses';
import { useProfileStore } from '@/store/profile';
import { RootLayout } from '@/app/RootLayout';
import { AccountRoute } from './AccountRoute';

const ago = (n: number) => dayKey(Date.now() - n * 86400000);
const log = (days: Record<string, number>, extra: Partial<CourseLog> = {}): CourseLog => ({ times: [], answers: [], days, ...extra });
const lecture = (course_code?: string) => ({ schema_version: '1.0', metadata: { title: 'T', course_code }, sections: [] }) as unknown as Course;

const open = () =>
  render(
    <MemoryRouter initialEntries={['/account']}>
      <AccountRoute />
    </MemoryRouter>,
  );

const seed = () => {
  useCoursesStore.setState({ courses: { a: lecture('BIOL 210'), b: lecture('CHEM 101'), c: lecture() } });
  useStudyLogStore.setState({
    byCourse: {
      a: log({ [ago(0)]: 1200, [ago(1)]: 3000, [ago(3)]: 600 }),
      b: log({ [ago(1)]: 900 }),
      c: log({ [ago(2)]: 300 }),
      // Removed, no class kept: under "Removed lectures".
      gone: log({ [ago(20)]: 1800 }, { removed: true }),
      // Removed, its class kept: still counts under BIOL 210 (the owner, 2026-11-11).
      done: log({ [ago(25)]: 600 }, { removed: true, code: 'BIOL 210', title: 'Old lecture' }),
    },
  });
};

afterEach(() => {
  cleanup();
  useStudyLogStore.setState({ byCourse: {} });
  useCoursesStore.setState({ courses: {} });
  useProfileStore.setState({ name: '' });
});

describe('The account page', () => {
  it('with no study yet says the days will fill in, and draws nothing', () => {
    const { container } = open();
    expect(screen.getByRole('link', { name: '← Library' }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Account');
    expect(screen.getByText('Your days of study will fill in here as you study.')).toBeTruthy();
    expect(container.querySelector('svg, dl, [data-date]')).toBeNull();
  });

  it('draws the days as leaves, labelled with the summary', () => {
    seed();
    const { container } = open();
    const svg = container.querySelector('svg[role="img"]')!;
    expect(svg.querySelector(`[data-date="${ago(1)}"]`)?.getAttribute('data-level')).toBe('4');
    expect(svg.getAttribute('aria-label')).toMatch(/^Studied \d+ of the last \d+ days/);
  });

  it("shows a tapped day's line", () => {
    seed();
    const { container } = open();
    fireEvent.pointerDown(container.querySelector(`[data-date="${ago(1)}"]`)!);
    expect(screen.getByText(/: 65 minutes, 2 lectures\.$/)).toBeTruthy();
  });

  it('sets the four figures and the time by class, a removed lecture under its class', () => {
    seed();
    open();
    const figures = screen.getByText('Time studied').closest('dl')!;
    expect(within(figures).getByText('Time studied').nextElementSibling?.textContent).toBe('2.3 hours'); // 8400 s
    expect(within(figures).getByText('Days studied').nextElementSibling?.textContent).toBe('6');
    expect(within(figures).getByText('Longest streak').nextElementSibling?.textContent).toBe('4 days');
    expect(within(figures).getByText('Current streak').nextElementSibling?.textContent).toBe('4 days');
    const rows = within(screen.getByRole('heading', { name: 'By class' }).parentElement!).getAllByRole('listitem');
    expect(rows.map((r) => [...r.children[0]!.children].map((c) => c.textContent).filter(Boolean))).toEqual([
      ['BIOL 210', '1.5 hours'],
      ['CHEM 101', '15 minutes'],
      ['Other', '5 minutes'],
      ['Removed lectures', '30 minutes'],
    ]);
  });

  it('hides the current streak while there is none, and keeps the longest', () => {
    useCoursesStore.setState({ courses: { a: lecture('BIOL 210') } });
    useStudyLogStore.setState({ byCourse: { a: log({ [ago(3)]: 1200, [ago(4)]: 1200 }) } });
    open();
    const figures = screen.getByText('Time studied').closest('dl')!;
    expect(within(figures).getByText('Longest streak').nextElementSibling?.textContent).toBe('2 days');
    expect(within(figures).queryByText('Current streak')).toBeNull();
  });

  it("links a class's coming exam to its plan, a class with none to its page, and ranks each tree by a figure", () => {
    const soon = dayKey(Date.now() + 10 * 86400000);
    const withExam = {
      schema_version: '1.0',
      metadata: { title: 'BIOL 210 Cells', course_code: 'BIOL 210', exams: [{ id: 'f', name: 'Final', date: soon }] },
      sections: [{ id: 's', title: 'One', items: [{ id: 'i1', type: 'flashcard', front: 'q', back: 'a' }, { id: 'i2', type: 'flashcard', front: 'q', back: 'a' }] }],
    } as unknown as Course;
    const noExam = {
      schema_version: '1.0',
      metadata: { title: 'CHEM 101 Atoms', course_code: 'CHEM 101' },
      sections: [{ id: 's', title: 'One', items: [{ id: 'j1', type: 'flashcard', front: 'q', back: 'a' }] }],
    } as unknown as Course;
    useCoursesStore.setState({ courses: { a: withExam, b: noExam } });
    useStudyLogStore.setState({ byCourse: { a: log({ [ago(1)]: 600 }), b: log({ [ago(1)]: 600 }) } });
    open();
    expect(screen.getByRole('link', { name: 'Final in 10 days ›' }).getAttribute('href')).toBe('/class/BIOL%20210/exam/f');
    expect(screen.getByRole('link', { name: 'The class ›' }).getAttribute('href')).toBe('/class/CHEM%20101');
    // Nothing studied: every tree and class reads 0, said as learned, not as a chance of recall.
    expect(screen.getAllByText('0% learned and fresh')).toHaveLength(2);
    expect(screen.getAllByText(/About 0% of it learned and still fresh\./)).toHaveLength(2);
  });

  it('shows the name once, as its heading, with no field to edit it on the page (Testing 5)', () => {
    useProfileStore.setState({ name: 'Sam' });
    open();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sam');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText('Sync')).toBeNull();
    expect(screen.queryByText('Reminders')).toBeNull();
  });

  it('names itself in the running head, the tab and the footer link', async () => {
    useProfileStore.setState({ name: 'Sam' });
    const router = createMemoryRouter([{ path: '/', element: <RootLayout />, children: [{ path: 'account', element: <AccountRoute /> }] }], {
      initialEntries: ['/account'],
    });
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    await act(async () => {
      render(<RouterProvider router={router} />);
    });
    expect(document.title).toBe('Sam · Arborous');
    expect(screen.getByRole('link', { name: 'Sam' }).getAttribute('href')).toBe('/account');
    // The foot of the page: your page and Settings, nothing else (docs/proposals/settings.md).
    expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe('/settings');
    expect(screen.queryByRole('link', { name: 'Help' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Switch to (dark|light) mode/ })).toBeNull();
    scrollTo.mockRestore();
  });
});
