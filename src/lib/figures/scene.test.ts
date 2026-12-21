import { describe, expect, it } from 'vitest';
import { normalizeDiagram } from '@/schema/diagram';
import { askAnswer, askText, flowsOf, normalizeScene, oneWay, route, sceneAsks, stateAt, stillGo, whyNot, type SceneDiagram } from './scene';
import { layoutScene, seats, textWidth, type Box } from './sceneLayout';
import { figureQuestions, isFigureTask } from './questions';
import type { GraphicItem } from '@/schema/course';

// Made-up scenes in plain textbook terms, from three subjects, so the kind is
// never shaped to one lecture (CLAUDE.md: figures are a general framework).

const bird = {
  kind: 'scene',
  grid: [4, 3],
  focus: 'b1',
  places: [
    { id: 'out', label: 'Air outside', at: [0, 2], shape: 'zone', to: 'out of the bird' },
    { id: 'tr', label: 'Trachea', at: [1, 2], shape: 'tube' },
    { id: 'ant', label: 'Anterior air sacs', short: 'anterior air sacs', at: [1, 0], shape: 'sac' },
    { id: 'lung', label: 'Lungs (parabronchi)', short: 'lungs', at: [2, 0], span: [2, 1], shape: 'organ', showDirection: true },
    { id: 'post', label: 'Posterior air sacs', short: 'posterior air sacs', at: [3, 1], span: [1, 2], shape: 'sac' },
  ],
  paths: [
    { from: 'out', to: 'tr' },
    { from: 'tr', to: 'post', label: 'primary bronchus' },
    { from: 'post', to: 'lung' },
    { from: 'lung', to: 'ant' },
    { from: 'ant', to: 'tr' },
  ],
  things: [
    { id: 'z', name: 'the breath before' },
    { id: 'b1', name: 'breath 1', mark: '1' },
    { id: 'b2', name: 'breath 2', mark: '2', look: 'second' },
  ],
  start: { z: 'lung', b1: 'out', b2: 'out' },
  steps: [
    { name: 'First breath in', cue: 'the bird breathes in', moves: [{ thing: 'b1', to: 'post' }, { thing: 'z', to: 'ant' }] },
    { name: 'First breath out', cue: 'the bird breathes out', moves: [{ thing: 'b1', to: 'lung' }, { thing: 'z', to: 'out' }] },
    { name: 'Second breath in', cue: 'the bird breathes in again', moves: [{ thing: 'b2', to: 'post' }, { thing: 'b1', to: 'ant' }] },
    { name: 'Second breath out', cue: 'the bird breathes out again', moves: [{ thing: 'b2', to: 'lung' }, { thing: 'b1', to: 'out' }] },
  ],
};

const blood = {
  kind: 'scene',
  grid: [4, 3],
  focus: 'hco3',
  places: [
    { id: 'tis', label: 'Tissue cells', at: [0, 0], span: [1, 3], notChoice: true },
    { id: 'pl', label: 'Plasma', at: [1, 0], span: [1, 3], shape: 'zone', to: 'out into the plasma' },
    { id: 'rbc', label: 'Red blood cell', at: [2, 0], span: [2, 3], shape: 'cell', notChoice: true },
    { id: 'hb', label: 'Hemoglobin', at: [3, 0], shape: 'site', in: 'rbc', to: 'to hemoglobin' },
    { id: 'ca', label: 'Carbonic anhydrase', at: [2, 1], span: [2, 1], shape: 'site', in: 'rbc' },
    { id: 'ex', label: 'Cl⁻/HCO₃⁻ exchanger', at: [2, 2], shape: 'site', in: 'rbc', notChoice: true },
    { id: 'in', label: 'Inside the cell', at: [3, 2], shape: 'zone', in: 'rbc', to: 'into the red blood cell' },
  ],
  paths: [
    { from: 'tis', to: 'pl', label: 'diffuses' },
    { from: 'pl', to: 'ca' },
    { from: 'ca', to: 'hb' },
    { from: 'ca', to: 'ex' },
    { from: 'ex', to: 'pl' },
    { from: 'ex', to: 'in' },
  ],
  things: [
    { id: 'c1', name: 'CO₂', chip: 'CO₂' },
    { id: 'c2', name: 'CO₂', chip: 'CO₂' },
    { id: 'w', name: 'water', chip: 'H₂O' },
    { id: 'h', name: 'H⁺', chip: 'H⁺', look: 'second' },
    { id: 'hco3', name: 'bicarbonate', chip: 'HCO₃⁻' },
    { id: 'cl', name: 'chloride', chip: 'Cl⁻', look: 'second' },
  ],
  start: { c1: 'tis', c2: 'tis', w: 'ca', cl: 'pl' },
  agents: [{ name: 'Carbonic anhydrase', role: 'speeds' }],
  steps: [
    { name: 'CO₂ enters the red blood cell', moves: [{ thing: 'c1', to: 'hb' }, { thing: 'c2', to: 'ca' }], becomes: [{ thing: 'c1', label: 'Hb·CO₂' }] },
    { name: 'H⁺ and HCO₃⁻ are made', by: 'Carbonic anhydrase', makes: [{ from: ['c2', 'w'], into: ['h', 'hco3'], at: 'ca' }] },
    { name: 'H⁺ binds hemoglobin', moves: [{ thing: 'h', to: 'hb' }] },
    { name: 'The chloride shift', moves: [{ thing: 'cl', to: 'in', via: 'ex' }, { thing: 'hco3', to: 'pl', via: 'ex' }] },
  ],
};

// Computing: a value fetched from disk up to the processor, a cache miss.
const fetch = {
  kind: 'scene',
  grid: [4, 1],
  focus: 'v',
  places: [
    { id: 'disk', label: 'Disk', at: [0, 0], notChoice: true },
    { id: 'ram', label: 'Main memory', short: 'main memory', at: [1, 0] },
    { id: 'cache', label: 'Cache', at: [2, 0] },
    { id: 'reg', label: 'Register', at: [3, 0], shape: 'site' },
  ],
  paths: [
    { from: 'disk', to: 'ram', label: 'page in' },
    { from: 'ram', to: 'cache' },
    { from: 'cache', to: 'reg' },
  ],
  things: [{ id: 'v', name: 'the value', chip: 'x' }],
  start: { v: 'disk' },
  agents: [{ name: 'The memory controller', role: 'needed' }],
  steps: [
    { name: 'A page fault brings the page in', cue: 'the page fault is handled', moves: [{ thing: 'v', to: 'ram' }], by: 'The memory controller' },
    { name: 'The line fills the cache', cue: 'the cache misses and fills', moves: [{ thing: 'v', to: 'cache' }] },
    { name: 'The value is loaded', cue: 'the load instruction runs', moves: [{ thing: 'v', to: 'reg' }] },
  ],
};

const read = (raw: object) => {
  const d = normalizeDiagram(raw);
  if (d?.kind !== 'scene') throw new Error('not a scene');
  return d;
};

describe('reading a scene', () => {
  it('reads a whole scene and keeps what the steps say', () => {
    const s = read(bird);
    expect(s.places).toHaveLength(5);
    expect(s.steps[0].moves).toEqual([{ thing: 'b1', to: 'post' }, { thing: 'z', to: 'ant' }]);
    expect(s.things.find((t) => t.id === 'b1')!.tone).toBe(1);
    expect(s.things.find((t) => t.id === 'b2')!.tone).toBe(2);
  });

  it('refuses places on top of each other, or off the grid', () => {
    expect(normalizeScene({ ...bird, places: [...bird.places, { id: 'x', label: 'X', at: [1, 0] }] })).toBeUndefined();
    expect(normalizeScene({ ...bird, places: [...bird.places.slice(0, 4), { id: 'post', label: 'P', at: [3, 2], span: [1, 2] }] })).toBeUndefined();
  });

  it('lets a place sit inside the one it names, and not on a sibling', () => {
    expect(read(blood).places.find((p) => p.id === 'hb')!.in).toBe('rbc');
    const crowded = { ...blood, places: [...blood.places, { id: 'hb2', label: 'Also hemoglobin', at: [3, 0], shape: 'site', in: 'rbc' }] };
    expect(normalizeScene(crowded)).toBeUndefined();
  });

  it('drops moves to places that are not there, and steps left with nothing', () => {
    const s = read({ ...fetch, steps: [...fetch.steps, { name: 'Nowhere', moves: [{ thing: 'v', to: 'gpu' }] }] });
    expect(s.steps).toHaveLength(3);
  });
});

describe('playing a scene', () => {
  it('follows each thing step by step', () => {
    const s = read(bird);
    expect(stateAt(s, 2).at).toMatchObject({ b1: 'lung', z: 'out', b2: 'out' });
    expect(stateAt(s, 4).at).toMatchObject({ b1: 'out', b2: 'lung' });
  });

  it('routes a move along the paths, through the places between', () => {
    expect(route(read(bird), 'out', 'post')).toEqual(['out', 'tr', 'post']);
    expect(route(read(bird), 'ant', 'out')).toEqual(['ant', 'tr', 'out']);
  });

  it('takes a move by way of the place it names, not the shortest way', () => {
    const s = read(blood);
    // Straight across from carbonic anhydrase to the plasma is shorter; the swap goes through the exchanger.
    expect(flowsOf(s, 3).filter((f) => f.thing === 'hco3').map((f) => f.to)).toEqual(['ex', 'pl']);
    expect(flowsOf(s, 3).filter((f) => f.thing === 'cl').map((f) => f.to)).toEqual(['ex', 'in']);
  });

  it('marks one way through the lungs only because every step crosses them the same way', () => {
    expect(oneWay(read(bird)).get('lung')).toEqual({ from: 'post', to: 'ant' });
    // Asked for, but a step sends air back the other way: no arrow, never a guess.
    const back = { ...bird, steps: [...bird.steps, { name: 'Back', moves: [{ thing: 'b2', to: 'post' }] }] };
    expect(oneWay(read(back)).has('lung')).toBe(false);
  });

  it('a step blocked upstream holds back only what has no other source', () => {
    // A made-up bakery: the sifter makes a little fine flour at the counter;
    // the mill grinds the grain, with or without fine flour, into flour; the
    // oven bakes it. The cart carries along whatever is on the counter, and a
    // flour and a token go through the till together.
    const bakery = read({
      kind: 'scene',
      grid: [4, 1],
      places: [
        { id: 'counter', label: 'Counter', at: [0, 0] },
        { id: 'mill', label: 'Mill', at: [1, 0] },
        { id: 'till', label: 'Till', at: [2, 0], shape: 'site' },
        { id: 'shop', label: 'Shop', at: [3, 0] },
      ],
      paths: [{ from: 'counter', to: 'mill' }, { from: 'mill', to: 'till' }, { from: 'till', to: 'shop' }],
      things: [
        { id: 'grain', name: 'grain', chip: 'grain' },
        { id: 'fine', name: 'fine flour', chip: 'fine' },
        { id: 'flour', name: 'flour', chip: 'flour' },
        { id: 'token', name: 'the token', chip: 'token' },
      ],
      start: { grain: 'counter', token: 'mill' },
      agents: [{ name: 'The sifter', role: 'speeds' }, { name: 'The miller', role: 'speeds' }],
      steps: [
        { name: 'Sifting', by: 'The sifter', makes: [{ from: [], into: ['fine'], at: 'counter' }] },
        { name: 'The cart', moves: [{ thing: 'grain', to: 'mill' }, { thing: 'fine', to: 'mill' }] },
        { name: 'Milling', by: 'The miller', makes: [{ from: ['grain', 'fine'], into: ['flour'], at: 'mill' }] },
        { name: 'Sold', moves: [{ thing: 'flour', to: 'shop', via: 'till' }, { thing: 'token', to: 'shop', via: 'till' }] },
      ],
    });
    // The mill still has grain without the sifter: only sifting slows.
    expect([...stillGo(bakery, 'The sifter')]).toEqual([1, 2, 3]);
    // Without the miller there is no flour, and the token never goes through the till alone.
    expect([...stillGo(bakery, 'The miller')]).toEqual([0, 1]);
  });

  it('runs blocked: what needs the agent, and what needs what it makes, does not happen', () => {
    expect([...stillGo(read(blood), 'Carbonic anhydrase')]).toEqual([0]);
    expect([...stillGo(read(fetch), 'The memory controller')]).toEqual([]);
  });
});

describe('asking on a scene', () => {
  it('asks where next by the cue, past the first step, and the move made with it', () => {
    const s = read(bird);
    const asks = sceneAsks(s);
    expect(asks.map((a) => a.mode)).toEqual(['next', 'with']);
    const [next, withIt] = asks as Extract<(typeof asks)[number], { mode: 'next' | 'with' }>[];
    expect(askText(s, next)).toBe('Breath 1 is in the posterior air sacs. Then the bird breathes out. Where does it go?');
    expect(askAnswer(s, next)).toBe('lung');
    expect(askText(s, withIt)).toBe('Breath 2 goes to the posterior air sacs. At the same time, where does breath 1 go?');
    expect(askAnswer(s, withIt)).toBe('ant');
  });

  it('says why a wrong place is wrong from the steps', () => {
    const s = read(bird);
    const withIt = sceneAsks(s)[1] as Extract<ReturnType<typeof sceneAsks>[number], { mode: 'with' }>;
    expect(whyNot(s, withIt, 'post')).toBe('That is where breath 2 goes on this step.');
    expect(whyNot(s, withIt, 'out')).toBe('Breath 1 goes out of the bird later, at step 4 (second breath out).');
    // The tempting place: the old air leaves through it on this very step.
    expect(whyNot(s, { mode: 'next', step: 1, thing: 'b1' }, 'tr')).toBe('The breath before passes through there on this step, on its way out of the bird.');
  });

  it('never asks with a cue that names the answer', () => {
    const s = read({ ...fetch, steps: fetch.steps.map((st, i) => (i === 1 ? { ...st, cue: 'the cache fills' } : st)) });
    const next = sceneAsks(s).find((a) => a.mode === 'next');
    expect(next && 'step' in next ? next.step : -1).toBe(2);
  });

  it('asks the block question in the agent’s own terms', () => {
    expect(askText(read(blood), { mode: 'block', agent: 'Carbonic anhydrase' })).toBe('Block carbonic anhydrase. Tap each step that still goes at its normal pace.');
    expect(askText(read(fetch), { mode: 'block', agent: 'The memory controller' })).toBe('Block the memory controller. Tap each step that still happens.');
  });

  it('becomes figure tasks in every mode, at most three', () => {
    const g = { id: 'g1', type: 'graphic', title: 'Bicarbonate', diagram: blood } as unknown as GraphicItem;
    const qs = figureQuestions(g);
    expect(qs.map((q) => q.figure.ask.kind)).toEqual(['scene', 'scene']);
    expect(qs.every(isFigureTask)).toBe(true);
    expect(qs[0].question).toBe('Chloride goes into the red blood cell. At the same time, where does bicarbonate go?');
  });
});

describe('drawing a scene', () => {
  const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const [name, raw] of Object.entries({ bird, blood, fetch })) {
    it(`${name}: no name lands on another or leaves the drawing`, () => {
      const s: SceneDiagram = read(raw);
      const L = layoutScene(s);
      const rects = s.places.map((p) => {
        const l = L.label[p.id];
        const w = Math.max(...l.lines.map((line) => textWidth(line, l.small ? 11.5 : 12.5)));
        return { id: p.id, r: { x: l.x - w / 2, y: l.y - 11, w, h: l.lines.length * 14 } };
      });
      for (const a of rects) {
        expect(a.r.x).toBeGreaterThanOrEqual(0);
        expect(a.r.x + a.r.w).toBeLessThanOrEqual(L.W);
        for (const b of rects) if (a !== b) expect(overlap(a.r, b.r), `${a.id} on ${b.id}`).toBe(false);
        // A name sits on no other place, except the one it is inside.
        for (const p of s.places) if (p.id !== a.id && p.in !== a.id && s.places.find((q) => q.id === a.id)!.in !== p.id && p.shape !== 'zone') expect(overlap(a.r, L.box[p.id]), `${a.id} on ${p.id}`).toBe(false);
      }
    });

    it(`${name}: a path's name crosses no channel and no place's outline`, () => {
      const s: SceneDiagram = read(raw);
      const L = layoutScene(s);
      const inside = (o: Box, r: Box) => r.x >= o.x && r.y >= o.y && r.x + r.w <= o.x + o.w && r.y + r.h <= o.y + o.h;
      for (const p of L.path) {
        if (!p.label) continue;
        const w = textWidth(p.label.text, 11.5);
        const r = { x: p.label.x - w / 2, y: p.label.y - 10, w, h: 13 };
        for (const q of s.places) if (overlap(r, L.box[q.id])) expect(inside(L.box[q.id], r), `${p.label.text} on the edge of ${q.id}`).toBe(true);
        for (const c of L.path) {
          const len = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
          for (let d = 0; d <= len; d += 2) {
            const x = c.a.x + ((c.b.x - c.a.x) * d) / len;
            const y = c.a.y + ((c.b.y - c.a.y) * d) / len;
            expect(x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 3, `${p.label.text} on the ${c.from}–${c.to} channel`).toBe(false);
          }
        }
      }
    });
  }
});

describe('a path name and the things in a place', () => {
  // A path's name was set just inside a place, on the row where its things
  // sit: "capillary wall" under three CO₂ chips (figure step run, 12-18).
  const depot = {
    kind: 'scene',
    grid: [3, 4],
    places: [
      { id: 'store', label: 'Store', at: [0, 0], span: [3, 1], shape: 'box' },
      { id: 'yard', label: 'Yard', at: [0, 1], span: [1, 2], shape: 'zone' },
      { id: 'shop', label: 'Shop', at: [1, 1], span: [2, 2], shape: 'cell' },
      { id: 'road', label: 'Road', at: [0, 3], span: [3, 1], shape: 'zone' },
    ],
    paths: [{ from: 'store', to: 'yard', label: 'loading bay' }, { from: 'yard', to: 'shop' }, { from: 'yard', to: 'road', label: 'gate' }],
    things: [{ id: 'a', name: 'crate a', chip: 'Crate' }, { id: 'b', name: 'crate b', chip: 'Crate' }, { id: 'c', name: 'crate c', chip: 'Crate' }, { id: 'v', name: 'van', chip: 'Van' }],
    start: { a: 'store', b: 'store', c: 'store', v: 'yard' },
    steps: [{ name: 'Load', moves: [{ thing: 'a', to: 'yard' }] }, { name: 'Drive', moves: [{ thing: 'a', to: 'road' }] }],
  };
  it('leaves a place inside another through the one it is in, with no path of its own', () => {
    const s: SceneDiagram = normalizeScene({ ...depot, places: [...depot.places, { id: 'till', label: 'Till', at: [2, 2], shape: 'site', in: 'shop' }] })!;
    expect(route(s, 'till', 'yard')).toEqual(['till', 'shop', 'yard']);
    expect(route(s, 'store', 'till')).toEqual(['store', 'yard', 'shop', 'till']);
  });

  it('seats a place’s things clear of a place drawn inside it', () => {
    const shop = { x: 100, y: 100, w: 200, h: 120 };
    const till = { x: 220, y: 170, w: 80, h: 50 };
    const pts = seats(shop, [40, 40, 40], [till]);
    for (const p of pts) expect(p.x + 20 <= till.x - 4 || p.x - 20 >= till.x + till.w, `a seat at ${p.x} on the till`).toBe(true);
    expect(seats(shop, [40], [])[0].x).toBe(200);
  });

  it('keeps a path’s name off the row where a place’s things sit', () => {
    const s: SceneDiagram = normalizeScene(depot)!;
    const L = layoutScene(s);
    for (const p of L.path) {
      if (!p.label) continue;
      const w = textWidth(p.label.text, 11.5);
      const r = { x: p.label.x - w / 2, y: p.label.y - 10, w, h: 13 };
      for (const q of s.places) {
        const b = L.box[q.id];
        const row = { x: b.x, y: b.y + b.h - 26, w: b.w, h: 22 };
        const hit = r.x < row.x + row.w && row.x < r.x + r.w && r.y < row.y + row.h && row.y < r.y + r.h;
        expect(hit, `${p.label.text} on the things row of ${q.id}`).toBe(false);
      }
    }
  });
});

describe('a place sized for what it holds', () => {
  // Things climbed onto a place's name when it held more than one row of
  // them (300 mOsm over "Proximal tubule", the countercurrent multiplier,
  // 12-20). A made-up warehouse: a narrow dock that fills up, a lying
  // conveyor too short for its name and its crates, and two rooms one above
  // the other joined by a named stair.
  const warehouse = {
    kind: 'scene',
    grid: [4, 3],
    places: [
      { id: 'dock', label: 'Loading dock (north side)', at: [0, 0], shape: 'box' },
      { id: 'belt', label: 'Conveyor belt', at: [1, 0], shape: 'tube' },
      { id: 'up', label: 'Upper store', at: [2, 0], span: [2, 1], shape: 'cell' },
      { id: 'down', label: 'Lower store', at: [2, 1], span: [2, 1], shape: 'cell' },
      { id: 'yard', label: 'Yard', at: [0, 2], span: [4, 1], shape: 'zone' },
    ],
    paths: [
      { from: 'dock', to: 'belt' },
      { from: 'belt', to: 'up' },
      { from: 'up', to: 'down', label: 'the back staircase' },
      { from: 'down', to: 'yard' },
    ],
    things: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: `crate ${id}`, chip: `Crate ${id.toUpperCase()}` })),
    start: { a: 'dock', b: 'dock', c: 'dock', d: 'dock', e: 'dock' },
    steps: [
      { name: 'Onto the belt', moves: ['a', 'b', 'c'].map((t) => ({ thing: t, to: 'belt' })) },
      { name: 'Up', moves: ['a', 'b', 'c'].map((t) => ({ thing: t, to: 'up' })) },
      { name: 'Down', moves: ['a', 'b', 'c', 'd', 'e'].map((t) => ({ thing: t, to: 'down' })) },
    ],
  };
  const s: SceneDiagram = normalizeScene(warehouse)!;
  const L = layoutScene(s);
  const nameRect = (id: string): Box => {
    const l = L.label[id];
    const w = Math.max(...l.lines.map((line) => textWidth(line, 12.5)));
    return { x: l.x - w / 2, y: l.y - 11, w, h: (l.lines.length - 1) * 14 + 14 };
  };
  const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it('keeps every thing off its place’s name, at every step', () => {
    for (let k = 0; k <= s.steps.length; k++) {
      const st = stateAt(s, k);
      for (const p of s.places) {
        const here = s.things.filter((t) => st.at[t.id] === p.id);
        if (!here.length) continue;
        const sl = L.slot[p.id];
        const pts = seats(L.seat[p.id] ?? L.box[p.id], sl.widths);
        for (const t of here) {
          const j = sl.ids.indexOf(t.id);
          const w = sl.widths[j];
          expect(hit({ x: pts[j].x - w / 2, y: pts[j].y - 9, w, h: 18 }, nameRect(p.id)), `step ${k}: ${t.id} on "${p.label}"`).toBe(false);
        }
      }
    }
  });

  it('opens a gutter for a named path between two rows, and its name touches neither place', () => {
    const stair = L.path.find((p) => p.label)!.label!;
    const lines = stair.lines ?? [stair.text];
    const w = Math.max(...lines.map((l) => textWidth(l, 11.5)));
    const r = { x: stair.x - w / 2, y: stair.y - 10, w, h: lines.length * 13 };
    for (const id of ['up', 'down']) {
      const b = L.box[id];
      const inside = r.x >= b.x && r.y >= b.y && r.x + r.w <= b.x + b.w && r.y + r.h <= b.y + b.h;
      expect(!hit(r, b) || inside, `"${stair.text}" on the edge of ${id}`).toBe(true);
    }
  });

  it('keeps a thing in its slot while others leave, so nothing slides into the gap', () => {
    // Crates a, b, c leave the dock; d and e stay where they were.
    // Slots are set by who ever rests in a place, not who is there now.
    expect(L.slot.dock.ids).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(L.slot.belt.ids).toEqual(['a', 'b', 'c']);
    expect(L.slot.down.ids).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('grows only the rows that need it', () => {
    // A cell is 82 high, its box 5 in from each side: the yard holds nothing
    // and keeps that; the dock holds five crates and grows.
    expect(L.box.yard.h).toBe(82 - 10);
    expect(L.box.dock.h).toBeGreaterThan(82 - 10);
  });

  it('a lying tube with room for its name beside its things grows its row when they stack', () => {
    const pipe = normalizeScene({
      kind: 'scene',
      grid: [3, 2],
      places: [
        { id: 'tank', label: 'Tank', at: [0, 0], span: [3, 1], shape: 'zone' },
        { id: 'pipe', label: 'Pipe', at: [0, 1], span: [3, 1], shape: 'tube' },
      ],
      paths: [{ from: 'tank', to: 'pipe' }],
      things: Array.from({ length: 9 }, (_, i) => ({ id: `t${i}`, name: `drum ${i}`, chip: `Drum ${i + 1}` })),
      start: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`t${i}`, 'pipe'])),
      steps: [{ name: 'Up', moves: [{ thing: 't0', to: 'tank' }] }],
    })!;
    const P = layoutScene(pipe);
    const pts = seats(P.seat.pipe ?? P.box.pipe, P.slot.pipe.widths);
    expect(new Set(pts.map((q) => q.y)).size).toBeGreaterThan(1);
    // Every drum stays below the tank above it.
    const tankFoot = P.box.tank.y + P.box.tank.h;
    for (const q of pts) expect(q.y - 9).toBeGreaterThanOrEqual(tankFoot);
  });
});

describe('a helper named mid-sentence', () => {
  it('keeps an acronym or symbol as written and says "are" for more than one', async () => {
    const { lowerFirst, isAre } = await import('./scene');
    expect(lowerFirst('SGLT-1')).toBe('SGLT-1');
    expect(lowerFirst('Na⁺/K⁺ ATPase')).toBe('Na⁺/K⁺ ATPase');
    expect(lowerFirst('Carbonic anhydrase')).toBe('carbonic anhydrase');
    expect(isAre('aquaporins')).toBe('are');
    expect(isAre('disaccharidases')).toBe('are');
    expect(isAre('carbonic anhydrase')).toBe('is');
    expect(isAre('the Na⁺/K⁺ ATPase')).toBe('is');
    expect(isAre('GLUT-2')).toBe('is');
  });
});
