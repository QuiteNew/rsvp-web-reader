import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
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

export default defineConfig({
  base: BASE_PATH,
  define: {
    __WORKBOX_LICENCE__: JSON.stringify(WORKBOX_LICENCE),
  },
  plugins: [
    react(),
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
      // Content-Security-Policy planned for step 8 does not need its hash.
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
