import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// Renaming a transcript from the sidebar, in a real browser. The unit tests
// cover the rules. These show what only a browser can: real Enter, Escape and
// Tab, what a mouse click does to the keyboard, that the row does not change
// size while the box is open, and that the new title is there after a reload.

async function addTranscript(
  page: Page,
  title: string,
  text = 'one two three four',
): Promise<void> {
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill(title);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill(text);
}

async function twoTranscripts(page: Page): Promise<void> {
  await page.goto('./');
  await addTranscript(page, 'beta');
  await addTranscript(page, 'Alpha');
}

async function shown(page: Page): Promise<string[]> {
  return page
    .getByRole('list')
    .getByRole('button')
    .evaluateAll((buttons) =>
      buttons
        .filter((button) => !/^(Delete|Rename|Move) /.test(button.getAttribute('aria-label') ?? ''))
        .map((button) => button.textContent),
    );
}

const pencil = (page: Page, title: string) => page.getByRole('button', { name: `Rename ${title}` });
const box = (page: Page, title: string) =>
  page.getByRole('textbox', { name: `New name for ${title}` });

test('the keyboard alone renames a transcript, and the title is there after a reload', async ({
  page,
}) => {
  await twoTranscripts(page);
  await pencil(page, 'beta').focus();
  await page.keyboard.press('Enter');
  await expect(box(page, 'beta')).toBeFocused();
  // The whole title is selected, so typing replaces it.
  await page.keyboard.type('Chapter two');
  await page.keyboard.press('Enter');
  await expect(box(page, 'beta')).toHaveCount(0);
  expect(await shown(page)).toEqual(['Chapter two', 'Alpha']);
  // The keyboard is back on the row's pencil, so it can go on from there.
  await expect(pencil(page, 'Chapter two')).toBeFocused();

  await page.reload();
  await expect(page.getByRole('list')).toBeVisible();
  expect(await shown(page)).toEqual(['Chapter two', 'Alpha']);
});

test('a double click on a title opens the transcript and renames it', async ({ page }) => {
  await twoTranscripts(page);
  await page.getByRole('button', { name: 'beta', exact: true }).dblclick();
  await expect(box(page, 'beta')).toBeFocused();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('beta');
  await page.keyboard.type('Chapter two');
  await page.keyboard.press('Enter');
  expect(await shown(page)).toEqual(['Chapter two', 'Alpha']);
  // The header follows the title of the transcript that is open.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chapter two');
});

test('a mouse click on the pencil leaves the keyboard in the box', async ({ page }) => {
  await twoTranscripts(page);
  await pencil(page, 'beta').click();
  await letTheClickSettle(page);
  await expect(box(page, 'beta')).toBeFocused();
  await page.keyboard.type('x');
  await expect(box(page, 'beta')).toHaveValue('x');
});

test('Escape gives up the rename, and a click elsewhere saves it', async ({ page }) => {
  await twoTranscripts(page);
  await pencil(page, 'beta').click();
  await page.keyboard.type('Never saved');
  await page.keyboard.press('Escape');
  await expect(box(page, 'beta')).toHaveCount(0);
  expect(await shown(page)).toEqual(['beta', 'Alpha']);

  await pencil(page, 'beta').click();
  await page.keyboard.type('Saved by leaving');
  await page.getByLabel('Search transcripts').click();
  await expect(box(page, 'beta')).toHaveCount(0);
  expect(await shown(page)).toEqual(['Saved by leaving', 'Alpha']);
});

test('an empty title is not saved', async ({ page }) => {
  await twoTranscripts(page);
  await pencil(page, 'beta').click();
  await page.keyboard.press('Delete');
  await page.keyboard.press('Enter');
  expect(await shown(page)).toEqual(['beta', 'Alpha']);
});

test('the rows do not move or change size while a title is a box', async ({ page }) => {
  await twoTranscripts(page);
  const rows = page.getByRole('list').getByRole('listitem');
  const measure = async () =>
    rows.evaluateAll((all) =>
      all.map((row) => {
        const rect = row.getBoundingClientRect();
        return [Math.round(rect.top * 10) / 10, Math.round(rect.height * 10) / 10];
      }),
    );
  const before = await measure();
  await pencil(page, 'beta').click();
  await expect(box(page, 'beta')).toBeVisible();
  expect(await measure()).toEqual(before);
  // The X is still there, and not under the box: a click on it reaches it.
  const remove = page.getByRole('button', { name: 'Delete beta' });
  await expect(remove).toBeVisible();
  const spot = await remove.boundingBox();
  expect(spot).not.toBeNull();
  if (spot === null) return;
  const onTop = await page.evaluate(
    `document.elementFromPoint(${String(spot.x + spot.width / 2)}, ${String(spot.y + spot.height / 2)})?.getAttribute('aria-label')`,
  );
  expect(onTop).toBe('Delete beta');
});

test('a very long title stays inside its row, as a button and as a box', async ({ page }) => {
  await page.goto('./');
  const long = 'A very long title '.repeat(30);
  await addTranscript(page, long);
  // Runs in the page, so it is text. The right edge of the title or the box
  // must not pass the right edge of its row, and nothing may scroll sideways.
  const spill = `(() => {
    const row = document.querySelector('aside[aria-label=Transcripts] li');
    const inner = row.querySelector('input') ?? row.querySelector('button');
    const aside = document.querySelector('aside[aria-label=Transcripts]');
    const list = row.parentElement;
    return {
      pastRow: inner.getBoundingClientRect().right - row.getBoundingClientRect().right,
      sideways: aside.scrollWidth > aside.clientWidth || list.scrollWidth > list.clientWidth,
    };
  })()`;
  expect(await page.evaluate(spill)).toEqual({ pastRow: 0, sideways: false });
  await pencil(page, long).click();
  await expect(box(page, long)).toBeVisible();
  expect(await page.evaluate(spill)).toEqual({ pastRow: 0, sideways: false });
  await page.keyboard.press('Escape');
});

test('Escape in the box does not stop a reading, and the reading keys are only letters there', async ({
  page,
}) => {
  await page.goto('./');
  await addTranscript(page, 'beta', Array.from({ length: 300 }, (_, i) => `w${i}`).join(' '));
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  await pencil(page, 'beta').click();
  await page.keyboard.type('a b c  r');
  await expect(box(page, 'beta')).toHaveValue('a b c  r');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(box(page, 'beta')).toHaveCount(0);
  // Still reading: not paused, not stopped, the text box not back.
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.getByLabel('Transcript text')).toHaveCount(0);
});

test('axe finds nothing in the sidebar with a title as a box', async ({ page }) => {
  await twoTranscripts(page);
  await pencil(page, 'beta').click();
  await expect(box(page, 'beta')).toBeVisible();
  const results = await new AxeBuilder({ page }).include('aside[aria-label=Transcripts]').analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});
