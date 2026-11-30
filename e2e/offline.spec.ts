import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// The site with the network cut. The service worker (vite-plugin-pwa, set up
// in vite.config.ts) keeps a copy of every file of the built site, so after
// one visit the site opens, reads, imports a PDF and switches to OpenDyslexic
// with no network at all.
//
// How an update arrives was checked by hand in Chrome, with two builds that
// differ in one file (phase-7-progress.md, step 3): the open tab and any tab
// opened next to it stay on the old version, and the new one is used once
// every tab of the site is closed. A test here guards the setting that gives
// that behaviour, because building the site twice in a test is too slow.

// The worker is installed, and so every file is in its copy. A worker is made
// active only after all its files were stored.
async function waitForOfflineCopy(page: Page): Promise<void> {
  await page.evaluate('navigator.serviceWorker.ready.then(() => undefined)');
}

// One visit with the network on, then the network cut and the page loaded
// again. Everything after this comes from the worker's copy.
async function openOffline(page: Page, context: BrowserContext): Promise<void> {
  await page.goto('./');
  await waitForOfflineCopy(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('RSVP Web Reader');
  // A string, because this file is checked as Node code and has no `navigator`.
  expect(await page.evaluate('navigator.serviceWorker.controller !== null')).toBe(true);
}

test('with the network cut, the site opens and reads', async ({ page, context }) => {
  await openOffline(page, context);
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Offline');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill('one two three four five six seven eight nine ten');
  await page.getByRole('button', { name: 'Start reading' }).click();

  const word = page.getByTestId('word');
  await expect(word).not.toHaveText('');
  await expect(page.getByText('End of the text.')).toBeVisible();
  await expect(page.getByText('100%')).toBeVisible();
});

test('with the network cut, a PDF imports with the desktop text', async ({ page, context }) => {
  // pdf.js and its worker are fetched only when a PDF is picked, so this is
  // the first time they are used at all, and it has to be from the copy.
  await openOffline(page, context);

  interface Fixture {
    readonly functions: Record<string, [unknown[], { text?: string }][]>;
  }
  const fixture = JSON.parse(readFileSync('fixtures/core/importers.json', 'utf8')) as Fixture;
  const desktop = fixture.functions.import_pdf_files?.find(([[file]]) => file === 'rich.pdf')?.[1];
  if (desktop?.text === undefined) throw new Error('no desktop answer for rich.pdf');

  await page.getByRole('button', { name: 'Add transcript' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add from file…' }).click();
  await (await chooser).setFiles('fixtures/files/rich.pdf');
  const dialog = page.getByRole('dialog', { name: 'Add Transcript from File' });
  await expect(dialog).toBeVisible({ timeout: 45_000 });
  await dialog.getByRole('button', { name: 'Create' }).click();

  const box = page.getByLabel('Transcript text');
  await expect(box).not.toHaveValue('');
  expect(await box.inputValue()).toBe(desktop.text);
});

test('with the network cut, the OpenDyslexic font still loads', async ({ page, context }) => {
  await openOffline(page, context);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Appearance' }).click();
  await page.getByLabel('Use the OpenDyslexic font').check();
  await page.getByRole('button', { name: 'Apply' }).click();

  // Each font file of the family, by weight, with whether it loaded. A file
  // that could not be fetched shows as "error". document.fonts.check() is no
  // use here: it also answers true for a font that failed.
  const faces = `Array.from(document.fonts)
    .filter((face) => face.family.replaceAll('"', '') === 'OpenDyslexic')
    .map((face) => face.weight + ' ' + face.status)
    .sort()
    .join(', ')`;
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Font');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect.poll(() => page.evaluate<string>(faces)).toBe('400 loaded, 700 loaded');
});

test('with the network cut, the Licences window shows every licence', async ({ page, context }) => {
  await openOffline(page, context);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Data' }).click();
  await page.getByRole('button', { name: 'Licences' }).click();
  const window = page.getByRole('dialog', { name: 'Licences' });
  // The app's and the fonts' come from the app's code, the libraries' from
  // the file the build writes. Both from the copy.
  await expect(window.getByText('OpenDyslexic: SIL Open Font License 1.1')).toBeVisible();
  await expect(window.getByText(/^pdfjs-dist /)).toBeVisible();
  await expect(window.getByText('These could not be loaded.')).toHaveCount(0);
});

test('with the network cut, the help page opens', async ({ page, context }) => {
  await openOffline(page, context);
  await page.goto('./help.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Help');
  await expect(page.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeVisible();
});

test('a new version waits for every tab of the site to close', async ({ request }) => {
  // The worker that vite-plugin-pwa writes takes over at once only if it is
  // told to: skipWaiting() when it installs, and clientsClaim() when it
  // starts. With registerType 'prompt' it has neither, and calls
  // skipWaiting() only when a page sends it SKIP_WAITING, which this site
  // never does. The file is minified, so this looks for the names.
  const response = await request.get('sw.js');
  expect(response.status()).toBe(200);
  const worker = await response.text();
  expect(worker).not.toContain('clientsClaim');
  expect(worker.match(/skipWaiting/g)?.length).toBe(1);
  expect(worker).toMatch(/"SKIP_WAITING"===\w+\.data\.type&&self\.skipWaiting\(\)/);
});

test('the service worker fetches its copy from the site itself', async ({
  page,
  context,
  browserName,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? '').origin;
  const fromWorker: string[] = [];
  const elsewhere: string[] = [];
  context.on('request', (request) => {
    const url = request.url();
    if (request.serviceWorker() !== null) fromWorker.push(url);
    if (!url.startsWith(origin) && !url.startsWith('data:')) elsewhere.push(url);
  });
  await page.goto('./');
  await waitForOfflineCopy(page);
  expect(elsewhere).toEqual([]);

  // Playwright reports a worker's own requests in Chromium only, so in the
  // other browsers the check above covers the page alone. In Chromium the
  // copy includes pdf.js and OpenDyslexic, which the page itself asks for
  // only when they are needed.
  if (browserName !== 'chromium') return;
  expect(fromWorker.some((url) => /\/assets\/pdf\.worker\.min-[\w-]+\.mjs$/.test(url))).toBe(true);
  expect(fromWorker.filter((url) => url.includes('OpenDyslexic')).length).toBe(2);
});
