import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * The full address the app is served from. Every asset URL and the hash
 * router live under its path, and the few places that need the address in
 * full (the link-preview image, the not-found page) are written from it.
 *
 * GitHub Pages serves this repo from https://lilshaum.github.io/study-app/,
 * which is the default. A build for another host sets ARBOROUS_URL, e.g.
 * ARBOROUS_URL=https://arborous.pages.dev/ for Cloudflare Pages, where the
 * app sits at the root (docs/proposals/hosting.md).
 */
const SITE = siteUrl(process.env.ARBOROUS_URL);
const BASE = new URL(SITE).pathname;

function siteUrl(raw: string | undefined): string {
  const url = new URL(raw?.trim() || 'https://lilshaum.github.io/study-app/');
  if (url.protocol !== 'https:' || url.search || url.hash) {
    throw new Error(`ARBOROUS_URL must be a plain https address, got ${raw}`);
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

/**
 * Writes the address into the files that need it: `__SITE__` in index.html
 * (link previews need an absolute image URL), and `__BASE__` in the files
 * public/ copies as-is: the not-found page, which can be reached from any
 * path and so cannot use a relative link, and the web app manifest, whose
 * start_url and scope are what an installed app opens and stays inside.
 */
function siteAddress(): Plugin {
  const FILLED = ['404.html', 'manifest.webmanifest'];
  const fill = (text: string) => text.replaceAll('__BASE__', BASE);
  let outDir = 'dist';
  return {
    name: 'site-address',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    // 'pre': before Vite reads the page, or the dev server takes the token
    // for a relative path and puts the base in front of it.
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('__SITE__', SITE) },
    // The dev server serves public/ as-is: fill the same two files there.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = FILLED.find((n) => req.url?.split('?')[0] === `${BASE}${n}`);
        if (!name) return next();
        res.setHeader('Content-Type', name.endsWith('.html') ? 'text/html' : 'application/manifest+json');
        res.end(fill(readFileSync(new URL(`./public/${name}`, import.meta.url), 'utf8')));
      });
    },
    writeBundle() {
      for (const name of FILLED) {
        const file = `${outDir}/${name}`;
        if (existsSync(file)) writeFileSync(file, fill(readFileSync(file, 'utf8')));
      }
    },
  };
}

/**
 * A Content-Security-Policy for the built page, as a <meta> because GitHub
 * Pages cannot send headers. It is the second layer behind prepareSvg's
 * sanitizer for diagrams from shared courses: even markup that got through
 * could not run a script or send anything anywhere but this site and the
 * sync server. Build only: the dev server injects scripts of its own.
 *
 * Inline scripts (the theme stamp in index.html) are allowed by hash, worked
 * out here from the page itself, so editing one cannot silently break it.
 */
function contentSecurityPolicy(): Plugin {
  const supabase = readFileSync(new URL('./src/lib/data/cloud.ts', import.meta.url), 'utf8').match(/https:\/\/[a-z0-9-]+\.supabase\.co/)?.[0];
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          ([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`,
        );
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`,
          // React and the diagrams set style attributes.
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          `connect-src 'self'${supabase ? ` ${supabase} ${supabase.replace('https:', 'wss:')}` : ''}`,
          "worker-src 'self'",
          "manifest-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ');
        // First in <head>: a policy only covers what comes after it.
        return html.replace(/<meta charset="UTF-8" \/>/, (m) => `${m}\n  <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
      },
    },
  };
}

export default defineConfig({
  base: BASE,
  build: {
    rollupOptions: {
      output: {
        // Split the dependencies out of the app chunk. Nothing is downloaded
        // less often — the service worker precaches every chunk either way —
        // but the vendor chunk keeps its content hash across a deploy that
        // only touches app code, so returning users refetch the small chunk
        // instead of the whole bundle.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          vendor: ['zustand', 'zod', '@radix-ui/react-toast'],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    siteAddress(),
    contentSecurityPolicy(),
    VitePWA({
      // We hand-author the service worker (src/sw.ts); the plugin only injects
      // the precache manifest of Vite's content-hashed output into it.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      // The web app manifest is shipped as a static file in public/, not generated.
      manifest: false,
      injectManifest: {
        // woff2 included deliberately: the display face is part of the
        // app's identity, and an installed app that falls back to a system
        // serif offline looks broken in exactly the state it is meant to
        // shine in. It is fingerprinted, so caching it is safe forever.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
      },
      devOptions: {
        // Keep the SW out of the way during `npm run dev`.
        enabled: false,
      },
    }),
  ],
});
