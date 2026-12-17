/**
 * Screenshots every route, in the states a real person meets.
 *
 *   npm run build && node scripts/screenshots.mjs [outDir]
 *
 * Two accounts, because the second finds more than the first: one populated
 * with a real course and partial progress, one brand new — no course, no
 * progress, onboarding never dismissed. Both at phone and desktop width; every
 * phone screen in both themes, the computer's course and progress pages too.
 *
 * Phone shots emulate touch media (see scripts/lib/harness.mjs for why).
 *
 * Needs playwright on the path and a chromium; it is a local tool, not part
 * of the build, so neither is a dependency of the app.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, FIXTURE, serveDist, launchBrowser, openPage, capture } from './lib/harness.mjs';

const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, 'screenshots'));

/**
 * Deterministic partial progress: the early sections worked through with
 * falling accuracy, the later ones untouched — so the tree carries leafed and
 * bare limbs at once and the progress page has a spread to rank.
 */
// The app keeps lectures compressed (lib/data/packedStorage.ts), so the course is
// passed in from the fixture file rather than read back out of storage.
const SEED_PROGRESS = ({ id, course }) => {
  const plan = [[1, 0.9], [0.9, 0.8], [0.75, 0.65], [0.5, 0.55], [0.3, 0.45], [0.15, 0.35]];
  const byCourse = { [id]: {} };
  course.sections.forEach((section, i) => {
    const spec = plan[i];
    if (!spec) return;
    const [share, accuracy] = spec;
    const gradable = section.items.filter((it) => it.type === 'mcq' || it.type === 'flashcard');
    gradable.slice(0, Math.round(gradable.length * share)).forEach((item, j) => {
      const right = (j % 5) / 5 < accuracy;
      byCourse[id][item.id] = { got: right ? 2 : 1, missed: right ? 0 : 2, lastSeen: Date.now() - 86400000 };
    });
  });
  localStorage.setItem('arborous:progress', JSON.stringify({ state: { byCourse }, version: 0 }));
};

const page = (browser, size, opts) => openPage(browser, size, opts);

async function shot(p, name) {
  const { clipped, tall } = await capture(p, path.join(OUT, `${name}.png`));
  process.stdout.write(`  ${name}${clipped ? `  (clipped: page is ${tall}px)` : ''}\n`);
}

fs.mkdirSync(OUT, { recursive: true });
const { server, url: B } = await serveDist();
const browser = await launchBrowser();

for (const size of ['desktop', 'phone']) {
  console.log(`${size}, populated:`);
  const { ctx, p } = await page(browser, size);
  await p.goto(B);
  await p.locator('input[type=file]').first().setInputFiles(FIXTURE);
  await p.waitForTimeout(1200);
  // The courses key holds the index of lectures (lib/data/packedStorage.ts).
  const id = await p.evaluate(() => JSON.parse(localStorage.getItem('arborous:courses')).ids[0]);
  const course = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  await p.evaluate(SEED_PROGRESS, { id, course });
  await p.reload();
  const sectionId = course.sections[3].id;

  const theme = (mode) => p.evaluate((m) => document.documentElement.setAttribute('data-theme', m), mode);

  for (const [name, hash] of [
    ['library', ''],
    ['course', `#/study/${id}`],
    ['progress', `#/study/${id}/progress`],
    ['diagrams', `#/study/${id}/diagrams`],
    ['section', `#/study/${id}/section/${encodeURIComponent(sectionId)}`],
    ['learn', `#/session/${id}/learn`],
    ['today', `#/session/${id}/today`],
    ['quiz', `#/session/${id}/quiz`],
    ['flashcards', `#/session/${id}/flashcards`],
    ['practice', `#/study/${id}/practice`],
    ['test', `#/study/${id}/test`],
    ['class', `#/class/${encodeURIComponent(course.metadata.course_code ?? '')}`],
    ['glossary', `#/study/${id}/glossary`],
    ['browse', `#/session/${id}/browse`],
    ['help', '#/help'],
  ]) {
    await p.goto(B + hash);
    await theme('light');
    await shot(p, `${size}-${name}`);
    // The phone in dark too, every screen: the owner tests on a phone in
    // both themes, and dark paper shows faults light paper hides (specks,
    // flat patches, lost grain; docs/FEEDBACK.md, Testing 8).
    if (size === 'phone') {
      await theme('dark');
      await shot(p, `${size}-${name}-dark`);
    }
  }

  // The computer in dark, on the two screens carrying the most colour.
  if (size === 'desktop') {
    for (const [name, hash] of [['course', `#/study/${id}`], ['progress', `#/study/${id}/progress`]]) {
      await p.goto(B + hash);
      await theme('dark');
      await shot(p, `${size}-${name}-dark`);
    }
  }

  // The focus ring, which no static screenshot would otherwise show.
  await p.goto(B + `#/study/${id}`);
  await theme('light');
  for (let i = 0; i < 4; i++) await p.keyboard.press('Tab');
  await shot(p, `${size}-focus-ring`);

  await ctx.close();
}

for (const size of ['desktop', 'phone']) {
  console.log(`${size}, brand new:`);
  const first = await page(browser, size, { onboarded: false });
  await first.p.goto(B);
  await shot(first.p, `${size}-first-run`);
  await first.ctx.close();

  const empty = await page(browser, size);
  await empty.p.goto(B);
  await shot(empty.p, `${size}-empty-library`);
  await empty.p.goto(B + '#/help');
  await shot(empty.p, `${size}-help-new`);
  await empty.ctx.close();
}

await browser.close();
server.close();
console.log(`\n${OUT}`);
