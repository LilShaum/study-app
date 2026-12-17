/**
 * What every script that drives the built app needs: a server for dist/
 * under the deployed base path, a browser, and a phone page that really
 * behaves like a phone. Shared by screenshots.mjs and app-check.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BASE = '/study-app/';
export const FIXTURE = path.join(ROOT, 'scripts', '__fixtures__', 'biochem.study.json');

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

/** Serves dist/ under the deployed base path, so asset URLs match production.
    Resolves to { server, url } where url is the app's root. */
export async function serveDist() {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.error('dist/ has no index.html — run `npm run build` first.');
    process.exit(1);
  }
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(BASE, '/');
    let file = path.join(dist, rel);
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(dist, 'index.html');
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}${BASE}` };
}

/** The local playwright can be a different version from the browser the
    machine has; fall back to the pre-installed one rather than fail. */
export function launchBrowser() {
  return chromium.launch().catch(() => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }));
}

export const VIEWPORTS = {
  desktop: { width: 1280, height: 1000 },
  phone: { width: 390, height: 844 },
};

/** Each phone page's way to put its touch media back (see `capture`). */
const TOUCH = new WeakMap();

/**
 * A page at phone or desktop size. PHONE PAGES EMULATE TOUCH MEDIA.
 * Playwright's `isMobile`/`hasTouch` set the viewport and the touch API but
 * leave the `hover` and `pointer` media features alone, so a phone page
 * opened without the CDP override below renders the hover-only keyboard
 * hints and skips every `(pointer: coarse)` rule, including the 44px tap
 * targets. The shots looked right and were lying.
 */
export async function openPage(browser, size, { onboarded = true, colorScheme = 'light' } = {}) {
  const ctx = await browser.newContext({
    viewport: VIEWPORTS[size],
    deviceScaleFactor: 2,
    hasTouch: size === 'phone',
    isMobile: size === 'phone',
    colorScheme,
  });
  const p = await ctx.newPage();
  if (size === 'phone') {
    const cdp = await ctx.newCDPSession(p);
    const touchMedia = () =>
      cdp.send('Emulation.setEmulatedMedia', {
        features: [
          { name: 'hover', value: 'none' },
          { name: 'pointer', value: 'coarse' },
          { name: 'prefers-color-scheme', value: colorScheme },
        ],
      });
    await touchMedia();
    TOUCH.set(p, touchMedia);
    // Playwright re-sends its own emulation bundle on every navigation and
    // that clears ours, so the override goes back on after each one. The
    // first version set it once and every phone shot quietly rendered with
    // desktop media: hover-only UI visible, 44px targets not applied.
    p.on('framenavigated', (frame) => {
      if (frame === p.mainFrame()) touchMedia().catch(() => {});
    });
  }
  if (onboarded) {
    await p.addInitScript(() =>
      localStorage.setItem('arborous:onboarding', JSON.stringify({ state: { onboarded: true }, version: 0 })),
    );
  }
  return { ctx, p };
}

/** Chromium refuses to capture beyond this, and long before it refuses it
    takes longer than any sane timeout. Browse renders every item in the
    course at once, which at phone width is tens of thousands of pixels:
    151 fixture items reach the limit, and a real 498-item course measured
    168,640px. Clamping keeps a sweep honest about what it captured
    instead of dying on one page. */
export const MAX_SHOT_PX = 16000;

/** Captures the whole page to `file`; returns whether it was clipped. */
export async function capture(p, file) {
  await p.waitForTimeout(500);
  const tall = await p.evaluate(() => document.documentElement.scrollHeight);
  const clipped = tall > MAX_SHOT_PX;
  const touch = TOUCH.get(p);
  if (touch) {
    // A full-page capture drops the touch media for the capture itself
    // (measured 2026-10-19: hover and pointer read as a desktop's during and
    // after it), so every phone shot showed the keyboard hints and missed the
    // 44px targets. Instead the viewport grows to the page, the touch media
    // goes back on, and an ordinary capture takes it all.
    const vp = p.viewportSize();
    await p.setViewportSize({ width: vp.width, height: Math.min(tall, MAX_SHOT_PX) });
    await touch();
    await p.waitForTimeout(200);
    await p.screenshot({ path: file });
    await p.setViewportSize(vp);
    await touch();
  } else if (clipped) {
    const w = p.viewportSize().width;
    await p.screenshot({ path: file, clip: { x: 0, y: 0, width: w, height: MAX_SHOT_PX } });
  } else {
    await p.screenshot({ path: file, fullPage: true });
  }
  return { clipped, tall };
}

/** Imports a course file through the app's own Import, as a student does.
    Returns the lecture's id. */
export async function importCourse(p, url, file) {
  await p.goto(url);
  await p.locator('input[type=file]').first().setInputFiles(file);
  await p.waitForTimeout(1200);
  // The courses key holds the index of lectures (lib/data/packedStorage.ts).
  const ids = await p.evaluate(() => JSON.parse(localStorage.getItem('arborous:courses') ?? '{"ids":[]}').ids);
  if (!ids.length) throw new Error(`The app did not import ${file}: open it in the app to see why.`);
  // A fresh load clears the import's toasts, which otherwise sit over the
  // first screens shot (never remove them by hand: that crashes React).
  await p.reload();
  return ids[ids.length - 1];
}
