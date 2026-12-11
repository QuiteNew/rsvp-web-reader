import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// Moving a transcript to another Space, in a real browser. The unit tests
// cover the rules. These show what only a browser can: real Tab, Enter and
// Escape in the window, a right click, three buttons side by side in a
// narrow row, a very long Space name, and that the reading carries on.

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

// Adding a Space switches to it, so the page is left in the new one.
async function addSpace(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New Space' }).click();
  await page.getByLabel('Space name').fill(name);
  await page.getByRole('button', { name: 'Create' }).click();
}

async function goToSpace(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Select Space' }).click();
  await page
    .getByRole('dialog', { name: 'Select Space' })
    .getByRole('button', { name: name, exact: true })
    .click();
}

// Two transcripts in General, and an empty Work, with General showing.
async function twoSpaces(page: Page): Promise<void> {
  await page.goto('./');
  await addTranscript(page, 'beta');
  await addTranscript(page, 'Alpha');
  await addSpace(page, 'Work');
  await goToSpace(page, 'General');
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

// The same rule is left out in Firefox as in accessibility.spec.ts: with a
// window open, aria-dialog-name crashes the page in Playwright's Firefox, on
// any window and not only the title window. Chromium and WebKit run it.
async function scan(page: Page, browserName: string): Promise<string[]> {
  const builder = new AxeBuilder({ page });
  if (browserName === 'firefox') builder.disableRules(['aria-dialog-name']);
  const results = await builder.analyze();
  return results.violations.map((v) => v.id);
}

const moveButton = (page: Page, title: string) =>
  page.getByRole('button', { name: `Move ${title}` });
const moveWindow = (page: Page) => page.getByRole('dialog', { name: 'Move Transcript' });

test('a button opens the window, a pick moves the transcript, and it is saved', async ({
  page,
}) => {
  await twoSpaces(page);
  await moveButton(page, 'beta').click();
  await expect(moveWindow(page)).toBeVisible();
  await expect(moveWindow(page).getByText('Move “beta” to:')).toBeVisible();
  // Every Space but its own.
  await expect(moveWindow(page).getByRole('button', { name: 'General' })).toHaveCount(0);
  await moveWindow(page).getByRole('button', { name: 'Work' }).click();
  await expect(moveWindow(page)).toHaveCount(0);
  expect(await shown(page)).toEqual(['Alpha']);

  await goToSpace(page, 'Work');
  expect(await shown(page)).toEqual(['beta']);
  await page.reload();
  await expect(page.getByRole('list')).toBeVisible();
  expect(await shown(page)).toEqual(['beta']);
});

test('the keyboard alone moves a transcript, and Escape gives the keyboard back', async ({
  page,
}) => {
  await twoSpaces(page);
  // Reached with real Tab presses, as a keyboard user would. A button given the
  // focus by a script is not marked :focus-visible in Firefox, and the window
  // gives the keyboard back only to a button the keyboard was on. The page
  // lets go of a clicked button's focus on a timer, so that has to run first.
  await letTheClickSettle(page);
  await page.getByRole('button', { name: 'beta', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Rename beta' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(moveButton(page, 'beta')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(moveWindow(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(moveWindow(page)).toHaveCount(0);
  await expect(moveButton(page, 'beta')).toBeFocused();
  expect(await shown(page)).toEqual(['beta', 'Alpha']);

  await page.keyboard.press('Enter');
  // The window's own Close button comes first, then the Spaces.
  await page.keyboard.press('Tab');
  await expect(moveWindow(page).getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(moveWindow(page).getByRole('button', { name: 'Work' })).toBeFocused();
  // Enter on a Space picks it.
  await page.keyboard.press('Enter');
  await expect(moveWindow(page)).toHaveCount(0);
  expect(await shown(page)).toEqual(['Alpha']);
});

test('a right click on a title opens the window and does not open the transcript', async ({
  page,
}) => {
  await twoSpaces(page);
  await page.getByRole('button', { name: 'Alpha', exact: true }).click({ button: 'right' });
  await expect(moveWindow(page).getByText('Move “Alpha” to:')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Alpha');
});

test('the menu key and Shift+F10 open it from a title, for a keyboard without a mouse', async ({
  page,
  browserName,
}) => {
  // Playwright's Firefox and WebKit do not send a contextmenu event for these
  // keys, so there is nothing to test there. The page only listens for that
  // event (the unit tests send it), and the move button is the way for a
  // keyboard in every browser, tested above with real Tab and Enter.
  test.skip(browserName !== 'chromium', 'Only Chromium sends contextmenu for these keys here');
  await twoSpaces(page);
  const title = page.getByRole('button', { name: 'Alpha', exact: true });
  await letTheClickSettle(page);
  await title.focus();
  await page.keyboard.press('ContextMenu');
  await expect(moveWindow(page).getByText('Move \u201CAlpha\u201D to:')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(moveWindow(page)).toHaveCount(0);
  await title.focus();
  await page.keyboard.press('Shift+F10');
  await expect(moveWindow(page).getByText('Move \u201CAlpha\u201D to:')).toBeVisible();
});

test('with one Space only, the window says there is nowhere to move it', async ({
  page,
  browserName,
}) => {
  await page.goto('./');
  await addTranscript(page, 'beta');
  await moveButton(page, 'beta').click();
  const message = page.getByRole('dialog', { name: 'No other spaces' });
  await expect(message).toBeVisible();
  await expect(message).toContainText('Create another one first');
  expect(await scan(page, browserName)).toEqual([]);
  await message.getByRole('button', { name: 'OK' }).click();
  await expect(message).toHaveCount(0);
  expect(await shown(page)).toEqual(['beta']);
});

test('a reading goes on while its transcript is moved to another Space', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'beta', Array.from({ length: 400 }, (_, i) => `w${i}`).join(' '));
  await addSpace(page, 'Work');
  await goToSpace(page, 'General');
  await page.getByRole('button', { name: 'beta', exact: true }).click();
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  const word = page.getByTestId('word');
  const first = await word.textContent();

  await moveButton(page, 'beta').click();
  await moveWindow(page).getByRole('button', { name: 'Work' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('beta');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(word).not.toHaveText(first ?? '');
  expect(await shown(page).catch(() => [])).toEqual([]);
});

test('the three buttons on a row do not overlap or cover each other', async ({ page }) => {
  await twoSpaces(page);
  // Runs in the page, so it is text. For each of the three buttons: is it
  // the thing at its own centre, and where does it start and end.
  const probe = `(() => {
    const row = document.querySelector('aside[aria-label=Transcripts] li');
    const names = ['Rename ', 'Move ', 'Delete '];
    const out = [];
    for (const prefix of names) {
      const button = [...row.querySelectorAll('button')].find((b) =>
        (b.getAttribute('aria-label') ?? '').startsWith(prefix));
      const r = button.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      out.push({ prefix, left: r.left, right: r.right, covered: !button.contains(top) });
    }
    const cardBox = row.querySelector('button');
    const card = cardBox.getBoundingClientRect();
    return {
      out,
      cardRight: card.right,
      room: parseFloat(getComputedStyle(cardBox).paddingRight),
    };
  })()`;
  const found = (await page.evaluate(probe)) as {
    out: { prefix: string; left: number; right: number; covered: boolean }[];
    cardRight: number;
    room: number;
  };
  expect(found.out.map((b) => b.covered)).toEqual([false, false, false]);
  const [pencil, move, remove] = found.out;
  if (pencil === undefined || move === undefined || remove === undefined) return;
  expect(pencil.right).toBeLessThanOrEqual(move.left);
  expect(move.right).toBeLessThanOrEqual(remove.left);
  expect(remove.right).toBeLessThanOrEqual(found.cardRight);
  // The title is kept clear of all three, so its text never runs under one.
  expect(found.room).toBeGreaterThanOrEqual(found.cardRight - pencil.left);
});

test('the move button stays beside the X while a title is a box', async ({ page }) => {
  await twoSpaces(page);
  await page.getByRole('button', { name: 'Rename beta' }).click();
  await expect(page.getByRole('textbox', { name: 'New name for beta' })).toBeVisible();
  const spot = await moveButton(page, 'beta').boundingBox();
  expect(spot).not.toBeNull();
  if (spot === null) return;
  const onTop = await page.evaluate(
    `document.elementFromPoint(${String(spot.x + spot.width / 2)}, ${String(spot.y + spot.height / 2)})?.closest('button')?.getAttribute('aria-label')`,
  );
  expect(onTop).toBe('Move beta');
});

test('a very long Space name is cut inside the window, with its whole name on hover', async ({
  page,
}) => {
  await page.goto('./');
  await addTranscript(page, 'beta');
  const long = 'A very long Space name '.repeat(12).trim();
  await addSpace(page, long);
  await goToSpace(page, 'General');
  await moveButton(page, 'beta').click();
  const button = moveWindow(page).getByRole('button', { name: long });
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute('title', long);
  const fits = (await page.evaluate(`(() => {
    const dialog = document.querySelector('[role=dialog]');
    const button = [...dialog.querySelectorAll('button')].find((b) => b.title.length > 100);
    return {
      pastWindow: button.getBoundingClientRect().right - dialog.getBoundingClientRect().right,
      windowScrolls: dialog.scrollWidth > dialog.clientWidth,
      cut: button.scrollWidth > button.clientWidth,
    };
  })()`)) as { pastWindow: number; windowScrolls: boolean; cut: boolean };
  expect(fits.pastWindow).toBeLessThanOrEqual(0);
  expect(fits.windowScrolls).toBe(false);
  expect(fits.cut).toBe(true);
});

test('axe finds nothing with the Move window open', async ({ page, browserName }) => {
  await twoSpaces(page);
  await moveButton(page, 'beta').click();
  await expect(moveWindow(page)).toBeVisible();
  expect(await scan(page, browserName)).toEqual([]);
});
