import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// GitHub Pages serves a project site from /<repo-name>/, not from the root.
// The built site asks for its files under this path, so it has to match the
// repository name. If the site moves to its own domain, this becomes '/'.
const BASE_PATH = '/rsvp-web-reader/';

export default defineConfig({
  base: BASE_PATH,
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
        // worker (.mjs), the fonts, the icons, the manifest and the licence
        // file. The plugin's default copies only .js, .css and .html, and then
        // a PDF or OpenDyslexic would not work offline. Tests in
        // e2e/offline.spec.ts fail if the fonts or pdf.js's worker are left out.
        globPatterns: ['**/*.{html,js,mjs,css,ttf,svg,png,webmanifest,md}'],
      },
    }),
  ],
  build: {
    // The licenses of the libraries built into the site, in one file next to
    // it. The minifier drops the notice at the top of pdf.js's code, and its
    // Apache license asks for a copy to go with it. Named without a leading
    // dot (the default is .vite/license.md), so it is an ordinary file.
    license: { fileName: 'third-party-licenses.md' },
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
