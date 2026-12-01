import { expect, test, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// The note about flashing, shown before reading starts until it is turned
// off. The other tests start in a browser where it is off
// (playwright.config.ts). These start in one where it never was.
test.use({ storageState: { cookies: [], origins: [] } });

const KEY = 'rsvp-web-reader.flash-note-seen';

async function addTranscript(page: Page, title: string): Promise<void> {
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill(title);
  await page.getByRole('button', { name: 'Create' }).click();
  await page
    .getByLabel('Transcript text')
    .fill(Array.from({ length: 200 }, (_, index) => `w${index}`).join(' '));
}

function note(page: Page) {
  return page.getByRole('dialog', { name: 'Before you start' });
}

test('the first Start reading shows the note; Not now goes back, Start reading reads', async ({
  page,
}) => {
  await page.goto('./');
  await addTranscript(page, 'First');
  await page.getByRole('button', { name: 'Start reading' }).click();

  await expect(note(page)).toBeVisible();
  await expect(note(page)).toContainText('photosensitive epilepsy');
  await expect(note(page)).toContainText('Covering one eye completely with your hand can help.');
  // The window has the keyboard, not a button that would start the reading.
  await expect(note(page)).toBeFocused();
  await expect(page.getByTestId('word')).toHaveCount(0);

  await note(page).getByRole('button', { name: 'Not now' }).click();
  await expect(note(page)).toHaveCount(0);
  await expect(page.getByLabel('Transcript text')).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();

  await page.getByRole('button', { name: 'Start reading' }).click();
  await note(page).getByRole('button', { name: 'Start reading' }).click();
  await expect(note(page)).toHaveCount(0);
  await expect(page.getByTestId('word')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  // Start reading answers it for this visit only: nothing is kept.
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
});

test('after Start reading it stays away for the visit, and is back after a reload', async ({
  page,
}) => {
  await page.goto('./');
  await addTranscript(page, 'First');
  await page.getByRole('button', { name: 'Start reading' }).click();
  await note(page).getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByTestId('word')).toBeVisible();

  await page.getByRole('button', { name: 'Stop reading' }).click();
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByTestId('word')).toBeVisible();
  await expect(note(page)).toHaveCount(0);

  await page.reload();
  // A new transcript, so the test does not hang on what the library saved
  // before the reload.
  await addTranscript(page, 'Second');
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(note(page)).toBeVisible();
  await expect(page.getByTestId('word')).toHaveCount(0);
});

test('Do not show again turns it off, after a reload too, and Settings turns it on', async ({
  page,
}) => {
  await page.goto('./');
  await addTranscript(page, 'First');
  await page.getByRole('button', { name: 'Start reading' }).click();
  // In the middle, between Not now and Start reading.
  // The window's own close button comes before them.
  const buttons = note(page).getByRole('button');
  await expect(buttons.nth(1)).toHaveText('Not now');
  await expect(buttons.nth(2)).toHaveText('Do not show again');
  await expect(buttons.nth(3)).toHaveText('Start reading');
  await buttons.nth(2).click();
  await expect(note(page)).toHaveCount(0);
  // Back at the text, not reading.
  await expect(page.getByLabel('Transcript text')).toBeVisible();
  await expect(page.getByTestId('word')).toHaveCount(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).not.toBeNull();

  await page.reload();
  await addTranscript(page, 'Second');
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByTestId('word')).toBeVisible();
  await expect(note(page)).toHaveCount(0);

  // Settings has the switch, off now. Turning it on brings the note back.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Appearance' }).click();
  const box = page.getByLabel('Show the note about flashing before reading starts');
  await expect(box).not.toBeChecked();
  await box.check();
  await page.getByRole('button', { name: 'Apply' }).click();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
  await page.reload();
  await addTranscript(page, 'Third');
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(note(page)).toBeVisible();
});

test('from a pause, the Space key asks first too, and Escape goes back', async ({ page }) => {
  await page.goto('./');
  // Answered for now, so reading can start and be paused. Forgotten after.
  await page.evaluate((key) => {
    localStorage.setItem(key, 'yes');
  }, KEY);
  await addTranscript(page, 'First');
  await page.getByRole('button', { name: 'Start reading' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  const word = (await page.getByTestId('word').textContent()) ?? '';
  await page.evaluate((key) => {
    localStorage.removeItem(key);
  }, KEY);

  await letTheClickSettle(page);
  await page.keyboard.press('Space');
  await expect(note(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(note(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect(page.getByTestId('word')).toHaveText(word);
});
