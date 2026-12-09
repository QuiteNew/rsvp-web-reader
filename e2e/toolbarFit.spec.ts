import { expect, test, type Page } from '@playwright/test';

import { letTheClickSettle } from './helpers.js';

// The page must not scroll sideways while reading. The wide layout starts at
// 721 px, and the toolbar row (Stop, the position slider, the time left, the
// percent and three buttons) once needed 727 px of window to fit. Between the
// two the Bookmarks button stuck out by up to 6 px and the page scrolled.

// The slider is the one thing in the row that can give way. This is the least
// it may be squeezed to before it stops being usable.
const SLIDER_MIN_PX = 80;

async function readPaused(page: Page, dyslexic: boolean): Promise<void> {
  const settings = JSON.stringify({ dyslexia_font_enabled: dyslexic });
  await page.addInitScript(
    `localStorage.setItem('rsvp-web-reader.settings', ${JSON.stringify(settings)});`,
  );
  await page.goto('./');
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Book');
  await page.getByRole('button', { name: 'Create' }).click();
  // A long text, so the time left has hours in it, as wide as it gets.
  await page.getByLabel('Transcript text').fill('word '.repeat(120_000));
  await page.getByRole('button', { name: 'Start reading' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await letTheClickSettle(page);
  await expect(page.getByTitle('Time left')).toHaveText(/h/);
  if (dyslexic) {
    await expect
      .poll(() => page.evaluate('document.fonts.check("400 16px OpenDyslexic")'))
      .toBe(true);
  }
}

// Runs in the page, so it is text. How far the page scrolls sideways, and how
// wide the position slider is.
const FIT = `(() => ({
  sideways: document.documentElement.scrollWidth - innerWidth,
  slider: document.querySelector('input[type=range]').getBoundingClientRect().width,
}))()`;

interface Fit {
  readonly sideways: number;
  readonly slider: number;
}

for (const dyslexic of [false, true]) {
  const font = dyslexic ? 'OpenDyslexic' : 'the standard font';
  test(`while reading in ${font}, no window width from 721 to 800 px scrolls sideways`, async ({
    page,
  }) => {
    await readPaused(page, dyslexic);
    // Every width, not a few: the fault was a handful of pixels wide.
    for (let width = 721; width <= 800; width++) {
      await page.setViewportSize({ width, height: 800 });
      const fit = await page.evaluate<Fit>(FIT);
      expect(fit.sideways, `${width} px wide`).toBeLessThanOrEqual(0);
      expect(fit.slider, `the slider at ${width} px`).toBeGreaterThanOrEqual(SLIDER_MIN_PX);
    }
  });
}
