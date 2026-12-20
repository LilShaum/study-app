#!/usr/bin/env node
/**
 * How current each living document is: when it last changed, and what has
 * changed since in the part of the app it describes. The keeper runs it on
 * its regular sweep, and it is the freshness half of the spend check: no
 * Fable or multi-run job starts until the documents it rests on read
 * "current" here, or each "check" line has been looked at and answered.
 *
 * The owner, 2026-12-20, after a Fable grading run nearly started on
 * out-of-date instructions: "it's ridiculous that that wasn't even checked
 * for". It cannot tell whether a document is wrong, only that the thing it
 * describes moved after it did; a person reads the listed commits.
 *
 *   node scripts/freshness.mjs [--ref origin/main] [--only sim,rubric]
 */
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const REF = opt('ref', 'HEAD');
const ONLY = opt('only', '') ? new Set(opt('only', '').split(',')) : null;

/**
 * Each living document, and what it describes. `watch` is where a change
 * means the document may be out of date; empty means it is only dated.
 */
const DOCS = [
  { key: 'goals', doc: ['docs/EXPECTATIONS.md'], watch: ['src/routes', 'src/components', 'src/lib/sessions', 'src/lib/scheduling', 'src/lib/figures', 'src/lib/data/whatsNew.ts'] },
  { key: 'rubric', doc: ['docs/rubric.md', 'src/lib/checks/rubric.ts'], watch: ['prompts/generator.md', 'src/lib/checks', 'src/schema/course.ts'] },
  { key: 'sim', doc: ['sim/baseline.json'], watch: ['src/lib/scheduling', 'src/lib/sessions', 'src/lib/progress', 'src/store/session.ts', 'sim/engine.ts', 'sim/scenarios.ts', 'sim/course.ts', 'sim/student.ts'] },
  { key: 'sim-skill', doc: ['.claude/skills/simulate/SKILL.md'], watch: ['sim'] },
  { key: 'grading-brief', doc: ['docs/archive/prompts/grade-the-app.md'], watch: [] }, // superseded 2026-12-20; a run's own brief is checked before it starts,
  { key: 'vision', doc: ['CLAUDE.md'], watch: ['docs/LESSONS.md', 'docs/REVIEW.md', 'docs/WORKFLOW.md'] },
  { key: 'handoff', doc: ['docs/HANDOFF.md'], watch: ['CLAUDE.md', 'docs/WORKFLOW.md'] },
  { key: 'readme', doc: ['README.md'], watch: ['package.json', 'scripts'] },
  { key: 'ripples', doc: ['docs/RIPPLES.md'], watch: ['src/lib/checks/courseHealth.ts', 'prompts/generator.md', '.claude/skills'] },
  { key: 'lessons', doc: ['docs/LESSONS.md'], watch: [] },
  { key: 'asks', doc: ['docs/ASKS.md'], watch: [] },
  { key: 'feedback', doc: ['docs/FEEDBACK.md'], watch: [] },
];

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();

const rows = [];
for (const d of DOCS) {
  if (ONLY && !ONLY.has(d.key)) continue;
  const last = git('log', '-1', '--format=%H %cs', REF, '--', ...d.doc);
  if (!last) {
    rows.push(`## ${d.key}: ${d.doc.join(', ')}\n  not found at ${REF}`);
    continue;
  }
  const [sha, date] = last.split(' ');
  // A commit with no parent is the start of the history this clone holds (the
  // squashed first commit, or a shallow clone's edge): the document may be far
  // older than that date, so it is never called current.
  const parents = git('rev-list', '--parents', '-n', '1', sha).split(' ').length - 1;
  if (!parents) {
    rows.push(
      `## ${d.key}: ${d.doc.join(', ')}\n  last changed before ${date} (${sha.slice(0, 7)} starts the history here); read it to date it`,
    );
    continue;
  }
  const since = d.watch.length
    ? git('log', '--format=%h %cs %s', `${sha}..${REF}`, '--', ...d.watch)
        .split('\n')
        .filter(Boolean)
    : [];
  const verdict = !d.watch.length ? 'dated only' : since.length ? `check: ${since.length} change${since.length === 1 ? '' : 's'} to what it describes since` : 'current';
  rows.push(
    `## ${d.key}: ${d.doc.join(', ')}\n  last changed ${date} (${sha.slice(0, 7)}); ${verdict}` +
      (since.length ? '\n' + since.slice(0, 8).map((l) => `    ${l.slice(0, 110)}`).join('\n') + (since.length > 8 ? `\n    … ${since.length - 8} more` : '') : ''),
  );
}
const shallow = git('rev-parse', '--is-shallow-repository') === 'true'
  ? '\nThis clone is shallow, so older dates are cut off: run `git fetch --unshallow` first.\n'
  : '';
console.log(`Freshness at ${REF} (${git('log', '-1', '--format=%h %cs', REF)})\n${shallow}\n${rows.join('\n\n')}`);
