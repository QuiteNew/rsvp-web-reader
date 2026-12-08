import { expect, test, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// The guide marks, in a real browser: where they are drawn, which the unit
// tests cannot tell. They have to sit above and below the focus letter, in
// its middle, and go when reading is paused.

const TEXT = Array.from({ length: 300 }, (_, index) => `word${index}`).join(' ');

async function startReading(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Marks');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill(TEXT);
  await page.getByRole('button', { name: 'Start reading' }).click();
}

test('the marks sit above and below the focus letter, in its middle', async ({ page }) => {
  await startReading(page);
  const marks = page.getByTestId('guide-marks');
  await expect(marks).toBeVisible();
  const letter = page.getByTestId('word').locator('span').nth(1);
  const above = marks.locator('span').nth(0);
  const below = marks.locator('span').nth(1);
  const [l, a, b] = await Promise.all([
    letter.boundingBox(),
    above.boundingBox(),
    below.boundingBox(),
  ]);
  if (!l || !a || !b) throw new Error('something is not on the page');
  expect(a.y + a.height).toBeLessThan(l.y);
  expect(b.y).toBeGreaterThan(l.y + l.height);
  expect(Math.abs(a.x + a.width / 2 - (l.x + l.width / 2))).toBeLessThan(1.5);
  expect(Math.abs(b.x + b.width / 2 - (l.x + l.width / 2))).toBeLessThan(1.5);
});

test('the marks go when reading is paused', async ({ page }) => {
  await startReading(page);
  await expect(page.getByTestId('guide-marks')).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByTestId('guide-marks')).toHaveCount(0);
});

test('the horizontal lines are wide, and cross the ends of the marks', async ({ page }) => {
  await startReading(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Show horizontal guide lines').check();
  await page.getByRole('button', { name: 'Apply' }).click();
  const marks = page.getByTestId('guide-marks').locator('span');
  await expect(marks).toHaveCount(4);
  const [above, tick] = await Promise.all([marks.nth(0).boundingBox(), marks.nth(2).boundingBox()]);
  if (!above || !tick) throw new Error('something is not on the page');
  expect(tick.width).toBeGreaterThan(100);
  // The tick is centred on the top end of the upper mark.
  expect(Math.abs(tick.y + tick.height / 2 - above.y)).toBeLessThan(1.5);
});

test('the surrounding words sit under the marks, with the middle word under the letter', async ({
  page,
}) => {
  await startReading(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Show surrounding words').check();
  await page.getByRole('button', { name: 'Apply' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  const line = page.getByTestId('context');
  await expect(line).toBeVisible();
  const parts = line.locator('span');
  const middle = await parts.nth(1).boundingBox();
  const left = await parts.nth(0).boundingBox();
  const right = await parts.nth(2).boundingBox();
  const letter = await page.getByTestId('word').locator('span').nth(1).boundingBox();
  if (!middle || !letter || !left || !right) throw new Error('something is not on the page');
  // Below the word, and centred under its focus letter.
  expect(middle.y).toBeGreaterThan(letter.y + letter.height);
  expect(Math.abs(middle.x + middle.width / 2 - (letter.x + letter.width / 2))).toBeLessThan(1.5);
  // The other words run away from it, on either side.
  // (With a tolerance: Firefox rounds positions at the fifth decimal.)
  expect(left.x + left.width).toBeLessThanOrEqual(middle.x + 0.5);
  expect(right.x).toBeGreaterThanOrEqual(middle.x + middle.width - 0.5);
});

// The surrounding words start 8 px under the lowest point of the guide
// marks, as on the desktop (PERIPHERAL_CONTEXT_TOP_MARGIN_PX). They once
// started too high by 0.3 times the word size, over the marks at a large
// size, and the test above, which only looks for them under the word, did
// not see it. The page's clock stands still after Start reading, so the
// marks stay up to be measured.
for (const size of [32, 96]) {
  test(`the surrounding words start 8 px under the marks, at ${size} px`, async ({ page }) => {
    await page.addInitScript(
      `localStorage.setItem('rsvp-web-reader.settings', JSON.stringify({ peripheral_context_enabled: true, default_font_size: ${size} }))`,
    );
    await page.clock.install();
    await page.goto('./');
    await page.getByRole('button', { name: 'Add transcript' }).click();
    await page.getByRole('button', { name: 'Blank transcript' }).click();
    await page.getByLabel('Transcript title').fill('Marks');
    await page.getByRole('button', { name: 'Create' }).click();
    await page.getByLabel('Transcript text').fill(TEXT);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1000);
    await page.getByRole('button', { name: 'Start reading' }).click();
    const below = page.getByTestId('guide-marks').locator('span').nth(1);
    const [mark, line] = await Promise.all([
      below.boundingBox(),
      page.getByTestId('context').boundingBox(),
    ]);
    if (!mark || !line) throw new Error('something is not on the page');
    expect(Math.abs(line.y - (mark.y + mark.height) - 8)).toBeLessThan(1);
  });
}

// A new mark length moves the surrounding words at once, also while paused,
// when no marks are on screen and no new word comes to redraw them. The
// desktop had two faults here until 4.4.0: the words stayed put until the next
// word, and on a scaled display they started part way down the marks
// (tests/test_context_ribbon_scaling.py). So this runs at three display scales.
for (const scale of [1, 1.5, 2]) {
  test.describe(`at ${scale * 100}% display scale`, () => {
    test.use({ deviceScaleFactor: scale });

    test('the surrounding words follow a new mark length while paused', async ({ page }) => {
      await page.addInitScript(
        `localStorage.setItem('rsvp-web-reader.settings', JSON.stringify({ peripheral_context_enabled: true, guide_mark_horizontal_enabled: true, default_font_size: 96 }))`,
      );
      await page.clock.install();
      await page.goto('./');
      await page.getByRole('button', { name: 'Add transcript' }).click();
      await page.getByRole('button', { name: 'Blank transcript' }).click();
      await page.getByLabel('Transcript title').fill('Marks');
      await page.getByRole('button', { name: 'Create' }).click();
      await page.getByLabel('Transcript text').fill(TEXT);

      const line = page.getByTestId('context');
      const marks = page.getByTestId('guide-marks').locator('span');
      const top = async (): Promise<number> => {
        const box = await line.boundingBox();
        if (!box) throw new Error('the surrounding words are not on the page');
        return box.y;
      };
      // From the lower end of the lower mark to the words under it. The clock
      // stands still while reading, so the marks stay up to be measured.
      const underTheMarks = async (): Promise<number> => {
        const mark = await marks.nth(1).boundingBox();
        if (!mark) throw new Error('the marks are not on the page');
        return (await top()) - (mark.y + mark.height);
      };
      const standStill = async (): Promise<void> => {
        const now = await page.evaluate(() => Date.now());
        await page.clock.pauseAt(now + 1000);
      };

      await standStill();
      await page.getByRole('button', { name: 'Start reading' }).click();
      expect(Math.abs((await underTheMarks()) - 8)).toBeLessThan(1);
      const shortMarks = await top();

      await page.getByRole('button', { name: 'Pause' }).click();
      await page.clock.resume();
      await letTheClickSettle(page);
      await expect(marks).toHaveCount(0);
      // The words do not move up into the room the marks left.
      expect(await top()).toBe(shortMarks);

      await page.getByRole('button', { name: 'Settings' }).click();
      await page.getByRole('slider', { name: 'Mark length' }).press('End');
      await page.getByRole('button', { name: 'Apply' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      // Still paused, and already down by what the marks grew: from 35% of
      // 96 px, 34 px, to 60% of it, 58 px.
      await expect(marks).toHaveCount(0);
      const longMarks = await top();
      expect(Math.abs(longMarks - shortMarks - 24)).toBeLessThan(1);

      // Reading on, the longer marks end 8 px above where the words already are.
      await standStill();
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      expect(Math.abs((await underTheMarks()) - 8)).toBeLessThan(1);
      expect(Math.abs((await top()) - longMarks)).toBeLessThan(1);
    });
  });
}
