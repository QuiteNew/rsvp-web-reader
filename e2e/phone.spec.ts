import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The site on a phone-sized screen, with touch. playwright.config.ts runs
// this file, and only this file, as two phones: a Pixel 7 in Chromium and
// an iPhone SE, the narrowest common iPhone, in WebKit. They are Playwright's
// copies of those phones (screen size, touch, the phone's user agent), not
// the phones themselves: no real Safari for iOS, no app switching, no
// restart. What only a real phone can show is in
// docs/handoff/phase-7-progress.md, step 9.

// Every way the page could be wider than the screen, or slide sideways
// where it should not: the page itself, a box a person can scroll sideways
// that is wider than it looks, and any box that has been slid sideways,
// which also catches a box that hides its overflow but was moved by the
// focus (a Settings tab once slid the whole window that way). The flash
// itself is not in it: it is cut off at the sides on purpose and slid with
// its own scrollbar, which leaves its boxes where they are.
// The script is text because it runs in the page, not here.
const SIDEWAYS = `(() => {
  const found = [];
  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth) {
    found.push('the page is ' + page.scrollWidth + ' px wide, the screen ' + page.clientWidth);
  }
  for (const element of document.querySelectorAll('body *')) {
    const name = element.tagName.toLowerCase() + ' "' + (element.textContent || '').trim().slice(0, 30) + '"';
    if (element.scrollLeft !== 0) found.push(name + ' is slid ' + element.scrollLeft + ' px sideways');
    const overflow = getComputedStyle(element).overflowX;
    if ((overflow === 'auto' || overflow === 'scroll') && element.scrollWidth > element.clientWidth + 1) {
      found.push(name + ' scrolls sideways: ' + element.scrollWidth + ' px in ' + element.clientWidth);
    }
  }
  return found;
})()`;

async function nothingSideways(page: Page, where: string, found: string[]): Promise<void> {
  for (const problem of await page.evaluate<string[]>(SIDEWAYS)) found.push(`${where}: ${problem}`);
}

async function addTranscript(page: Page, title: string, text: string): Promise<void> {
  await page.getByRole('button', { name: 'Add transcript' }).tap();
  await page.getByRole('button', { name: 'Blank transcript' }).tap();
  await page.getByLabel('Transcript title').fill(title);
  await page.getByRole('button', { name: 'Create' }).tap();
  await page.getByLabel('Transcript text').fill(text);
}

const LONG_TEXT = Array.from({ length: 300 }, (_, index) => `word${index}`).join(' ');

test('no screen or window is wider than the phone, and nothing slides sideways', async ({
  page,
}) => {
  const found: string[] = [];
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await nothingSideways(page, 'the empty page', found);

  await page.getByRole('button', { name: 'Add transcript' }).tap();
  await nothingSideways(page, 'Add Transcript', found);
  await page.getByRole('button', { name: 'Blank transcript' }).tap();
  await nothingSideways(page, 'the title window', found);
  await page
    .getByLabel('Transcript title')
    .fill('A long title that does not fit on a phone at all');
  await page.getByRole('button', { name: 'Create' }).tap();
  await page.getByLabel('Transcript text').fill(`Interviewer: Hello there. ${LONG_TEXT}`);
  await nothingSideways(page, 'a transcript open', found);

  await page.getByRole('button', { name: 'Start reading' }).tap();
  await page.getByRole('button', { name: 'Pause' }).tap();
  await nothingSideways(page, 'reading, paused', found);
  await page.getByRole('button', { name: 'Bookmarks' }).tap();
  await nothingSideways(page, 'Bookmarks', found);
  await page.keyboard.press('Escape');

  // Each tab is tapped, which gives it the focus, as a person's tap does. Data
  // is last, since the Licences button that follows is on it.
  await page.getByRole('button', { name: 'Settings' }).tap();
  for (const tab of ['Defaults', 'Appearance', 'Profiles', 'Stats', 'Data']) {
    await page.getByRole('tab', { name: tab }).tap();
    await nothingSideways(page, `Settings, ${tab}`, found);
  }
  await page.getByRole('button', { name: 'Licences' }).tap();
  await nothingSideways(page, 'Licences', found);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Defaults' }).tap();
  await page.getByRole('button', { name: 'Configure chunking…' }).tap();
  await nothingSideways(page, 'Chunking', found);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Configure speaker cues…' }).tap();
  await nothingSideways(page, 'Speaker cues', found);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Select Space' }).tap();
  await nothingSideways(page, 'the Spaces list', found);
  await page.keyboard.press('Escape');

  await page.goto('./help.html');
  await nothingSideways(page, 'the help page', found);

  expect(found).toEqual([]);
});

// Everything drawn round the word while it reads, as boxes: the word's row,
// each guide mark and tick, the surrounding words, the speaker tag, the
// scrollbar and its centre button, and the reading area they are drawn in.
const PARTS = `(() => {
  const row = document.querySelector('[data-testid=word]');
  const area = row.parentElement.parentElement.getBoundingClientRect();
  const box = (name, element) => {
    const r = element.getBoundingClientRect();
    return { name, top: r.top, bottom: r.bottom, left: r.left, right: r.right };
  };
  const parts = [box('the word', row)];
  document.querySelectorAll('[data-testid=guide-marks] span').forEach((mark, index) => {
    parts.push(box('guide mark ' + (index + 1), mark));
  });
  const others = {
    'the surrounding words': '[data-testid=context]',
    'the speaker tag': '[data-testid=speaker-tag]',
    'the scrollbar': '[data-testid=scroll-thumb]',
    'the centre button': '[aria-label="Centre the flash"]',
  };
  for (const [name, selector] of Object.entries(others)) {
    const element = document.querySelector(selector);
    if (element !== null) parts.push(box(name, name === 'the scrollbar' ? element.parentElement : element));
  }
  return { area: { top: area.top, bottom: area.bottom }, parts };
})()`;

interface Box {
  name: string;
  top: number;
  bottom: number;
  left: number;
  right: number;
}

// Each case is read at the first word, with the page's clock stopped so the
// guide marks, which show only while reading goes on, stay up to be
// measured. Each speaker has a line of their own and speaks twice, or the
// reader does not take the label for a speaker, as on the desktop.
const ROOM_CASES = [
  {
    what: 'the largest word size, with the tag above the word',
    settings: { default_font_size: 96 },
    first: 'Hi',
    parts: ['the speaker tag'],
  },
  {
    what: 'a word too wide for the phone, so the scrollbar shows',
    settings: { default_font_size: 96 },
    first: 'Antidisestablishmentarianismsupercalifragilisticexpialidocious',
    parts: ['the speaker tag', 'the scrollbar', 'the centre button'],
  },
  {
    what: 'the tag in the top right corner',
    settings: { default_font_size: 32, speaker_cue_tag_position: 'top_right' },
    first: 'Hi',
    parts: ['the speaker tag'],
  },
];

for (const room of ROOM_CASES) {
  test(`while reading, everything round the word has room, ${room.what}`, async ({ page }) => {
    await page.clock.install();
    await page.goto('./');
    const settings = {
      peripheral_context_enabled: true,
      guide_mark_horizontal_enabled: true,
      guide_mark_length_percent: 60,
      speaker_cues_enabled: true,
      ...room.settings,
    };
    await page.evaluate(
      `localStorage.setItem('rsvp-web-reader.settings', ${JSON.stringify(JSON.stringify(settings))})`,
    );
    await page.reload();
    await addTranscript(
      page,
      'Room',
      [`Alice: ${room.first} there friend`, 'Bob: hello', 'Alice: again', 'Bob: bye now'].join(
        '\n',
      ),
    );
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1000);
    await page.getByRole('button', { name: 'Start reading' }).tap();
    await expect(page.getByTestId('guide-marks')).toBeVisible();

    const { area, parts } = await page.evaluate<{
      area: { top: number; bottom: number };
      parts: Box[];
    }>(PARTS);
    const names = parts.map((part) => part.name);
    for (const name of ['the word', 'the surrounding words', ...room.parts]) {
      expect(names, `${name} is drawn`).toContain(name);
    }

    const problems: string[] = [];
    for (const part of parts) {
      if (part.top < area.top - 1 || part.bottom > area.bottom + 1) {
        problems.push(`${part.name} is outside the reading area`);
      }
    }
    for (const [index, one] of parts.entries()) {
      for (const other of parts.slice(index + 1)) {
        const across = Math.min(one.right, other.right) - Math.max(one.left, other.left);
        const down = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
        if (across > 1 && down > 1) problems.push(`${one.name} and ${other.name} overlap`);
      }
    }
    expect(problems).toEqual([]);
  });
}

test('the note about flashing fits, and each of its buttons can be tapped', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Note', LONG_TEXT);
  // This browser has answered the note already (playwright.config.ts).
  await page.evaluate(() => {
    localStorage.removeItem('rsvp-web-reader.flash-note-seen');
  });

  const note = page.getByRole('dialog', { name: 'Before you start' });
  const screen = page.viewportSize();
  for (const button of ['Not now', 'Do not show again', 'Start reading']) {
    if (button === 'Start reading') {
      // Do not show again turned it off. Settings turns it back on.
      await page.getByRole('button', { name: 'Settings' }).tap();
      await page.getByRole('tab', { name: 'Appearance' }).tap();
      await page.getByLabel('Show the note about flashing before reading starts').check();
      await page.getByRole('button', { name: 'Apply' }).tap();
    }
    await page.getByRole('button', { name: 'Start reading' }).tap();
    await expect(note).toBeVisible();
    const box = await note.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(screen?.width ?? 0);
    // tap() scrolls the button into view first, as a person would.
    await note.getByRole('button', { name: button }).tap();
    await expect(note).toBeHidden();
  }
  // The last one was Start reading, and the words are going.
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('reading by touch: start, the words move on, and pause holds', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Touch', LONG_TEXT);
  await page.getByRole('button', { name: 'Start reading' }).tap();
  const word = page.getByTestId('word');
  await expect(word).not.toHaveText('word0');
  await page.getByRole('button', { name: 'Pause' }).tap();
  const held = await word.textContent();
  await page.waitForTimeout(600);
  await expect(word).toHaveText(held ?? '');
  await page.getByRole('button', { name: 'Stop reading' }).tap();
  await expect(page.getByLabel('Transcript text')).toBeVisible();
});

// The sort menu hangs from a button in the narrow strip of the sidebar, which
// is on top of the page on a phone. It must not be cut off by that strip,
// each item must be big enough to tap, and a tap must reach the item and not
// something under it.
test('the sort menu opens whole on a phone and a tap picks an order', async ({ page }) => {
  const found: string[] = [];
  await page.goto('./');
  await addTranscript(page, 'beta', 'one two');
  await page.getByRole('button', { name: 'Add transcript' }).tap();
  await page.getByRole('button', { name: 'Blank transcript' }).tap();
  await page.getByLabel('Transcript title').fill('Alpha');
  await page.getByRole('button', { name: 'Create' }).tap();

  await page.getByRole('button', { name: 'Sort transcripts' }).tap();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (box === null || viewport === null) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  await nothingSideways(page, 'the sort menu open', found);
  expect(found).toEqual([]);

  // WCAG 2.2, 2.5.8: a tap target is at least 24 by 24 px.
  for (const item of await menu.getByRole('menuitemradio').all()) {
    const size = await item.boundingBox();
    expect(size?.height ?? 0).toBeGreaterThanOrEqual(24);
    expect(size?.width ?? 0).toBeGreaterThanOrEqual(24);
  }

  // The last item is the one furthest from the button, over the reader. The
  // tap would not go through if something were drawn over it.
  await menu.getByRole('menuitemradio', { name: 'Most time spent reading' }).tap();
  await expect(menu).toHaveCount(0);
  expect(await page.evaluate("localStorage.getItem('rsvp-web-reader.settings')")).toContain(
    '"transcript_sort":"most_time"',
  );
  await page.getByRole('button', { name: 'Sort transcripts' }).tap();
  await menu.getByRole('menuitemradio', { name: 'Title (A–Z)' }).tap();
  await expect(menu).toHaveCount(0);
  const titles = await page
    .getByRole('list')
    .getByRole('button')
    .evaluateAll((buttons) =>
      buttons
        .filter((button) => !/^(Delete|Rename|Move) /.test(button.getAttribute('aria-label') ?? ''))
        .map((button) => button.textContent),
    );
  expect(titles).toEqual(['Alpha', 'beta']);
});

// axe at phone size, on the screens a phone changes the most. Its rules
// include the size of things to tap (WCAG 2.2, 2.5.8).
test('axe finds nothing at phone size', async ({ page }) => {
  test.setTimeout(180_000);
  const found: string[] = [];
  const check = async (where: string) => {
    const results = await new AxeBuilder({ page }).analyze();
    for (const violation of results.violations) {
      for (const node of violation.nodes) {
        found.push(`${where}: ${violation.id} at ${node.target.join(' ')}`);
      }
    }
  };
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await check('the empty page');
  await addTranscript(page, 'Checked', LONG_TEXT);
  await check('a transcript open');
  await page.getByRole('button', { name: 'Start reading' }).tap();
  await page.getByRole('button', { name: 'Pause' }).tap();
  await check('reading, paused');
  await page.getByRole('button', { name: 'Settings' }).tap();
  for (const tab of ['Defaults', 'Appearance', 'Profiles', 'Stats', 'Data']) {
    await page.getByRole('tab', { name: tab }).tap();
    await check(`Settings, ${tab}`);
  }
  expect(found).toEqual([]);
});

// The pencil sits next to the X in a narrow row. Each must be big enough to
// tap, a tap on the pencil must reach it and not the title under it, and the
// box that follows must be there with its keyboard.
test('a tap on the pencil renames a transcript on a phone', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'beta', 'one two');
  const pencil = page.getByRole('button', { name: 'Rename beta' });
  const remove = page.getByRole('button', { name: 'Delete beta' });
  // WCAG 2.2, 2.5.8: a tap target is at least 24 by 24 px.
  for (const target of [pencil, remove]) {
    const size = await target.boundingBox();
    expect(size?.height ?? 0).toBeGreaterThanOrEqual(24);
    expect(size?.width ?? 0).toBeGreaterThanOrEqual(24);
  }
  const first = await pencil.boundingBox();
  const second = await remove.boundingBox();
  if (first === null || second === null) throw new Error('no boxes');
  // They do not overlap, so a tap on one cannot be a tap on the other.
  expect(first.x + first.width).toBeLessThanOrEqual(second.x);

  await pencil.tap();
  const box = page.getByRole('textbox', { name: 'New name for beta' });
  await expect(box).toBeVisible();
  await expect(box).toBeFocused();
  await box.fill('Chapter two');
  await page.keyboard.press('Enter');
  await expect(box).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Chapter two', exact: true })).toBeVisible();
  const found: string[] = [];
  await nothingSideways(page, 'a transcript renamed', found);
  expect(found).toEqual([]);
});

// Three buttons now sit in the narrow row: the pencil, the move button and the
// X. Each must be big enough to tap and clear of the others. The Move window
// must fit the screen, and a tap must pick a Space.
test('a tap on the move button moves a transcript on a phone', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'beta', 'one two');
  await page.getByRole('button', { name: 'New Space' }).tap();
  await page.getByLabel('Space name').fill('Work');
  await page.getByRole('button', { name: 'Create' }).tap();
  await page.getByRole('button', { name: 'Select Space' }).tap();
  await page
    .getByRole('dialog', { name: 'Select Space' })
    .getByRole('button', { name: 'General', exact: true })
    .tap();

  const buttons = [
    page.getByRole('button', { name: 'Rename beta' }),
    page.getByRole('button', { name: 'Move beta' }),
    page.getByRole('button', { name: 'Delete beta' }),
  ];
  const boxes = [];
  for (const target of buttons) {
    const size = await target.boundingBox();
    expect(size?.height ?? 0).toBeGreaterThanOrEqual(24);
    expect(size?.width ?? 0).toBeGreaterThanOrEqual(24);
    boxes.push(size);
  }
  const [a, b, c] = boxes;
  if (
    a === null ||
    b === null ||
    c === null ||
    a === undefined ||
    b === undefined ||
    c === undefined
  ) {
    throw new Error('no boxes');
  }
  expect(a.x + a.width).toBeLessThanOrEqual(b.x);
  expect(b.x + b.width).toBeLessThanOrEqual(c.x);

  await buttons[1]?.tap();
  const dialog = page.getByRole('dialog', { name: 'Move Transcript' });
  await expect(dialog).toBeVisible();
  const frame = await dialog.boundingBox();
  const viewport = page.viewportSize();
  if (frame === null || viewport === null) throw new Error('no frame');
  expect(frame.x).toBeGreaterThanOrEqual(0);
  expect(frame.x + frame.width).toBeLessThanOrEqual(viewport.width);
  const work = dialog.getByRole('button', { name: 'Work' });
  const target = await work.boundingBox();
  expect(target?.height ?? 0).toBeGreaterThanOrEqual(24);
  await work.tap();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'beta', exact: true })).toHaveCount(0);
  const found: string[] = [];
  await nothingSideways(page, 'a transcript moved', found);
  expect(found).toEqual([]);
});
