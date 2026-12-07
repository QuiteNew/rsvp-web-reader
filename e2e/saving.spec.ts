import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

// Saving, in a real browser: the unit tests cannot run IndexedDB, so this
// is where src/store/indexedDbLibrary.ts is checked. Every test starts
// with a browser that has nothing saved.

// A transcript's card in the list. Exact, because the card's delete button
// has the title in its name too.
function card(page: Page, title: string) {
  return page.getByRole('button', { name: title, exact: true });
}

async function addTranscript(page: Page, title: string, text: string): Promise<void> {
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill(title);
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByLabel('Transcript text').fill(text);
}

// What is saved in the browser, read straight from the database. A reload
// or a write from the test that comes in the instant after a change can be
// ahead of the app's own save, because saving takes a few turns of the
// page and a reload does not wait for it. So the tests wait until the
// database holds what they are about to depend on. The script is text
// because it runs in the page, not here.
const SAVED_TRANSCRIPTS = `new Promise((resolve) => {
  const open = indexedDB.open('rsvp-web-reader');
  open.onerror = () => resolve([]);
  open.onsuccess = () => {
    const request = open.result.transaction('library').objectStore('library').get('current');
    request.onerror = () => { open.result.close(); resolve([]); };
    request.onsuccess = () => {
      open.result.close();
      const record = request.result;
      resolve((record && record.data && record.data.transcripts) || []);
    };
  };
})`;

interface SavedRow {
  title: string;
  raw_text: string;
  position: number;
}

async function savedTranscripts(page: Page): Promise<SavedRow[]> {
  return page.evaluate<SavedRow[]>(SAVED_TRANSCRIPTS);
}

// Waits until the transcript with this title is saved with these values.
async function waitUntilSaved(
  page: Page,
  title: string,
  expected: Partial<Pick<SavedRow, 'raw_text' | 'position'>>,
): Promise<void> {
  await expect
    .poll(async () => {
      const saved = (await savedTranscripts(page)).find((row) => row.title === title);
      if (saved === undefined) return null;
      return Object.fromEntries(
        Object.keys(expected).map((key) => [key, saved[key as keyof SavedRow]]),
      );
    })
    .toEqual(expected);
}

// Forty words that tell their own place: w0, w1, w2 and so on.
const FORTY_WORDS = Array.from({ length: 40 }, (_, index) => `w${index}`).join(' ');

// Start reading, pause, and step ten words on. Returns the word the reader
// is paused on, once it is saved. Where the pause lands is not fixed, because
// it depends on how fast the browser clicks, so the word is read back instead
// of assumed. (Restart is no help here: it always leaves the reader playing.)
async function pauseTenWordsOn(page: Page, title: string): Promise<string> {
  await page.getByRole('button', { name: 'Start reading' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  const shown = ((await page.getByTestId('word').textContent()) ?? '').trim();
  const expected = `w${Number(shown.slice(1)) + 10}`;
  await page.getByRole('button', { name: 'Forward 10 words' }).click();
  await expect(page.getByTestId('word')).toHaveText(expected);
  await waitUntilSaved(page, title, { position: Number(expected.slice(1)) });
  return expected;
}

test('transcripts, Spaces and the place in the text survive a reload', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Kept', FORTY_WORDS);
  // The reader is left open and paused on a known word.
  const place = await pauseTenWordsOn(page, 'Kept');

  await page.getByRole('button', { name: 'New Space' }).click();
  await page.getByLabel('Space name').fill('Work');
  await page.getByRole('button', { name: 'Create' }).click();
  await addTranscript(page, 'At work', 'other words');
  await waitUntilSaved(page, 'At work', { raw_text: 'other words' });

  await page.reload();

  // The Space that was open is open again, with its transcript.
  await expect(card(page, 'At work')).toBeVisible();
  await page.getByRole('button', { name: 'Select Space' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'General', exact: true }).click();
  // It was left in the reader, so it opens in the reader, paused on the
  // same word. Nothing is playing, so there is no timing to race.
  await card(page, 'Kept').click();
  await expect(page.getByTestId('word')).toHaveText(place);
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  // Its text is saved too.
  await page.getByRole('button', { name: 'Stop reading' }).click();
  await expect(page.getByLabel('Transcript text')).toHaveValue(/^w0 w1 w2/);
});

test('a save that cannot be read is put aside and the app starts empty', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Before', 'some words');
  await expect(card(page, 'Before')).toBeVisible();
  // The text is still being saved, and a save that comes after the damage
  // below would mend it before the app could notice.
  await waitUntilSaved(page, 'Before', { raw_text: 'some words' });

  // Write something that is not a library over the saved record.
  const damage = `new Promise((resolve, reject) => {
    const open = indexedDB.open('rsvp-web-reader');
    open.onsuccess = () => {
      const transaction = open.result.transaction('library', 'readwrite');
      transaction.objectStore('library').put({ format: 1, data: { transcripts: [5] } }, 'current');
      transaction.oncomplete = () => { open.result.close(); resolve(true); };
      transaction.onerror = () => reject(transaction.error);
    };
    open.onerror = () => reject(open.error);
  })`;
  await expect.poll(() => page.evaluate(damage)).toBe(true);
  await page.reload();

  const notice = page.getByRole('alert');
  await expect(notice).toContainText('could not be read');
  await expect(notice).toContainText('library.damaged-');
  await expect(card(page, 'Before')).toHaveCount(0);

  // A second reload finds the same damaged record and keeps one copy, not two.
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('library.damaged-');
  const copies = `new Promise((resolve, reject) => {
    const open = indexedDB.open('rsvp-web-reader');
    open.onsuccess = () => {
      const count = open.result.transaction('damaged').objectStore('damaged').count();
      count.onsuccess = () => { open.result.close(); resolve(count.result); };
      count.onerror = () => reject(count.error);
    };
    open.onerror = () => reject(open.error);
  })`;
  expect(await page.evaluate(copies)).toBe(1);

  // The app still works, and what is added now is saved over the bad record.
  await page.getByRole('alert').getByRole('button', { name: 'OK' }).click();
  await addTranscript(page, 'After', 'new words');
  await page.reload();
  await expect(card(page, 'After')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('an export file brings everything back after it is deleted', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Café notes', 'one two three');

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Data' }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export to a file' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('rsvp-reader-export.json');
  const path = await download.path();
  const bundle = JSON.parse(await readFile(path, 'utf8')) as {
    bundle_format: number;
    data: { transcripts: { title: string; raw_text: string }[] };
    settings: object;
  };
  expect(bundle.bundle_format).toBe(1);
  expect(bundle.data.transcripts).toMatchObject([
    { title: 'Café notes', raw_text: 'one two three' },
  ]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Delete Café notes' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(card(page, 'Café notes')).toHaveCount(0);
  // The delete is saved before the import is, so the import is not mistaken
  // for the earlier save of the same transcript.
  await expect.poll(async () => (await savedTranscripts(page)).length).toBe(0);

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: 'Data' }).click();
  await page.getByLabel('Import from a file').setInputFiles(path);
  await page.getByRole('button', { name: 'Replace everything' }).click();
  await expect(card(page, 'Café notes')).toBeVisible();

  // And the import itself was saved.
  await waitUntilSaved(page, 'Café notes', { raw_text: 'one two three' });
  await page.reload();
  await card(page, 'Café notes').click();
  await expect(page.getByLabel('Transcript text')).toHaveValue('one two three');
});

test('a reload comes back to the word being read, paused', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Lecture', FORTY_WORDS);
  const place = await pauseTenWordsOn(page, 'Lecture');

  await page.reload();

  // No click needed: the reader is open on the same word, and it is paused.
  await expect(page.getByTestId('word')).toHaveText(place);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lecture');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.getByTestId('word')).toHaveText(place);
});

test('with reopening switched off in Settings, a reload opens nothing', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Lecture', FORTY_WORDS);
  await pauseTenWordsOn(page, 'Lecture');

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('checkbox', { name: /Reopen the last transcript/ }).uncheck();
  await page.getByRole('button', { name: 'Apply' }).click();
  await page.reload();

  // The transcript is still in the list, and nothing is open.
  await expect(card(page, 'Lecture')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('RSVP Web Reader');
  await expect(page.getByTestId('word')).toHaveCount(0);

  // The switch itself was saved too.
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(
    page.getByRole('checkbox', { name: /Reopen the last transcript/ }),
  ).not.toBeChecked();
});

// ---- Leaving the page while a save is under way ----
//
// A write to IndexedDB is not finished when the page is closed a moment
// later, and the browser drops it. So as the page is left, and a write is
// still under way, the app also keeps a copy of the library in localStorage,
// which is written at once. The next visit uses it if it is newer than what
// is saved, and deletes it. These tests need a real browser for both.

const KEPT_KEY = 'rsvp-web-reader.library-on-leave';

// Changes the text box twice and reloads the page, all in one turn of the
// page. No person is that quick, but a test has to be to catch the moment: a
// save is begun by each change and none of them is finished when the page
// goes. The script is text because it runs in the page, not here.
function changeThenReload(first: string, second: string): string {
  return `(() => {
    const box = document.querySelector('textarea');
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    set.call(box, ${JSON.stringify(first)});
    box.dispatchEvent(new Event('input', { bubbles: true }));
    set.call(box, ${JSON.stringify(second)});
    box.dispatchEvent(new Event('input', { bubbles: true }));
    location.reload();
  })()`;
}

// Puts a copy of the saved library, with this text in its first transcript
// and this time as its savedAt, where the app keeps a copy for leaving.
function keepCopy(text: string, savedAt: string): string {
  return `new Promise((resolve, reject) => {
    const open = indexedDB.open('rsvp-web-reader');
    open.onsuccess = () => {
      const get = open.result.transaction('library').objectStore('library').get('current');
      get.onsuccess = () => {
        open.result.close();
        const record = get.result;
        record.data.transcripts[0].raw_text = ${JSON.stringify(text)};
        record.savedAt = ${JSON.stringify(savedAt)};
        localStorage.setItem(${JSON.stringify(KEPT_KEY)}, JSON.stringify(record));
        resolve(true);
      };
      get.onerror = () => reject(get.error);
    };
    open.onerror = () => reject(open.error);
  })`;
}

function keptCopy(page: Page): Promise<string | null> {
  return page.evaluate<string | null>(`localStorage.getItem(${JSON.stringify(KEPT_KEY)})`);
}

test('a change made in the same moment as a reload is not lost', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Kept', 'start');
  await waitUntilSaved(page, 'Kept', { raw_text: 'start' });
  // Without the kept copy this lost the last change in most rounds, and in
  // some the one before it as well. Several rounds, so one lucky one is no
  // proof.
  for (let round = 1; round <= 8; round += 1) {
    // A mark on the page that is there now, so that its going away shows the
    // reload is done. The old page still has the last text in its box until
    // then, and WebKit is slower to leave it than Chrome.
    await page.evaluate('window.oldPage = true');
    // The reload can end this call before it answers, which is no failure:
    // if the script did not run, the mark stays and the next line times out.
    await page.evaluate(changeThenReload(`first ${round}`, `last ${round}`)).catch(() => undefined);
    // A function and not a string: Firefox turns a string into code with
    // eval, which the site's Content-Security-Policy refuses.
    await page.waitForFunction(() => !('oldPage' in globalThis));
    await expect(page.getByLabel('Transcript text')).toHaveValue(`last ${round}`);
    await waitUntilSaved(page, 'Kept', { raw_text: `last ${round}` });
    // Used, so it is gone.
    await expect.poll(() => keptCopy(page)).toBeNull();
  }
});

test('a kept copy newer than the saved library is used, and deleted', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Kept', 'saved text');
  await waitUntilSaved(page, 'Kept', { raw_text: 'saved text' });
  await page.evaluate(keepCopy('kept text', new Date(Date.now() + 60_000).toISOString()));
  await page.reload();
  await expect(page.getByLabel('Transcript text')).toHaveValue('kept text');
  // It is in the database now, not only in memory.
  await waitUntilSaved(page, 'Kept', { raw_text: 'kept text' });
  await expect.poll(() => keptCopy(page)).toBeNull();
});

test('a kept copy older than the saved library is ignored, and deleted', async ({ page }) => {
  await page.goto('./');
  await addTranscript(page, 'Kept', 'saved text');
  await waitUntilSaved(page, 'Kept', { raw_text: 'saved text' });
  await page.evaluate(keepCopy('old kept text', '2000-01-01T00:00:00.000Z'));
  await page.reload();
  await expect(page.getByLabel('Transcript text')).toHaveValue('saved text');
  await expect.poll(() => keptCopy(page)).toBeNull();
});

test('nothing is kept after ordinary use, so no second copy sits in the browser', async ({
  page,
}) => {
  await page.goto('./');
  await addTranscript(page, 'Kept', 'some words');
  await waitUntilSaved(page, 'Kept', { raw_text: 'some words' });
  await page.reload();
  await expect(page.getByLabel('Transcript text')).toHaveValue('some words');
  expect(await keptCopy(page)).toBeNull();
});
