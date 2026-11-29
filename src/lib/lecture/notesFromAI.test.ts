import { afterEach, describe, expect, it } from 'vitest';
import type { Course } from '@/schema/course';
import { useToastStore } from '@/store/toast';
import { toastNotesFromAI } from './notesFromAI';

const withNotes = (notes: string[]) => ({ schema_version: '1.0', metadata: { title: 'T', notes_for_student: notes }, sections: [] }) as unknown as Course;

afterEach(() => useToastStore.setState({ toasts: [] }));

describe('the import toast for the AI\'s notes (shakedown, 2026-11-29)', () => {
  it('is one short line with a way to the notes, not the whole list over the screen', () => {
    const long = Array.from({ length: 8 }, (_, i) => `Note ${i}: ${'a long sentence about page numbers '.repeat(4)}`);
    toastNotesFromAI(withNotes(long), 'stat_255');
    const [t] = useToastStore.getState().toasts;
    expect(t.message).toBe('The AI left 8 notes on this lecture: what it left out and what to check.');
    expect(t.message).not.toContain('Note 0');
    expect(t.duration).toBeLessThanOrEqual(12000);
    expect(t.actionLabel).toBe('Read');
    t.onAction!();
    expect(window.location.hash).toBe('#/study/stat_255?about=1');
  });

  it('says "a note" for one, and nothing at all for none', () => {
    toastNotesFromAI(withNotes(['only one']), 'x');
    expect(useToastStore.getState().toasts[0].message).toMatch(/^The AI left a note on/);
    useToastStore.setState({ toasts: [] });
    toastNotesFromAI(withNotes(['  ', '']), 'x');
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
