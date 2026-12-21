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
type CourseJson = { metadata: { total_items: number; inventory: { terms: string[] } }; sections: { items: ItemJson[] }[] };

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
      withGraphic('g-curve', { diagram: { kind: 'curve', dist: 'normal', shade: 'right', at: 1.64 } }),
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
