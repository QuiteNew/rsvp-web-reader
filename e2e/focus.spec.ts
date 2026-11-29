import { expect, test, type Locator, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// After a click in the footer, Space still pauses and plays, as on the
// desktop, without a click in the reader first. Each key waits for the
// click to settle, as a person's hand would: the app lets go of the control
// on a timer, and a key pressed before it runs would still reach the control.

test('Space works straight after a click on the footer', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Keys');
  await page.getByLabel('Transcript title').press('Enter');
  await page
    .getByLabel('Transcript text')
    .fill(Array.from({ length: 300 }, (_, index) => `w${index}`).join(' '));
  await page.getByRole('button', { name: 'Start reading' }).click();

  await page.getByRole('button', { name: 'More words per group' }).click();
  await letTheClickSettle(page);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();

  await page.getByRole('switch', { name: 'Group' }).click();
  await letTheClickSettle(page);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  await page.getByRole('slider', { name: 'Speed' }).click();
  await letTheClickSettle(page);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});

// The keyboard and the dialogs, in real browsers: here a click is a click,
// and the browser itself decides what a Tab does between the two ends.

async function openTranscript(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Keys');
  await page.getByLabel('Transcript title').press('Enter');
}

// Where the focus is, as text: the dialog it is in, or "page".
const WHERE = `(() => {
  const active = document.activeElement;
  const dialog = active && active.closest('[role="dialog"]');
  if (dialog === null || dialog === undefined) return 'page';
  return document.getElementById(dialog.getAttribute('aria-labelledby')).textContent;
})()`;

// Puts the keyboard on a control the way a person does: on the control
// before it, then a real Tab. A .focus() from the test is a script focus,
// and Firefox counts that as keyboard focus only when the focus before it
// was one too. After the clicks in openTranscript it was not, so a dialog
// opened from there would rightly not give the focus back. Checked with a
// probe in Firefox and Chromium (phase-7-progress.md, step 4).
async function tabOnto(page: Page, control: Locator): Promise<void> {
  await control.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(control).toBeFocused();
  // A string, because this file is checked as Node code and has no `document`.
  expect(
    await page.evaluate<boolean>(`document.activeElement.matches(':focus-visible')`),
    'the browser counts this as keyboard focus',
  ).toBe(true);
}

test('a window opened from the keyboard keeps Tab inside and gives the focus back', async ({
  page,
}) => {
  await openTranscript(page);
  const settings = page.getByRole('button', { name: 'Settings' });
  await tabOnto(page, settings);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeFocused();

  // Settings has about 45 controls. Twice round, forwards and back, and the
  // focus never leaves the window.
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let step = 0; step < 100; step += 1) {
      await page.keyboard.press(key);
      expect(await page.evaluate<string>(WHERE), `${key} step ${step}`).toBe('Settings');
    }
  }

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(settings).toBeFocused();
});

test('Chunking over Settings: Tab stays in the top window, Escape goes back one', async ({
  page,
}) => {
  await openTranscript(page);
  await tabOnto(page, page.getByRole('button', { name: 'Settings' }));
  await page.keyboard.press('Enter');
  const configure = page.getByRole('button', { name: 'Configure chunking…' });
  await tabOnto(page, configure);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Chunking' })).toBeVisible();
  for (let step = 0; step < 30; step += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate<string>(WHERE), `step ${step}`).toBe('Chunking');
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(configure).toBeFocused();
});

test('a window opened with a click and closed with Escape leaves the button alone', async ({
  page,
}) => {
  await openTranscript(page);
  await page
    .getByLabel('Transcript text')
    .fill(Array.from({ length: 300 }, (_, index) => `w${index}`).join(' '));
  await page.getByRole('button', { name: 'Start reading' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await letTheClickSettle(page);

  // Opened with the mouse and closed with Escape. The Settings button must
  // not get the focus back, or Space would open Settings again instead of
  // playing. Closed with the mouse, the app's own letting go after a click
  // (usePointerLetsGoOfFocus.ts) would hide a mistake here, so this closes
  // with the keyboard.
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Settings' })).not.toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the title window that takes the place of Add Transcript gives the focus back to +', async ({
  page,
}) => {
  await page.goto('./');
  const add = page.getByRole('button', { name: 'Add transcript' });
  await tabOnto(page, add);
  await page.keyboard.press('Enter');
  await tabOnto(page, page.getByRole('button', { name: 'Blank transcript' }));
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Transcript title')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(add).toBeFocused();
});
