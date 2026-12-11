import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// Deleting a Space asks first, in a Space deletion window, as on the desktop.
// The wording and the keys are checked in the unit tests. These show what only
// a browser can: a click and a tap really get there, Enter never goes ahead,
// the deletion is still there after a reload, the keyboard comes back to the
// button that opened the list, a long name stays inside the window, and the
// window passes the accessibility checks.

async function addSpace(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New Space' }).click();
  await page.getByLabel('Space name').fill(name);
  await page.getByRole('button', { name: 'Create' }).click();
}

// General and Work, both empty, with Work the one you are in.
async function twoSpaces(page: Page, name = 'Work'): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await addSpace(page, name);
}

// Puts the keyboard on a control the way a person does: on the control before
// it, then a real Tab. A .focus() from the test is a script focus, and Firefox
// counts that as keyboard focus only when the focus before it was one too. A
// window gives the keyboard back only to a control the keyboard was on, so
// without this the last check below fails in Firefox for a reason that is the
// test's. The same helper is in focus.spec.ts.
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
const asking = (page: Page) => page.getByRole('dialog', { name: 'Space deletion' });

test('a click asks first, Cancel keeps the Space, Delete removes it for good', async ({ page }) => {
  await twoSpaces(page);
  await openList(page);
  await picker(page).getByRole('button', { name: 'Delete Work' }).click();
  await expect(asking(page)).toBeVisible();
  await expect(
    asking(page).getByText('Are you sure you want to permanently delete "Work"?'),
  ).toBeVisible();
  await asking(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(asking(page)).toHaveCount(0);
  await expect(picker(page).getByRole('button', { name: 'Work', exact: true })).toBeVisible();

  await picker(page).getByRole('button', { name: 'Delete Work' }).click();
  await asking(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(asking(page)).toHaveCount(0);
  await expect(picker(page)).toHaveCount(0);

  // Gone after a reload as well, and the first Space is the one open.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await openList(page);
  await expect(picker(page).getByRole('button', { name: 'General', exact: true })).toBeVisible();
  await expect(picker(page).getByRole('button', { name: 'Work', exact: true })).toHaveCount(0);
});

test('the keyboard alone: Enter never goes ahead, Delete is a Tab away, and the keyboard comes back', async ({
  page,
}) => {
  await twoSpaces(page);
  await tabOnto(page, page.getByRole('button', { name: 'Select Space' }));
  await page.keyboard.press('Enter');
  await expect(picker(page)).toBeVisible();
  await tabOnto(page, picker(page).getByRole('button', { name: 'Delete Work' }));
  await page.keyboard.press('Enter');
  await expect(asking(page)).toBeVisible();
  await expect(asking(page).getByRole('button', { name: 'Cancel' })).toBeFocused();

  // Enter is Cancel's, so nothing is deleted.
  await page.keyboard.press('Enter');
  await expect(asking(page)).toHaveCount(0);
  await expect(picker(page).getByRole('button', { name: 'Work', exact: true })).toBeVisible();

  // Escape in the question closes only the question.
  await tabOnto(page, picker(page).getByRole('button', { name: 'Delete Work' }));
  await page.keyboard.press('Enter');
  await expect(asking(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(asking(page)).toHaveCount(0);
  await expect(picker(page)).toBeVisible();

  // Cancel, then Tab, is Delete.
  await tabOnto(page, picker(page).getByRole('button', { name: 'Delete Work' }));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(asking(page).getByRole('button', { name: 'Delete', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(picker(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Select Space' })).toBeFocused();
});

for (const width of [1100, 320]) {
  test(`a very long name stays inside the question, ${String(width)} px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await twoSpaces(page, 'W'.repeat(70));
    await openList(page);
    await picker(page)
      .getByRole('button', { name: `Delete ${'W'.repeat(70)}` })
      .click();
    const box = await asking(page).boundingBox();
    expect(box).not.toBeNull();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
    for (const name of ['Cancel', 'Delete']) {
      const button = await asking(page).getByRole('button', { name, exact: true }).boundingBox();
      expect(button).not.toBeNull();
      expect(button?.x).toBeGreaterThanOrEqual((box?.x ?? 0) - 0.5);
      expect((button?.x ?? 0) + (button?.width ?? 0)).toBeLessThanOrEqual(
        (box?.x ?? 0) + (box?.width ?? 0) + 0.5,
      );
      expect((button?.y ?? 0) + (button?.height ?? 0)).toBeLessThanOrEqual(
        (box?.y ?? 0) + (box?.height ?? 0) + 0.5,
      );
    }
    const sideways = await page.evaluate(
      `document.documentElement.scrollWidth > document.documentElement.clientWidth`,
    );
    expect(sideways).toBe(false);
  });
}

for (const theme of ['Light', 'Dark'] as const) {
  test(`axe finds nothing with the Space deletion window open, ${theme}`, async ({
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
    await picker(page).getByRole('button', { name: 'Delete Work' }).click();
    await expect(asking(page)).toBeVisible();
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
