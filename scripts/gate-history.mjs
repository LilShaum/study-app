#!/usr/bin/env node
// What a change undoes, and why it was there (docs/REVIEW.md, part 3, check d).
//
//   node scripts/gate-history.mjs <base> <head>     two refs, e.g. origin/main HEAD
//   node scripts/gate-history.mjs --pr 81           a pull request, open or merged
//
// For every line the change removes or rewrites, `git blame` on the old side
// finds the commit that wrote it. Commits are grouped by the pull request
// named in their subject ("... (#62)"), with how many of their lines go and
// where, and the lines of docs/LESSONS.md, docs/FEEDBACK.md, docs/ASKS.md and
// CLAUDE.md that name that pull request. The reason each one was written is
// then read (its description: `gh api repos/LilShaum/study-app/pulls/<n>`)
// before the change is let through: a decision made for a reason is undone
// only once that reason is checked again.

import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

// Run from the top of the repo whatever folder it was started in.
process.chdir(
  execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim(),
);

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

const SKIP = /(^|\/)(package-lock\.json|CODEMAP\.md)$|\.(png|jpg|jpeg|svg|ico|webp)$/;

function refs() {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--pr');
  if (i >= 0) {
    const n = Number(argv[i + 1]);
    if (!Number.isInteger(n)) throw new Error('--pr needs a number');
    const pr = JSON.parse(
      execFileSync('gh', ['api', `repos/LilShaum/study-app/pulls/${n}`], { encoding: 'utf8' }),
    );
    if (pr.merged_at && pr.merge_commit_sha) {
      git('fetch', '-q', 'origin', pr.merge_commit_sha);
      return [`${pr.merge_commit_sha}^1`, pr.merge_commit_sha, `#${n} (merged)`];
    }
    git('fetch', '-q', 'origin', `pull/${n}/head`);
    const head = git('rev-parse', 'FETCH_HEAD').trim();
    git('fetch', '-q', 'origin', pr.base.ref);
    const base = git('merge-base', 'FETCH_HEAD', head).trim();
    return [base, head, `#${n}`];
  }
  if (argv.length < 2) {
    console.error('usage: gate-history.mjs <base> <head> | --pr <n>');
    process.exit(2);
  }
  return [git('merge-base', argv[0], argv[1]).trim(), argv[1], `${argv[0]}..${argv[1]}`];
}

// Old-side line ranges the change removes or rewrites, per file.
function removedRanges(base, head) {
  const out = git('diff', '-U0', '--no-color', '--find-renames', base, head);
  const ranges = new Map();
  let file = null;
  let header = false; // between "diff --git" and the first "@@" of a file
  for (const line of out.split('\n')) {
    if (line.startsWith('diff --git ')) {
      header = true;
      file = null;
      continue;
    }
    // A removed line that starts "-- " (an SQL comment) also reads "--- ":
    // only a header line names the file.
    if (header && line.startsWith('--- ')) {
      file = line === '--- /dev/null' ? null : line.slice(6);
      continue;
    }
    if (line.startsWith('@@')) header = false;
    const m = /^@@ -(\d+)(?:,(\d+))? \+/.exec(line);
    if (!m || !file || SKIP.test(file)) continue;
    const start = Number(m[1]);
    const count = m[2] === undefined ? 1 : Number(m[2]);
    if (count === 0) continue;
    if (!ranges.has(file)) ranges.set(file, []);
    ranges.get(file).push([start, count]);
  }
  return ranges;
}

function blame(base, file, ranges) {
  const args = ['blame', '--porcelain'];
  for (const [s, c] of ranges) args.push('-L', `${s},+${c}`);
  args.push(base, '--', file);
  const out = git(...args);
  const lines = new Map(); // sha -> count
  const subjects = new Map();
  let sha = null;
  for (const line of out.split('\n')) {
    const h = /^([0-9a-f]{40}) \d+ \d+/.exec(line);
    if (h) {
      sha = h[1];
      lines.set(sha, (lines.get(sha) ?? 0) + 1);
      continue;
    }
    if (line.startsWith('summary ') && sha) subjects.set(sha, line.slice(8));
  }
  return { lines, subjects };
}

if (git('rev-parse', '--is-shallow-repository').trim() === 'true')
  console.warn('This clone is shallow, so blame stops early: run `git fetch --unshallow` first.\n');

const [base, head, label] = refs();
// The history before PR 41 was squashed into one first commit, so blame
// cannot name the change behind older lines: say so, and search by feature.
const roots = new Set(git('rev-list', '--max-parents=0', base).trim().split('\n'));
const ranges = removedRanges(base, head);
const byKey = new Map(); // "#62" or sha -> {title, lines, files: Map}
const subjectOf = new Map();

for (const [file, rs] of ranges) {
  let res;
  try {
    res = blame(base, file, rs);
  } catch (e) {
    console.warn(`could not trace ${file}: ${String(e.message).split('\n')[0]}`);
    continue;
  }
  for (const [sha, s] of res.subjects) subjectOf.set(sha, s);
  for (const [sha, n] of res.lines) {
    const subject = subjectOf.get(sha) ?? sha.slice(0, 7);
    const pr = /\(#(\d+)\)\s*$/.exec(subject);
    const key = roots.has(sha) ? 'older' : pr ? `#${pr[1]}` : sha.slice(0, 7);
    const title = key === 'older'
      ? 'written before 2026-12-15, where the history starts: find the reason by searching EXPECTATIONS, FEEDBACK and LESSONS for the feature'
      : subject;
    if (!byKey.has(key)) byKey.set(key, { title, lines: 0, files: new Map() });
    const e = byKey.get(key);
    e.lines += n;
    e.files.set(file, (e.files.get(file) ?? 0) + n);
  }
}

const docs = ['CLAUDE.md', '.claude/rules/app-vision.md', 'docs/WORKFLOW.md', 'docs/LESSONS.md', 'docs/FEEDBACK.md', 'docs/ASKS.md']
  .filter((f) => existsSync(f))
  .map((f) => [f, readFileSync(f, 'utf8').split('\n')]);

function mentions(n) {
  // "PR 81", "#81", and lists such as "PRs 80 and 84" or "PRs 70, 75, 87".
  const re = new RegExp(`(PRs?|#)\\s?(\\d+(,|\\s|and|to)+)*${n}\\b`);
  const hits = [];
  for (const [f, lines] of docs)
    lines.forEach((l, i) => {
      if (re.test(l)) hits.push(`${f}:${i + 1}  ${l.trim().slice(0, 110)}`);
    });
  return hits;
}

const rows = [...byKey.entries()].sort((a, b) => b[1].lines - a[1].lines);
const total = rows.reduce((s, [, e]) => s + e.lines, 0);
console.log(`${label}: ${total} old lines removed or rewritten, written by ${rows.length} changes\n`);
for (const [key, e] of rows) {
  console.log(`${key.padEnd(8)} ${String(e.lines).padStart(4)} lines  ${e.title}`);
  const files = [...e.files.entries()].sort((a, b) => b[1] - a[1]);
  console.log(`         ${files.map(([f, n]) => `${f} (${n})`).join(', ')}`);
  if (key.startsWith('#')) for (const h of mentions(key.slice(1)).slice(0, 4)) console.log(`         why? ${h}`);
}
if (rows.length) {
  console.log('\nRead why each was written before letting this undo it:');
  console.log('  gh api repos/LilShaum/study-app/pulls/<n> --jq .body');
}
