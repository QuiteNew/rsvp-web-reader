import { expect, test } from '@playwright/test';

// What a screen reader is told, checked in real browsers.

test('while reading, a note for screen readers says the words are not read out', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Note');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill('one two three four five six seven eight');
  await page.getByRole('button', { name: 'Start reading' }).click();

  // Found by its role, so it is in what a screen reader is given.
  const note = page.getByRole('paragraph').filter({ hasText: 'are not read out' });
  await expect(note).toHaveCount(1);
  await expect(note).toContainText('Press Stop reading to see the whole text');

  // It takes no room: one pixel, clipped away.
  const box = await note.boundingBox();
  expect(box?.width).toBeLessThanOrEqual(1);
  expect(box?.height).toBeLessThanOrEqual(1);

  // Neither it nor the flashing word is inside anything that announces
  // changes, or a screen reader would read every word out.
  const ANNOUNCES =
    '[aria-live], [role="status"], [role="alert"], [role="log"], [role="timer"], [role="marquee"]';
  for (const part of [note, page.getByTestId('word')]) {
    const inside = await part.evaluate(
      (element, selector) => element.closest(selector) !== null,
      ANNOUNCES,
    );
    expect(inside).toBe(false);
  }

  // Back to the text box, the note goes.
  await page.getByRole('button', { name: 'Stop reading' }).click();
  await expect(page.getByLabel('Transcript text')).toBeVisible();
  await expect(note).toHaveCount(0);
});
