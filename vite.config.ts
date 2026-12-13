import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// GitHub Pages serves a project site from /<repo-name>/, not from the root.
// The built site asks for its files under this path, so it has to match the
// repository name. If the site moves to its own domain, this becomes '/'.
const BASE_PATH = '/rsvp-web-reader/';

// Workbox's version and licence text, for the Licences window
// (src/ui/licenceTexts.ts). The service worker is Workbox's code, built next
// to the site by vite-plugin-pwa, so Vite does not count it among the
// libraries it lists in third-party-licenses.json. workbox-core is not a
// dependency of this project but of vite-plugin-pwa, through workbox-build,
// which asks for exact versions of every Workbox package, so this is the
// copy the worker is built from. All Workbox packages carry the same licence
// text. Read here, when the site is built, and not imported in the page's
// code: Vite would then list workbox-core itself, and it would show twice.
const WORKBOX_CORE = dirname(createRequire(import.meta.url).resolve('workbox-core/package.json'));
const WORKBOX_LICENCE = {
  version: (
    JSON.parse(readFileSync(join(WORKBOX_CORE, 'package.json'), 'utf8')) as { version: string }
  ).version,
  text: readFileSync(join(WORKBOX_CORE, 'LICENSE'), 'utf8'),
};

// The Content-Security-Policy: a list of what a page may load and run, which
// the browser enforces. A page that has one cannot be made to run a script
// from somewhere else, even if some text is put into it by mistake.
//
// GitHub Pages cannot send it as an HTTP header, so it goes into each built
// page as a <meta> tag. A <meta> policy cannot hold frame-ancestors, report-uri
// or sandbox, and none of those matter for a site with no server and no
// frames. It is added to the built pages only: `npm run dev` needs inline
// scripts and a socket for hot reload, which this policy would block.
//
// What the site loads, which is all the policy has to allow: its own scripts,
// styles and fonts, files fetched from itself (the service worker, the
// licences), the pdf.js worker, the manifest and the icons. Everything else
// is closed by default-src 'none': no other site, no eval, no plugins, no
// frames, no forms sent anywhere. Styles set from code (the reader's colours
// and sizes) go through the browser's style object, which a style policy does
// not count as inline style, and e2e/csp.spec.ts goes through the app to
// check that nothing is blocked.
//
// The one inline script in each page is the theme script in the head, the same
// text in index.html and help.html. A script with no src is allowed only by
// its hash, which is worked out here from the text in the built page, so
// changing the script cannot leave an old hash behind. e2e/csp.spec.ts checks
// that every inline script in the built pages has its hash in the policy.
function contentSecurityPolicy(): Plugin {
  return {
    name: 'rsvp-content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes: string[] = [];
        for (const found of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
          const [, attributes = '', code = ''] = found;
          if (/\bsrc\s*=/.test(attributes)) continue;
          const hash = createHash('sha256').update(code, 'utf8').digest('base64');
          if (!hashes.includes(hash)) hashes.push(hash);
        }
        const scripts = ["'self'", ...hashes.map((hash) => `'sha256-${hash}'`)];
        const policy = [
          "default-src 'none'",
          `script-src ${scripts.join(' ')}`,
          "style-src 'self'",
          "img-src 'self'",
          "font-src 'self'",
          "connect-src 'self'",
          "worker-src 'self'",
          "manifest-src 'self'",
          "base-uri 'self'",
          "form-action 'none'",
        ].join('; ');
        // Right after the charset line, ahead of every script. A policy only
        // covers what comes after it.
        const charset = '<meta charset="UTF-8" />';
        if (!html.includes(charset)) throw new Error('No charset line to put the policy after');
        return html.replace(
          charset,
          `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
        );
      },
    },
  };
}

export default defineConfig({
  base: BASE_PATH,
  define: {
    __WORKBOX_LICENCE__: JSON.stringify(WORKBOX_LICENCE),
  },
  plugins: [
    react(),
    contentSecurityPolicy(),
    // The service worker, so the site works with no network. It keeps a copy
    // of every file of the built site, made in the background on the first
    // visit, and answers from that copy from then on. Only in the built site:
    // `npm run dev` has none.
    VitePWA({
      // A new version is fetched in the background and waits. It is used once
      // every tab of the site is closed, so reading is never interrupted and
      // two tabs never run different versions (the owner's choice). The
      // worker does that on its own as long as nothing tells it to take over
      // at once: no skipWaiting or clientsClaim below, and no page that sends
      // it SKIP_WAITING. With injectRegister 'script' this setting changes
      // nothing in the worker; it is written out so that switching to 'auto'
      // later cannot quietly turn on taking over at once.
      // e2e/offline.spec.ts checks the worker for it.
      registerType: 'prompt',
      // A small registerSW.js file next to index.html, loaded by a script tag
      // the plugin adds. A file and not an inline script, so the
      // Content-Security-Policy (above) does not need its hash.
      injectRegister: 'script',
      // The manifest is written by hand, public/manifest.webmanifest, and
      // index.html already links it. The plugin would write its own instead.
      manifest: false,
      workbox: {
        // Every kind of file the built site has: the pages and code, pdf.js's
        // worker (.mjs), the fonts, the icons, the manifest and the licences
        // of the libraries (.json). The plugin's default copies only .js, .css
        // and .html, and then a PDF or OpenDyslexic would not work offline.
        // Tests in e2e/offline.spec.ts fail if the fonts, pdf.js's worker or
        // the licences are left out.
        globPatterns: ['**/*.{html,js,mjs,css,ttf,svg,png,webmanifest,json}'],
      },
    }),
  ],
  build: {
    // Two pages: the app, and the help page (help.html), which has no React
    // and a small script of its own (src/help.ts).
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        help: resolve(import.meta.dirname, 'help.html'),
      },
    },
    // The licences of the libraries built into the site, in one file next to
    // it. The minifier drops the notice at the top of pdf.js's code, and its
    // Apache license asks for a copy to go with it. The Licences window in
    // Settings shows them (LicencesDialog.tsx). JSON, Vite's other way to
    // write it, so the window gets each library's name, version and text
    // without reading Markdown. Named without a leading dot (the default is
    // .vite/license.md), so it is an ordinary file.
    license: { fileName: 'third-party-licenses.json' },
  },
  test: {
    // On GitHub Vitest adds its github-actions reporter by itself. Besides
    // marking failures in the log, it writes a summary of the run into the job
    // page, with an emoji for each result, and the emoji cannot be changed. So
    // the reporters are named here and the summary is switched off. The
    // marks on failures stay.
    reporters: process.env.GITHUB_ACTIONS
      ? ['default', ['github-actions', { jobSummary: { enabled: false } }]]
      : ['default'],
    // Three groups of tests. The logic layers run in plain Node, which is
    // fast and proves they need no browser. The importers and the React
    // components get a pretend browser (jsdom): the importers need its
    // DOMParser. The real browsers are in e2e/.
    projects: [
      {
        extends: true,
        test: {
          name: 'logic',
          environment: 'node',
          include: ['src/{core,engine,store}/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'importers',
          environment: 'jsdom',
          include: ['src/importers/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['src/ui/**/*.test.tsx'],
          setupFiles: ['src/ui/test-setup.ts'],
        },
      },
    ],
  },
});
