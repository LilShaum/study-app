import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// scripts/pr-rules.mjs, run the way CI runs it, with the changed files and
// the description handed in. Each rule is shown to fail on the change that
// breaks it and to pass on the one that keeps it.
const SCRIPT = path.resolve(__dirname, '../../../scripts/pr-rules.mjs');
let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-rules-'));
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const GOOD = 'What it does.\n\n## Decisions I made on my own\n- Kept the old wording.\n';

function run(files: string[], body: string | undefined, tracked: string[] = ['src/main.tsx']) {
  const a = ['--files', files.join(','), '--tracked', tracked.join(',')];
  if (body !== undefined) {
    const f = path.join(dir, `body-${Math.random().toString(36).slice(2)}.md`);
    fs.writeFileSync(f, body);
    a.push('--body-file', f);
  }
  try {
    return { code: 0, out: execFileSync('node', [SCRIPT, ...a], { encoding: 'utf8', stdio: 'pipe' }) };
  } catch (e) {
    const err = e as { status: number; stderr: string };
    return { code: err.status, out: err.stderr };
  }
}

describe('pr-rules: course content stays out', () => {
  it('fails a lecture or slides in the repo', () => {
    expect(run([], undefined, ['notes/BIOL365_Respiration.study.json']).code).toBe(1);
    expect(run([], undefined, ['uploads/Lecture 4.pdf']).code).toBe(1);
  });
  it('passes the made-up test courses', () => {
    expect(run([], undefined, ['scripts/__fixtures__/clean.study.json']).code).toBe(0);
  });
});

describe('pr-rules: the description', () => {
  it('fails without the decisions list, and with an empty one', () => {
    expect(run(['scripts/x.mjs'], 'What it does.\n').out).toMatch(/Decisions I made on my own/);
    expect(run(['docs/x.md'], 'What it does.\n\n## Decisions I made on my own\n\n').code).toBe(1);
  });
  it('fails when the phrase is only mentioned in a sentence', () => {
    expect(run(['docs/x.md'], 'A PR without "Decisions I made on my own" fails.\n- another point\n').code).toBe(1);
  });
  it('passes with a list, or None', () => {
    expect(run(['docs/x.md'], 'x\n\n**Decisions I made on my own**\n- One.\n').code).toBe(0);
    expect(run(['docs/x.md'], GOOD).code).toBe(0);
    expect(run(['docs/x.md'], 'x\n\nDecisions I made on my own\n\nNone.\n').code).toBe(0);
  });
});

describe('pr-rules: what a change must bring with it', () => {
  it('fails a prompt change with no changelog entry, passes with one', () => {
    const body = `${GOOD}rubric.md: no change, because wording only. RIPPLES.md: no change, because wording only.`;
    expect(run(['prompts/generator.md'], body).out).toMatch(/prompt-changelog/);
    expect(run(['prompts/generator.md', 'docs/prompt-changelog.md'], body).code).toBe(0);
  });
  it('fails a scheduling change that leaves the simulator baseline unsaid', () => {
    const r = run(['src/lib/scheduling/plan.ts'], `${GOOD}EXPECTATIONS.md: no change, because internal.`);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/sim\/baseline\.json/);
  });
  it('passes when the document is updated, or named with its reason', () => {
    const base = `${GOOD}EXPECTATIONS.md: no change, because internal.\n.claude/skills/simulate/SKILL.md: no change, because no new scenario.\n`;
    expect(run(['src/lib/scheduling/plan.ts', 'sim/baseline.json'], base).code).toBe(0);
    expect(run(['src/lib/scheduling/plan.ts'], `${base}baseline.json: no change, because the numbers do not move.`).code).toBe(0);
  });
  it('fails a document named with no reason', () => {
    const r = run(['src/lib/scheduling/plan.ts'], `${GOOD}See EXPECTATIONS.md and baseline.json and .claude/skills/simulate/SKILL.md.\n`);
    expect(r.code).toBe(1);
  });
  it('does not count a test file as a change to what a document describes', () => {
    expect(run(['src/lib/scheduling/plan.test.ts'], GOOD).code).toBe(0);
  });
  it("fails a screen change with no What's new line or reason", () => {
    const body = `${GOOD}EXPECTATIONS.md: no change, because spacing only.\n`;
    expect(run(['src/routes/HelpRoute.tsx'], body).out).toMatch(/What's new/);
    expect(run(['src/routes/HelpRoute.tsx'], `${body}What’s new: none, because spacing only.`).code).toBe(0);
    expect(run(['src/routes/HelpRoute.tsx', 'src/lib/data/whatsNew.ts'], body).code).toBe(0);
    expect(run(['src/routes/HelpRoute.tsx'], `${body}**What's new**: none, because spacing only.`).code).toBe(0);
  });
});
