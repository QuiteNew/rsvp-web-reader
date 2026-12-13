import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The right-click menu of the bold view in a real browser. The unit tests
// cover the rules. These show what only a browser can: that a right click
// really opens it at the pointer, that taking the keyboard into the menu does
// not drop the selection, that it is whole and on top of the page, that the
// reading keys stay out of it, and what lands on the clipboard.

const TEXT = 'hello world\nnext line';

async function openBoldNotes(page: Page, text = TEXT): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Notes');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill(text);
  await page.getByRole('button', { name: 'Bold word starts' }).click();
}

const view = (page: Page) => page.getByRole('textbox', { name: 'Transcript text' });
const menu = (page: Page) => page.getByRole('menu', { name: 'Selection' });
const copyItem = (page: Page) => page.getByRole('menuitem', { name: 'Copy with bold' });

async function selectAll(page: Page): Promise<void> {
  await view(page).focus();
  await page.keyboard.press('ControlOrMeta+a');
}

async function rightClickAt(page: Page, x: number, y: number): Promise<void> {
  await view(page).click({ button: 'right', position: { x, y } });
}

// What the page was asked to write to the clipboard, kept in the page so
// that every browser can be asked, not only those that let a test read the
// real clipboard. Runs before the page's own scripts. `refuse` makes the
// clipboard turn everything down.
function recordWrites(refuse = false): string {
  return `(() => {
    window.__writes = [];
    const clipboard = navigator.clipboard;
    clipboard.write = async (items) => {
      if (${String(refuse)}) throw new Error('refused');
      for (const item of items) {
        const parts = {};
        for (const type of item.types) parts[type] = await (await item.getType(type)).text();
        window.__writes.push(parts);
      }
    };
    clipboard.writeText = async (text) => {
      if (${String(refuse)}) throw new Error('refused');
      window.__writes.push({ 'text/plain': text });
    };
  })()`;
}

const WRITES = 'window.__writes';
const SELECTED = 'document.getSelection().toString().replaceAll("\\r\\n", "\\n")';

test('a right click on the selected text opens the menu at the pointer, and a click copies with the bold', async ({
  page,
}) => {
  await page.addInitScript(recordWrites());
  await openBoldNotes(page);
  await selectAll(page);
  await rightClickAt(page, 40, 20);
  await expect(menu(page)).toBeVisible();

  // At the pointer: the menu's top left corner is where the click was.
  const box = await view(page).boundingBox();
  const at = await menu(page).boundingBox();
  expect(box).not.toBeNull();
  expect(at).not.toBeNull();
  if (box === null || at === null) return;
  expect(Math.abs(at.x - (box.x + 40))).toBeLessThanOrEqual(1);
  expect(Math.abs(at.y - (box.y + 20))).toBeLessThanOrEqual(1);

  // The menu has the keyboard, and the selection is still there.
  await expect(copyItem(page)).toBeFocused();
  expect(await page.evaluate<string>(SELECTED)).toBe(TEXT);

  await copyItem(page).click();
  await expect(menu(page)).toHaveCount(0);
  await expect(page.getByText('Copied with bold')).toBeVisible();
  expect(await page.evaluate<Record<string, string>[]>(WRITES)).toEqual([
    {
      'text/plain': TEXT,
      'text/html':
        '<p style="margin:0"><b>hel</b>lo <b>wor</b>ld</p>' +
        '<p style="margin:0"><b>ne</b>xt <b>li</b>ne</p>',
    },
  ]);
});

test('Escape closes it and the keyboard is back in the text, with the selection, so Ctrl+C works', async ({
  page,
}) => {
  await page.addInitScript(recordWrites());
  await openBoldNotes(page);
  await selectAll(page);
  await rightClickAt(page, 40, 20);
  await expect(copyItem(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
  await expect(view(page)).toBeFocused();
  expect(await page.evaluate<string>(SELECTED)).toBe(TEXT);
  await page.keyboard.press('ControlOrMeta+c');
  await expect(page.getByText('Copied with bold')).toBeVisible();
});

test('Enter on the item copies, with the keyboard only after the menu is open', async ({
  page,
}) => {
  await page.addInitScript(recordWrites());
  await openBoldNotes(page);
  await selectAll(page);
  await rightClickAt(page, 40, 20);
  await expect(copyItem(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu(page)).toHaveCount(0);
  await expect(page.getByText('Copied with bold')).toBeVisible();
  await expect(view(page)).toBeFocused();
  expect(await page.evaluate<Record<string, string>[]>(WRITES)).toHaveLength(1);
});

test('a click beside the menu closes it and copies nothing', async ({ page }) => {
  await page.addInitScript(recordWrites());
  await openBoldNotes(page);
  await selectAll(page);
  await rightClickAt(page, 40, 20);
  await expect(menu(page)).toBeVisible();
  await page.getByRole('heading', { level: 1 }).click();
  await expect(menu(page)).toHaveCount(0);
  expect(await page.evaluate<unknown[]>(WRITES)).toEqual([]);
});

test('with nothing selected, or in the search box, the browser keeps its own menu', async ({
  page,
}) => {
  await openBoldNotes(page);
  await rightClickAt(page, 40, 20);
  // A menu that is not there yet would pass a retrying check, so it is read
  // once, after a wait. The next right click would close a menu that is open,
  // so it comes after this check.
  await page.waitForTimeout(300);
  expect(await page.getByRole('menu').count()).toBe(0);
  await page.getByLabel('Search transcripts').click({ button: 'right' });
  await page.waitForTimeout(300);
  expect(await page.getByRole('menu').count()).toBe(0);
});

test('the reading keys stay out of the menu', async ({ page }) => {
  await page.addInitScript(recordWrites());
  await openBoldNotes(page);
  const speed = page.getByRole('slider', { name: 'Speed' });
  await expect(speed).toHaveValue('300');
  await selectAll(page);
  await rightClickAt(page, 40, 20);
  await expect(copyItem(page)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await expect(speed).toHaveValue('300');
  await expect(menu(page)).toBeVisible();
});

test('near the bottom right corner it is pushed back onto the page, whole and not covered', async ({
  page,
}) => {
  await openBoldNotes(page);
  await selectAll(page);
  const box = await view(page).boundingBox();
  expect(box).not.toBeNull();
  if (box === null) return;
  await rightClickAt(page, box.width - 3, box.height - 3);
  await expect(menu(page)).toBeVisible();
  const at = await menu(page).boundingBox();
  const size = page.viewportSize();
  expect(at).not.toBeNull();
  expect(size).not.toBeNull();
  if (at === null || size === null) return;
  expect(at.x).toBeGreaterThanOrEqual(0);
  expect(at.y).toBeGreaterThanOrEqual(0);
  expect(at.x + at.width).toBeLessThanOrEqual(size.width);
  expect(at.y + at.height).toBeLessThanOrEqual(size.height);
  // The middle of the item is the item, not something drawn over it.
  const covered = await page.evaluate<boolean>(`(() => {
    const item = document.querySelector('[role=menuitem]');
    const rect = item.getBoundingClientRect();
    const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return top === null || !item.contains(top) || item.scrollWidth > item.clientWidth;
  })()`);
  expect(covered).toBe(false);
});

test('a clipboard that takes nothing is said plainly', async ({ page }) => {
  await page.addInitScript(recordWrites(true));
  await openBoldNotes(page);
  await selectAll(page);
  await rightClickAt(page, 40, 20);
  await copyItem(page).click();
  await expect(page.getByText('Could not copy')).toBeVisible();
  await expect(page.getByText(/^Copied/)).toHaveCount(0);
});

test('a real click puts the bold on the clipboard', async ({ page, context, browserName }) => {
  // Only Chromium lets a test read the clipboard back.
  test.skip(browserName !== 'chromium', 'reading the clipboard is Chromium only');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openBoldNotes(page, 'hello world');
  await selectAll(page);
  await rightClickAt(page, 40, 20);
  await copyItem(page).click();
  await expect(page.getByText('Copied with bold')).toBeVisible();
  const found = await page.evaluate<{ plain: string; html: string }>(`(async () => {
    const [item] = await navigator.clipboard.read();
    return {
      plain: await (await item.getType('text/plain')).text(),
      html: await (await item.getType('text/html')).text(),
    };
  })()`);
  expect(found.plain).toBe('hello world');
  expect(found.html).toContain('<b>hel</b>lo <b>wor</b>ld');
});

for (const theme of ['light', 'dark'] as const) {
  test(`axe finds nothing with the menu open, ${theme}`, async ({ page }) => {
    await openBoldNotes(page);
    await page.evaluate(`document.documentElement.setAttribute('data-theme', '${theme}')`);
    await selectAll(page);
    await rightClickAt(page, 40, 20);
    await expect(menu(page)).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
}
