import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { SessionItem } from '@/lib/sessions/buildSessionItems';
import { SectionJump } from './SectionJump';
import { sessionSections } from '@/lib/sessions/sessionSections';

const item = (id: string, sectionId: string, title: string): SessionItem =>
  ({
    id,
    type: 'mcq',
    question: id,
    options: ['a', 'b'],
    correct_index: 0,
    _sectionId: sectionId,
    _sectionTitle: title,
    _sectionOrder: 1,
  }) as SessionItem;

const grouped = [
  item('a1', 's1', 'Kinetics'),
  item('a2', 's1', 'Kinetics'),
  item('b1', 's2', 'Inhibition'),
];

afterEach(cleanup);

describe('sessionSections', () => {
  it('counts each section run in list order', () => {
    expect(sessionSections(grouped)).toEqual([
      { id: 's1', title: 'Kinetics', count: 2 },
      { id: 's2', title: 'Inhibition', count: 1 },
    ]);
  });

  it('treats a section that recurs later as a separate run', () => {
    // A shuffled list interleaves sections; this is why the control hides for
    // those modes rather than offering meaningless jumps.
    const shuffled = [grouped[0], grouped[2], grouped[1]];
    expect(sessionSections(shuffled).map((s) => s.id)).toEqual(['s1', 's2', 's1']);
  });

  it('is empty for an empty session', () => {
    expect(sessionSections([])).toEqual([]);
  });
});

describe('SectionJump', () => {
  const renderJump = (props: Partial<Parameters<typeof SectionJump>[0]> = {}) =>
    render(
      <SectionJump
        items={grouped}
        mode="learn"
        activeSectionId="s1"
        onJump={vi.fn()}
        {...props}
      />,
    );

  it('offers every section, and names the one you are in', () => {
    renderJump();
    // The ordinal that used to sit beside this ("Section 1 of 2") is gone:
    // the select already names the section, and the session carries a
    // progress bar and a count above it.
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('s1');
    expect(screen.getByRole('option', { name: 'Kinetics (2)' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Inhibition (1)' })).toBeTruthy();
  });

  it('hides in a deck that is not in sections, and shows in one that is', () => {
    renderJump({ mode: 'flashcards', items: [grouped[0], grouped[2], grouped[1]] });
    expect(screen.queryByRole('combobox')).toBeNull();
    cleanup();
    renderJump({ mode: 'flashcards' });
    expect(screen.getByRole('combobox')).toBeTruthy();
    cleanup();
    // A card missed goes to the back as a copy: the deck is still in sections.
    renderJump({ mode: 'flashcards', items: [...grouped, grouped[0]] });
    expect(screen.getByRole('combobox')).toBeTruthy();
  });

  it('jumps on selection', () => {
    const onJump = vi.fn();
    renderJump({ onJump });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 's2' } });
    expect(onJump).toHaveBeenCalledWith('s2');
  });

  it('hides itself in the modes that reorder, where a jump means nothing', () => {
    for (const mode of ['mixed', 'missed', 'weakest'] as const) {
      const { container } = renderJump({ mode });
      expect(container.querySelector('select')).toBeNull();
      cleanup();
    }
  });

  it('hides itself in a single-section session', () => {
    const { container } = renderJump({ items: [grouped[0]] });
    expect(container.querySelector('select')).toBeNull();
  });
});

describe('a new sitting replaces the list (shakedown, 2026-11-29)', () => {
  it("never keeps the last sitting's sections when that one repeated a section", () => {
    // A mixed quiz interleaves sections, so its runs repeat ids.
    const mixed = [item('m1', 'x1', 'Set 17'), item('m2', 'x2', 'Set 19'), item('m3', 'x1', 'Set 17'), item('m4', 'x2', 'Set 19')];
    const { rerender } = render(<SectionJump items={mixed} mode="flashcards" activeSectionId="x1" onJump={() => {}} />);
    rerender(<SectionJump items={grouped} mode="flashcards" activeSectionId="s1" onJump={() => {}} />);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Kinetics (2)', 'Inhibition (1)']);
  });
});
