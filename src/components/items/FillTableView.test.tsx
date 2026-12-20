import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(cleanup);
import { normalizeDiagram, type CompareDiagram } from '@/schema/diagram';
import { FillTableView } from './FillTableView';

// Made up: two kinds of cell division, rows short enough to type.
const d = normalizeDiagram({
  kind: 'compare',
  columns: [{ label: 'Mitosis' }, { label: 'Meiosis' }],
  rows: [
    { label: 'Divisions', values: ['One', 'Two'], why: 'Meiosis divides twice to halve the chromosome number.' },
    { label: 'Daughter cells', values: ['Diploid', 'Haploid'], why: 'Halving makes gametes that restore diploidy at fertilisation.' },
  ],
}) as CompareDiagram;

describe('FillTableView, typed', () => {
  it('forgives a typo, marks a value from the wrong cell wrong, and opens each row reason', () => {
    const onDone = vi.fn();
    render(<FillTableView diagram={d} title="Division" rows={[0, 1]} typed onDone={onDone} />);
    const write = (label: string, v: string) => fireEvent.change(screen.getByLabelText(`Write ${label}`), { target: { value: v } });
    write('Mitosis, Divisions', 'one');
    write('Meiosis, Divisions', 'Two');
    write('Mitosis, Daughter cells', 'Diplod');
    write('Meiosis, Daughter cells', 'Diploid');
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(onDone).toHaveBeenCalledWith(false);
    expect(screen.getByText('3 of 4 right.')).toBeTruthy();
    expect(screen.getByText(/halve the chromosome number/)).toBeTruthy();
  });

  it('places instead in Learn', () => {
    render(<FillTableView diagram={d} title="Division" rows={[0, 1]} onDone={() => {}} />);
    expect(screen.queryByLabelText('Write Mitosis, Divisions')).toBeNull();
    expect(screen.getByLabelText('Empty: Mitosis, Divisions')).toBeTruthy();
  });

  it('writes a row of words and still places a row of sentences, back in Review', () => {
    const mixed = normalizeDiagram({
      kind: 'compare',
      columns: [{ label: 'Mitosis' }, { label: 'Meiosis' }],
      rows: [
        { label: 'Divisions', values: ['One', 'Two'], why: 'Twice, to halve the number.' },
        { label: 'Purpose', values: ['Growth and repair of body tissue', 'Making gametes for sexual reproduction'], why: 'Gametes need half.' },
      ],
    }) as CompareDiagram;
    render(<FillTableView diagram={mixed} title="Division" rows={[0, 1]} typed onDone={() => {}} />);
    expect(screen.getByLabelText('Write Mitosis, Divisions')).toBeTruthy();
    expect(screen.getByLabelText('Empty: Mitosis, Purpose')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Check' }).hasAttribute('disabled')).toBe(true);
  });

  it('gives a second go at the missed cells without scoring it again', () => {
    const onDone = vi.fn();
    render(<FillTableView diagram={d} title="Division" rows={[0]} typed onDone={onDone} />);
    fireEvent.change(screen.getByLabelText('Write Mitosis, Divisions'), { target: { value: 'Two' } });
    fireEvent.change(screen.getByLabelText('Write Meiosis, Divisions'), { target: { value: 'Two' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(onDone).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Try the missed cell again' }));
    // The reason stays on screen for the second go.
    expect(screen.getByText(/halve the chromosome number/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Write Mitosis, Divisions'), { target: { value: 'One' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Every cell right.')).toBeTruthy();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('offers a value shared by two cells once, with its count', () => {
    const same = normalizeDiagram({
      kind: 'compare',
      columns: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
      rows: [{ label: 'Prompt in front of you?', values: ['Yes', 'Yes', 'No: only in memory'], why: 'Only C is held in memory.' }],
    }) as CompareDiagram;
    render(<FillTableView diagram={same} title="T" rows={[0]} onDone={() => {}} />);
    expect(screen.getAllByRole('button', { name: /^Yes/ })).toHaveLength(1);
    expect(screen.getByText('×2')).toBeTruthy();
  });
});
