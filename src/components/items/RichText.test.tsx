import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { RichText, SvgSymbols } from './RichText';

afterEach(cleanup);

describe('RichText', () => {
  it('leaves plain text alone', () => {
    const { container } = render(<p><RichText text="F = ma, with m in kg" /></p>);
    expect(container.innerHTML).toBe('<p>F = ma, with m in kg</p>');
  });

  it('sets inline code and a fenced block as code, the block exactly as written', () => {
    const { container } = render(
      <p>
        <RichText text={'What does `total` print?\n```python\nfor x in xs:\n    total += x\n```\nTrace it.'} />
      </p>,
    );
    const codes = container.querySelectorAll('code');
    expect(codes[0].textContent).toBe('total');
    expect(codes[1].textContent).toBe('for x in xs:\n    total += x');
    expect(container.textContent).toContain('Trace it.');
  });

  it('never reads a lecture’s text as markup', () => {
    const { container } = render(<p><RichText text={'`<img src=x onerror=alert(1)>` <b>bold</b>'} /></p>);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toBe('<img src=x onerror=alert(1)> <b>bold</b>');
  });

  it('sets a symbol with its subscript, and leaves a name in code alone', () => {
    const { container } = render(<p><RichText text="r_m over r_i, K_ATP, rate_const and `x_1`" /></p>);
    expect([...container.querySelectorAll('sub')].map((e) => e.textContent)).toEqual(['m', 'i', 'ATP']);
    expect(container.textContent).toBe('rm over ri, KATP, rate_const and x_1');
  });

  it('sets formulas and half-lives, and leaves code names and addresses alone', () => {
    const html = (text: string) => render(<p><RichText text={text} /></p>).container.innerHTML;
    expect(html('CO_2 and H_2O')).toBe('<p>CO<sub>2</sub> and H<sub>2</sub>O</p>');
    expect(html('C_6H_12O_6')).toBe('<p>C<sub>6</sub>H<sub>12</sub>O<sub>6</sub></p>');
    expect(html('t_1/2, V_max, Na_v1.5')).toBe('<p>t<sub>1/2</sub>, V<sub>max</sub>, Na<sub>v1.5</sub></p>');
    expect(html('k_cat, μ_max, x_ijk')).toBe('<p>k<sub>cat</sub>, μ<sub>max</sub>, x<sub>ijk</sub></p>');
    expect(html('5-HT_2A, K_2P, N_2O')).toBe('<p>5-HT<sub>2A</sub>, K<sub>2P</sub>, N<sub>2</sub>O</p>');
    for (const same of ['DNA_1', 'COVID_19', 'IMG_2041.png', 'x_train and y_test', 'the p_value', 'https://a.org/x_y', 'snake_case_2']) expect(html(same)).toBe(`<p>${same}</p>`);
  });

  it('sets a symbol inside a drawing without HTML in the SVG', () => {
    const { container } = render(<svg><text><SvgSymbols text="r_m (ohm)" /></text></svg>);
    expect(container.querySelector('sub')).toBeNull();
    expect(container.textContent!.replace('\u200b', '')).toBe('rm (ohm)');
  });
});
