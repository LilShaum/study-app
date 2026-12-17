import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Course } from '@/schema/course';
import { useCoursesStore } from '@/store/courses';
import { useProgressStore, type ItemResult } from '@/store/progress';
import { recordAnswers, reviseAnswer } from '@/store/session';
import { answersOf, replay } from './answerLog';

const lecture = (title: string, extra: object[] = []) =>
  ({
    schema_version: '1.0',
    metadata: { title },
    sections: [
      {
        id: 's1',
        title: 'One',
        order: 1,
        items: [
          { id: 'q1', type: 'mcq', question: 'Which gas leaves the lungs?', options: ['Carbon dioxide', 'Argon'], correct_index: 0 },
          { id: 'f1', type: 'flashcard', front: 'Tidal volume', back: 'Air moved in one breath' },
          ...extra,
        ],
      },
    ],
  }) as unknown as Course;

const HOUR = 3_600_000;
let clock = Date.UTC(2026, 11, 1, 9);
const later = (hours: number) => {
  clock += hours * HOUR;
  vi.setSystemTime(clock);
};

// What the answers decide; the notes beside them (testedAt, confusedWith) are not answers.
const answerFields = (r: Record<string, ItemResult>) =>
  Object.fromEntries(Object.entries(r).map(([id, { testedAt: _t, confusedWith: _c, ...rest }]) => (void _t, void _c, [id, rest])));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(clock);
  useProgressStore.setState({ byCourse: {} });
  useCoursesStore.setState({
    courses: {
      A: lecture('Respiration'),
      // The same question in an exam-review lecture: one card, counted in both.
      B: lecture('Review', [{ id: 'q9', type: 'mcq', question: 'Name the main buffer', options: ['Bicarbonate', 'Urea'], correct_index: 0 }]),
    },
  });
});
afterEach(() => vi.useRealTimers());

describe('answer log', () => {
  it('replaying the answers gives the progress the app stored, corrections and twins included', async () => {
    const [q1, f1] = useCoursesStore.getState().courses.A.sections[0].items;
    recordAnswers([{ courseId: 'A', item: q1, got: false, sure: true, secs: 12.34, mode: 'learn' }]);
    later(0.01);
    recordAnswers([{ courseId: 'A', item: f1, got: true, grade: 'hard', secs: 4, mode: 'learn' }]);
    later(0.02);
    // Overruled: the typed answer was right after all.
    reviseAnswer('A', 'f1', false);
    reviseAnswer('A', 'f1', true);
    // Nothing recorded for this card: a correction of nothing changes nothing.
    reviseAnswer('A', 'zz', true);
    later(26);
    recordAnswers([{ courseId: 'A', item: q1, got: true, sure: false, mode: 'adaptive' }]);
    later(0.5);
    recordAnswers([{ courseId: 'A', item: f1, got: false, grade: 'firm', mode: 'today' }]);
    later(72);
    recordAnswers([
      { courseId: 'A', item: q1, got: true, mode: 'test' },
      { courseId: 'B', item: useCoursesStore.getState().courses.B.sections[0].items[2], got: false, mode: 'test' },
    ]);
    later(1);
    reviseAnswer('B', 'q9', true);

    const stored = useProgressStore.getState().byCourse;
    // The review lecture's copy of q1 was counted through its twin.
    expect(stored.B.q1?.got).toBe(2);
    for (const id of ['A', 'B']) {
      const log = await answersOf(id);
      expect(answerFields(replay(log))).toEqual(answerFields(stored[id]));
    }
  });

  it('keeps how each answer was given', async () => {
    recordAnswers([{ courseId: 'A', item: useCoursesStore.getState().courses.A.sections[0].items[0], got: true, sure: false, secs: 7.06, mode: 'adaptive' }]);
    recordAnswers([{ courseId: 'A', item: useCoursesStore.getState().courses.A.sections[0].items[1], got: true, mode: 'flashcards' }]);
    const log = await answersOf('A');
    expect(log.at(-1)).toMatchObject({ i: 'f1', how: 'flipped' });
    expect(log.at(-2)).toMatchObject({ c: 'A', i: 'q1', got: true, type: 'mcq', how: 'picked', sure: false, secs: 7.1, mode: 'adaptive' });
    const twin = (await answersOf('B')).find((e) => e.i === 'q1' && e.mode == null && e.got && e.at === log.at(-2)?.at);
    expect(twin).toMatchObject({ i: 'q1', twinOf: 'A|q1' });
    expect(twin?.how).toBeUndefined();
  });
});
