#!/usr/bin/env node
/**
 * The owner's rules for a pull request that kept being broken, as a check
 * that fails instead of a sentence that is skipped. After Lauren Tan's talk
 * "All Code Is Slop (Except Mine)", which the owner sent on 2026-12-20: when
 * an agent keeps making a mistake, change the tooling so it cannot, rather
 * than write the rule again. Each rule below says where it came from, and
 * docs/REVIEW.md part 1 points here.
 *
 * Always (the whole repo):
 *   - no course content: the repo is public, and a student's lectures and
 *     slides are theirs (CLAUDE.md "Never put course content in this repo").
 * On a pull request (with its description):
 *   - "Decisions I made on my own" is in the description (REVIEW.md part 1;
 *     PR 94 merged without one on 2026-12-20);
 *   - a change to prompts/generator.md has its docs/prompt-changelog.md
 *     entry (the owner, 2026-12-07: tell a vestige from a rule still needed);
 *   - a change to what a living document describes either updates it or
 *     says in the description why it needs nothing (CLAUDE.md "The keeper":
 *     the Fable run nearly started on out-of-date documents, 2026-12-20;
 *     RIPPLES: "change each place or say why it needs nothing");
 *   - a change to a screen either adds a What's new line or says why not
 *     (CLAUDE.md "Working on the app").
 *
 *   node scripts/pr-rules.mjs                       repo rules only
 *   node scripts/pr-rules.mjs --base origin/main --body-file body.md
 *   node scripts/pr-rules.mjs --files a,b --tracked a,b --body-file body.md   (tests)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { DOCS } from './lib/livingDocs.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim().split('\n').filter(Boolean);

const tracked = opt('tracked') !== undefined ? opt('tracked').split(',').filter(Boolean) : git('ls-files');
const bodyFile = opt('body-file');
const body = bodyFile ? fs.readFileSync(bodyFile, 'utf8') : undefined;
const changed =
  opt('files') !== undefined ? opt('files').split(',').filter(Boolean) : opt('base') ? git('diff', '--name-only', `${opt('base')}...HEAD`) : [];

const fails = [];

// Course content: lectures (.study.json) only as the made-up test courses,
// and no slides or documents at all.
for (const f of tracked) {
  if (/\.study\.json$/.test(f) && !f.startsWith('scripts/__fixtures__/')) fails.push(`${f}: a course file outside scripts/__fixtures__/. Course content never goes in this public repo.`);
  if (/\.(pdf|pptx?|docx?|key|odp)$/i.test(f)) fails.push(`${f}: slides or documents in the repo. Course material never goes in this public repo.`);
}

if (body !== undefined) {
  const has = (re) => re.test(body);
  const under = (path, dir) => path === dir || path.startsWith(dir.endsWith('/') ? dir : `${dir}/`);
  const isTest = (f) => /\.test\.tsx?$|__fixtures__/.test(f);

  // 1. The decisions list, with at least one line under it.
  // On a line of its own (a heading or a bold label), so a sentence that only
  // mentions the list does not count as one.
  if (!has(/^[ \t]*#*[ \t]*\**Decisions I made on my own\**:?\**[ \t]*\n+\s*(?:[-*]|\d+\.|\**None)\s*\S/im))
    fails.push('The description has no "Decisions I made on my own" list (docs/REVIEW.md part 1). Add one line per choice the owner did not make, or "None." when that is true.');

  // 2. The prompt and its log.
  if (changed.includes('prompts/generator.md') && !changed.includes('docs/prompt-changelog.md'))
    fails.push('prompts/generator.md changed with no entry in docs/prompt-changelog.md (what changed, goal, why, what it replaced).');

  // 3. Living documents: updated, or named in the description with a reason.
  for (const d of DOCS) {
    if (!d.watch.length) continue;
    const touched = changed.filter((f) => !isTest(f) && d.watch.some((w) => under(f, w)) && !d.doc.includes(f));
    if (!touched.length || d.doc.some((f) => changed.includes(f))) continue;
    // A line that names it (its path, or its file name where that is unique:
    // every skill is a SKILL.md) and gives the reason.
    const names = (line, f) => line.includes(f) || (!f.endsWith('SKILL.md') && line.includes(f.split('/').pop()));
    const named = body.split('\n').some((line) => /\bbecause\b/i.test(line) && d.doc.some((f) => names(line, f)));
    if (!named)
      fails.push(
        `${touched.slice(0, 3).join(', ')}${touched.length > 3 ? ' …' : ''} changed what ${d.doc.join(' and ')} describes. Update it in this PR, or say in the description why it needs nothing ("${d.doc[0]}: no change, because …").`,
      );
  }

  // 4. What's new, for a change to a screen.
  const screens = changed.filter((f) => !isTest(f) && (under(f, 'src/routes') || under(f, 'src/components')));
  if (screens.length && !changed.includes('src/lib/data/whatsNew.ts') && !has(/What['’]s new\**\s*:/i))
    fails.push(`${screens.slice(0, 3).join(', ')} changed a screen with no What's new line. Add one in src/lib/data/whatsNew.ts, or write "What's new: none, because …" in the description.`);
}

if (fails.length) {
  console.error(`The owner's rules for a change (scripts/pr-rules.mjs):\n- ${fails.join('\n- ')}`);
  process.exit(1);
}
console.log(body === undefined ? 'Repo rules hold (no course content).' : `Repo and pull request rules hold (${changed.length} files changed).`);
