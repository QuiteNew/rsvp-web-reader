import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// The Licences window in the built site: the app's licence, the fonts', and
// those of the libraries built into it, from the file the build writes
// (build.license in vite.config.ts).

interface Library {
  readonly name: string;
  readonly version: string;
  readonly identifier: string;
  readonly text: string;
}

// The file as the build wrote it, read from dist/ here.
const LIBRARIES = JSON.parse(readFileSync('dist/third-party-licenses.json', 'utf8')) as Library[];
const WORKBOX_VERSION = (
  JSON.parse(readFileSync('node_modules/workbox-core/package.json', 'utf8')) as { version: string }
).version;

async function openLicences(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Data' }).click();
  await page.getByRole('button', { name: 'Licences' }).click();
}

function window(page: Page) {
  return page.getByRole('dialog', { name: 'Licences' });
}

test('the build lists the libraries whose code is in the site', () => {
  expect(LIBRARIES.map((library) => library.name).sort()).toEqual([
    'pdfjs-dist',
    'react',
    'react-dom',
    'scheduler',
  ]);
  for (const library of LIBRARIES) expect(library.text.length).toBeGreaterThan(500);
});

test('the Data tab opens the Licences window, with every licence in full', async ({ page }) => {
  await page.goto('./');
  // Asked for under the base path. Not checked for a 200: the service
  // worker fetched the file already on this first visit, so a browser may
  // ask the server whether it changed and get a 304, as Firefox did on
  // 2026-11-30. The titles below show that it was read.
  const asked = page.waitForRequest((request) =>
    request.url().endsWith('/rsvp-web-reader/third-party-licenses.json'),
  );
  await openLicences(page);
  await asked;

  const titles = window(page).locator('summary');
  await expect(titles).toHaveText([
    'MIT License',
    'Fredoka: SIL Open Font License 1.1',
    'Quicksand: SIL Open Font License 1.1',
    'OpenDyslexic: SIL Open Font License 1.1',
    ...LIBRARIES.map((library) => `${library.name} ${library.version}: ${library.identifier}`),
    `workbox ${WORKBOX_VERSION}: MIT`,
  ]);

  // Closed until opened, then the text in full.
  const pdfjs = window(page).locator('details', { hasText: 'pdfjs-dist' });
  await expect(pdfjs.locator('pre')).toBeHidden();
  await pdfjs.locator('summary').click();
  await expect(pdfjs.locator('pre')).toBeVisible();
  await expect(pdfjs.locator('pre')).toContainText('Apache License');
  await expect(pdfjs.locator('pre')).toContainText('END OF TERMS AND CONDITIONS');

  const app = window(page).locator('details', { hasText: 'MIT License' }).first();
  await app.locator('summary').click();
  await expect(app.locator('pre')).toContainText(readFileSync('LICENSE', 'utf8').split('\n')[2]);
});
