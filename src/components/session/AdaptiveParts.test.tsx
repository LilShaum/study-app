import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PartStanding } from '@/lib/sessions/adaptivePick';
import { AdaptiveBar } from './AdaptiveBar';
import { PartList } from './AdaptiveParts';
import { useQuizTune } from '@/store/quizTune';

afterEach(cleanup);

const part = (title: string, known: number, answered = 8): PartStanding => ({ courseId: 'c', sectionId: title, title, known, answered, new: 10, shaky: 2, solid: 3 });
const parts = [part('Bones', 0.9), part('Alcohol', 0.3), part('Water', 0.7), part('Fats', 0.4, 1)];

describe('how each part of an adaptive quiz stands', () => {
  it('lists the parts weakest first, and does not judge one on too few answers', () => {
    render(<MemoryRouter><PartList parts={parts} /></MemoryRouter>);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Alcoholweak', 'Watergetting there', 'Bonesstrong', 'Fatstoo early']);
  });

  it('at the end, a weak part opens in Learn', () => {
    render(<MemoryRouter><PartList parts={parts} learnFrom /></MemoryRouter>);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/session/c/learn?section=Alcohol');
  });

  it('the bar names the parts only when asked, and one part needs no list', () => {
    const cover = { new: 40, shaky: 8, solid: 12 };
    const { rerender } = render(<MemoryRouter><AdaptiveBar cover={cover} parts={parts} onStop={vi.fn()} /></MemoryRouter>);
    expect(screen.queryByText('Alcohol')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Sections/ }));
    expect(screen.getByText('Alcohol')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ask more: Alcohol' }));
    expect(useQuizTune.getState().byPart).toEqual({ 'c|Alcohol': 'more' });
    rerender(<MemoryRouter><AdaptiveBar cover={cover} parts={parts.slice(0, 1)} onStop={vi.fn()} /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: /^Sections/ })).toBeNull();
  });
});
