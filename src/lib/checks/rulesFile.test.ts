/**
 * Keeps CLAUDE.md short: every session reads it whole, and a long one is
 * followed less well. It grew from 344 to 497 lines in five days because
 * each new rule was added there. A new rule goes in full where the work is
 * done (docs/WORKFLOW.md, .claude/rules/app-vision.md or a skill); CLAUDE.md
 * gets one or two lines.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const lines = (path: string) => readFileSync(path, 'utf8').trimEnd().split('\n');

it('CLAUDE.md stays the short form', () => {
  expect(lines('CLAUDE.md').length).toBeLessThanOrEqual(230);
});

it('the full rules it points to are still there', () => {
  const short = lines('CLAUDE.md').join('\n');
  expect(short).toContain('.claude/rules/app-vision.md');
  expect(short).toContain('docs/WORKFLOW.md');
  expect(lines('.claude/rules/app-vision.md')[0]).toBe('---');
  expect(lines('docs/WORKFLOW.md')).toContain("## The owner's rules in full");
});
