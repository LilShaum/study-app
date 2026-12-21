import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { normalizeDiagram } from '@/schema/diagram';
import type { SceneDiagram } from '@/lib/figures/scene';
import { SceneView } from './SceneView';

// A made-up kitchen: an order goes from the counter to the grill and out,
// a receipt printed on the way, the grill needing its gas.
const kitchen = normalizeDiagram({
  kind: 'scene',
  grid: [3, 1],
  focus: 'order',
  places: [
    { id: 'counter', label: 'Counter', at: [0, 0] },
    { id: 'grill', label: 'Grill', at: [1, 0] },
    { id: 'pass', label: 'Pass', at: [2, 0], to: 'out to the pass' },
  ],
  paths: [
    { from: 'counter', to: 'grill' },
    { from: 'grill', to: 'pass' },
  ],
  things: [
    { id: 'order', name: 'the order', chip: 'order' },
    { id: 'slip', name: 'the slip', chip: 'slip' },
  ],
  start: { order: 'counter', slip: 'counter' },
  agents: [{ name: 'Gas', role: 'needed' }],
  steps: [
    { name: 'The slip prints', moves: [{ thing: 'slip', to: 'pass' }], note: 'The slip goes ahead of the food.' },
    { name: 'The order is cooked', cue: 'the cook takes it', moves: [{ thing: 'order', to: 'grill' }], by: 'Gas', note: 'Cooking needs the gas on.' },
    { name: 'The order is served', cue: 'the cook plates it', moves: [{ thing: 'order', to: 'pass' }] },
  ],
}) as SceneDiagram;

beforeEach(() => {
  // Reduced motion: every step lands at once, so the test need not wait out the animation.
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('a scene', () => {
  it('teaches step by step, its note under each, and starts again at the end', async () => {
    render(<SceneView diagram={kitchen} title="Kitchen" />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('The slip goes ahead of the food.');
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    await screen.findByText('Cooking needs the gas on.');
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    await screen.findByRole('button', { name: 'From the start' });
    fireEvent.click(screen.getByRole('button', { name: '← Back' }));
    await screen.findByText('Cooking needs the gas on.');
  });

  it('never ignores Next step while a step is still moving: its words change at once and the next step starts', async () => {
    // Full motion here: each move takes about a second, and nothing is awaited between taps.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    render(<SceneView diagram={kitchen} title="Kitchen" />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByText('The slip goes ahead of the food.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    await waitFor(() => expect(screen.getByText('Cooking needs the gas on.')).toBeTruthy(), { timeout: 300 });
  });

  it('while learning, blocks a helper: the run starts again and the steps it holds up say so', async () => {
    render(<SceneView diagram={kitchen} title="Kitchen" />);
    // Blocking plays the first step at once: the tap shows something happen.
    fireEvent.click(screen.getByRole('button', { name: 'What if gas is blocked?' }));
    await screen.findByText('The slip goes ahead of the food.');
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    await screen.findByText(/This step stops: gas is blocked\./);
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    await screen.findByText(/what it needs never arrives while gas is blocked/);
    fireEvent.click(screen.getByRole('button', { name: 'Unblock gas' }));
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
  });

  it('asks where a thing goes: offers every other place, marks the tap, plays the step', async () => {
    const onDone = vi.fn();
    render(<SceneView diagram={kitchen} title="Kitchen" ask={{ mode: 'next', step: 2, thing: 'order' }} onDone={onDone} />);
    // Where it is now is not a choice.
    expect(screen.queryByRole('button', { name: 'Grill' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Counter' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(false));
    expect(document.body.textContent).toContain('It goes out to the pass, not to the counter.');
    // Taps after the answer do nothing.
    expect(screen.queryByRole('button', { name: 'Pass' })).toBeNull();
  });

  it('runs it blocked and marks each step', async () => {
    const onDone = vi.fn();
    render(<SceneView diagram={kitchen} title="Kitchen" ask={{ mode: 'block', agent: 'Gas' }} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /The slip prints/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Run it blocked' }));
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(true), { timeout: 3000 });
    expect(screen.getByRole('button', { name: /The slip prints/ }).textContent).toContain('still happens');
    // Never cooked, so never served: the block reaches past its own step.
    expect(screen.getByRole('button', { name: /The order is served/ }).textContent).toContain('stops');
  });
});
