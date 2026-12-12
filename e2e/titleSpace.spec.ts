import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The Space in the title window, in a real browser. Which Space the new
// transcript goes into is checked in the unit tests. These show what only a
// browser can: a real drop-down list, the keyboard path through the window,
// a transcript that is still there in its Space after a reload, a very long
// Space name inside the window, the file picker, and axe.

async function addSpace(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New Space' }).click();
  await page.getByLabel('Space name').fill(name);
  await page.getByRole('button', { name: 'Create' }).click();
}

async function goToSpace(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Select Space' }).click();
  await page
    .getByRole('dialog', { name: 'Select Space' })
    .getByRole('button', { name, exact: true })
    .click();
}

// General and Work, with Work showing (adding a Space switches to it).
async function twoSpaces(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await addSpace(page, 'Work');
}

async function openTitleWindow(page: Page) {
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Transcript' });
  await expect(dialog).toBeVisible();
  return dialog;
}

test('a Space picked in the title window gets the transcript, and it is there after a reload', async ({
  page,
}) => {
  await twoSpaces(page);
  const dialog = await openTitleWindow(page);
  const space = dialog.getByLabel('Space');
  // It starts on the Space you are in.
  await expect(space).toHaveValue('Work');
  await expect(space.locator('option')).toHaveText(['General', 'Work']);
  await dialog.getByLabel('Transcript title').fill('Minutes');
  await space.selectOption('General');
  await dialog.getByRole('button', { name: 'Create' }).click();

  // The page stays in Work, and the new transcript is open as text to edit.
  await expect(page.getByRole('button', { name: 'Select Space' })).toBeVisible();
  await expect(page.getByLabel('Transcript text')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Minutes');
  await expect(page.getByRole('button', { name: 'Minutes', exact: true })).toHaveCount(0);

  // It is in General.
  await goToSpace(page, 'General');
  await expect(page.getByRole('button', { name: 'Minutes', exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await goToSpace(page, 'General');
  await expect(page.getByRole('button', { name: 'Minutes', exact: true })).toBeVisible();
  await goToSpace(page, 'Work');
  await expect(page.getByRole('button', { name: 'Minutes', exact: true })).toHaveCount(0);
});

test('left alone, the transcript goes into the Space you are in', async ({ page }) => {
  await twoSpaces(page);
  const dialog = await openTitleWindow(page);
  await dialog.getByLabel('Transcript title').fill('Minutes');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('button', { name: 'Minutes', exact: true })).toBeVisible();
});

test('the keyboard alone: the title, then the Space, and Enter creates', async ({ page }) => {
  await twoSpaces(page);
  const dialog = await openTitleWindow(page);
  const title = dialog.getByLabel('Transcript title');
  const space = dialog.getByLabel('Space');
  await expect(title).toBeFocused();
  await page.keyboard.type('Minutes');
  // Tab goes to the Space, in this order, and stays inside the window.
  await page.keyboard.press('Tab');
  await expect(space).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Create' })).toBeFocused();
  // The window's own Close button is the first stop, so Tab wraps to it.
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(title).toBeFocused();
  // The drop-down list opens with the keyboard in Chromium and Firefox but
  // not the same way in every browser, so the pick itself is made directly.
  await space.selectOption('General');
  await title.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await goToSpace(page, 'General');
  await expect(page.getByRole('button', { name: 'Minutes', exact: true })).toBeVisible();
});

for (const width of [1100, 320]) {
  test(`a very long Space name stays inside the window, ${String(width)} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await addSpace(page, 'W'.repeat(80));
    const dialog = await openTitleWindow(page);
    const space = dialog.getByLabel('Space');
    const box = await dialog.boundingBox();
    const field = await space.boundingBox();
    expect(box).not.toBeNull();
    expect(field).not.toBeNull();
    expect(field?.x).toBeGreaterThanOrEqual((box?.x ?? 0) - 0.5);
    expect((field?.x ?? 0) + (field?.width ?? 0)).toBeLessThanOrEqual(
      (box?.x ?? 0) + (box?.width ?? 0) + 0.5,
    );
    const sideways = await page.evaluate(
      `document.documentElement.scrollWidth > document.documentElement.clientWidth`,
    );
    expect(sideways).toBe(false);
  });
}

test('a file added from the picker can go into another Space', async ({ page }) => {
  await twoSpaces(page);
  await page.getByRole('button', { name: 'Add transcript' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add from file…' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Some words to read.'),
  });
  const dialog = page.getByRole('dialog', { name: 'Add Transcript from File' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Space')).toHaveValue('Work');
  await dialog.getByLabel('Space').selectOption('General');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByLabel('Transcript text')).toHaveValue('Some words to read.');
  await expect(page.getByRole('button', { name: 'notes', exact: true })).toHaveCount(0);
  await goToSpace(page, 'General');
  await expect(page.getByRole('button', { name: 'notes', exact: true })).toBeVisible();
});

for (const theme of ['Light', 'Dark'] as const) {
  test(`axe finds nothing in the title window with a Space to pick, ${theme}`, async ({
    page,
    browserName,
  }) => {
    await page.goto('./');
    if (theme === 'Dark') {
      await page.evaluate(
        `localStorage.setItem('rsvp-web-reader.settings', JSON.stringify({ appearance_mode: 'dark' }))`,
      );
      await page.reload();
    }
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await addSpace(page, 'Work');
    await openTitleWindow(page);
    // The same rule is left out in Firefox as in accessibility.spec.ts.
    const builder = new AxeBuilder({ page });
    if (browserName === 'firefox') builder.disableRules(['aria-dialog-name']);
    const results = await builder.analyze();
    const found = results.violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    );
    expect(found).toEqual([]);
  });
}
