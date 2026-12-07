import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { useLongPress, HOLD_MS } from './useLongPress';

function Row({ onHold, onOpen }: { onHold: () => void; onOpen: () => void }) {
  const hold = useLongPress(onHold);
  return (
    <button type="button" onClick={onOpen} {...hold}>
      Lecture
    </button>
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useLongPress (hold a lecture to arrange, the owner 2026-12-06)', () => {
  it('a hold acts and the click it ends in does not open the row', () => {
    vi.useFakeTimers();
    const onHold = vi.fn();
    const onOpen = vi.fn();
    render(<Row onHold={onHold} onOpen={onOpen} />);
    const b = screen.getByRole('button');
    fireEvent.pointerDown(b, { button: 0, clientX: 10, clientY: 10 });
    vi.advanceTimersByTime(HOLD_MS + 10);
    fireEvent.pointerUp(b);
    fireEvent.click(b);
    expect(onHold).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('a tap opens, and a scroll (the finger moving) never counts as a hold', () => {
    vi.useFakeTimers();
    const onHold = vi.fn();
    const onOpen = vi.fn();
    render(<Row onHold={onHold} onOpen={onOpen} />);
    const b = screen.getByRole('button');
    fireEvent.pointerDown(b, { button: 0, clientX: 10, clientY: 10 });
    vi.advanceTimersByTime(100);
    fireEvent.pointerUp(b);
    fireEvent.click(b);
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(b, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(b, { clientX: 10, clientY: 60 });
    vi.advanceTimersByTime(HOLD_MS + 10);
    expect(onHold).not.toHaveBeenCalled();
  });

  it('a right click arranges too, without the browser menu', () => {
    const onHold = vi.fn();
    render(<Row onHold={onHold} onOpen={() => {}} />);
    const ev = fireEvent.contextMenu(screen.getByRole('button'));
    expect(onHold).toHaveBeenCalledTimes(1);
    expect(ev).toBe(false);
  });

  it('with a mouse, dragging the row picks it up; a small slip in a click still opens', () => {
    const onHold = vi.fn();
    const onOpen = vi.fn();
    render(<Row onHold={onHold} onOpen={onOpen} />);
    const b = screen.getByRole('button');
    fireEvent.pointerDown(b, { button: 0, pointerType: 'mouse', clientX: 10, clientY: 10 });
    fireEvent.pointerMove(b, { pointerType: 'mouse', clientX: 14, clientY: 13 });
    fireEvent.pointerUp(b);
    fireEvent.click(b);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onHold).not.toHaveBeenCalled();
    fireEvent.pointerDown(b, { button: 0, pointerType: 'mouse', clientX: 10, clientY: 10 });
    fireEvent.pointerMove(b, { pointerType: 'mouse', clientX: 10, clientY: 40 });
    fireEvent.pointerUp(b);
    fireEvent.click(b);
    expect(onHold).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
