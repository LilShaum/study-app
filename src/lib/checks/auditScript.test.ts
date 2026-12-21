import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

/**
 * Regression tests for scripts/audit-course.mjs.
 *
 * The auditor is the tool that decides whether a generated course is honest,
 * so a bug in it is worse than no tool: two false-positive classes have
 * already been found by hand (a `\b` that matched `stroke-width`, and a
 * contiguous-quote rule that rejected faithfully quoted tables). Both are
 * pinned below.
 *
 * It runs as a subprocess because that is how it is actually used — this
 * exercises the real argv parsing and exit codes, not an importable subset.
 */
const ROOT = path.resolve(__dirname, '../../..');
const SCRIPT = path.join(ROOT, 'scripts/audit-course.mjs');
const FIXTURES = path.join(ROOT, 'scripts/__fixtures__');
const CLEAN = path.join(FIXTURES, 'clean.study.json');
const SOURCE = path.join(FIXTURES, 'source.txt');

interface Result {
  code: number;
  out: string;
}

function audit(...args: string[]): Result {
  try {
    return { code: 0, out: execFileSync('node', [SCRIPT, ...args], { encoding: 'utf8' }) };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, out: (err.stdout ?? '') + (err.stderr ?? '') };
  }
}

/** Writes a mutated copy of the clean fixture to a temp file. */
let tmpDir: string;
beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-test-'));
});
afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

/** The parts of a course file the tests below change. */
type ItemJson = Record<string, unknown> & { id?: string; type?: string; options?: string[]; distractor_rationale?: string[]; correct_index?: number };
type CourseJson = { metadata: { total_items: number; item_counts?: Record<string, number>; inventory: { terms: string[] } }; sections: { items: ItemJson[] }[] };

function mutated(name: string, mutate: (course: CourseJson) => void): string {
  const course = JSON.parse(fs.readFileSync(CLEAN, 'utf8'));
  mutate(course);
  const file = path.join(tmpDir, `${name}.study.json`);
  fs.writeFileSync(file, JSON.stringify(course));
  return file;
}

describe('audit-course.mjs — a good course passes', () => {
  const clean = audit(CLEAN, SOURCE);

  it('exits 0 with no hard failures', () => {
    expect(clean.out).toContain('No hard failures');
    expect(clean.code).toBe(0);
  });

  it('confirms every excerpt traces to the source', () => {
    expect(clean.out).toMatch(/✓ every source_excerpt traces to the source/);
  });

  it('accepts a faithfully reconstructed table row as a warning, not a failure', () => {
    // q2 quotes a table: "Active transport | Requires ATP: Yes | ...". The PDF
    // text layer separates cell from header, so it has no contiguous run.
    expect(clean.out).toMatch(/not a contiguous quote but every word appears/);
    expect(clean.out).toContain('q2');
    expect(clean.code).toBe(0);
  });

  it('uses the declared inventory when no --terms file is given', () => {
    expect(clean.out).toMatch(/every expected term has a definition \(the course's own declared inventory\) — 3\/3/);
  });
});

describe('audit-course.mjs — real defects are caught', () => {
  it('catches a fabricated excerpt', () => {
    const file = mutated('fabricated', (c) => {
      c.sections[0].items[0].source_excerpt =
        'Osmosis is driven by a sodium-potassium pump consuming four ATP per cycle.';
    });
    const r = audit(file, SOURCE);
    expect(r.out).toMatch(/NOT FOUND/);
    expect(r.out).toContain('d1');
    expect(r.code).toBe(1);
  });

  it('accepts a five-option question, which the prompt allows, and still catches three', () => {
    const mcqOf = (c: CourseJson) => c.sections.flatMap((s) => s.items).find((i) => i.type === 'mcq')!;
    const five = mutated('five', (c) => {
      const m = mcqOf(c);
      m.options = [...m.options!, 'None of the other options'];
      m.distractor_rationale = [...m.distractor_rationale!, 'One listed option is fully right.'];
    });
    expect(audit(five, SOURCE).out).toMatch(/✓ every MCQ has 4 or 5 options/);
    const three = mutated('three', (c) => {
      const m = mcqOf(c);
      m.options = m.options!.slice(0, 3);
      m.distractor_rationale = m.distractor_rationale!.slice(0, 3);
      m.correct_index = Math.min(m.correct_index!, 2);
    });
    const r = audit(three, SOURCE);
    expect(r.out).toMatch(/✗ every MCQ has 4 or 5 options/);
    expect(r.code).toBe(1);
  });

  it('catches a duplicated item id', () => {
    const file = mutated('dupid', (c) => {
      c.sections[0].items[1].id = 'd1';
    });
    const r = audit(file, SOURCE);
    expect(r.out).toMatch(/repeated: d1/);
    expect(r.code).toBe(1);
  });

  it('catches a misaligned distractor_rationale', () => {
    const file = mutated('rationale', (c) => {
      c.sections[0].items[3].distractor_rationale = ['', 'only one'];
    });
    const r = audit(file, SOURCE);
    expect(r.out).toMatch(/distractor_rationale is index-aligned/);
    expect(r.code).toBe(1);
  });

  it('catches an inflated total_items', () => {
    const file = mutated('total', (c) => {
      c.metadata.total_items = 999;
    });
    const r = audit(file, SOURCE);
    expect(r.out).toMatch(/metadata\.total_items \(999\)/);
    expect(r.code).toBe(1);
  });

  it('catches a term the course declared but never defined', () => {
    const file = mutated('inventory', (c) => {
      c.metadata.inventory.terms.push('facilitated diffusion');
    });
    const r = audit(file, SOURCE);
    expect(r.out).toMatch(/uncovered: facilitated diffusion/);
    expect(r.code).toBe(1);
  });

  it('catches an SVG carrying script', () => {
    const file = mutated('svg', (c) => {
      c.sections[0].items.push({
        id: 'g1',
        type: 'graphic',
        title: 'Bad',
        alt_text: 'x',
        svg: '<svg viewBox="0 0 10 10" onload="alert(1)"><script>fetch("//evil")</script></svg>',
        source_excerpt: 'Osmosis is the net movement of water across a semipermeable membrane',
      });
    });
    const r = audit(file, SOURCE);
    expect(r.out).toMatch(/no script, event handlers or external refs/);
    expect(r.code).toBe(1);
  });
});

describe('audit-course.mjs — the false positives it used to produce', () => {
  it('does not mistake stroke-width for a fixed canvas size', () => {
    const file = mutated('strokewidth', (c) => {
      c.sections[0].items.push({
        id: 'g_ok',
        type: 'graphic',
        title: 'Fine',
        alt_text: 'a line',
        // No width/height on <svg>; stroke-width is a line weight, not a size.
        svg: '<svg viewBox="0 0 100 20"><line x1="0" y1="10" x2="100" y2="10" stroke="currentColor" stroke-width="2"/></svg>',
        source_excerpt: 'Osmosis is the net movement of water across a semipermeable membrane',
      });
    });
    const r = audit(file, SOURCE);
    expect(r.out).toMatch(/✓ g_ok: svg has no fixed pixel size/);
  });

  it('still flags a genuinely fixed-size SVG', () => {
    const file = mutated('fixedsize', (c) => {
      c.sections[0].items.push({
        id: 'g_fixed',
        type: 'graphic',
        title: 'Fixed',
        alt_text: 'a line',
        svg: '<svg viewBox="0 0 100 20" width="300" height="60"><line x1="0" y1="10" x2="100" y2="10" stroke="currentColor"/></svg>',
        source_excerpt: 'Osmosis is the net movement of water across a semipermeable membrane',
      });
    });
    const r = audit(file, SOURCE);
    expect(r.out).toMatch(/! g_fixed: svg has no fixed pixel size/);
  });

  it('runs without a source file, warning instead of crashing', () => {
    const r = audit(CLEAN);
    expect(r.out).toMatch(/no source file given/);
    expect(r.code).toBe(0);
  });
});

describe('audit-course.mjs — the hard-question rules', () => {
  /** A question that keeps every rule; `over` breaks one. Made up. */
  const question = (id: string, over: ItemJson = {}): ItemJson => ({
    id,
    type: 'mcq',
    question: `Case ${id}: a wilting shoot is moved into humid air. What follows?`,
    options: ['Its stomata reopen and uptake slows', 'Its stomata close and uptake doubles', 'Its roots begin exporting sugar upward', 'Its phloem reverses and drains the leaves'],
    correct_index: 0,
    explanation: 'Humid air weakens the pull.',
    distractor_rationale: ['', 'Closing slows uptake.', 'Roots receive sugar.', 'Phloem does not drain leaves.'],
    difficulty: 'medium',
    source_page: 'Part 1, slide 3',
    source_excerpt: 'Humid air weakens the pull on the water column in a shoot',
    ...over,
  });
  const joined: ItemJson = {
    difficulty: 'hard',
    source_page: 'Part 1, slide 3; Part 2, slide 3',
    source_excerpt: 'Humid air weakens the pull on the water column … Stomata reopen when a wilting shoot recovers',
  };
  /** Sixteen questions, four of them hard, then whatever the test changes. */
  const lecture = (name: string, change: (qs: ItemJson[]) => void = () => {}) =>
    mutated(name, (c) => {
      const qs = Array.from({ length: 16 }, (_, n) => question(`h${n}`, n < 4 ? joined : {}));
      change(qs);
      c.sections[0].items.push(...qs);
      c.metadata.total_items += qs.length;
      delete c.metadata.item_counts;
    });

  it('passes a lecture that keeps them', () => {
    const r = audit(lecture('hard-ok'));
    expect(r.out).toMatch(/✓ every hard MCQ quotes two passages \(4 hard\)/);
    expect(r.out).toMatch(/✓ every hard MCQ uses both its passages/);
    expect(r.code).toBe(0);
  });

  it('fails a hard question resting on one passage, with no plan in the file', () => {
    const r = audit(lecture('one-place', (q) => Object.assign(q[2], { source_page: 'Part 2, slide 9', source_excerpt: 'Stomata reopen when a shoot recovers' })));
    expect(r.out).toMatch(/✗ every hard MCQ quotes two passages.*1 rest on one.*: h2$/m);
    expect(r.code).toBe(1);
  });

  it('accepts two passages quoted from one slide', () => {
    const r = audit(lecture('one-slide', (q) => Object.assign(q[2], { source_page: 'slide 9' })));
    expect(r.out).toMatch(/✓ every hard MCQ quotes two passages/);
    const beside = audit(lecture('beside', (q) => Object.assign(q[2], { source_page: 'slide 9', source_excerpt: 'Figure: … Stomata … (Part 2, slide 2) Humid air weakens the pull' })));
    expect(beside.out).toMatch(/✓ every hard MCQ quotes two passages/);
  });

  it('lists, without failing, a second passage the question never uses', () => {
    const r = audit(lecture('stapled', (q) => Object.assign(q[1], { source_excerpt: 'Humid air weakens the pull on the water column of a wilting shoot whose stomata reopen … Lignin is a rigid polymer of phenols' })));
    expect(r.out).toMatch(/! every hard MCQ uses both its passages.*h1$/m);
    expect(r.code).toBe(0);
  });

  it('fails a lecture with too few hard questions', () => {
    const r = audit(lecture('few-hard', (q) => [1, 2, 3].forEach((n) => (q[n].difficulty = 'medium'))));
    expect(r.out).toMatch(/✗ at least one MCQ in four is hard/);
    expect(r.code).toBe(1);
  });

  it('counts the longest-option tell among the hard questions alone', () => {
    const r = audit(
      lecture('hard-longest', (q) => {
        for (let n = 0; n < 8; n++) Object.assign(q[n], joined);
        for (let n = 0; n < 3; n++) q[n].options = ['Its stomata reopen and uptake slows because the pull has weakened', ...q[n].options!.slice(1)];
      }),
    );
    expect(r.out).toMatch(/✗ right answer is the longest option in 3\/8 hard MCQs.*h0, h1, h2/);
    expect(r.code).toBe(1);
  });

  it('fails two slide numbers with one quote, and two scraps from one slide', () => {
    const r = audit(
      lecture('one-quote', (q) => {
        Object.assign(q[0], { source_page: 'Part 1, slides 3–4', source_excerpt: 'Humid air weakens the pull' });
        Object.assign(q[1], { source_page: 'slide 3', source_excerpt: 'Humid air … weak pull' });
      }),
    );
    expect(r.out).toMatch(/✗ every hard MCQ quotes two passages.*: h0, h1$/m);
  });

  it('counts the longest-option tell in a small lecture too', () => {
    const long = (q: ItemJson[], n: number) => q.slice(0, n).forEach((x) => (x.options = ['Its stomata reopen and uptake slows because the pull has weakened', ...x.options!.slice(1)]));
    expect(audit(lecture('small-3', (q) => long(q, 3))).out).toMatch(/✗ right answer is the longest option in 3\/4 hard/);
    expect(audit(lecture('small-2', (q) => long(q, 2))).out).toMatch(/✓ right answer is the longest option in 2\/4 hard/);
  });

  it('lists a question only its right option words like the slide, without failing', () => {
    const quote = 'Lignin stiffens vessel walls against collapse … Tension pulls narrow vessels inward';
    const options = ['Lignin stiffens vessel walls against collapse', 'It would burst outward at once', 'It would fill up with sugar', 'It would change into bark'];
    const r = audit(lecture('echo', (q) => Object.assign(q[0], { source_excerpt: quote, options, question: 'A vessel under strain keeps its shape. Why?' })));
    expect(r.out).toMatch(/! no MCQ whose right option alone repeats the slides' wording.*h0$/m);
  });

  it('fails an empty or diagnosing note and a stem about the lecture', () => {
    const r = audit(
      lecture('notes', (q) => {
        q[5].distractor_rationale = ['', '', 'Roots receive sugar.', 'Phloem does not drain leaves.'];
        q[6].distractor_rationale = ['', 'Picked by a student who mixes up the two.', 'Roots receive sugar.', 'No.'];
        q[7].question = 'What does the lecture predict for a wilting shoot?';
      }),
    );
    expect(r.out).toMatch(/✗ every wrong option says why it is wrong — empty in: h5$/m);
    expect(r.out).toMatch(/✗ wrong-option notes teach.* — h6$/m);
    expect(r.out).toMatch(/✗ no stem asks about the lecture.* — h7$/m);
  });

  it('holds the lecture to the forms of the student’s example questions', () => {
    const examples = path.join(tmpDir, 'examples.txt');
    const lines = Array.from({ length: 6 }, (_, n) => `${n + 1}. ${n < 3 ? 'Water leaves through the ____.' : 'Which of these does this?'}\nStomata\nXylem\nPhloem\nRoots`);
    // A written question's marked answer key is not a multiple-choice question.
    lines.push('1. Describe one study of wilting.\nWhat was varied (1)\nWhat was found (.5)\nWhat it shows (1)');
    fs.writeFileSync(examples, lines.join('\n\n'));
    const none = audit(lecture('no-blanks'), '--examples', examples);
    expect(none.out).toMatch(/✗ a blank to fill: 0\/\d+ \(0%\) against 3\/6 \(50%\)/);
    expect(none.out).not.toMatch(/five options:/);
    expect(none.code).toBe(1);
    const some = audit(lecture('blanks', (q) => [4, 5, 6, 7, 8].forEach((n) => (q[n].question = `${n}: water leaves through the ____.`))), '--examples', examples);
    expect(some.out).toMatch(/✓ a blank to fill: 5\//);
  });

  it('reads lettered options that wrap, answer lines and other numbering, and tells a negative question from an aside', () => {
    const examples = path.join(tmpDir, 'lettered.txt');
    const block = (n: number) => `Q${n}. Which of these is not part of a leaf?\r\na) Stomata\r\nb) Xylem that runs\r\nthrough the vein\r\nc) Bark\r\nd) Mesophyll\r\nAnswer: C\r\n`;
    fs.writeFileSync(examples, [1, 2, 3, 4, 5].map(block).join('\r\n'));
    const aside = lecture('aside', (q) => q.forEach((x, n) => (x.question = `Which is it when shoot ${n}, which does not wilt, grows?`)));
    const r = audit(aside, '--examples', examples);
    expect(r.out).toMatch(/✗ NOT or EXCEPT: 0\/\d+ \(0%\) against 5\/5/);
    expect(r.out).not.toMatch(/five options:/);
    const asked = lecture('asked', (q) => q.forEach((x, n) => (x.question = `${n}: which of these does NOT follow?`)));
    expect(audit(asked, '--examples', examples).out).toMatch(/✓ NOT or EXCEPT: 16\//);
    // A small "not" is the hidden one he banned: listed, and never counted toward the form.
    const small = audit(lecture('small', (q) => q.forEach((x, n) => (x.question = `${n}: which of these does not follow?`))), '--examples', examples);
    expect(small.out).toMatch(/✗ NOT or EXCEPT: 0\//);
    expect(small.out).toMatch(/! a negative question says NOT or EXCEPT in capitals.*h0, h1/);
  });

  it('reads options that are numbers, a stem on two lines, and "Correct: B", without inventing a fifth option', () => {
    const examples = path.join(tmpDir, 'unlettered.txt');
    const block = (n: number) => `${n}. What is the constant when the\nenzyme is saturated?\n0.5 mM\n1.5 mM\n2.5 mM\n3.5 mM\n${n % 2 ? 'Correct: B' : 'Ans: B'}`;
    fs.writeFileSync(examples, [1, 2, 3, 4, 5, 6].map(block).join('\n\n'));
    const r = audit(lecture('numbers'), '--examples', examples);
    expect(r.out).not.toMatch(/--examples: found|five options:/);
    expect(r.code).toBe(0);
  });

  it('does not count a condition as a negative question', () => {
    const examples = path.join(tmpDir, 'condition.txt');
    fs.writeFileSync(examples, [1, 2, 3, 4, 5].map((n) => `${n}. What happens when insulin is not released?\nfoo\nbar\nbaz\nqux`).join('\n\n'));
    expect(audit(lecture('condition'), '--examples', examples).out).not.toMatch(/NOT or EXCEPT:/);
  });

  it('accepts quotes joined by an ellipsis with no space, and a slide under a microscope', () => {
    const r = audit(
      lecture('tight', (q) => {
        q[0].source_excerpt = 'Humid air weakens the pull… Stomata reopen when a shoot recovers';
        q[5].question = 'Which cell type is shown on the slide under the microscope?';
      }),
    );
    expect(r.out).toMatch(/✓ every hard MCQ quotes two passages/);
    expect(r.code).toBe(0);
  });

  it('refuses --examples with no file', () => {
    expect(audit(CLEAN, '--examples').code).toBe(2);
  });

  it('says so when it cannot read the examples', () => {
    const file = path.join(tmpDir, 'prose.txt');
    fs.writeFileSync(file, 'The exam is mostly about leaves.');
    const r = audit(lecture('prose'), '--examples', file);
    expect(r.out).toMatch(/✗ --examples: found 0 multiple-choice questions/);
  });
});

describe('audit-course.mjs — figures the app draws or points to', () => {
  const withGraphic = (name: string, extra: Record<string, unknown>) =>
    audit(
      mutated(name, (c) => {
        c.sections[0].items.push({ id: 'g_x', type: 'graphic', title: 'A figure', source_excerpt: 'x', ...extra });
        c.metadata.total_items += 1;
      }),
    ).out;

  it('asks no svg of a figure drawn from its diagram, or one that points at the slide', () => {
    for (const out of [
      withGraphic('g-diagram', { diagram: { kind: 'mechanism', nodes: [{ id: 'a', label: 'Trypsin' }], links: [] } }),
      withGraphic('g-curve', { diagram: { kind: 'curve', shade: 'right', at: 1.64 } }),
      withGraphic('g-where', { where: 'Part 1, slide 3' }),
    ]) {
      expect(out).not.toMatch(/[✗!] g_x:/);
      expect(out).toMatch(/✓ g_x: has a diagram/);
    }
  });

  it('fails a figure with nothing to show', () => {
    for (const [n, extra] of Object.entries({ none: {}, bare: { diagram: {} }, hollow: { diagram: { kind: 'mechanism', nodes: [], links: [] } } }))
      expect(withGraphic(`g-${n}`, extra)).toMatch(/✗ g_x: has a diagram/);
  });
});

describe('audit-course.mjs — PDF pages in the passage under a card', () => {
  const passage = (name: string, source_page: string, source_excerpt: string) =>
    audit(
      mutated(name, (c) => {
        for (const s of c.sections) for (const i of s.items) i.source_page = source_page;
        c.sections[0].items[0].source_excerpt = source_excerpt;
      }),
    ).out;

  it('fails a page the file maker put in, for a slide deck', () => {
    expect(passage('p-deck', 'Part 2, slide 3', 'Lipase (Part 1, page 7) splits fats')).toMatch(/✗ passages under the cards point to slides/);
  });

  it("leaves a textbook card's page alone in a lecture that also has slides", () => {
    const file = mutated('p-mixed', (c) => {
      const all = c.sections.flatMap((s) => s.items);
      for (const i of all) i.source_page = 'slide 3';
      Object.assign(all[0], { source_page: 'page 7', source_excerpt: 'Lipase (page 7) splits fats' });
    });
    expect(audit(file).out).toMatch(/✓ passages under the cards/);
  });

  it("leaves a book's page, and a slide's own reference to one, alone", () => {
    expect(passage('p-book', 'page 7', 'Lipase (page 7) splits fats')).toMatch(/✓ passages under the cards/);
    expect(passage('p-ref', 'slide 3', 'Lipase, see textbook page 133')).toMatch(/✓ passages under the cards/);
  });
});
