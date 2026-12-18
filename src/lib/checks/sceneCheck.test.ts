import { describe, expect, it } from 'vitest';
import { sceneFaults } from './sceneCheck';

// A made-up post office: a letter sorted and sent on, the sorter needed.
const post = () => ({
  kind: 'scene',
  grid: [3, 1],
  places: [
    { id: 'box', label: 'Post box', at: [0, 0] },
    { id: 'sort', label: 'Sorting office', at: [1, 0] },
    { id: 'home', label: 'Home', at: [2, 0] },
  ],
  paths: [
    { from: 'box', to: 'sort' },
    { from: 'sort', to: 'home' },
  ],
  things: [{ id: 'l', name: 'the letter', chip: 'letter' }],
  start: { l: 'box' },
  agents: [{ name: 'the sorter', role: 'needed' }],
  steps: [
    { name: 'Collected', moves: [{ thing: 'l', to: 'sort' }] },
    { name: 'Delivered', moves: [{ thing: 'l', to: 'home' }], by: 'the sorter' },
  ],
  blocked: 'Without the sorter, nothing is delivered.',
});

describe('checking a moving figure', () => {
  it('finds nothing in one the app shows whole', () => {
    expect(sceneFaults(post())).toEqual([]);
    expect(sceneFaults({ kind: 'flow', parts: [] })).toEqual([]);
  });

  it('names a move to a place that is not there, and a helper it never lists', () => {
    const s = post();
    s.steps[1] = { name: 'Delivered', moves: [{ thing: 'l', to: 'house' }], by: 'the postman' };
    const found = sceneFaults(s);
    expect(found).toContain('"Delivered" moves l to "house", which is not one of the places');
    expect(found).toContain('"Delivered" is done by "the postman", which is not one of the agents, so blocking cannot reach it');
    expect(found).toContain('agent "the sorter" does no step, so it cannot be blocked');
  });

  it('names a move with no path, and a thing never shown', () => {
    const s = post();
    s.paths = [{ from: 'box', to: 'sort' }];
    (s.things as unknown[]).push({ id: 'parcel', name: 'a parcel' });
    const found = sceneFaults(s);
    expect(found).toContain('"Delivered" moves l from sort to home with no path between them');
    expect(found).toContain('thing "parcel" has no start and no step makes it, so it is never shown');
  });

  it('says why a scene cannot be drawn at all', () => {
    const s = post();
    s.places[2] = { id: 'home', label: 'Home', at: [3, 0] };
    expect(sceneFaults(s)).toEqual(['place "home" sits off the 3 by 1 grid']);
    const t = post();
    t.places[2] = { id: 'home', label: 'Home', at: [1, 0] };
    expect(sceneFaults(t)).toEqual(['places "sort" and "home" share a cell without one being inside the other']);
  });
});
