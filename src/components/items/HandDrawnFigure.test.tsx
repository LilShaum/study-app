import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { HandDrawnFigure } from './HandDrawnFigure';

const svg = '<svg viewBox="0 0 900 200"><text x="10" y="20">Fluent?</text><text x="400" y="10">Root</text></svg>';

/** jsdom lays nothing out, so each test says how big the drawing and its words come out. */
function layout({ svgWidth, textHeight, frame }: { svgWidth: number; textHeight: number; frame: number }) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const tag = this.tagName.toLowerCase();
    const w = tag === 'svg' ? svgWidth : tag === 'text' ? 40 : frame;
    const h = tag === 'text' ? textHeight : 100;
    return { width: w, height: h, top: 0, left: 0, right: w, bottom: h, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(frame);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('HandDrawnFigure', () => {
  it('leaves a drawing alone when its words already read', () => {
    layout({ svgWidth: 340, textHeight: 15, frame: 340 });
    render(<HandDrawnFigure svg={svg} label="Tree" className="fit" />);
    const box = screen.getByRole('img', { name: 'Tree' });
    expect(box.className).toBe('fit');
    expect(box.querySelector('svg')!.style.width).toBe('');
    expect(screen.queryByText(/scroll it sideways/)).toBeNull();
  });

  it('draws tiny words at a readable size and lets the drawing scroll sideways', () => {
    layout({ svgWidth: 340, textHeight: 6.5, frame: 340 });
    render(<HandDrawnFigure svg={svg} label="Tree" className="fit" />);
    const box = screen.getByRole('img', { name: 'Tree' });
    expect(box.querySelector('svg')!.style.width).toBe('680px');
    expect(box.dataset.scrolls).toBe('true');
    expect(box.className).toContain('overflow-x-auto');
    expect(screen.getByText(/scroll it sideways/)).toBeTruthy();
  });

  it('grows a drawing that still fits without making it scroll', () => {
    layout({ svgWidth: 200, textHeight: 11, frame: 340 });
    render(<HandDrawnFigure svg={svg} label="Tree" className="fit" />);
    const box = screen.getByRole('img', { name: 'Tree' });
    expect(box.querySelector('svg')!.style.width).toBe('237px');
    expect(box.dataset.scrolls).toBeUndefined();
  });
});

describe('HandDrawnFigure frame', () => {
  it('widens the frame to hold words drawn past it', () => {
    layout({ svgWidth: 340, textHeight: 15, frame: 340 });
    (SVGElement.prototype as unknown as { getBBox: () => DOMRect }).getBBox = () => ({ x: 5, y: 2, width: 360, height: 150 }) as DOMRect;
    render(<HandDrawnFigure svg={'<svg viewBox="0 0 330 160"><text x="300" y="20">larger σ: flatter, wider</text></svg>'} label="Curves" className="fit" />);
    expect(screen.getByRole('img', { name: 'Curves' }).querySelector('svg')!.getAttribute('viewBox')).toBe('0 -1 368 161');
    delete (SVGElement.prototype as unknown as { getBBox?: unknown }).getBBox;
  });
});
