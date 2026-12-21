#!/usr/bin/env node
/**
 * Audits a generated .study.json against the source material it claims to
 * come from.
 *
 *   node scripts/audit-course.mjs course.study.json [source.txt]
 *
 * The app already rejects a file that doesn't match the schema, and `npm test`
 * covers the merge and parsing logic. What neither can do is check whether the
 * content is *honest* — whether every source_excerpt really appears in the
 * notes, whether MCQs obey the contract in prompts/generator.md, and whether the metadata
 * counts are true. That's what this is for.
 *
 * Pass a source file (plain text — `pdftotext -layout lecture.pdf source.txt`
 * for slides) to enable the grounding check, which is the one that catches
 * fabricated content. Without it the structural checks still run.
 *
 * Pass `--examples questions.txt` (the student's past questions as plain text,
 * numbered, one option a line) to hold the lecture to the forms they use.
 *
 * Exit code is 1 if any hard check fails, so it can gate a workflow.
 *
 * Dependency-free on purpose: this should run against a course file anywhere,
 * without installing the app.
 */
import fs from 'node:fs';

const argv = process.argv.slice(2);
const termsFlag = argv.indexOf('--terms');
const termsPath = termsFlag === -1 ? null : argv[termsFlag + 1];
const examplesFlag = argv.indexOf('--examples');
const examplesPath = examplesFlag === -1 ? null : argv[examplesFlag + 1];
const consumed = new Set([termsFlag, examplesFlag].filter((n) => n !== -1).flatMap((n) => [n, n + 1]));
const positional = argv.filter((a, i) => !consumed.has(i) && !a.startsWith('--'));
const [coursePath, sourcePath] = positional;

if (!coursePath || (examplesFlag !== -1 && !examplesPath)) {
  console.error('usage: node scripts/audit-course.mjs <course.study.json> [source.txt] [--terms terms.txt] [--examples questions.txt]');
  process.exit(2);
}

const course = JSON.parse(fs.readFileSync(coursePath, 'utf8'));
const sourceRaw = sourcePath ? fs.readFileSync(sourcePath, 'utf8') : null;
/* A terms file is the marking scheme for coverage: one concept per line,
   "|" separating acceptable synonyms, "#" for comments. Without it we can
   still check that definitions exist, but not that the RIGHT ones do. */
const expectedTerms = termsPath
  ? fs
      .readFileSync(termsPath, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
      .map((l) => l.split('|').map((v) => v.trim()).filter(Boolean))
  : // No marking scheme supplied — fall back to the inventory the generator
    // declared in the file itself. That is self-attestation, so it cannot
    // prove the list is complete; it can still prove the course failed to
    // honour its own list, which is the more common failure.
    // Deliberately null, not [], when there is nothing: an empty array is
    // truthy and would divide by zero in the coverage percentage.
    declaredTerms();

function declaredTerms() {
  // A term the course also lists as only mentioned was, by its own account,
  // never explained, and the prompt tells it not to define one.
  const mentioned = new Set((course.metadata?.inventory?.mentioned ?? []).map((t) => String(t).trim().toLowerCase()));
  const terms = (course.metadata?.inventory?.terms ?? [])
    .map((t) => String(t).trim())
    .filter((t) => t && !mentioned.has(t.toLowerCase()))
    .map((t) => [t]);
  return terms.length ? terms : null;
}

const GREEK = Object.fromEntries(
  'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma sigma tau upsilon phi chi psi omega'
    .split(' ')
    .map((name, i) => [String.fromCharCode(0x3b1 + i), name]),
);

/* Normalise both sides identically. Filtering words on only one side makes
   a verbatim quote unmatchable; mapping ×/·/⋅/* to a common token stops an
   ASCII transliteration of a formula reading as a fabrication. */
const norm = (s) =>
  String(s)
    .toLowerCase()
    // Greek letters are names here (α cells, β cells, λ): spell them out, or
    // stripping them makes "α cells" and "β cells" the same term.
    .replace(/[α-ω]/g, (c) => ` ${GREEK[c] ?? ''} `)
    // Fold accents to ASCII. Stripping them instead splits a word in two
    // ("Némethy" -> "n methy"), so a quote that transliterates the accent
    // away reads as a fabrication.
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[‐-―−]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[×⋅·*]/g, ' x ')
    // Sub/superscript digits carry meaning here (v₀, K₀.₅, IC₅₀). Fold them to
    // ASCII before stripping punctuation, or "v₀" collapses to a bare "v" and
    // matches anything containing the letter v.
    .replace(/[₀-₉]/g, (d) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)))
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (d) => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)))
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/* Token-subset matching with plurals folded, mirroring src/lib/grading/termMatch.ts
   so the CLI and the in-app panel never disagree about the same course.
   Whole-phrase matching was too strict ("isozyme" vs a definition titled
   "Isozymes", "concerted model" vs "Concerted (MWC) model"); bare substring
   matching was too loose ("ki" inside "kinase"). Requiring every token of the
   wanted term to be present is right on both counts. */
const tokens = (str) =>
  new Set(
    norm(str)
      .split(' ')
      .filter(Boolean)
      .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)),
  );

/* True when at least one of `texts` covers every token of `term`. Per text,
   not against all of them joined: "is this term tested?" must mean "does one
   question ask about it", or a long course marks nearly every term covered. */
const someTextCoversTerm = (texts, term) => {
  const want = tokens(term);
  if (!want.size) return false;
  return texts.some((text) => {
    const have = tokens(text);
    return [...want].every((w) => have.has(w));
  });
};

const SRC = sourceRaw ? norm(sourceRaw) : null;

const pass = [];
const warn = [];
const fail = [];
const check = (cond, msg, bucket = fail) => (cond ? pass.push(msg) : bucket.push(msg));

const sections = Array.isArray(course.sections) ? course.sections : [];
const items = sections.flatMap((s) => (Array.isArray(s.items) ? s.items : []));

/* ---- structure ---- */
check(course.schema_version === '1.0', `schema_version is "1.0" (found ${JSON.stringify(course.schema_version)})`);
check(!!course.metadata?.title, 'metadata.title is present');
const ids = items.map((i) => i.id);
const dupIds = ids.filter((id, n) => ids.indexOf(id) !== n);
check(dupIds.length === 0, `item ids unique across the course${dupIds.length ? ` — repeated: ${[...new Set(dupIds)].join(', ')}` : ` (${ids.length} items)`}`);
const secIds = sections.map((s) => s.id);
check(new Set(secIds).size === secIds.length, `section ids unique (${secIds.length} sections)`);

/* ---- grounding (Rule zero) ---- */
const noExcerpt = items.filter((i) => !String(i.source_excerpt ?? '').trim());
check(noExcerpt.length === 0, `every item has a source_excerpt${noExcerpt.length ? ` — missing on: ${noExcerpt.map((i) => i.id).join(', ')}` : ''}`);

if (SRC) {
  const groundedRun = (text) => {
    const words = norm(text).split(' ').filter(Boolean);
    if (!words.length) return false;
    if (words.length < 4) return SRC.includes(words.join(' '));
    const n = Math.min(words.length, 6);
    for (let i = 0; i + n <= words.length; i++) {
      if (SRC.includes(words.slice(i, i + n).join(' '))) return true;
    }
    return false;
  };
  // Fallback for excerpts quoting a TABLE. A table row is not a sentence: the
  // PDF text layer puts each cell far from its column header, so a faithful
  // "Uncompetitive | ES complex only | Km: Decreases" reconstruction has no
  // contiguous run in the source even though every word of it is real.
  // Requiring almost every content word to appear somewhere still rejects a
  // fabrication, which introduces words the source simply does not contain.
  const WORD_COVERAGE = 0.9;
  const wordsCovered = (text) => {
    const words = norm(text).split(' ').filter((w) => w.length > 2);
    if (words.length < 4) return 0;
    const hits = words.filter((w) => SRC.includes(` ${w} `) || SRC.startsWith(`${w} `)).length;
    return hits / words.length;
  };

  // An excerpt may stitch two passages with an ellipsis; each half must trace.
  const grounded = (excerpt) => {
    const parts = String(excerpt).split(/\s*(?:\.\.\.|…)\s*/).filter((p) => p.trim());
    return parts.length > 0 && parts.every(groundedRun);
  };

  // Text inside a figure is not in a PDF's text layer, so a figure-sourced
  // excerpt can be real and still untraceable here. The prompt has them say
  // so; they are listed for checking by eye rather than failed.
  const FIGURE = /^\s*(figure|fig\.|table|equation|diagram)\b/i;
  const notContiguous = items.filter((i) => i.source_excerpt && !grounded(i.source_excerpt));
  const fromFigures = notContiguous.filter((i) => FIGURE.test(i.source_excerpt) && wordsCovered(i.source_excerpt) < WORD_COVERAGE);
  const ungrounded = notContiguous.filter((i) => !FIGURE.test(i.source_excerpt) && wordsCovered(i.source_excerpt) < WORD_COVERAGE);
  const reconstructed = notContiguous.filter((i) => wordsCovered(i.source_excerpt) >= WORD_COVERAGE);

  check(
    ungrounded.length === 0,
    `every source_excerpt traces to the source${ungrounded.length ? ` — NOT FOUND (${ungrounded.length}): ${ungrounded.map((i) => i.id).join(', ')}` : ''}`,
  );
  if (fromFigures.length) {
    warn.push(
      `${fromFigures.length} excerpt(s) quote a figure or table, whose text the source file may not contain — check these against the pages: ${fromFigures.map((i) => i.id).join(', ')}`,
    );
  }
  if (reconstructed.length) {
    warn.push(
      `${reconstructed.length} excerpt(s) are not a contiguous quote but every word appears in the source — typically a table row reassembled by hand. Worth eyeballing: ${reconstructed
        .map((i) => i.id)
        .join(', ')}`,
    );
  }
} else {
  warn.push('no source file given — skipped the grounding check (pass one to catch fabricated content)');
}

/* ---- MCQ contract ---- */
const mcqs = items.filter((i) => i.type === 'mcq');
// Four options, five where a fifth earns its place (prompts/generator.md, `mcq`):
// a class whose tests use five (a "None of the other options" beside four) is
// matched on purpose, so five is not a fault.
const badOpts = mcqs.filter((m) => !Array.isArray(m.options) || m.options.length < 4 || m.options.length > 5);
check(badOpts.length === 0, `every MCQ has 4 or 5 options (${mcqs.length} MCQs)${badOpts.length ? ` — bad: ${badOpts.map((m) => m.id).join(', ')}` : ''}`);
const badIdx = mcqs.filter((m) => !Number.isInteger(m.correct_index) || m.correct_index < 0 || m.correct_index >= (m.options?.length ?? 0));
check(badIdx.length === 0, `every correct_index is in range${badIdx.length ? ` — bad: ${badIdx.map((m) => `${m.id}=${m.correct_index}`).join(', ')}` : ''}`);
const badRat = mcqs.filter((m) => !Array.isArray(m.distractor_rationale) || m.distractor_rationale.length !== (m.options?.length ?? 0));
check(badRat.length === 0, `distractor_rationale is index-aligned with options${badRat.length ? ` — bad: ${badRat.map((m) => `${m.id} (${m.distractor_rationale?.length ?? 0}/${m.options?.length ?? 0})`).join(', ')}` : ''}`);
const filler = mcqs.filter((m) => m.options?.some((o) => /^(all|none) of the above$/i.test(String(o).trim())));
check(filler.length === 0, `no "all/none of the above" filler${filler.length ? ` — ${filler.map((m) => m.id).join(', ')}` : ''}`);
const noExpl = mcqs.filter((m) => !String(m.explanation ?? '').trim());
check(noExpl.length === 0, `every MCQ has an explanation${noExpl.length ? ` — missing: ${noExpl.map((m) => m.id).join(', ')}` : ''}`);
const filledSlot = mcqs.filter((m) => Array.isArray(m.distractor_rationale) && String(m.distractor_rationale[m.correct_index] ?? '').trim() !== '');
check(filledSlot.length === 0, `correct answer's rationale slot left empty${filledSlot.length ? ` — ${filledSlot.map((m) => m.id).join(', ')}` : ''}`, warn);

/* ---- duplicates ---- */
const promptOf = (i) =>
  i.type === 'mcq' || i.type === 'multi' || i.type === 'problem' ? i.question : i.type === 'flashcard' ? i.front : i.type === 'definition' ? i.term : i.title;
const seen = new Map();
const dupes = [];
for (const i of items) {
  const key = `${i.type}:${norm(promptOf(i) ?? '')}`;
  if (seen.has(key)) dupes.push(`${i.id} ~ ${seen.get(key)}`);
  else seen.set(key, i.id);
}
check(dupes.length === 0, `no two items of one type share a prompt${dupes.length ? ` — ${dupes.join(', ')}` : ''}`);

/* ---- graded spine ---- */
const graded = items.filter((i) => i.type === 'mcq' || i.type === 'multi' || i.type === 'flashcard');
check(
  items.length === 0 || graded.length >= Math.ceil(items.length * 0.4),
  `enough gradable items: ${graded.length}/${items.length} are MCQ, select-all or flashcard (only these are scored)`,
  warn,
);

/* ---- term coverage ----
   The point of the generator's inventory pass: every piece of jargon in the
   notes should end up with a definition. This is the check that catches a
   course which is internally consistent but only covers a third of the
   syllabus — the failure mode that looks fine until the exam. */
const definitions = items.filter((i) => i.type === 'definition');
if (expectedTerms && expectedTerms.length) {
  // A term counts as covered if a definition's `term` matches one of its
  // accepted spellings, either way round — "Km" should match a definition
  // titled "Km (Michaelis constant)".
  const defTerms = definitions.map((d) => norm(d.term ?? ''));
  const defTokenSets = defTerms.map((t) => tokens(t));
  const covers = (variants) =>
    variants.some((v) => {
      const want = tokens(v);
      if (!want.size) return false;
      return defTokenSets.some((have) => [...want].every((w) => have.has(w)));
    });
  const missing = expectedTerms.filter((variants) => !covers(variants));
  const covered = expectedTerms.length - missing.length;
  const pct = Math.round((covered / expectedTerms.length) * 100);
  const origin = termsPath ? 'terms file' : "the course's own declared inventory";
  check(
    missing.length === 0,
    `every expected term has a definition (${origin}) — ${covered}/${expectedTerms.length} (${pct}%)${missing.length ? `\n      uncovered: ${missing.map((v) => v[0]).join(', ')}` : ''}`,
  );
} else {
  warn.push(
    'no --terms file given and the course declares no metadata.inventory.terms — skipped jargon-coverage checking',
  );
}

/* ---- gradable coverage of the definitions ----
   Definitions are read, never scored. A term that only ever appears as a
   definition is shown to the student but never tested. */
if (definitions.length) {
  const gradableTexts = items
    .filter((i) => i.type === 'mcq' || i.type === 'multi' || i.type === 'flashcard')
    .map((i) => `${i.question ?? ''} ${i.front ?? ''} ${i.back ?? ''} ${(i.options ?? []).join(' ')} ${i.explanation ?? ''}`);
  const untested = definitions.filter((d) => !someTextCoversTerm(gradableTexts, d.term ?? ''));
  const testedPct = Math.round(((definitions.length - untested.length) / definitions.length) * 100);
  check(
    untested.length <= Math.floor(definitions.length * 0.25),
    `defined terms also appear in a gradable item — ${definitions.length - untested.length}/${definitions.length} (${testedPct}%)${untested.length ? `\n      never tested: ${untested.slice(0, 12).map((d) => d.term).join(', ')}${untested.length > 12 ? `, +${untested.length - 12} more` : ''}` : ''}`,
    warn,
  );
}

/* ---- diagrams ----
   A figure is drawn by the app from its `diagram`, points at the slide with
   `where`, or carries its own `svg`. Only the last has an svg to check: held to
   all three, a good Digestion file (2026-12-21) failed 20 times on figures the
   app draws fine, and real failures drown in that. */
for (const g of items.filter((i) => i.type === 'graphic')) {
  const svg = String(g.svg ?? '').trim();
  if (!svg) {
    // A kind and something in it, so an empty diagram does not pass as a
    // drawing; a curve needs neither, the app draws the normal one. Whether the app can draw it is the lecture check's
    // (`diagram-undrawable`), which has the app's own parser.
    const drawn = g.diagram?.kind === 'curve' || (typeof g.diagram?.kind === 'string' && Object.values(g.diagram).some((v) => v && typeof v === 'object' && Object.keys(v).length > 0));
    check(drawn || !!String(g.where ?? '').trim(), `${g.id}: has a diagram, a place on the slides (where) or an svg to show`);
    continue;
  }
  check(!/<script|\son[a-z]+\s*=|<foreignObject|href\s*=\s*["']?\s*(https?:|javascript:)/i.test(svg), `${g.id}: no script, event handlers or external refs in svg`);
  check(/viewBox/i.test(svg), `${g.id}: svg has a viewBox`);
  check(!!String(g.alt_text ?? '').trim(), `${g.id}: has alt_text`);
  // Only the root <svg> tag: a <rect width="40"> inside is a shape, not a
  // fixed canvas. (?<![-\w]) so `stroke-width="2"` isn't mistaken for one.
  const root = svg.match(/<svg\b[^>]*>/i)?.[0] ?? '';
  check(!/(?<![-\w])(width|height)\s*=\s*["']?\d/.test(root), `${g.id}: svg has no fixed pixel size (so it fills a phone screen)`, warn);
  check(/currentColor/i.test(svg), `${g.id}: svg uses currentColor (legible on the dark themes)`, warn);
}

/* ---- metadata honesty ---- */
if (course.metadata?.total_items !== undefined)
  check(course.metadata.total_items === items.length, `metadata.total_items (${course.metadata.total_items}) matches the real count (${items.length})`);
if (course.metadata?.item_counts) {
  const actual = {};
  for (const i of items) actual[i.type] = (actual[i.type] ?? 0) + 1;
  const declared = course.metadata.item_counts;
  const off = [...new Set([...Object.keys(actual), ...Object.keys(declared)])].filter((k) => (actual[k] ?? 0) !== (declared[k] ?? 0));
  check(off.length === 0, `metadata.item_counts matches reality${off.length ? ` — off on ${off.map((k) => `${k}: says ${declared[k] ?? 0}, really ${actual[k] ?? 0}`).join('; ')}` : ''}`);
}


/* ---- the owner's standing rules (docs/FEEDBACK.md, WORKING-WITH-ARSHAUM) ----
   Each of these reached him in a finished file on 2026-12-14/15 although the
   generator prompt already forbade it. A rule in the prompt is not a check, so
   these run on every file before it is handed over. They read only the text a
   student sees, never source_excerpt (the slide's own words). */
const SKIP_KEYS = new Set(['id', 'source_excerpt', 'source', 'source_range', 'svg', 'on_figure', 'section_id', 'source_page']);
const studentText = (node, out = [], key = '') => {
  if (typeof node === 'string') { if (!SKIP_KEYS.has(key)) out.push(node); }
  else if (Array.isArray(node)) node.forEach((v) => studentText(v, out, key));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) if (!SKIP_KEYS.has(k)) studentText(v, out, k);
  return out;
};
const textOf = (i) => studentText(i).join(' ‖ ');
const units = [...items, ...(Array.isArray(course.figures) ? course.figures : []), ...sections.flatMap((s) => (Array.isArray(s.figures) ? s.figures : []))];
const hits = (re) => units.filter((u) => re.test(textOf(u))).map((u) => u.id ?? '(no id)');

// PDF page numbers mean nothing in his OneNote; slides are what he can find.
const pageRefs = hits(/\b(page|pp?\.|pg\.?)\s*\d+/i);
check(pageRefs.length === 0, `no PDF "page N" in student text (cite slides)${pageRefs.length ? ` — ${pageRefs.join(', ')}` : ''}`);
// The passage shown under each card: a "(Part 2, page 7)" there was put in by
// whoever made the file, not by the slide, and on a card from a slide it points nowhere
// (6 cards of a file whose other references had all been turned into slides).
const pagedPassages = items.filter((i) => /\bslides?\s*\d/i.test(String(i.source_page ?? '')) && /\((?:part\s*\d+,\s*)?page\s*\d+\)/i.test(String(i.source_excerpt ?? ''))).map((i) => i.id);
check(pagedPassages.length === 0, `passages under the cards point to slides, not PDF pages${pagedPassages.length ? ` — ${pagedPassages.join(', ')}` : ''}`);
// The app prints source_page under each item ("From your notes, page N"). A
// manual's or printed notes' page is real; a page of a slide-deck PDF is not.
const pagedSources = items.filter((i) => /\b(page|pp?\.|pg\.?)\s*\d+/i.test(String(i.source_page ?? ''))).length;
check(pagedSources === 0, `source_page cites slides${pagedSources ? ` — ${pagedSources} items cite "page N": fine for a manual or printed notes, wrong for a slide deck` : ''}`, warn);
// Stacked slides were called "left"/"right".
const sideRefs = hits(/\b(left|right)(-hand)?\s+(graph|panel|slide|figure|image|diagram|picture|plot)\b/i);
check(sideRefs.length === 0, `no "left/right graph" wording (his pages stack slides top to bottom)${sideRefs.length ? ` — ${sideRefs.join(', ')}` : ''}`, warn);
// Written answers never show a figure in Review, Practice or the quiz.
const figureAbove = items.filter((i) => i.type === 'problem' && /\b(figure|graph|diagram) (above|below|shown)\b|\bthe (figure|graph) above\b/i.test(textOf(i))).map((i) => i.id);
check(figureAbove.length === 0, `no written answer points at a figure "above" (the app shows none there)${figureAbove.length ? ` — ${figureAbove.join(', ')}` : ''}`);
// Plain stand-ins for course terms, flagged only when the item's own slide text
// does not use the plain word (his Digestion slide does say "one-way gut").
const STANDINS = [/\bS[- ]curve\b|\bS[- ]shaped\b/i, /\bone[- ]way\b/i];
const standins = items.filter((i) => STANDINS.some((re) => re.test(textOf(i)) && !re.test(String(i.source_excerpt ?? '')))).map((i) => i.id);
check(standins.length === 0, `course terms, not plain stand-ins the slide doesn't use (S curve, one-way)${standins.length ? ` — check: ${standins.join(', ')}` : ''}`, warn);
// Two questions in one stem: a recall pair is a flaw, an integrated
// cause-then-effect or comparison is wanted. Listed for a person to judge.
// Same rule as the app's lecture check (lib/checks/courseHealth asksTwoThings):
// an integrated second half (the answer joins with so/because/which or a colon)
// and a short comparison tail pass.
const LINKED = /\b(so|because|therefore|thus|hence|which|meaning|unless|as a result|so that|since)\b/i;
const asksTwo = (q, right) => {
  const joined = q.match(/,\s*and\s+(what|how|which|when|where|who)\b([^?]*)\?\s*$/i);
  if (!joined && (q.match(/\?/g)?.length ?? 0) < 2) return false;
  if (joined && joined[2].trim().split(/\s+/).filter(Boolean).length <= 4) return false;
  return !LINKED.test(right) && !right.includes(':');
};
const twoStems = mcqs.filter((m) => asksTwo(m.question ?? '', m.options?.[m.correct_index] ?? '')).map((m) => m.id);
check(twoStems.length === 0, `no two-part stems${twoStems.length ? ` — judge each: recall pair (fix) or integrated/comparison (keep): ${twoStems.join(', ')}` : ''}`, warn);
// The right answer standing out by length.
const longest = mcqs.filter((m) => Array.isArray(m.options) && m.options.length > 1 && m.options.every((o, k) => k === m.correct_index || String(o).length < String(m.options[m.correct_index]).length));
const share = mcqs.length ? longest.length / mcqs.length : 0;
check(!(mcqs.length >= 16 && share > 0.35), `right answer is the longest option in ${longest.length}/${mcqs.length} MCQs (${Math.round(share * 100)}%; over 35% is a tell)`, warn);
// A question that names a term the lecture only defines in a later section:
// Learn asks it before the term is read (his Respiration example, 12-14).
// Same rule as the app's lecture check (lib/checks/askedBeforeTaught): the
// stem only, names matched as phrases, one-word names of six letters or more,
// short abbreviations only in capitals, a lecture's subject terms left out.
{
  const words = (s) => norm(s).split(' ').filter(Boolean).map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  const has = (t, n) => {
    for (let k = 0; k + n.length <= t.length; k++) if (n.every((w, j) => t[k + j] === w)) return true;
    return false;
  };
  const ordered = sections.map((s, k) => ({ s, k })).sort((a, b) => (a.s.order ?? 0) - (b.s.order ?? 0) || a.k - b.k).map(({ s }) => s);
  const defs = [];
  const asks = [];
  ordered.forEach((s, at) =>
    (s.items ?? []).forEach((i) => {
      if (i.set_aside) return;
      if (i.type === 'definition') {
        const term = String(i.term ?? '');
        const inner = [...term.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim());
        const names = [term, term.replace(/\([^)]*\)/g, ' '), ...inner, ...(i.also_known_as ?? [])].flatMap((n) => {
          const w = words(n);
          if (w.length > 1 || (w.length === 1 && w[0].length >= 6)) return [{ w }];
          if (w.length === 1 && /^[A-Z0-9α-ω+-]{2,5}$/.test(n)) return [{ w, caps: n }];
          return [];
        });
        defs.push({ id: i.id, key: norm(term), names, at });
        return;
      }
      const text = i.type === 'mcq' || i.type === 'multi' || i.type === 'problem' ? i.question : i.type === 'flashcard' ? i.front : null;
      if (text) asks.push({ id: i.id, text: String(text), w: words(text), at });
    }),
  );
  const named = asks.map((a) => defs.filter((d) => d.names.some((n) => (n.caps ? new RegExp(`(^|[^A-Za-z0-9])${n.caps.replace(/[+]/g, '\\+')}([^A-Za-z0-9]|$)`).test(a.text) : has(a.w, n.w)))));
  const count = new Map();
  for (const l of named) for (const d of l) count.set(d.id, (count.get(d.id) ?? 0) + 1);
  const first = new Map();
  for (const d of defs) first.set(d.key, Math.min(first.get(d.key) ?? Infinity, d.at));
  const early = asks.flatMap((a, k) => {
    const ahead = named[k].filter((d) => (count.get(d.id) ?? 0) <= asks.length * 0.15 && first.get(d.key) > a.at);
    return ahead.length ? [`${a.id} (section ${a.at + 1}) names ${ahead.map((d) => `"${d.key}" (section ${first.get(d.key) + 1})`).join(', ')}`] : [];
  });
  check(early.length === 0, `no question names a term defined only in a later section${early.length ? ` — move the question to the term's section, or the definition earlier: ${early.join('; ')}` : ''}`, warn);
}

/* ---- hard questions (the rules that came from his PSYC test 1) ----
   The prompt has said all of this since 2026-12-13 and files still broke it
   (2026-12-21: 8 of 22 hard questions in one finished lecture rested on one
   passage), so it is checked here with or without a plan in the file. What a
   script cannot see, whether two quoted passages are really joined, is listed
   for a person to read. */
const live = mcqs.filter((m) => !m.set_aside && Array.isArray(m.options) && m.options.length > 1);
const hard = live.filter((m) => m.difficulty === 'hard');
const quotes = (m) => String(m.source_excerpt ?? '').split(/\s*(?:…|\.\.\.)\s*/).filter((q) => q.trim());
/** The slides a source_page names, "Part 2, slides 3–4" as 2:3 and 2:4. */
const placesOf = (page) => {
  const out = new Set();
  let part = '';
  for (const seg of String(page ?? '').split(/[;,]/)) {
    part = seg.match(/\bpart\s*(\d+)/i)?.[1] ?? part;
    for (const [, a, b] of seg.replace(/\bpart\s*\d+/gi, '').matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?/g)) {
      const from = Number(a);
      for (let n = from; n <= Math.min(Number(b ?? a), from + 50); n++) out.add(`${part}:${n}`);
    }
  }
  return out;
};
// Two quotes, always; from one slide, each must say something of its own.
const twoPassages = (m) => {
  const q = quotes(m);
  // Some files name the second slide beside its quote: "… (Part 2, slide 2) …".
  const beside = [...String(m.source_excerpt ?? '').matchAll(/\(((?:part|slide|page)[^)]*\d)\)/gi)].map(([, at]) => at);
  return q.length > 1 && (placesOf([m.source_page, ...beside].join('; ')).size > 1 || q.filter((t) => norm(t).split(' ').length >= 4).length > 1);
};
const onePlace = hard.filter((m) => !twoPassages(m)).map((m) => m.id);
check(onePlace.length === 0, `every hard MCQ quotes two passages (${hard.length} hard)${onePlace.length ? ` — ${onePlace.length} rest on one: build the join or mark it medium: ${onePlace.join(', ')}` : ''}`);
if (live.length >= 16) check(hard.length >= live.length * 0.25 - 0.5, `at least one MCQ in four is hard (${hard.length}/${live.length})`);

const strictlyLongest = (m) => m.options.every((o, k) => k === m.correct_index || String(o).length < String(m.options[m.correct_index]).length);
const hardLongest = hard.filter(strictlyLongest).map((m) => m.id);
if (hard.length >= 4) {
  // Counted apart from the whole lecture, which hid it: a 2026-12-17 draft had
  // the right answer longest on 17 of its 23 hard questions.
  // Under eight, one or two is chance: three, and more than half.
  const over = hard.length >= 8 ? hardLongest.length > hard.length * 0.35 : hardLongest.length >= 3 && hardLongest.length > hard.length / 2;
  check(!over, `right answer is the longest option in ${hardLongest.length}/${hard.length} hard MCQs${over ? ` — make a wrong chain as long: ${hardLongest.join(', ')}` : ''}`);
}

const COMMON = new Set('the and are for with from into than then their they them which what when how why does not can only more less most also but both each all any some other others same while where there these those has have had was were will would could should may might very much many just like such about over under per via because your you its that this'.split(' '));
const contentOf = (t) => new Set(norm(t).split(' ').filter((w) => w.length > 2 && !COMMON.has(w)).map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)));
const without = (a, b) => new Set([...a].filter((w) => !b.has(w)));
const shared = (a, b) => [...a].filter((w) => b.has(w)).length;
// The right option is the slide's sentence and no wrong one is built from any
// slide's words. A wrong option may echo another slide: the prompt asks for that.
const slides = items.map((i) => contentOf(i.source_excerpt ?? ''));
const echoing = live.filter((m) => {
  const asked = contentOf(m.question ?? '');
  const opts = m.options.map((o) => without(contentOf(o), asked));
  const right = shared(contentOf(m.source_excerpt ?? ''), opts[m.correct_index] ?? new Set());
  if (right < 3) return false;
  return opts.every((o, k) => k === m.correct_index || slides.every((s) => right >= shared(s, o) + 3));
});
// Listed, not failed: a wrong option joined from two slides' words is hard to
// tell from an invented one (a fresh reviewer, 2026-12-21). Hard ones first.
const echoIds = [...echoing].sort((a, b) => Number(b.difficulty === 'hard') - Number(a.difficulty === 'hard')).map((m) => m.id);
check(echoIds.length === 0, `no MCQ whose right option alone repeats the slides' wording${echoIds.length ? ` — read, hard ones first: ${echoIds.join(', ')}` : ''}`, warn);

const wrongReasons = (m) => (Array.isArray(m.distractor_rationale) ? m.distractor_rationale : []).filter((_, k) => k !== m.correct_index).map((r) => String(r ?? '').trim());
const noReason = live.filter((m) => wrongReasons(m).some((r) => !r)).map((m) => m.id);
check(noReason.length === 0, `every wrong option says why it is wrong${noReason.length ? ` — empty in: ${noReason.join(', ')}` : ''}`);
const diagnosing = live.filter((m) => wrongReasons(m).some((r) => /\b(picked|chosen) by\b.{0,30}\b(students?|someone|anyone)\b/i.test(r))).map((m) => m.id);
check(diagnosing.length === 0, `wrong-option notes teach, never "picked by a student who…"${diagnosing.length ? ` — ${diagnosing.join(', ')}` : ''}`);
// Only wording that can mean nothing else: "the slide" may be under a microscope.
const cued = live.filter((m) => /\b(the lecture|this lecture|your (lecture|notes|slides)) (say|state|list|show|predict|describe|give|mention)s?\b|\b(do|does|did) (the lecture|this lecture|your (lecture|notes|slides))\b|\baccording to (the|this|your) (lecture|notes|slides)\b|\b(listed|given|shown) (in|on) (the lecture|this lecture|your (lecture|notes|slides))\b/i.test(m.question ?? '')).map((m) => m.id);
check(cued.length === 0, `no stem asks about the lecture or slides instead of the subject${cued.length ? ` — ${cued.join(', ')}` : ''}`);

// A second quote that shares nothing with the question or its answer was
// probably stapled on. About half of those it lists are real, so it only says
// which hard questions to read first.
const stapled = hard.filter((m) => {
  const q = quotes(m).map(contentOf);
  if (q.length < 2) return false;
  const used = new Set([...contentOf(m.question ?? ''), ...contentOf(m.options[m.correct_index] ?? '')]);
  const join = (l) => new Set(l.flatMap((s) => [...s]));
  return !q.slice(1).some((_, k) => {
    const [a, b] = [join(q.slice(0, k + 1)), join(q.slice(k + 1))];
    return shared(without(a, b), used) > 0 && shared(without(b, a), used) > 0;
  });
}).map((m) => m.id);
check(stapled.length === 0, `every hard MCQ uses both its passages${stapled.length ? ` — read these first, could one passage alone answer it? ${stapled.join(', ')}` : ''}`, warn);

/* ---- the forms of the student's own example questions ----
   The prompt lists them (Pass 2) but the list never reaches the file, so only
   the examples themselves can show whether the lecture used them. Any class:
   the forms are read off whatever questions the student gave. */
// "What happens when insulin is not released?" asks nothing negative.
const quietNot = (q) => !/\b(NOT|EXCEPT)\b/.test(q.stem) && /^[^,?]*\b(which|what)\b(?:(?!\b(?:but|when|if|that|who|because|while|after|before|where|once|unless)\b)[^,?])*\b(not|cannot|except)\b/i.test(q.stem);
const FORMS = {
  'a blank to fill': (q) => /_{2,}/.test(q.stem),
  'NOT or EXCEPT': (q) => /\b(NOT|EXCEPT)\b/.test(q.stem) || quietNot(q),
  'a None or All option': (q) => q.options.some((o) => /^\W*(?:[a-e][.)]\s*)?(none|all) of (the (above|other options)|these)\b/i.test(o)),
  'five options': (q) => q.options.length === 5,
};
const NONE_ALL = FORMS['a None or All option'];
const made = live.map((m) => ({ stem: String(m.question ?? ''), options: m.options.map(String), right: m.correct_index }));
const readExamples = (text) => {
  const lines = text.split('\n').map((l) => l.trim()).filter((l) => l && !/^(ans(wers?)?|correct( answer)?|key|solution|explanation)\b\s*(?:[:=]|is\b|\(?[a-f]\)?\.?$)|^page \d+/i.test(l));
  const LETTER = /^\(?[a-f][.):]\s+/i;
  const blocks = [];
  for (const line of lines) {
    const start = line.match(/^(?:Q|Question)?\s*\d+\s*[.):](?!\d)\s*(.+)/i);
    if (start) blocks.push([start[1]]);
    else blocks.at(-1)?.push(line);
  }
  // A written question's answer key is lines too, with their marks: "(.5)", "(1)".
  const marked = /\(\s*\d*\.?\d+\s*(marks?|points?)?\)\s*$/i;
  return blocks
    .map(([stem, ...rest]) => {
      if (rest.filter((l) => LETTER.test(l)).length < 3) {
        // No letters: a later line that closes the question still belongs to it.
        const end = rest.slice(0, -3).findLastIndex((l) => /[?:]$|_{2,}/.test(l));
        return { stem: [stem, ...rest.slice(0, end + 1)].join(' '), options: rest.slice(end + 1) };
      }
      // Lettered: a line with no letter carries on the one before it.
      const joined = [stem];
      for (const l of rest) if (LETTER.test(l)) joined.push(l.replace(LETTER, '')); else joined[joined.length - 1] += ` ${l}`;
      return { stem: joined[0], options: joined.slice(1) };
    })
    .filter((b) => b.options.length >= 3 && b.options.length <= 6 && !b.options.some((l) => marked.test(l)));
};
const hidden = live.filter((m) => quietNot({ stem: String(m.question ?? '') })).map((m) => m.id);
check(hidden.length === 0, `a negative question says NOT or EXCEPT in capitals${hidden.length ? ` — easy to misread: ${hidden.join(', ')}` : ''}`, warn);
const examples = examplesPath ? readExamples(fs.readFileSync(examplesPath, 'utf8')) : [];
if (examplesPath && examples.length < 5) {
  fail.push(`--examples: found ${examples.length} multiple-choice questions, too few to compare (number each question, one option a line)`);
} else if (examples.length && made.length >= 16) {
  for (const [name, is] of Object.entries(FORMS)) {
    const theirs = examples.filter(is).length;
    if (theirs < 2) continue;
    // A test may write "not" small; a lecture may not, so it earns nothing here.
    const ours = made.filter((q) => is(q) && !(name === 'NOT or EXCEPT' && quietNot(q))).length;
    const pct = (n, of) => `${Math.round((100 * n) / of)}%`;
    // Half their rate: the harder joined questions come on top (the prompt).
    check(ours / made.length >= theirs / examples.length / 2, `${name}: ${ours}/${made.length} (${pct(ours, made.length)}) against ${theirs}/${examples.length} (${pct(theirs, examples.length)}) in the student's examples; at least half their rate`);
  }
}
const noneAll = made.filter(NONE_ALL);
const noneRight = noneAll.filter((q) => NONE_ALL({ options: [q.options[q.right] ?? ''] })).length;
if (noneAll.length >= 4) check(noneRight > 0 && noneRight < noneAll.length, `a None or All option is sometimes right and sometimes not (right in ${noneRight} of ${noneAll.length})`, warn);

/* ---- report ---- */
const byType = {};
for (const i of items) byType[i.type] = (byType[i.type] ?? 0) + 1;
console.log(`\n${course.metadata?.title ?? '(untitled)'} — ${sections.length} sections, ${items.length} items`);
console.log(`  ${Object.entries(byType).map(([k, v]) => `${v} ${k}`).join(', ') || '(no items)'}`);

console.log(`\nPASS (${pass.length})`);
for (const m of pass) console.log(`  ✓ ${m}`);
if (warn.length) {
  console.log(`\nWARN (${warn.length})`);
  for (const m of warn) console.log(`  ! ${m}`);
}
if (fail.length) {
  console.log(`\nFAIL (${fail.length})`);
  for (const m of fail) console.log(`  ✗ ${m}`);
}
console.log(fail.length ? `\n${fail.length} hard failure(s).` : '\nNo hard failures.');

// Note: this cannot tell you whether an MCQ's correct_index points at the
// genuinely correct option — that needs a human (or the source) to read. It
// checks the contract, not the truth of the answer.
process.exit(fail.length ? 1 : 0);
