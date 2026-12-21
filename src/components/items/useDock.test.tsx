import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useDock } from './useDock';

const box = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => null }) as DOMRect;

/** A figure whose changed part sits at `part` and whose buttons start at `dock`, in the page or in a dialog that scrolls. */
function Figure({ dialog }: { dialog: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const cls = useDock(root, 'a', true);
  return (
    <div id="dialog" style={dialog ? { overflowY: 'auto' } : undefined}>
      <div ref={root}>
        <span data-part="a" />
        <div data-dock className={cls} />
      </div>
    </div>
  );
}

function shown(part: DOMRect, dock: number, dialog = false) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.hasAttribute('data-part')) return part;
    if (this.hasAttribute('data-dock')) return box(dock, dock + 100);
    return box(100, 700);
  });
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(2000);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  const page = vi.fn();
  const inner = vi.fn();
  vi.stubGlobal('scrollBy', page);
  Element.prototype.scrollBy = inner;
  render(<Figure dialog={dialog} />);
  return { page: page.mock.calls.length, inner: inner.mock.calls.length };
}

describe('keeping the changed part of a figure in view', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('moves nothing when the part is already in view above the buttons', () => {
    expect(shown(box(450, 480), 600)).toEqual({ page: 0, inner: 0 });
  });

  it('brings a part under the buttons, or off the top, into view', () => {
    expect(shown(box(620, 650), 600).page).toBe(1);
    expect(shown(box(-400, -370), 600).page).toBe(1);
  });

  it('scrolls the dialog the figure is open in, not the page behind it', () => {
    expect(shown(box(-400, -370), 600, true)).toEqual({ page: 0, inner: 1 });
  });
});
