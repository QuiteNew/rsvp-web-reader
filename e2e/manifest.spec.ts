import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

// The web app manifest: what makes the site installable as an app. These
// tests read the manifest the way a browser does and check the things that
// would quietly break an install: an address that does not land under the
// base path, an icon that is missing or the wrong size, a colour that has
// drifted from the page's own.
//
// What they cannot say is whether a browser offers to install. That was
// checked by hand in Chrome with a normal profile, which reported no
// problems (phase-7-progress.md, step 2). Playwright's windows are private
// ones, where Chrome refuses to install, so the check cannot run here.

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

interface Manifest {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: ManifestIcon[];
}

// The manifest as the page names it, and the address it was fetched from.
// Addresses inside a manifest are relative to the manifest, not to the page.
async function loadManifest(
  page: Page,
  request: APIRequestContext,
): Promise<{ manifest: Manifest; address: URL }> {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  if (href === null) throw new Error('the page names no manifest');
  const address = new URL(href, page.url());
  const response = await request.get(address.href);
  expect(response.status()).toBe(200);
  return { manifest: (await response.json()) as Manifest, address };
}

test('the manifest sits under the base path and starts the app there', async ({
  page,
  request,
}) => {
  const { manifest, address } = await loadManifest(page, request);
  expect(address.pathname).toBe('/rsvp-web-reader/manifest.webmanifest');

  const start = new URL(manifest.start_url, address);
  const scope = new URL(manifest.scope, address);
  expect(start.href).toBe(new URL('./', page.url()).href);
  expect(scope.href).toBe(start.href);
  expect(start.pathname.startsWith(scope.pathname)).toBe(true);
  expect(manifest.display).toBe('standalone');
});

test('the names fit under an icon', async ({ page, request }) => {
  const { manifest } = await loadManifest(page, request);
  expect(manifest.name).toBe('RSVP Web Reader');
  expect(manifest.short_name).toBe('RSVP Reader');
  // A home screen shows about 12 letters under an icon before it cuts.
  expect(manifest.short_name.length).toBeLessThanOrEqual(12);
});

test('the colours are the page colour, for the splash and for the title bar', async ({
  page,
  request,
}) => {
  const { manifest } = await loadManifest(page, request);
  // A string, because this file is checked as Node code and has no `document`.
  const paper = await page.evaluate<string>(
    `getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()`,
  );
  expect(manifest.background_color.toLowerCase()).toBe(paper.toLowerCase());
  expect(manifest.theme_color.toLowerCase()).toBe(paper.toLowerCase());
  const meta = await page.locator('meta[name="theme-color"]').getAttribute('content');
  expect(meta?.toLowerCase()).toBe(manifest.theme_color.toLowerCase());
});

test('every icon in the manifest loads, with the type and size it says', async ({
  page,
  request,
}) => {
  const { manifest, address } = await loadManifest(page, request);

  // What Chrome asks for before it offers to install, and one icon that
  // Android may cut to a shape.
  const purposes = manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`);
  expect(purposes).toContain('192x192 any');
  expect(purposes).toContain('512x512 any');
  expect(purposes).toContain('512x512 maskable');

  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, address).href);
    expect(response.status(), icon.src).toBe(200);
    expect(response.headers()['content-type'], icon.src).toContain(icon.type);

    if (icon.type === 'image/png') {
      // A PNG gives its size in its first bytes: the width at byte 16 and the
      // height at byte 20.
      const body = await response.body();
      expect(icon.sizes, icon.src).toBe(`${body.readUInt32BE(16)}x${body.readUInt32BE(20)}`);
      // A maskable icon fills its whole square. Colour type 2 (byte 25) is RGB
      // with no see-through part; 6 is RGBA.
      if (icon.purpose === 'maskable') expect(body[25], icon.src).toBe(2);
    }
  }
});

test('the iPhone icon is named in the page and is a full square', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  if (href === null) throw new Error('the page names no apple-touch-icon');
  const address = new URL(href, page.url());
  expect(address.pathname.startsWith('/rsvp-web-reader/icons/')).toBe(true);

  const response = await request.get(address.href);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image/png');
  const body = await response.body();
  expect([body.readUInt32BE(16), body.readUInt32BE(20)]).toEqual([180, 180]);
  // Colour type 2 (byte 25) is RGB with no see-through part. A see-through
  // corner would show as black on an iPhone.
  expect(body[25]).toBe(2);
});
