import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { InteractiveFigure } from './InteractiveFigure';
import type { InteractiveDiagram } from '@/schema/diagram';

describe('InteractiveFigure', () => {
  it('says the figure could not be drawn when the engine cannot read its spec', () => {
    const diagram = { kind: 'interactive', spec: { kind: 'system' } } as InteractiveDiagram;
    const { container } = render(<InteractiveFigure diagram={diagram} title="Broken" />);
    expect(container.querySelector('.ifig-failed')?.textContent).toMatch(/couldn.t be drawn/);
  });

  it('cannot be used while shown as a still picture', () => {
    const diagram = { kind: 'interactive', spec: { kind: 'system' } } as InteractiveDiagram;
    const { container } = render(<InteractiveFigure diagram={diagram} title="Still" still />);
    expect(container.querySelector('.ifig')?.hasAttribute('data-still')).toBe(true);
  });
});
