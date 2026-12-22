/**
 * Proves a change or a course file in the real app, the way the owner meets
 * it: a phone (390 px, touch), light and dark, every way to study, several
 * taps in a row in each, and a check of every screen for what a screenshot
 * can hide.
 *
 *   npm run build && node scripts/app-check.mjs [--course <file>] [--out <dir>]
 *                       [--taps 5] [--only learn,quiz] [--desktop] [--url <site>]
 *
 * --course  a .study.json to import (default: the made-up test course).
 *           For a course for the owner, give the real file.
 * --taps    how many taps to walk into each study mode (default 5).
 * --only    a comma list of screen names, to re-run only what failed.
 * --desktop also walk at 1280 px (the owner studies on a PC too).
 * --finish  also take a quiz and a practice test to the end, as CI does
 *           before every merge (the grading report's guard: open every
 *           page, finish a sitting, take a test, on a real-sized lecture).
 * --url     check a running site instead of dist/, e.g. the live one
 *           (https://lilshaum.github.io/study-app/) after a merge.
 *
 * Writes into <out>: every screenshot, `sheet-light.png` and
 * `sheet-dark.png` (every screen on one page, to look at first),
 * `figures-light.png` and `figures-dark.png` (every figure in the lecture,
 * turned one by one on its figures page at phone width), and
 * `report.md` (what it walked, and every problem it found). It exits 1 when
 * it finds a problem, so a script can gate on it.
 *
 * What it checks on every screen, beyond the picture:
 * - errors the page throws or logs;
 * - a page wider than the phone (sideways scrolling);
 * - figure labels drawn on top of each other (SVG text boxes that overlap);
 * - a study mode that would not move when tapped (stuck);
 * - a way to study its button does not open: each is opened by tapping
 *   from the page a student is on, never by its address.
 * It does not judge taste, teaching or accuracy: a person or a fresh-eyes
 * critic still looks at the sheets (the app-check skill says how).
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, FIXTURE, serveDist, launchBrowser, openPage, capture, importCourse, MAX_SHOT_PX } from './lib/harness.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const COURSE = path.resolve(opt('course', FIXTURE));
const OUT = path.resolve(opt('out', path.join(ROOT, 'app-check')));
const TAPS = Number(opt('taps', 5));
const ONLY = opt('only', '') ? new Set(opt('only', '').split(',')) : null;
const MAX_FIGURES = 60;
const SIZES = args.includes('--desktop') ? ['phone', 'desktop'] : ['phone'];
const FINISH = args.includes('--finish');
/** Taps allowed to reach the end of a sitting or a test before it counts as stuck. */
const MAX_TO_END = 400;

/** Screens to look at once. */
const STILLS = (id) => [
  ['library', ''],
  ['course', `#/study/${id}`],
  ['figures', `#/study/${id}/diagrams`],
  ['glossary', `#/study/${id}/glossary`],
  ['progress', `#/study/${id}/progress`],
  ['browse', `#/session/${id}/browse`],
  ['help', '#/help'],
  ['settings', '#/settings'],
  ['account', '#/account'],
];

/** Ways to study, each walked tap by tap, and each opened the way a student
    opens it: from the page they are on, by tapping its button, never by its
    address. Opened by address, a button that led somewhere else went unseen:
    on 2026-12-20 every Flashcards button opened a plain Practice sitting
    while the deck itself, typed in, passed. `taps` is what is tapped in turn
    from `from`; `lands` is the address it must reach, and `shows` a mark the
    screen must carry once there. */
const WALKS = (id) => [
  { name: 'learn', from: `#/study/${id}`, taps: [/^Learn\b/], lands: `#/session/${id}/learn` },
  { name: 'today', from: `#/study/${id}`, taps: [/^start\b/i], lands: `#/session/${id}/today` },
  // A quiz of only the questions: the lecture page's Multiple choice row.
  { name: 'quiz', from: `#/study/${id}`, taps: [/^Multiple choice\b/], lands: `#/session/${id}/practice?` },
  // The deck (the owner, 2026-12-06), from both its buttons: Got it takes a card out, Missed it puts it at the back.
  { name: 'flashcards', from: `#/study/${id}`, taps: [/^Flashcards\b/], lands: `#/session/${id}/flashcards`, shows: '[data-deck-top]' },
  { name: 'deck', from: `#/study/${id}/practice`, taps: [/^Flashcards\b/], lands: `#/session/${id}/flashcards`, shows: '[data-deck-top]' },
  { name: 'adaptive', from: `#/study/${id}`, taps: [/^Adaptive quiz\b/, /^start$/i], lands: `#/session/${id}/adaptive` },
  { name: 'practice', from: `#/study/${id}`, taps: [/^Practice(?! test)\b/], lands: `#/study/${id}/practice` },
  { name: 'test', from: `#/study/${id}`, taps: [/^Practice test$/], lands: `#/study/${id}/test` },
];

/** Opens a walk by tapping, as a student would. Returns what went wrong, or
    null; `missing` when the page offers no such button (a lecture with no
    flashcards has no Flashcards row, and that is right). */
async function openWalk(p, url, walk) {
  await p.goto(url + walk.from);
  await p.waitForTimeout(600);
  for (const name of walk.taps) {
    const el = p.locator('main').getByRole('link', { name }).or(p.locator('main').getByRole('button', { name })).filter({ visible: true }).first();
    if (!(await el.count())) return { missing: `no "${name.source.replace(/[\\^$]|\(\?!.*?\)/g, '')}" to tap on ${walk.from || 'the library'}` };
    await el.click();
    await p.waitForTimeout(600);
  }
  const at = '#' + (p.url().split('#')[1] ?? '');
  if (!at.startsWith(walk.lands)) return { wrong: `tapping it opened ${at.split('?')[0]}, not ${walk.lands.replace(/\?$/, '')}` };
  if (walk.shows && !(await p.locator(walk.shows).count())) return { wrong: `it opened ${walk.lands} without ${walk.shows} on screen` };
  return null;
}

/** What a student would tap next, most specific first. An answer option is
    picked (the second, so some answers are wrong and their feedback shows),
    then checked; otherwise the screen's way forward. */
const FORWARD = [
  /^Check answer$/, /^Flip card$/, /^Start reading$/, /^Start\b/, /^Begin\b/,
  /^Continue\b/, /^Next\b/, /^Missed it/, /^I don.t know$/,
  // A figure task's own way on: sketched, sent, run (the walker stopped at a sketch, 12-20).
  /^Show the real\b/, /^Send$/, /^Run it\b/, /^Run the cycle$/,
];

/** Taking a walk to the end: the way on, wherever it sits (a test's Next and
    "See my score" are in the thumb bar, outside main), before "I don't know". */
const TO_END = [
  /^Check answer$/, /^Flip card$/, /^Start reading$/, /^Start\b/, /^Begin\b/, /^Continue\b/,
  /^Next\b/, /^Finish$/, /^Finish and mark it$/, /^See my score$/, /^Missed it/, /^Skip$/, /^I don.t know$/,
];

/** The end of a walk taken to the end: a sitting's "… finished" page, or the
    test's marked results. */
const ENDS = {
  quiz: async (p) => (await p.locator('main h1').filter({ hasText: /finished$/ }).count()) > 0,
  test: async (p) => (await p.locator('main h2').filter({ hasText: /^By section$/ }).count()) > 0,
};

async function tap(p, names = FORWARD, scope = 'main') {
  const options = p.locator('main [role=radio]').filter({ visible: true });
  const picked = await options.evaluateAll((els) => els.some((e) => e.getAttribute('aria-checked') === 'true'));
  const n = await options.count();
  if (n && !picked) {
    await options.nth(Math.min(1, n - 1)).click();
    await p.waitForTimeout(150);
  }
  // A moving figure that asks "where does it go?" is answered by tapping a
  // place on it (SceneView), not an option.
  const places = p.locator('main svg [data-place][role=button]').filter({ visible: true });
  const m = n ? 0 : await places.count();
  if (m) {
    const label = await places.nth(Math.min(1, m - 1)).getAttribute('aria-label');
    await places.nth(Math.min(1, m - 1)).click();
    return `place ${label}`;
  }
  for (const name of names) {
    for (const role of ['button', 'link']) {
      const el = p.locator(scope).getByRole(role, { name }).filter({ visible: true }).first();
      if (!(await el.count()) || (await el.isDisabled())) continue;
      const label = (await el.innerText()).split('\n')[0].trim();
      await el.click();
      return label;
    }
  }
  return null;
}

/** Runs in the page: the labels of one figure (an SVG) drawn on top of each
    other. Injected into every page as window.__labelOverlaps. */
function labelOverlaps(svg) {
  const found = [];
  const boxes = [...svg.querySelectorAll('text')]
    .filter((t) => t.textContent.trim() && getComputedStyle(t).visibility !== 'hidden' && Number(getComputedStyle(t).opacity) > 0.05)
    .map((t) => ({ text: t.textContent.trim().slice(0, 40), r: t.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 1 && r.height > 1);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].r, b = boxes[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      // Two labels on one line with no gap read as one jammed phrase
      // ("valve closesmouth closes", Respiration, 12-17), so a gap under 4px
      // counts; boxes on different lines only when their ink overlaps. A
      // first version counted only overlaps over a fifth of the smaller
      // label and missed both kinds a student sees.
      const sameLine = h > 0.5 * Math.min(a.height, b.height);
      if (sameLine ? w > -4 : w > 3 && h > 3) found.push(`figure labels touch or overlap: "${boxes[i].text}" and "${boxes[j].text}"`);
    }
  }
  return found;
}

/** Runs in the page: a figure's words a student cannot read, because they
    run off its edge (a cause chain with five parts side by side lost "Motor
    neuron" and "Airway diameter" off a phone, Respiration, 12-18) or are
    drawn too small (three stacked graphs in one hand-drawn picture came out
    at 7px). Injected into every page as window.__figureFaults. */
function figureFaults(plate) {
  const found = [];
  const box = plate.getBoundingClientRect();
  plate.querySelectorAll('[data-diagram] button, svg text').forEach((n) => {
    const t = n.textContent.trim();
    const r = n.getBoundingClientRect();
    if (!t || r.width < 1 || getComputedStyle(n).visibility === 'hidden' || Number(getComputedStyle(n).opacity) < 0.05) return;
    const own = n.closest('[data-diagram]')?.getBoundingClientRect();
    // A drawing too wide to read at phone width scrolls sideways (HandDrawnFigure): its words run past the edge on purpose.
    const off = !n.closest('[data-scrolls]') && (r.left < box.left - 2 || r.right > box.right + 2 || (own && (r.top < own.top - 2 || r.bottom > own.bottom + 2)));
    if (off) found.push(`figure words cut off at the edge: "${t.slice(0, 40)}"`);
    else if (n.tagName.toLowerCase() === 'text' && r.height < 10) found.push(`figure words too small to read (${r.height.toFixed(0)}px high): "${t.slice(0, 40)}"`);
  });
  // A part's name wider than its own rule runs into the name beside it ("Chymotrypsinogen" over "Procarboxypeptidase", 12-21).
  plate.querySelectorAll('[data-diagram] [data-part]').forEach((n) => {
    // The words that show: scrollWidth would count a small name's wider tap area, and a screen reader's words are clipped.
    let [left, right] = [Infinity, -Infinity];
    const words = document.createRange();
    const texts = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      if (texts.currentNode.parentElement.closest('.sr-only')) continue;
      words.selectNodeContents(texts.currentNode);
      const r = words.getBoundingClientRect();
      if (r.width) [left, right] = [Math.min(left, r.left), Math.max(right, r.right)];
    }
    if (right - left > n.clientWidth + 1) found.push(`a name wider than its place, so it runs into its neighbour: "${n.textContent.trim().slice(0, 40)}"`);
  });
  return [...new Set(found)];
}

/** Runs in the page: what a screenshot can hide. Figures are checked where
    they appear too, not only on the figures page: the same figure can be
    laid out narrower in Browse or Learn, and collide only there. */
function inspect() {
  const found = [];
  const doc = document.documentElement;
  if (doc.scrollWidth > window.innerWidth + 1) {
    found.push(`wider than the screen: ${doc.scrollWidth}px on a ${window.innerWidth}px screen`);
  }
  document.querySelectorAll('svg').forEach((svg) => found.push(...window.__labelOverlaps(svg)));
  document.querySelectorAll('figure').forEach((f) => found.push(...window.__figureFaults(f)));
  return found;
}


fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const served = opt('url', '') ? null : await serveDist();
const url = opt('url', '') || served.url;
const browser = await launchBrowser();
const rows = [];
const want = (name) => !ONLY || ONLY.has(name);

for (const size of SIZES) {
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await openPage(browser, size, { colorScheme: theme });
    let errors = [];
    p.on('pageerror', (e) => errors.push(`page error: ${e.message.split('\n')[0]}`));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(`console error: ${m.text().slice(0, 160)}`); });
    await p.addInitScript(`window.__labelOverlaps = ${labelOverlaps.toString()}`);
    await p.addInitScript(`window.__figureFaults = ${figureFaults.toString()}`);
    const id = await importCourse(p, url, COURSE);

    const shoot = async (name, note) => {
      const file = `${size}-${theme}-${name}.png`;
      const { clipped, tall } = await capture(p, path.join(OUT, file));
      const problems = [...errors, ...(await p.evaluate(inspect))];
      // Browse shows every item at once, so a clipped Browse is expected.
      if (clipped) note += ` (page is ${tall}px; the shot has the top ${MAX_SHOT_PX}px)`;
      errors = [];
      rows.push({ size, theme, name, file, note, problems });
      process.stdout.write(`  ${file}${problems.length ? `  ⚠ ${problems.length}` : ''}\n`);
    };

    console.log(`${size}, ${theme}:`);
    for (const [name, hash] of STILLS(id)) {
      if (!want(name)) continue;
      await p.goto(url + hash);
      await shoot(name, 'opened');
    }
    // Every figure in the lecture, one by one, turned with Next on the
    // figures page as a student turns them: the picture to look at, and its
    // labels checked.
    if (want('figures')) {
      await p.goto(url + `#/study/${id}/diagrams`);
      await p.waitForTimeout(800);
      const next = p.locator('main').getByRole('button', { name: /^Next/ }).filter({ visible: true }).first();
      for (let i = 0; i < MAX_FIGURES; i++) {
        const plate = p.locator('main figure').filter({ visible: true }).first();
        if (!(await plate.count())) break;
        await plate.scrollIntoViewIfNeeded();
        await p.waitForTimeout(300);
        const file = `${size}-${theme}-figure-${String(i + 1).padStart(2, '0')}.png`;
        await plate.screenshot({ path: path.join(OUT, file) });
        const title = (await plate.innerText()).split('\n').slice(0, 3).join(' ').slice(0, 70);
        const problems = [...errors, ...(await plate.evaluate((el) =>
          [...[...el.querySelectorAll('svg')].flatMap((svg) => window.__labelOverlaps(svg)), ...window.__figureFaults(el)]))];
        errors = [];
        // A moving figure is checked at every step, not only at rest: its things
        // land on names mid-way (300 mOsm over "Proximal tubule", 12-20). Steps
        // play at once with reduced motion; a step with a fault gets its own shot.
        const start = plate.getByRole('button', { name: /^Start$/ });
        if (await start.count()) {
          await p.emulateMedia({ reducedMotion: 'reduce' });
          await start.click();
          for (let k = 1; k <= 30; k++) {
            await p.waitForTimeout(350);
            const at = await plate.evaluate((el) => [...el.querySelectorAll('svg')].flatMap((svg) => window.__labelOverlaps(svg)));
            if (at.length) {
              const shot = `${size}-${theme}-figure-${String(i + 1).padStart(2, '0')}-step-${k}.png`;
              await plate.screenshot({ path: path.join(OUT, shot) });
              problems.push(...at.map((x) => `step ${k} (${shot}): ${x}`));
            }
            const more = plate.getByRole('button', { name: /^Next step$/ });
            if (!(await more.count())) break;
            await more.click();
          }
          await p.emulateMedia({ reducedMotion: null });
        }
        rows.push({ size, theme, name: `figure ${i + 1}`, file, note: title, problems, figure: true });
        process.stdout.write(`  ${file}${problems.length ? `  ⚠ ${problems.length}` : ''}\n`);
        if (!(await next.count()) || (await next.isDisabled())) break;
        await next.click();
      }
    }
    for (const walk of WALKS(id)) {
      const { name } = walk;
      if (!want(name)) continue;
      const fault = await openWalk(p, url, walk);
      if (fault?.missing) { rows.push({ size, theme, name, file: '', note: `not walked: ${fault.missing}`, problems: [], skipped: true }); continue; }
      if (fault) errors.push(fault.wrong);
      await shoot(`${name}-0`, `opened by tapping from ${{ [`#/study/${id}`]: 'the lecture page', [`#/study/${id}/practice`]: 'the Practice page' }[walk.from] ?? (walk.from || 'the library')}`);
      let stuck = 0;
      for (let step = 1; step <= TAPS; step++) {
        const before = await p.evaluate(() => document.querySelector('main')?.innerText ?? '');
        const did = await tap(p);
        await p.waitForTimeout(400);
        const after = await p.evaluate(() => document.querySelector('main')?.innerText ?? '');
        if (!did) { errors.push('nothing a student could tap to go on'); await shoot(`${name}-${step}`, 'no way forward'); break; }
        if (before === after && ++stuck >= 2) errors.push(`tapping "${did}" changed nothing, twice`);
        await shoot(`${name}-${step}`, `after "${did}"`);
      }
    }
    // A quiz and a test taken to the end, once (light theme): the screens a
    // few taps never reach, the result pages, broke unseen before.
    for (const walk of FINISH && theme === 'light' ? WALKS(id).filter((w) => ENDS[w.name]) : []) {
      const { name } = walk;
      if (!want(name)) continue;
      const fault = await openWalk(p, url, walk);
      if (fault) { errors.push(fault.missing ?? fault.wrong); await shoot(`${name}-end`, 'could not be opened by tapping'); continue; }
      let taps = 0;
      let last = '';
      while (taps < MAX_TO_END && !(await ENDS[name](p))) {
        const did = await tap(p, TO_END, 'body');
        if (!did) break;
        last = did;
        taps++;
        await p.waitForTimeout(120);
      }
      await p.waitForTimeout(600);
      const done = await ENDS[name](p);
      if (!done) errors.push(`${name} did not reach its end in ${taps} taps (last: "${last}")`);
      await shoot(`${name}-end`, done ? `the end, after ${taps} taps` : 'never reached the end');
    }
    await ctx.close();
  }
}

// One sheet per theme: every screen's first screenful, labelled, so the whole
// walk can be looked at in one picture before opening single shots.
for (const theme of ['light', 'dark']) {
  const mine = rows.filter((r) => r.theme === theme && r.size === 'phone' && !r.figure && !r.skipped);
  if (!mine.length) continue;
  const cells = mine.map((r) =>
    `<figure><img src="${r.file}"><figcaption>${r.problems.length ? '⚠ ' : ''}${r.name}<br><small>${r.note}</small></figcaption></figure>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:12px;background:${theme === 'dark' ? '#111' : '#ddd'};font:13px system-ui;color:${theme === 'dark' ? '#eee' : '#111'}}
    main{display:grid;grid-template-columns:repeat(6,195px);gap:10px}
    figure{margin:0}img{width:195px;height:422px;object-fit:cover;object-position:top;display:block;border:1px solid #888}
    figcaption{padding:3px 0}</style><main>${cells}</main>`;
  const sheet = path.join(OUT, `sheet-${theme}.html`);
  fs.writeFileSync(sheet, html);
  const ctx = await browser.newContext({ viewport: { width: 1290, height: 800 } });
  const p = await ctx.newPage();
  await p.goto('file://' + sheet);
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, `sheet-${theme}.png`), fullPage: true });
  await ctx.close();
  fs.rmSync(sheet);
}

// And one per theme of every figure, larger, since labels are what to read.
for (const theme of ['light', 'dark']) {
  const mine = rows.filter((r) => r.theme === theme && r.size === 'phone' && r.figure);
  if (!mine.length) continue;
  const cells = mine.map((r) =>
    `<figure><img src="${r.file}"><figcaption>${r.problems.length ? '⚠ ' : ''}${r.name}: ${r.note}</figcaption></figure>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:12px;background:${theme === 'dark' ? '#111' : '#ddd'};font:14px system-ui;color:${theme === 'dark' ? '#eee' : '#111'}}
    main{display:grid;grid-template-columns:repeat(3,390px);gap:12px;align-items:start}
    figure{margin:0}img{width:390px;display:block;border:1px solid #888}</style><main>${cells}</main>`;
  const sheet = path.join(OUT, `figures-${theme}.html`);
  fs.writeFileSync(sheet, html);
  const ctx = await browser.newContext({ viewport: { width: 1230, height: 800 } });
  const p = await ctx.newPage();
  await p.goto('file://' + sheet);
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, `figures-${theme}.png`), fullPage: true });
  await ctx.close();
  fs.rmSync(sheet);
}

await browser.close();
served?.server.close();

const bad = rows.filter((r) => r.problems.length);
const report = [
  `# App check`,
  ``,
  `Course: ${path.basename(COURSE)}, on ${url}. Sizes: ${SIZES.join(', ')}; light and dark; up to ${TAPS} taps in each way to study.`,
  `Look at sheet-light.png and sheet-dark.png first (every screen), then figures-light.png and figures-dark.png (every figure), then open single shots.`,
  ``,
  `## Problems found: ${bad.length ? bad.reduce((n, r) => n + r.problems.length, 0) : 'none'}`,
  ...bad.flatMap((r) => [``, `**${r.file}** (${r.note})`, ...[...new Set(r.problems)].map((x) => `- ${x}`)]),
  ``,
  `## Not walked (the page offers no button for it)`,
  ``,
  ...(rows.some((r) => r.skipped) ? rows.filter((r) => r.skipped).map((r) => `- ${r.size}, ${r.theme}, ${r.name}: ${r.note}`) : ['- none']),
  ``,
  `## Every screen`,
  ``,
  ...rows.filter((r) => !r.skipped).map((r) => `- ${r.file}: ${r.note}${r.problems.length ? ` (⚠ ${r.problems.length})` : ''}`),
  ``,
].join('\n');
fs.writeFileSync(path.join(OUT, 'report.md'), report);
console.log(`\n${rows.length} screens, ${bad.length} with problems. ${path.join(OUT, 'report.md')}`);
process.exit(bad.length ? 1 : 0);
