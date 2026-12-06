import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Course } from '@/schema/course';
import { glossaryOf } from '@/lib/lecture/glossary';
import { SessionGlossary } from './SessionGlossary';

const course = {
  schema_version: '1.0',
  metadata: { title: 'T' },
  sections: [
    {
      id: 's1',
      title: 'One',
      items: [
        { id: 'd1', type: 'definition', term: 'Troponin', definition: 'Protein that moves tropomyosin when calcium binds.' },
        { id: 'd2', type: 'definition', term: 'Sarcomere', definition: 'The repeating unit of a myofibril.', also_known_as: ['contractile unit'] },
      ],
    },
  ],
} as unknown as Course;

afterEach(cleanup);

// The owner, 2026-11-16: check a term's meaning without leaving the sitting.
describe('SessionGlossary', () => {
  it('lists every term with its meaning, and finds one by any word', () => {
    render(<SessionGlossary entries={glossaryOf(course)} />);
    expect(screen.getByText('Troponin')).toBeTruthy();
    expect(screen.getByText('The repeating unit of a myofibril.')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Find a term'), { target: { value: 'calcium' } });
    expect(screen.queryByText('Sarcomere')).toBeNull();
    expect(screen.getByText('Troponin')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Find a term'), { target: { value: 'zzz' } });
    expect(screen.getByText('No terms match.')).toBeTruthy();
  });

  it('puts the terms the card on screen uses first', () => {
    const card = { id: 'q1', type: 'mcq', question: 'What does the sarcomere shorten by?', options: ['Sliding filaments', 'Growth'] };
    render(<SessionGlossary entries={glossaryOf(course)} card={card} />);
    const onCard = screen.getByRole('region', { name: 'On this card' });
    expect(onCard.textContent).toContain('Sarcomere');
    expect(onCard.textContent).not.toContain('Troponin');
  });

  it('quiet: shows only the card\'s terms until All terms is asked for (the owner, 2026-12-06)', () => {
    const card = { id: 'q1', type: 'mcq', question: 'What does the sarcomere shorten by?', options: ['Sliding filaments', 'Growth'] };
    render(<SessionGlossary entries={glossaryOf(course)} card={card} quiet />);
    expect(screen.getByText('Sarcomere')).toBeTruthy();
    expect(screen.queryByText('Troponin')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /All terms/ }));
    expect(screen.getByText('Troponin')).toBeTruthy();
  });

  it('quiet: a search still reaches every term', () => {
    render(<SessionGlossary entries={glossaryOf(course)} card={{ id: 'q', type: 'mcq', question: 'Sarcomere?' }} quiet />);
    fireEvent.change(screen.getByPlaceholderText('Find a term'), { target: { value: 'calcium' } });
    expect(screen.getByText('Troponin')).toBeTruthy();
  });
});
