#!/usr/bin/env node
// Stop hook: the self-check gate (docs/CHECKLIST.md).
//
// The owner, 2026-12-11, on having to push every session to check its work:
// "actually working until it makes a good result and knowing when the result
// is good". Skills are optional and sessions skipped them, so this runs every
// time Claude tries to finish a turn. If that turn changed files (an edit, a
// new file, a commit or push) and its last message has no "Self-check" list,
// Claude is sent back once to run the loop in docs/CHECKLIST.md and report.
// A turn that only answered a question passes untouched.
import { readFileSync } from 'node:fs';

const allow = () => process.exit(0);

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  allow();
}
// Already sent back once this turn: let it finish, so it can never loop.
if (!input || input.stop_hook_active) allow();

let entries = [];
try {
  entries = readFileSync(input.transcript_path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((e) => e && !e.isSidechain && e.message);
} catch {
  allow();
}

// The turn starts at the last message the owner typed (not a tool result).
const typedByOwner = (e) => {
  if (e.type !== 'user' || e.isMeta) return false;
  const c = e.message.content;
  if (typeof c === 'string') return true;
  return Array.isArray(c) && c.some((b) => b.type === 'text') && !c.some((b) => b.type === 'tool_result');
};
let start = 0;
for (let i = entries.length - 1; i >= 0; i--) {
  if (typedByOwner(entries[i])) {
    start = i + 1;
    break;
  }
}
const turn = entries.slice(start).filter((e) => e.type === 'assistant');
const blocks = turn.flatMap((e) => (Array.isArray(e.message.content) ? e.message.content : []));

const changedFiles = blocks.some(
  (b) =>
    b.type === 'tool_use' &&
    (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(b.name) ||
      (b.name === 'Bash' && /\bgit\s+(commit|push)\b/.test(String(b.input?.command ?? '')))),
);
if (!changedFiles) allow();

// In a project thread the report is a post_message, message_thread or
// message_coordinator call, not the turn's text, so their text counts too.
const texts = blocks.flatMap((b) =>
  b.type === 'text' ? [b.text] : b.type === 'tool_use' && /(post_message|message_thread|message_coordinator)$/.test(String(b.name)) ? [String(b.input?.text ?? '')] : [],
);
if (texts.some((t) => /self-check/i.test(t)) || /self-check/i.test(String(input.last_assistant_message ?? ''))) allow();

process.stdout.write(
  JSON.stringify({
    decision: 'block',
    reason:
      'You changed files this turn but your report has no Self-check. Before finishing, run the self-check loop in docs/CHECKLIST.md: ' +
      "reread the owner's words for the ask, run the checks, look at the screenshots (phone, light and dark) for anything a student sees, " +
      'and fix what fails. Then end your report with a "Self-check" list: each checklist line and expectation that applies, marked pass, fail or not checked, ' +
      'with the evidence in a few words. Name anything not checked plainly.',
  }),
);
