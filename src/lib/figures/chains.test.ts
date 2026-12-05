import { describe, expect, it } from 'vitest';
import { chainQuestions } from './chains';
import type { Course } from '@/schema/course';
import { CourseSchema } from '@/schema/course';

const P = (id: string, label: string, term?: string) => ({ id, label, ...(term ? { term } : {}) });
const L = (from: string, to: string, effect: 'raises' | 'lowers') => ({ from, to, effect });

/** Made up: a thermostat lecture across two figures, and a third figure the lecture never connects. */
function course(joins: unknown[]): Course {
  return CourseSchema.parse({
    schema_version: '1.0',
    metadata: { title: 'Heating', course_code: 'T 100' },
    sections: [
      { id: 'a', title: 'Sensing', order: 1, items: [{ id: 'g1', type: 'graphic', title: 'The sensor', diagram: { kind: 'flow', parts: [P('t', 'Room temperature', 'room temperature'), P('s', 'Sensor signal', 'sensor signal')], links: [L('t', 's', 'raises')] } }] },
      { id: 'b', title: 'Heating', order: 2, items: [{ id: 'g2', type: 'graphic', title: 'The furnace', joins, diagram: { kind: 'flow', parts: [P('s', 'Sensor signal', 'sensor signal'), P('f', 'Furnace output', 'furnace output'), P('h', 'Heat delivered', 'heat delivered')], links: [L('s', 'f', 'lowers'), L('f', 'h', 'raises')] } }] },
      { id: 'c', title: 'Draughts', order: 3, items: [{ id: 'g3', type: 'graphic', title: 'A window', diagram: { kind: 'flow', parts: [P('w', 'Open window', 'open window'), P('t', 'Room temperature', 'room temperature')], links: [L('w', 't', 'lowers')] } }] },
    ],
  }) as Course;
}

describe('questions joining figures', () => {
  it('asks a connection the lecture lists, with the steps from both figures', () => {
    const qs = chainQuestions(course([{ from: 'Room temperature', to: 'heat delivered', says: 'A warm room turns the furnace down.' }]));
    expect(qs).toHaveLength(1);
    const q = qs[0].item;
    expect(qs[0].sectionId).toBe('b');
    expect(q.options[q.correct_index]).toBe('↑ Room temperature → ↑ Sensor signal → ↓ Furnace output → ↓ Heat delivered');
    expect(new Set(q.options).size).toBe(4);
    expect(q.chain.figures).toEqual(['The sensor', 'The furnace']);
    expect(q.explanation).toBe('A warm room turns the furnace down.');
  });

  it('never asks a chain the lecture does not list, even when the arrows connect', () => {
    // Open window → room temperature → … → heat is drawn, but nothing joins it.
    expect(chainQuestions(course([]))).toHaveLength(0);
  });

  it('drops a listed connection whose steps are not all drawn', () => {
    expect(chainQuestions(course([{ from: 'heat delivered', to: 'room temperature' }]))).toHaveLength(0);
  });

  it('drops a connection inside one figure: that is the figure’s own question', () => {
    expect(chainQuestions(course([{ from: 'sensor signal', to: 'heat delivered' }]))).toHaveLength(0);
  });

  it('keeps a lecture whose figures have no names or joins as it was', () => {
    const c = course([]);
    for (const s of c.sections) for (const i of s.items) if (i.type === 'graphic') delete (i as { joins?: unknown }).joins;
    expect(chainQuestions(c)).toEqual([]);
  });
});

describe('a connection with a shortcut drawn inside one figure', () => {
  it('follows the steps across figures, not the shortcut', () => {
    const c = CourseSchema.parse({
      schema_version: '1.0',
      metadata: { title: 'Heart', course_code: 'T 1' },
      sections: [
        { id: 'a', title: 'A', items: [{ id: 'g1', type: 'graphic', title: 'Contractility', diagram: { kind: 'flow', parts: [P('s', 'Sympathetic', 'sympathetic'), P('f', 'Force', 'force'), P('v', 'Stroke volume', 'stroke volume')], links: [L('s', 'f', 'raises'), L('f', 'v', 'raises')] } }] },
        { id: 'b', title: 'B', items: [{ id: 'g2', type: 'graphic', title: 'Pressure', joins: [{ from: 'sympathetic', to: 'pressure' }], diagram: { kind: 'flow', parts: [P('s', 'Sympathetic', 'sympathetic'), P('v', 'Stroke volume', 'stroke volume'), P('p', 'Pressure', 'pressure')], links: [L('s', 'v', 'raises'), L('v', 'p', 'raises')] } }] },
      ],
    }) as Course;
    const [q] = chainQuestions(c);
    expect(q.item.chain.steps.map((s) => s.to)).toEqual(['Force', 'Stroke volume', 'Pressure']);
  });
});
