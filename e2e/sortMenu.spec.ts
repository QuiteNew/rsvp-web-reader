import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// The sort button of the sidebar in a real browser. The unit tests cover the
// rules. These show what only a browser can: that Enter and Space on a
// menu item really pick it, that the keyboard really goes back to the
// button, that the reading keys stay out of the menu, that the menu is not
// cut off or covered, and that the order is still there after a reload.

async function addTranscript(page: Page, title: string, text = 'one two three'): Promise<void> {
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill(title);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill(text);
}

async function threeTranscripts(page: Page): Promise<void> {
  await page.goto('./');
  await addTranscript(page, 'beta');
  await addTranscript(page, 'Alpha');
  await addTranscript(page, 'gamma');
}

// The titles in the list, top to bottom.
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

// Runs in the page, so it is text. What is wrong with the menu's items.
const COVERED = `(() => {
  const problems = [];
  for (const item of document.querySelectorAll('[role=menuitemradio]')) {
    const rect = item.getBoundingClientRect();
    const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    if (top === null || !item.contains(top)) problems.push(item.textContent + ' is covered');
    if (item.scrollWidth > item.clientWidth) problems.push(item.textContent + ' is cut off');
  }
  return problems;
})()`;

const sortButton = (page: Page) => page.getByRole('button', { name: 'Sort transcripts' });

test('an order picked from the menu is there again after a reload', async ({ page }) => {
  await threeTranscripts(page);
  expect(await shown(page)).toEqual(['beta', 'Alpha', 'gamma']);
  await sortButton(page).click();
  await page.getByRole('menuitemradio', { name: 'Title (A–Z)' }).click();
  expect(await shown(page)).toEqual(['Alpha', 'beta', 'gamma']);
  await expect(page.getByRole('menu')).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('list')).toBeVisible();
  expect(await shown(page)).toEqual(['Alpha', 'beta', 'gamma']);
  await sortButton(page).click();
  await expect(page.getByRole('menuitemradio', { name: 'Title (A–Z)' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('the menu works with the keyboard only', async ({ page }) => {
  await threeTranscripts(page);
  await sortButton(page).focus();
  await page.keyboard.press('Enter');
  // The keyboard is on the order in use, the oldest first.
  await expect(
    page.getByRole('menuitemradio', { name: 'Date added (oldest first)' }),
  ).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'Most time spent reading' })).toBeFocused();
  // Past the last one it goes round to the first.
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'Title (A–Z)' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(sortButton(page)).toBeFocused();
  expect(await shown(page)).toEqual(['Alpha', 'beta', 'gamma']);

  // Space picks as well, and Escape closes without picking.
  await page.keyboard.press('Space');
  await expect(page.getByRole('menuitemradio', { name: 'Title (A–Z)' })).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(sortButton(page)).toBeFocused();
  expect(await shown(page)).toEqual(['Alpha', 'beta', 'gamma']);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  expect(await shown(page)).toEqual(['gamma', 'beta', 'Alpha']);
});

test('the reading keys stay out of the menu', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Book', Array.from({ length: 300 }, (_, i) => `w${i}`).join(' '));
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  const speed = page.getByRole('slider', { name: 'Speed' });
  await expect(speed).toHaveValue('300');

  await sortButton(page).click();
  await letTheClickSettle(page);
  // A click leaves the keyboard on the menu, not nowhere.
  await expect(
    page.getByRole('menuitemradio', { name: 'Date added (oldest first)' }),
  ).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  // Space picked the item, and did not also pause.
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(speed).toHaveValue('300');

  // Escape on the open menu closes it and leaves the reading going.
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(page.getByTestId('word')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  // With the menu closed, the same key stops the reading.
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Transcript text')).toBeVisible();
});

test('a click beside the menu closes it', async ({ page }) => {
  await threeTranscripts(page);
  await sortButton(page).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.getByRole('heading', { level: 1 }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
  expect(await shown(page)).toEqual(['beta', 'Alpha', 'gamma']);
});

test('the menu is whole, on top of the page and passes the accessibility checks', async ({
  page,
}) => {
  await threeTranscripts(page);
  await sortButton(page).click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();

  const box = await menu.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (box === null || viewport === null) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);

  // Nothing is cut off in an item, and the middle of every item is the item,
  // not something drawn over it.
  const covered = await page.evaluate<string[]>(COVERED);
  expect(covered).toEqual([]);

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
});
