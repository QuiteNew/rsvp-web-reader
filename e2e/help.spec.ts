import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// The help page, help.html: a page of its own next to the app, opened from
// the Help link in the header.

// The script in the head that sets the theme before the page is drawn.
function themeScript(file: string): string {
  const html = readFileSync(file, 'utf8');
  const found = /<script>[\s\S]*?<\/script>/.exec(html);
  if (found === null) throw new Error(`${file} has no theme script`);
  return found[0];
}

test('the help page sets the theme with the same script as the app', () => {
  // One text in two files. The Content-Security-Policy planned for step 8
  // can then allow it with one hash, and the two pages never disagree.
  expect(themeScript('help.html')).toBe(themeScript('index.html'));
});

test('Help in the header opens the help page in a new tab', async ({ page, context }) => {
  await page.goto('./');
  const help = page.getByRole('link', { name: 'Help (opens in a new tab)' });
  await expect(help).toHaveAttribute('target', '_blank');
  const opened = context.waitForEvent('page');
  await help.click();
  const tab = await opened;
  await expect(tab).toHaveURL(/\/rsvp-web-reader\/help\.html$/);
  await expect(tab.getByRole('heading', { level: 1 })).toHaveText('Help');
  await expect(tab).toHaveTitle('Help: RSVP Web Reader');
  // The app is still there in its own tab.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('RSVP Web Reader');
});

test('the contents list every section, and every link lands on one', async ({ page }) => {
  await page.goto('./help.html');
  const sections = await page
    .locator('main h2')
    .evaluateAll((headings) =>
      headings.filter((h) => h.id !== 'contents').map((h) => `#${h.id}|${h.textContent ?? ''}`),
    );
  const contents = await page
    .getByRole('navigation', { name: 'Contents' })
    .locator('a')
    .evaluateAll((links) =>
      links.map((link) => `${link.getAttribute('href') ?? ''}|${link.textContent ?? ''}`),
    );
  expect(contents).toEqual(sections);
  expect(sections.length).toBeGreaterThan(5);
  // Every link to a place on the page has somewhere to land.
  const targets = await page
    .locator('a[href^="#"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  for (const target of targets) await expect(page.locator(target)).toHaveCount(1);
});

// The paragraphs of the note about flashing, as one page shows them.
async function noteParagraphs(page: Page, note: string): Promise<string[]> {
  return page
    .locator(`${note} p`)
    .evaluateAll((paragraphs) =>
      paragraphs.map((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
}

test('the note about flashing reads the same on the help page as in the app', async ({ page }) => {
  await page.goto('./help.html');
  const onHelp = await noteParagraphs(page, '.flashNote');

  await page.goto('./');
  // This browser has answered the note (playwright.config.ts). Forgotten
  // here, so the app shows it.
  await page.evaluate(() => {
    localStorage.removeItem('rsvp-web-reader.flash-note-seen');
  });
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Note');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill('one two three');
  await page.getByRole('button', { name: 'Start reading' }).click();
  const inApp = await noteParagraphs(page, '[role="dialog"]');

  expect(onHelp).toEqual(['Before you start', ...inApp]);
  expect(inApp).toHaveLength(4);
});

test('the help page follows the theme and the font, also when changed in the app', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem(
      'rsvp-web-reader.settings',
      JSON.stringify({ appearance_mode: 'dark', dyslexia_font_enabled: true }),
    );
  });
  const help = await context.newPage();
  await help.goto('./help.html');
  const root = help.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveAttribute('data-font', 'dyslexic');

  // Changed in the app's tab while the help page is open.
  await page.evaluate(() => {
    localStorage.setItem(
      'rsvp-web-reader.settings',
      JSON.stringify({ appearance_mode: 'light', dyslexia_font_enabled: false }),
    );
  });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveAttribute('data-font', 'standard');
});
