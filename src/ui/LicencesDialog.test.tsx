import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { LIBRARY_LICENCES_FILE, LicencesDialog, libraryLicences } from './LicencesDialog';

// The files the window must show, read here as they are in the project.
const APP_TEXT = readFileSync('LICENSE', 'utf8');
const FONT_TEXTS = {
  Fredoka: readFileSync('src/ui/fonts/OFL-Fredoka.txt', 'utf8'),
  Quicksand: readFileSync('src/ui/fonts/OFL-Quicksand.txt', 'utf8'),
  OpenDyslexic: readFileSync('src/ui/fonts/OFL-OpenDyslexic.txt', 'utf8'),
};
const WORKBOX_CORE = dirname(createRequire(import.meta.url).resolve('workbox-core/package.json'));
const WORKBOX_VERSION = (
  JSON.parse(readFileSync(join(WORKBOX_CORE, 'package.json'), 'utf8')) as { version: string }
).version;
const WORKBOX_TEXT = readFileSync(join(WORKBOX_CORE, 'LICENSE'), 'utf8');

// What the build writes, cut down to two libraries.
const LIBRARIES = [
  { name: 'pdfjs-dist', version: '6.5.438', identifier: 'Apache-2.0', text: 'Apache License text' },
  { name: 'react', version: '19.3.1', identifier: 'MIT', text: 'MIT License text' },
];

// The site answers the window's request for the libraries' file with `body`,
// or not at all when `body` is null. Gives the addresses asked for.
function serve(body: unknown): string[] {
  const asked: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url);
    if (body === null) return Promise.reject(new TypeError('Failed to fetch'));
    return Promise.resolve(new Response(JSON.stringify(body)));
  });
  return asked;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// The text under the licence with this title.
function textOf(title: string): string {
  const summary = screen.getByText(title, { selector: 'summary' });
  const details = summary.closest('details');
  if (details === null) throw new Error(`No licence called ${title}`);
  return details.querySelector('pre')?.textContent ?? '';
}

describe('the list the build writes', () => {
  test('gives each library a title with its version and licence, and its text', () => {
    expect(libraryLicences(LIBRARIES)).toEqual([
      { title: 'pdfjs-dist 6.5.438: Apache-2.0', text: 'Apache License text' },
      { title: 'react 19.3.1: MIT', text: 'MIT License text' },
    ]);
  });

  test('a library without a version, a licence name or a text still shows', () => {
    expect(libraryLicences([{ name: 'bare' }])).toEqual([
      { title: 'bare', text: 'No licence file came with this package.' },
    ]);
  });

  test('anything that is not such a list gives nothing', () => {
    expect(libraryLicences({ name: 'react' })).toBeNull();
    expect(libraryLicences([{ version: '1.0.0' }])).toBeNull();
    expect(libraryLicences([null])).toBeNull();
    expect(libraryLicences('[]')).toBeNull();
  });
});

describe('the Licences window', () => {
  test('shows the app, the fonts and the libraries, each in full', async () => {
    const asked = serve(LIBRARIES);
    render(<LicencesDialog onClose={() => undefined} />);
    const dialog = screen.getByRole('dialog', { name: 'Licences' });
    expect(
      within(dialog)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['RSVP Web Reader', 'Fonts', 'Code by others']);
    // Both halves load on their own: the libraries from the site, the rest
    // from the app's own code.
    await waitFor(() => {
      expect(screen.getByText('react 19.3.1: MIT')).toBeInTheDocument();
      expect(screen.getByText('MIT License')).toBeInTheDocument();
    });
    // Next to index.html: under the base path in the built site
    // (e2e/licences.spec.ts), and at the root in these tests.
    expect(asked).toEqual([`${import.meta.env.BASE_URL}${LIBRARY_LICENCES_FILE}`]);

    expect(textOf('MIT License')).toBe(APP_TEXT);
    for (const [font, text] of Object.entries(FONT_TEXTS)) {
      expect(textOf(`${font}: SIL Open Font License 1.1`)).toBe(text);
    }
    expect(textOf('pdfjs-dist 6.5.438: Apache-2.0')).toBe('Apache License text');
    expect(textOf('react 19.3.1: MIT')).toBe('MIT License text');
    // The service worker's code, which the build's list leaves out.
    expect(textOf(`workbox ${WORKBOX_VERSION}: MIT`)).toBe(WORKBOX_TEXT);
    // In that order, each closed until it is opened.
    const summaries = [...dialog.querySelectorAll('summary')].map((s) => s.textContent);
    expect(summaries).toEqual([
      'MIT License',
      'Fredoka: SIL Open Font License 1.1',
      'Quicksand: SIL Open Font License 1.1',
      'OpenDyslexic: SIL Open Font License 1.1',
      'pdfjs-dist 6.5.438: Apache-2.0',
      'react 19.3.1: MIT',
      `workbox ${WORKBOX_VERSION}: MIT`,
    ]);
    for (const details of dialog.querySelectorAll('details')) expect(details.open).toBe(false);
  });

  test('when the libraries cannot be loaded, it says so and shows the rest', async () => {
    serve(null);
    render(<LicencesDialog onClose={() => undefined} />);
    await waitFor(() => {
      expect(screen.getByText('These could not be loaded.')).toBeInTheDocument();
    });
    expect(await screen.findByText('MIT License')).toBeInTheDocument();
    expect(screen.getByText(`workbox ${WORKBOX_VERSION}: MIT`)).toBeInTheDocument();
    expect(screen.queryByText(/pdfjs-dist/)).toBeNull();
  });

  test('a file that is not a list of licences counts as not loaded', async () => {
    serve({ licences: [] });
    render(<LicencesDialog onClose={() => undefined} />);
    await waitFor(() => {
      expect(screen.getByText('These could not be loaded.')).toBeInTheDocument();
    });
  });
});
