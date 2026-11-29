import { expect, test } from '@playwright/test';

// The tab icon. Which icon a browser picks, and when it fetches it, happens
// outside the page, and Playwright does not see those requests in every
// browser. So this checks what the page offers: every icon named in the head
// is there, under the base path, with the type the head says. That Chrome
// fetches the SVG only, and no longer asks for /favicon.ico, was checked by
// hand against a server that logs every request (phase-7-progress.md, step 2).

test('every icon named in the page loads under the base path', async ({ page, request }) => {
  await page.goto('./');
  const links = page.locator('link[rel="icon"]');
  await expect(links).toHaveCount(2);

  for (const link of await links.all()) {
    const href = await link.getAttribute('href');
    const type = await link.getAttribute('type');
    if (href === null || type === null) throw new Error('an icon link has no href or no type');
    const address = new URL(href, page.url());
    expect(address.pathname.startsWith('/rsvp-web-reader/icons/')).toBe(true);

    const response = await request.get(address.href);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain(type);

    // A PNG says how big it is in its first bytes: the width at byte 16 and
    // the height at byte 20. It has to be the size the head says.
    const sizes = await link.getAttribute('sizes');
    if (type === 'image/png') {
      const body = await response.body();
      expect(sizes).toBe(`${body.readUInt32BE(16)}x${body.readUInt32BE(20)}`);
    }
  }
});
