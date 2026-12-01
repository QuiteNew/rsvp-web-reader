import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

// The Content-Security-Policy that the build puts in each page
// (contentSecurityPolicy() in vite.config.ts). Three things have to hold:
// the pages carry it and it names every inline script, it blocks what it is
// meant to block, and it blocks nothing the site needs.

const PAGES = ['dist/index.html', 'dist/help.html'];
const FILES = 'fixtures/files';

function policyOf(file: string): string {
  const html = readFileSync(file, 'utf8');
  const found = /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html);
  if (found === null) throw new Error(`${file} has no Content-Security-Policy`);
  return found[1] ?? '';
}

/** The text of every script in a page that has no src, as the browser hashes it. */
function inlineScripts(file: string): string[] {
  const html = readFileSync(file, 'utf8');
  const scripts: string[] = [];
  for (const found of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (!/\bsrc\s*=/.test(found[1] ?? '')) scripts.push(found[2] ?? '');
  }
  return scripts;
}

test('every built page has the policy, and names each of its inline scripts', () => {
  for (const file of PAGES) {
    const policy = policyOf(file);
    const scripts = inlineScripts(file);
    expect(scripts.length, file).toBeGreaterThan(0);
    for (const script of scripts) {
      const hash = createHash('sha256').update(script, 'utf8').digest('base64');
      expect(policy, file).toContain(`'sha256-${hash}'`);
    }
    // Closed by default, and nothing opened wide.
    expect(policy).toContain("default-src 'none'");
    expect(policy).not.toMatch(/unsafe-|\*|https?:|data:|blob:/);
  }
});

test('the two pages have the same policy, and the source pages have none', () => {
  expect(policyOf('dist/help.html')).toBe(policyOf('dist/index.html'));
  // Only the built pages get it: the dev server needs inline scripts.
  for (const file of ['index.html', 'help.html']) {
    expect(readFileSync(file, 'utf8')).not.toContain('http-equiv="Content-Security-Policy"');
  }
});

// Notes every violation the page reports, from the very start, in
// window.__violations. Added before the page's own scripts run. The script is
// text because it runs in the page, not here.
const WATCH = `
  window.__violations = [];
  document.addEventListener('securitypolicyviolation', (event) => {
    window.__violations.push(event.effectiveDirective + ' ' + event.blockedURI);
  });
`;

async function watchViolations(page: Page): Promise<void> {
  await page.addInitScript(WATCH);
}

function violations(page: Page): Promise<string[]> {
  return page.evaluate<string[]>('window.__violations');
}

async function pickFile(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Add transcript' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add from file…' }).click();
  await (await chooser).setFiles(`${FILES}/${name}`);
  const dialog = page.getByRole('dialog', { name: 'Add Transcript from File' });
  await expect(dialog).toBeVisible({ timeout: 45_000 });
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByLabel('Transcript text')).not.toHaveValue('');
}

test('going through the app, nothing is blocked', async ({ page }) => {
  await watchViolations(page);
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('RSVP Web Reader');

  // Registering the service worker is a worker-src request.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');

  // Reading: words, and styles the code sets (sizes, colours, the scrubber).
  await page.getByRole('button', { name: 'Add transcript' }).click();
  await page.getByRole('button', { name: 'Blank transcript' }).click();
  await page.getByLabel('Transcript title').fill('Policy check');
  await page.getByRole('button', { name: 'Create' }).click();
  await page
    .getByLabel('Transcript text')
    .fill('one two three four five six seven eight '.repeat(40));
  await page.getByRole('button', { name: 'Start reading' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();

  // A PDF (pdf.js and its worker) and a Word file.
  await pickFile(page, 'rich.pdf');
  await pickFile(page, 'rich.docx');

  // Every tab of Settings, then the licences (a fetch of the site's own file).
  await page.getByRole('button', { name: 'Settings' }).click();
  for (const tab of await page.getByRole('tab').all()) await tab.click();
  await page.getByRole('tab', { name: 'Data' }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export to a file' }).click();
  await downloading;
  await page.getByRole('button', { name: 'Licences' }).click();
  // The list comes from a file the site fetches, so it only shows if that
  // request was let through.
  const licences = page.getByRole('dialog', { name: 'Licences' });
  await expect(licences.locator('summary', { hasText: 'pdfjs-dist' })).toBeVisible();

  // Each page has its own list of violations, so look before leaving.
  expect(await violations(page)).toEqual([]);

  // The help page, a page of its own.
  await page.goto('./help.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Help');
  expect(await violations(page)).toEqual([]);
});

// A script the site itself serves, so 'self' lets it load. It tries to build
// code from text, which only the policy stops (the page's own code never does).
const EVAL_PROBE = `
  window.evalRan = (function () {
    try { new Function('return 1')(); return true; } catch (error) { return false; }
  })();
`;

test('what the policy is for is blocked: other scripts, eval, other sites', async ({ page }) => {
  await page.route('**/rsvp-web-reader/eval-probe.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: EVAL_PROBE }),
  );
  await watchViolations(page);
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('RSVP Web Reader');

  const result = await page.evaluate<Record<string, boolean>>(`(async () => {
    const out = {};
    // A script written into the page.
    const inline = document.createElement('script');
    inline.textContent = 'window.ranInline = true';
    document.head.append(inline);
    out.inlineRan = 'ranInline' in window;
    // A script from another site.
    const outside = document.createElement('script');
    outside.src = 'https://example.com/x.js';
    document.head.append(outside);
    // A script from the site itself, which tries to build code from text.
    const probe = document.createElement('script');
    probe.src = '/rsvp-web-reader/eval-probe.js';
    await new Promise((resolve) => {
      probe.onload = resolve;
      probe.onerror = resolve;
      document.head.append(probe);
    });
    out.evalRan = window.evalRan;
    // A request to another site.
    try {
      await fetch('https://example.com/');
      out.fetchRan = true;
    } catch (error) {
      out.fetchRan = false;
    }
    return out;
  })()`);
  expect(result).toEqual({ inlineRan: false, evalRan: false, fetchRan: false });

  // The browser said so for each, whatever its wording of the directive.
  const seen = await violations(page);
  const said = (directive: string, what: string) =>
    seen.some((line) => line.startsWith(directive) && line.includes(what));
  expect(said('script-src', 'inline')).toBe(true);
  expect(said('script-src', 'example.com')).toBe(true);
  expect(said('script-src', 'eval')).toBe(true);
  expect(said('connect-src', 'example.com')).toBe(true);
});
