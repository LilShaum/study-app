import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { normalizeDiagram, type FlowDiagram } from '@/schema/diagram';
import { stallLink } from '@/lib/figures/stall';
import { StallView } from './StallView';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// A made-up washing machine.
const wash = normalizeDiagram({
  kind: 'cycle',
  parts: [
    { id: 'fill', label: '1 Filling' },
    { id: 'wash', label: '2 Washing', note: 'The drum turns both ways with the door locked.' },
    { id: 'drain', label: '3 Draining' },
    { id: 'spin', label: '4 Spinning' },
  ],
  links: [
    { from: 'fill', to: 'wash', label: 'float switch trips' },
    { from: 'wash', to: 'drain', label: 'timer runs out' },
    { from: 'drain', to: 'spin', label: 'pressure sensor reads empty' },
    { from: 'spin', to: 'fill', label: 'next load added' },
  ],
}) as FlowDiagram;
const link = stallLink(wash)!.id;

const play = () => {
  for (let i = 0; i < 8; i++) act(() => vi.advanceTimersByTime(400));
};

describe('saying where a blocked sequence gets stuck', () => {
  it('hides the causes while asking, then marks the tap once the run reaches the block', () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { container } = render(<StallView diagram={wash} title="Washing machine" link={link} onDone={onDone} />);
    expect(container.textContent).not.toContain('timer runs out');
    const run = screen.getByRole('button', { name: 'Run the cycle' }) as HTMLButtonElement;
    expect(run.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '2 Washing' }));
    fireEvent.click(run);
    expect(onDone).not.toHaveBeenCalled();
    play();
    expect(onDone).toHaveBeenCalledWith(true);
    expect(container.textContent).toContain('Right: it gets stuck at “Washing”.');
    expect(container.textContent).toContain('“timer runs out” is what moves it on, so it never reaches “Draining”.');
    expect(container.textContent).toContain('The drum turns both ways with the door locked.');
  });

  it('a wrong tap is marked wrong and named', () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { container } = render(<StallView diagram={wash} title="Washing machine" link={link} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: '3 Draining' }));
    fireEvent.click(screen.getByRole('button', { name: 'Run the cycle' }));
    play();
    expect(onDone).toHaveBeenCalledWith(false);
    expect(container.textContent).toContain('It gets stuck at “Washing”, not “Draining”.');
  });
});
