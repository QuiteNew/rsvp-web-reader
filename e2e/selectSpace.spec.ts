import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The Select Space window with more than one Space in it. Until now no test
// opened it that way, and the names of the Spaces that are not the current one
// were drawn in a pale colour, 2.1 to 1 on the window where text needs 4.5.

async function addSpace(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New Space' }).click();
  await page.getByLabel('Space name').fill(name);
  await page.getByRole('button', { name: 'Create' }).click();
}

// General, Work and Play, with Play the one you are in.
async function threeSpaces(page: Page, theme: 'Light' | 'Dark'): Promise<void> {
  await page.goto('./');
  if (theme === 'Dark') {
    await page.evaluate(
      `localStorage.setItem('rsvp-web-reader.settings', JSON.stringify({ appearance_mode: 'dark' }))`,
    );
    await page.reload();
  }
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await addSpace(page, 'Work');
  await addSpace(page, 'Play');
  await page.getByRole('button', { name: 'Select Space' }).click();
  await expect(page.getByRole('dialog', { name: 'Select Space' })).toBeVisible();
}

const nameButton = (page: Page, name: string) =>
  page.getByRole('dialog', { name: 'Select Space' }).getByRole('button', { name, exact: true });

for (const theme of ['Light', 'Dark'] as const) {
  test(`axe finds nothing in the Select Space window with three Spaces, ${theme}`, async ({
    page,
    browserName,
  }) => {
    await threeSpaces(page, theme);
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

test('the current Space is marked by more than its colour', async ({ page }) => {
  await threeSpaces(page, 'Light');
  await expect(nameButton(page, 'Play')).toHaveAttribute('aria-current', 'true');
  await expect(nameButton(page, 'Work')).toHaveAttribute('aria-current', 'false');

  // Runs in the page, so it is text.
  type Look = { size: number; background: string; colour: string };
  const look = async (name: string): Promise<Look> =>
    (await page.evaluate(`(() => {
      const button = [...document.querySelectorAll('[role=dialog] button')].find(
        (b) => b.textContent === ${JSON.stringify(name)},
      );
      const style = getComputedStyle(button);
      return {
        size: parseFloat(style.fontSize),
        background: style.backgroundColor,
        colour: style.color,
      };
    })()`)) as Look;
  const current = await look('Play');
  const others = [await look('Work'), await look('General')];
  for (const other of others) {
    // The same colour for every name, so none is pale.
    expect(other.colour).toBe(current.colour);
    // A bigger name, as on the desktop, and a tint behind it, as on the
    // current transcript in the list.
    expect(current.size).toBeGreaterThan(other.size);
    expect(current.background).not.toBe(other.background);
  }
});
