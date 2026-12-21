#!/usr/bin/env node
/**
 * Lists em dashes in text a student sees: string literals and JSX text under
 * src/, not comments. AI-written copy scatters them by habit, so each one
 * should be there on purpose: where it reads better than a period, comma or
 * colon, or does a design job. The prompts the app hands to an AI
 * (src/lib/prompts/) are skipped: only the AI reads them.
 *
 * With --check (CI) it fails on any dash in student copy that is not a lone
 * "—" (the empty-cell mark in tables) or listed in ALLOWED with its reason:
 * the owner asked again and again for copy without habit dashes ("artsy
 * explainer text full of em dashes", docs/CHECKLIST.md line 16), so a new
 * one has to be argued for here rather than slip in.
 *
 *   node scripts/ui-dashes.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const SKIP = /\.test\.|[\\/]lib[\\/]prompts[\\/]/;
const found = [];

/** Dashes that are not copy, each with why it stays. Keyed "file: text". */
const ALLOWED = {
  // A pattern that reads "2–5 mm" or "2—5 mm" in a lecture's tables, not words a student reads.
  'src/lib/figures/amounts.ts: )(?:s*(?:–|—|-|to)s*(': 'parses ranges written with a dash',
};
const CHECK = process.argv.includes('--check');

function scan(file) {
  const text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (n) => {
    const literal =
      ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isJsxText(n) ||
      ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n);
    if (literal && n.text.includes('—')) {
      const { line } = sf.getLineAndCharacterOfPosition(n.getStart());
      found.push(`${path.relative(path.dirname(SRC), file)}:${line + 1}  ${n.text.replace(/\s+/g, ' ').trim().slice(0, 100)}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(p) && !SKIP.test(p)) scan(p);
  }
})(SRC);

if (CHECK) {
  const bad = found.filter((f) => {
    const [where, text] = f.split(/:\d+ {2}/);
    return text !== '—' && !ALLOWED[`${where}: ${text}`];
  });
  if (bad.length) {
    console.error(`Em dashes in student copy (use a period, comma or colon, or add it to ALLOWED in scripts/ui-dashes.mjs with the reason it reads better):\n${bad.join('\n')}`);
    process.exit(1);
  }
  console.log(`No habit em dashes in student copy (${found.length} on purpose).`);
} else {
  console.log(found.length ? found.join('\n') : 'No em dashes in UI text.');
}
