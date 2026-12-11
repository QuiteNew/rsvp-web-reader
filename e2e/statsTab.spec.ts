import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The Stats tab of Settings, in a real browser. The text of a card and the
// order are checked against the desktop's own output in the unit tests. These
// show what only a browser can: the two spaces round each dot really are
// drawn, a reading shows up after Stop reading, a long name stays inside the
// window, and the tab passes the accessibility checks.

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

async function openStats(page: Page) {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Stats' }).click();
  return page.getByRole('tabpanel', { name: 'Stats' });
}

// Each card as [heading, line], as drawn: innerText keeps the two spaces only
// if the page draws them.
async function drawn(page: Page): Promise<string[][]> {
  const cards = page.getByRole('tabpanel', { name: 'Stats' }).getByRole('listitem');
  const count = await cards.count();
  const out: string[][] = [];
  for (let i = 0; i < count; i += 1) {
    const card = cards.nth(i);
    out.push([
      await card.locator('p').nth(0).innerText(),
      await card.locator('p').nth(1).innerText(),
    ]);
  }
  return out;
}

const NOTHING = '0 reads  ·  0 words read  ·  0s total';

test('a card for every transcript of every Space, with the desktop spacing', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'beta');
  await addTranscript(page, 'Alpha');
  await addSpace(page, 'Work');
  await addTranscript(page, 'gamma');
  // The page is in Work. Settings shows General's two as well.
  await openStats(page);
  // No time spent on any, so the title decides, with its case ignored.
  expect(await drawn(page)).toEqual([
    ['Alpha  ·  General', NOTHING],
    ['beta  ·  General', NOTHING],
    ['gamma  ·  Work', NOTHING],
  ]);
});

test('a reading is there after Stop reading, and not while it is only paused', async ({ page }) => {
  await page.goto('./');
  const words = Array.from({ length: 300 }, (_, i) => `w${i + 1}`).join(' ');
  await addTranscript(page, 'Notes', words);
  await page.getByRole('button', { name: 'Start reading' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  // A read counts from 3 seconds of reading.
  await page.waitForTimeout(3500);
  await page.getByRole('button', { name: 'Pause' }).click();

  await openStats(page);
  expect(await drawn(page)).toEqual([['Notes  ·  General', NOTHING]]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Stop reading' }).click();
  await openStats(page);
  const [[heading, line]] = (await drawn(page)) as [[string, string]];
  expect(heading).toBe('Notes  ·  General');
  expect(line).toMatch(/^1 read {2}· {2}\d+ words read {2}· {2}[345]s total$/u);
  const read = Number(/· {2}(\d+) words/u.exec(line)?.[1]);
  expect(read).toBeGreaterThan(10);
});

test('the note says when the totals update, above the cards', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'beta');
  const panel = await openStats(page);
  const note = panel.getByText('These totals update once a reading session ends');
  await expect(note).toBeVisible();
  await expect(note).toContainText('hidden or closed');
  const noteBox = await note.boundingBox();
  const listBox = await panel.getByRole('list').boundingBox();
  expect((noteBox?.y ?? 0) + (noteBox?.height ?? 0)).toBeLessThanOrEqual(listBox?.y ?? 0);
});

test('with no transcript it says so', async ({ page }) => {
  await page.goto('./');
  const panel = await openStats(page);
  await expect(panel.getByText('No transcripts yet.')).toBeVisible();
  await expect(panel.getByRole('list')).toHaveCount(0);
});

test('the keyboard opens the tab', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Data' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tab', { name: 'Stats' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tabpanel', { name: 'Stats' })).toBeVisible();
});

for (const width of [1100, 320]) {
  test(`a very long title and Space name stay inside the window, ${String(width)} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('./');
    await addSpace(page, 'S'.repeat(60));
    await addTranscript(page, 'W'.repeat(90));
    await addTranscript(page, 'a title with several short words that has to wrap onto lines');
    const panel = await openStats(page);
    await expect(panel.getByRole('listitem')).toHaveCount(2);
    const fit = await page.evaluate(`(() => {
      const panel = document.querySelector('[role=tabpanel][aria-label=Stats]');
      const room = panel.getBoundingClientRect();
      const cards = [...panel.querySelectorAll('li')].map((li) => li.getBoundingClientRect());
      return {
        sideways: panel.scrollWidth > panel.clientWidth,
        outside: cards.filter((c) => c.left < room.left - 0.5 || c.right > room.right + 0.5).length,
      };
    })()`);
    expect(fit).toEqual({ sideways: false, outside: 0 });
  });
}

// An iPhone SE is short enough that the note and one card do not fit, so the
// tab scrolls. It holds only text, so nothing in it can take the focus, and a
// keyboard would have no way to scroll it. The panel itself takes the focus, as
// the WAI-ARIA tab pattern asks for a panel with nothing focusable in it.
test('on a short phone screen the tab scrolls, and the keyboard can reach and scroll it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('./');
  await addTranscript(page, 'Checked');
  const panel = await openStats(page);
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  const scrolls = await page.evaluate(`(() => {
    const el = document.querySelector('[role=tabpanel][aria-label=Stats]');
    return el.scrollHeight > el.clientHeight;
  })()`);
  expect(scrolls).toBe(true);
  // The rule that failed in WebKit, on its own so Firefox's dialog crash is
  // not in the way.
  const results = await new AxeBuilder({ page })
    .withRules(['scrollable-region-focusable'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  // From the tab, one Tab press reaches the panel, and Page Down scrolls it.
  await page.getByRole('tab', { name: 'Stats' }).focus();
  await page.keyboard.press('Tab');
  await expect(panel).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect
    .poll(() =>
      page.evaluate(`document.querySelector('[role=tabpanel][aria-label=Stats]').scrollTop`),
    )
    .toBeGreaterThan(0);
});

for (const theme of ['Light', 'Dark'] as const) {
  test(`axe finds nothing on the Stats tab, ${theme}`, async ({ page, browserName }) => {
    await page.goto('./');
    if (theme === 'Dark') {
      await page.evaluate(
        `localStorage.setItem('rsvp-web-reader.settings', JSON.stringify({ appearance_mode: 'dark' }))`,
      );
      await page.reload();
    }
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await addTranscript(page, 'beta');
    await addSpace(page, 'Work');
    await addTranscript(page, 'gamma');
    await openStats(page);
    await expect(page.getByRole('tabpanel', { name: 'Stats' }).getByRole('listitem')).toHaveCount(
      2,
    );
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
