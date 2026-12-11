import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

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

// axe-core, the usual automated accessibility checker, over every screen and
// window, in Light and in Dark. It runs all of its rules: the WCAG 2.0 to
// 2.2 ones at levels A and AA, and its own best practices, which is where
// the heading order rule is. A finding fails the test with its rule, the
// element and the screen.
//
// What it cannot find is in the README, under Accessibility: among others,
// whether a name makes sense, what a screen reader is like to use, colours
// while hovering, and anything about the flashing itself.

// In Firefox one rule is left out: aria-dialog-name, which checks that a
// window has a name. Run by axe on the title window in Playwright's Firefox,
// it crashes the page while it follows aria-labelledby to the title, and
// only there. Probes in Firefox narrowed it to that rule and that reference:
// with aria-label instead, no crash; renaming or removing the field, taking
// the form away, moving the focus or dropping aria-modal changed nothing
// (phase-7-progress.md, step 4). The app itself works in Firefox, and
// Firefox's own tests still find every window by its name. Chromium and
// WebKit run the rule.
async function check(
  page: Page,
  where: string,
  found: string[],
  browserName: string,
): Promise<void> {
  const builder = new AxeBuilder({ page });
  if (browserName === 'firefox') builder.disableRules(['aria-dialog-name']);
  const results = await builder.analyze();
  for (const violation of results.violations) {
    for (const node of violation.nodes) {
      found.push(`${where}: ${violation.id} (${violation.help}) at ${node.target.join(' ')}`);
    }
  }
}

for (const theme of ['Light', 'Dark'] as const) {
  test(`axe finds nothing on any screen or window, ${theme}`, async ({ page, browserName }) => {
    // Every screen and window gets its own look, and in Firefox each look
    // takes 5 to 10 seconds, most of it axe opening a blank page to put its
    // results together. In the full run with four workers this test was cut
    // off at the usual 60 seconds there, part way through, on 2026-11-30.
    // Five minutes leaves room, and a real hang still ends the test.
    test.setTimeout(300_000);
    const found: string[] = [];
    await page.goto('./');
    if (theme === 'Dark') {
      await page.evaluate(
        `localStorage.setItem('rsvp-web-reader.settings', JSON.stringify({ appearance_mode: 'dark' }))`,
      );
      await page.reload();
    }
    // Scan only once the app has drawn itself. WebKit says the page has loaded
    // a moment before React has put the heading on it, and axe then finds no
    // level-one heading (seen 2026-11-30, every run).
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await check(page, 'the empty page', found, browserName);

    await page.getByRole('button', { name: 'Add transcript' }).click();
    await check(page, 'Add Transcript', found, browserName);
    await page.getByRole('button', { name: 'Blank transcript' }).click();
    await check(page, 'the title window', found, browserName);
    await page.getByLabel('Transcript title').fill('Checked');
    await page.getByRole('button', { name: 'Create' }).click();
    await page
      .getByLabel('Transcript text')
      .fill(
        'Interviewer: Hello there. Guest: Hi! ' +
          Array.from({ length: 200 }, (_, index) => `w${index}`).join(' '),
      );
    await check(page, 'a transcript open', found, browserName);

    await page.getByRole('button', { name: 'Bold word starts' }).click();
    await check(page, 'bold word starts', found, browserName);
    await page.getByRole('button', { name: 'Bold word starts' }).click();

    // The note about flashing. This browser has answered it already
    // (playwright.config.ts), so the answer is forgotten for this one look.
    await page.evaluate(() => {
      localStorage.removeItem('rsvp-web-reader.flash-note-seen');
    });
    await page.getByRole('button', { name: 'Start reading' }).click();
    await check(page, 'the note about flashing', found, browserName);
    await page
      .getByRole('dialog', { name: 'Before you start' })
      .getByRole('button', { name: 'Start reading' })
      .click();
    await page.getByRole('button', { name: 'Pause' }).click();
    await check(page, 'reading, paused', found, browserName);
    await page.getByRole('button', { name: 'Bookmarks' }).click();
    await check(page, 'Bookmarks', found, browserName);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Settings' }).click();
    // Data is last, since the Licences button that follows is on it.
    for (const tab of ['Defaults', 'Appearance', 'Profiles', 'Stats', 'Data']) {
      await page.getByRole('tab', { name: tab }).click();
      await check(page, `Settings, ${tab}`, found, browserName);
    }
    // From the Data tab, with one licence opened, so its text is looked at too.
    await page.getByRole('button', { name: 'Licences' }).click();
    await page.getByText('MIT License', { exact: true }).click();
    await check(page, 'Licences', found, browserName);
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Defaults' }).click();
    await page.getByRole('button', { name: 'Configure chunking…' }).click();
    await check(page, 'Chunking', found, browserName);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Configure speaker cues…' }).click();
    await check(page, 'Speaker cues', found, browserName);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Select Space' }).click();
    await check(page, 'the Spaces list', found, browserName);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'New Space' }).click();
    await check(page, 'a new Space', found, browserName);
    await page.keyboard.press('Escape');

    expect(found).toEqual([]);
  });
}

// The help page, help.html, in Light and in Dark: a page of its own, with
// none of the app's windows.
for (const theme of ['Light', 'Dark'] as const) {
  test(`axe finds nothing on the help page, ${theme}`, async ({ page, browserName }) => {
    await page.goto('./help.html');
    if (theme === 'Dark') {
      await page.evaluate(
        `localStorage.setItem('rsvp-web-reader.settings', JSON.stringify({ appearance_mode: 'dark' }))`,
      );
      await page.reload();
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
    const found: string[] = [];
    await check(page, 'the help page', found, browserName);
    expect(found).toEqual([]);
  });
}
