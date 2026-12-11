import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// Renaming a Space keeps the new name when the box loses the keyboard, as on
// the desktop, and Escape gives up only the rename. Which event does what is
// checked in the unit tests. These show what only a browser can: a real click
// away, the rename still there after a reload, where the keyboard is after
// Enter and Escape, a long name that stays in the window, and axe.

async function addSpace(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New Space' }).click();
  await page.getByLabel('Space name').fill(name);
  await page.getByRole('button', { name: 'Create' }).click();
}

// General, Work and Home, with Home the one you are in.
async function threeSpaces(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await addSpace(page, 'Work');
  await addSpace(page, 'Home');
}

// Puts the keyboard on a control the way a person does: on the control before
// it, then a real Tab. A .focus() from the test is a script focus, and Firefox
// counts that as keyboard focus only when the focus before it was one too. A
// window gives the keyboard back only to a control the keyboard was on. The
// same helper is in focus.spec.ts.
async function tabOnto(page: Page, control: Locator): Promise<void> {
  // The page lets go of a clicked button's focus on a timer. If that ran after
  // the focus below, the Tab would start from nothing (helpers.ts).
  await letTheClickSettle(page);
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

const openList = (page: Page) => page.getByRole('button', { name: 'Select Space' }).click();
const picker = (page: Page) => page.getByRole('dialog', { name: 'Select Space' });
const box = (page: Page, space: string) =>
  picker(page).getByRole('textbox', { name: `New name for ${space}` });
const spaceButton = (page: Page, name: string) =>
  picker(page).getByRole('button', { name, exact: true });

// Where the keyboard is: inside the Select Space window, or lost on the page.
const keyboardInList = (page: Page) =>
  page.evaluate<boolean>(
    `(() => { const a = document.activeElement; return !!a && !!a.closest('[role="dialog"]'); })()`,
  );

test('a click away keeps the new name, and it is there after a reload', async ({ page }) => {
  await threeSpaces(page);
  await openList(page);
  await picker(page).getByRole('button', { name: 'Rename Work' }).click();
  await box(page, 'Work').fill('Office');
  // A click on the heading of the window: nothing there takes the keyboard.
  await picker(page).getByRole('heading', { name: 'Spaces' }).click();
  await expect(box(page, 'Work')).toHaveCount(0);
  await expect(spaceButton(page, 'Office')).toBeVisible();
  await expect(picker(page)).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await openList(page);
  await expect(spaceButton(page, 'Office')).toBeVisible();
  await expect(spaceButton(page, 'Work')).toHaveCount(0);
});

test('a click on another Space keeps the rename and goes to that Space', async ({ page }) => {
  await threeSpaces(page);
  await openList(page);
  await picker(page).getByRole('button', { name: 'Rename Work' }).click();
  await box(page, 'Work').fill('Office');
  await spaceButton(page, 'General').click();
  await expect(picker(page)).toHaveCount(0);
  await openList(page);
  await expect(spaceButton(page, 'Office')).toBeVisible();
  await expect(spaceButton(page, 'General')).toHaveAttribute('aria-current', 'true');
});

test('the keyboard alone: Enter keeps the name, Escape gives up only the rename', async ({
  page,
}) => {
  await threeSpaces(page);
  await tabOnto(page, page.getByRole('button', { name: 'Select Space' }));
  await page.keyboard.press('Enter');
  await expect(picker(page)).toBeVisible();

  await tabOnto(page, picker(page).getByRole('button', { name: 'Rename Work' }));
  await page.keyboard.press('Enter');
  await expect(box(page, 'Work')).toBeFocused();
  await page.keyboard.type('X');
  // Escape: the name stays Work, the window stays, and the keyboard is not lost.
  await page.keyboard.press('Escape');
  await expect(box(page, 'Work')).toHaveCount(0);
  await expect(picker(page)).toBeVisible();
  await expect(spaceButton(page, 'Work')).toBeVisible();
  expect(await keyboardInList(page)).toBe(true);

  await tabOnto(page, picker(page).getByRole('button', { name: 'Rename Work' }));
  await page.keyboard.press('Enter');
  await box(page, 'Work').fill('Office');
  await page.keyboard.press('Enter');
  await expect(spaceButton(page, 'Office')).toBeVisible();
  await expect(picker(page)).toBeVisible();
  expect(await keyboardInList(page)).toBe(true);

  // A last Escape, with no box open, closes the window and the keyboard goes back.
  await page.keyboard.press('Escape');
  await expect(picker(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Select Space' })).toBeFocused();
});

for (const width of [1100, 320]) {
  test(`a long name in the box stays inside the window, ${String(width)} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await threeSpaces(page);
    await openList(page);
    await picker(page).getByRole('button', { name: 'Rename Work' }).click();
    await box(page, 'Work').fill('W'.repeat(80));
    const dialog = await picker(page).boundingBox();
    const field = await box(page, 'Work').boundingBox();
    expect(dialog).not.toBeNull();
    expect(field).not.toBeNull();
    expect(field?.x).toBeGreaterThanOrEqual((dialog?.x ?? 0) - 0.5);
    expect((field?.x ?? 0) + (field?.width ?? 0)).toBeLessThanOrEqual(
      (dialog?.x ?? 0) + (dialog?.width ?? 0) + 0.5,
    );
    const sideways = await page.evaluate(
      `document.documentElement.scrollWidth > document.documentElement.clientWidth`,
    );
    expect(sideways).toBe(false);
  });
}

for (const theme of ['Light', 'Dark'] as const) {
  test(`axe finds nothing with a Space's name as a box, ${theme}`, async ({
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
    await openList(page);
    await picker(page).getByRole('button', { name: 'Rename Work' }).click();
    await expect(box(page, 'Work')).toBeVisible();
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
