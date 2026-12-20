import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { normalizeDiagram, type FlowDiagram } from '@/schema/diagram';
import { PushView } from './PushView';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// A made-up kettle: the heater warms the water, warm water trips the switch, the switch cuts the heater.
const kettle = normalizeDiagram({
  kind: 'flow',
  parts: [
    { id: 'heat', label: 'Heater power' },
    { id: 'water', label: 'Water temperature' },
    { id: 'switch', label: 'Cut-out switch' },
  ],
  links: [
    { from: 'heat', to: 'water', effect: 'raises', label: 'warms' },
    { from: 'water', to: 'switch', effect: 'raises', label: 'trips' },
    { from: 'switch', to: 'heat', kind: 'blocks', label: 'cuts' },
  ],
}) as FlowDiagram;

const spread = () => {
  for (let i = 0; i < 12; i++) act(() => vi.advanceTimersByTime(400));
};

describe('pushing a part of a figure', () => {
  it('asked, marks right only when every part was said the right way, after the change has spread', () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<PushView diagram={kettle} title="Kettle" push={{ from: 'heat', dir: 1 }} ask={['switch', 'heat']} onDone={onDone} />);
    const send = screen.getByRole('button', { name: 'See it spread' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Rises' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Pushed further' }));
    fireEvent.click(send);
    expect(onDone).not.toHaveBeenCalled();
    spread();
    expect(onDone).toHaveBeenCalledWith(false);
    expect(screen.getByText(/a loop that corrects itself, negative feedback/)).toBeTruthy();
    expect(screen.getByText(/pushed back/)).toBeTruthy();
  });

  it('names where a route turned the change over, in the link’s own words', () => {
    vi.useFakeTimers();
    render(<PushView diagram={kettle} title="Kettle" push={{ from: 'heat', dir: 1 }} ask={['heat']} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Pushed back' }));
    fireEvent.click(screen.getByRole('button', { name: 'See it spread' }));
    spread();
    expect(screen.getByText('Turned over where cut-out switch cuts heater power.')).toBeTruthy();
  });

  it('explored, lets a part be pushed either way and says where it ends', () => {
    vi.useFakeTimers();
    render(<PushView diagram={kettle} title="Kettle" />);
    expect(screen.getByText('Tap a part in blue to push it.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Water temperature' }));
    fireEvent.click(screen.getByRole('button', { name: '↓ Push it down' }));
    spread();
    expect(screen.getByText(/pushes water temperature back up/)).toBeTruthy();
    expect(screen.getByRole('button', { name: '↑ Push it up instead' })).toBeTruthy();
  });
});

const settle = () => act(async () => {
  await new Promise((r) => setTimeout(r, 50));
});

// The baroreceptor reflex, with one part off the loop.
const baro = normalizeDiagram({
  kind: 'flow',
  parts: [
    { id: 'bp', label: 'Blood pressure' },
    { id: 'br', label: 'Baroreceptor firing' },
    { id: 'symp', label: 'Sympathetic output' },
    { id: 'co', label: 'Cardiac output' },
    { id: 'k', label: 'Kidney filtration' },
  ],
  links: [
    { from: 'bp', to: 'br', effect: 'raises' },
    { from: 'br', to: 'symp', effect: 'lowers' },
    { from: 'symp', to: 'co', effect: 'raises' },
    { from: 'co', to: 'bp', effect: 'raises' },
    { from: 'bp', to: 'k', effect: 'raises' },
  ],
}) as FlowDiagram;

describe('PushView on a loop', () => {
  it('plays the push over time, and a cut arrow of the loop leaves the change where it is', async () => {
    // Motion turned down: the change spreads at once.
    const before = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    render(<PushView diagram={baro} title="Baroreflex" />);
    fireEvent.click(await screen.findByRole('button', { name: /^Blood pressure/ }));
    fireEvent.click(screen.getByRole('button', { name: /Push it down/ }));
    await settle();
    expect(screen.getByText(/negative feedback/)).toBeTruthy();
    expect(screen.getByText('Blood pressure over time')).toBeTruthy();
    // Only the loop's own arrows can be cut: not the one out to the kidney.
    expect(screen.queryByRole('button', { name: /Cut the arrow from blood pressure to kidney/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cut the arrow from baroreceptor firing to sympathetic output' }));
    await settle();
    expect(screen.getByText(/nothing brings blood pressure back: it stays down/)).toBeTruthy();
    expect(screen.getByText('with the loop whole')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mend the loop' }));
    await settle();
    expect(screen.getByText(/negative feedback/)).toBeTruthy();
    window.matchMedia = before;
  });
});
