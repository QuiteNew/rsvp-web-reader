import { expect, test, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// Long names in the two lists that can hold one: bookmarks and Spaces. A name
// that does not fit ends with an ellipsis, and nothing else is pushed out of
// sight. The desktop does this since 4.4.0 (gui/components/fitted_text.py),
// where it also keeps a bookmark's position whole after the name.

// A book's worth of words, so the position of the last one is as long as it
// gets in practice: "word 120,000 of 120,000".
const WORDS = 120_000;
const POSITION = 'word 120,000 of 120,000';
// Longer than the 44 characters a bookmark's name is cut to.
const LONG_LABEL = 'Where the second part about the long experiment begins';
const LONG_SPACE = 'University lectures from the second semester of the third year';
// The least room a long name gets, 6rem. With less than that left beside the
// position, the position goes under the name.
const NAME_ROOM_PX = 96;

async function open(page: Page, dyslexic: boolean): Promise<void> {
  const settings = JSON.stringify({ dyslexia_font_enabled: dyslexic });
  await page.addInitScript(
    `localStorage.setItem('rsvp-web-reader.settings', ${JSON.stringify(settings)});`,
  );
  await page.goto('./');
}

// The font changes how wide every name is, so wait for it before measuring.
async function waitForFont(page: Page, dyslexic: boolean): Promise<void> {
  if (!dyslexic) return;
  await expect
    .poll(() => page.evaluate('document.fonts.check("400 16px OpenDyslexic")'))
    .toBe(true);
}

// One bookmark on the last word of a long text, called `label`, with the
// Bookmarks window left open.
async function openBookmarks(page: Page, label: string, dyslexic: boolean): Promise<void> {
  await open(page, dyslexic);
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Book');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill('word '.repeat(WORDS));
  await page.getByRole('button', { name: 'Start reading' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await letTheClickSettle(page);
  await page.getByRole('slider', { name: 'Position' }).focus();
  await page.keyboard.press('End');
  await page.getByRole('button', { name: 'Bookmarks' }).click();
  await page.getByRole('button', { name: 'Add bookmark here' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /^Rename/ }).click();
  await dialog.getByRole('textbox').fill(label);
  await dialog.getByRole('textbox').press('Enter');
  await expect(dialog.getByRole('button', { name: /^Go to/ })).toBeVisible();
  await waitForFont(page, dyslexic);
}

// Runs in the page, so it is text. The one row of the Bookmarks window: how
// much room the name has, whether the position can be read whole, and where
// the position sits next to the name. The gap is measured from the name's
// letters, not from its box, which could stretch and still look close.
const BOOKMARK_ROW = `(() => {
  const dialog = document.querySelector('[role=dialog]');
  const row = dialog.querySelector('li');
  const go = row.querySelector('button');
  const [name, position] = go.querySelectorAll('span');
  const outer = go.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(name);
  const letters = range.getBoundingClientRect();
  range.selectNodeContents(position);
  const lines = [...range.getClientRects()];
  const nameBox = name.getBoundingClientRect();
  const positionBox = position.getBoundingClientRect();
  const style = getComputedStyle(name);
  const win = dialog.getBoundingClientRect();
  return {
    nameWidth: nameBox.width,
    nameCut: name.scrollWidth > name.clientWidth,
    endsWithEllipsis: style.textOverflow === 'ellipsis' && style.overflowX === 'hidden',
    positionWhole:
      position.scrollWidth <= position.clientWidth &&
      lines.every((line) => line.left >= outer.left - 0.5 && line.right <= outer.right + 0.5),
    oneLine: positionBox.top < nameBox.bottom - 1,
    gap: positionBox.left - letters.right,
    buttonsInside: [...row.querySelectorAll('button')].every(
      (button) => button.getBoundingClientRect().right <= win.right + 0.5,
    ),
  };
})()`;

interface BookmarkRow {
  readonly nameWidth: number;
  readonly nameCut: boolean;
  readonly endsWithEllipsis: boolean;
  readonly positionWhole: boolean;
  readonly oneLine: boolean;
  readonly gap: number;
  readonly buttonsInside: boolean;
}

async function bookmarkRow(page: Page): Promise<BookmarkRow> {
  return page.evaluate<BookmarkRow>(BOOKMARK_ROW);
}

// Each of these cut the position or squeezed the name to a few letters or to
// nothing before the position could move under the name.
const CRAMPED = [
  { width: 320, dyslexic: false },
  { width: 360, dyslexic: false },
  { width: 320, dyslexic: true },
  { width: 360, dyslexic: true },
  { width: 390, dyslexic: true },
];

for (const { width, dyslexic } of CRAMPED) {
  const font = dyslexic ? 'OpenDyslexic' : 'the standard font';
  test(`a long bookmark name on a ${width} px phone in ${font}: both parts can be read`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await openBookmarks(page, LONG_LABEL, dyslexic);
    // The whole position is in the page and on screen.
    await expect(page.getByRole('dialog').getByText(POSITION)).toBeVisible();
    const row = await bookmarkRow(page);
    expect(row.positionWhole).toBe(true);
    expect(row.nameWidth).toBeGreaterThanOrEqual(NAME_ROOM_PX - 0.5);
    expect(row.nameCut).toBe(true);
    expect(row.endsWithEllipsis).toBe(true);
    expect(row.buttonsInside).toBe(true);
  });
}

test('with room for both, a long bookmark name is cut and the position follows it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openBookmarks(page, LONG_LABEL, false);
  expect((await bookmarkRow(page)).oneLine).toBe(false);

  // The window gets wider, as when a phone is turned.
  await page.setViewportSize({ width: 900, height: 800 });
  const row = await bookmarkRow(page);
  expect(row.oneLine).toBe(true);
  expect(row.nameCut).toBe(true);
  expect(row.endsWithEllipsis).toBe(true);
  expect(row.positionWhole).toBe(true);
});

test('a short bookmark name is whole, with the position right after it', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await openBookmarks(page, 'Here', false);
  const row = await bookmarkRow(page);
  expect(row.nameCut).toBe(false);
  expect(row.oneLine).toBe(true);
  // The 0.75rem between the two, and no more.
  expect(row.gap).toBeLessThanOrEqual(13);
});

// A new Space with a long name, which the page moves to.
async function addLongSpace(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'New Space' }).click();
  await page.getByLabel('Space name').fill(LONG_SPACE);
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

// Runs in the page, so it is text. The row of the current Space in the Select
// Space window.
const SPACE_ROW = `(() => {
  const dialog = document.querySelector('[role=dialog]');
  const name = dialog.querySelector('button[aria-current=true]');
  const style = getComputedStyle(name);
  const win = dialog.getBoundingClientRect();
  const body = dialog.lastElementChild;
  return {
    cut: name.scrollWidth > name.clientWidth,
    endsWithEllipsis: style.textOverflow === 'ellipsis' && style.overflowX === 'hidden',
    buttonsInside: [...name.parentElement.querySelectorAll('button')].every(
      (button) => button.getBoundingClientRect().right <= win.right + 0.5,
    ),
    sideways: body.scrollWidth - body.clientWidth,
  };
})()`;

// The same for the band under the list of transcripts.
const SPACE_BAND = `(() => {
  const list = document.querySelector('aside');
  const [, name, add] = list.lastElementChild.children;
  const style = getComputedStyle(name);
  return {
    cut: name.scrollWidth > name.clientWidth,
    endsWithEllipsis: style.textOverflow === 'ellipsis' && style.overflowX === 'hidden',
    buttonInside: add.getBoundingClientRect().right <= list.getBoundingClientRect().right + 0.5,
  };
})()`;

for (const { width, dyslexic } of [
  { width: 320, dyslexic: false },
  { width: 320, dyslexic: true },
  { width: 900, dyslexic: false },
]) {
  const font = dyslexic ? 'OpenDyslexic' : 'the standard font';
  test(`a long Space name at ${width} px in ${font} is cut, in the band and the list`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, dyslexic);
    await addLongSpace(page);
    await waitForFont(page, dyslexic);
    expect(await page.evaluate(SPACE_BAND)).toEqual({
      cut: true,
      endsWithEllipsis: true,
      buttonInside: true,
    });

    await page.getByRole('button', { name: 'Select Space' }).click();
    await expect(page.getByRole('button', { name: LONG_SPACE, exact: true })).toBeVisible();
    expect(await page.evaluate(SPACE_ROW)).toEqual({
      cut: true,
      endsWithEllipsis: true,
      buttonsInside: true,
      sideways: 0,
    });
  });
}
