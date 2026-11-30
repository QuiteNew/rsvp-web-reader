import { expect, test, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// The note about flashing, shown the first time reading starts in a
// browser. The other tests start in a browser where it was answered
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
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).not.toBeNull();
});

test('once answered, it is not shown again, after a reload either', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'First');
  await page.getByRole('button', { name: 'Start reading' }).click();
  await note(page).getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByTestId('word')).toBeVisible();

  await page.reload();
  // A new transcript, so the test does not hang on what the library saved
  // before the reload. Only the note's own answer is carried over.
  await addTranscript(page, 'Second');
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByTestId('word')).toBeVisible();
  await expect(note(page)).toHaveCount(0);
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
