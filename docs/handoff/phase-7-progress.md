# Phase 7 progress: offline and polish

Where phase 7 stands, so the work can carry on after a break. The plan is
[phase-7.md](phase-7.md). Phase 6 was called done by the owner on
2026-11-29, after `v1.5.0` was tagged on `faa0615`. Phase 7 started the same
day and ends with `v1.6.0`.

| Step                                | State                        |
| ----------------------------------- | ---------------------------- |
| 1. Questions for the owner, plan    | Done on 2026-11-29, below    |
| 2. App icon, manifest and favicon   | Done                         |
| 3. Offline: the service worker      | Done                         |
| 4. Accessibility                    | Done                         |
| 5. The seizure and flashing note    | Done                         |
| 6. Licences in the built site       | Done                         |
| 7. The help page                    | Done                         |
| 8. Housekeeping                     | Done, confirmed by the owner |
| 9. Browser checks, and a real phone | Done, no iPhone, see below   |
| 10. Release `v1.6.0`                | Done, released 2026-12-08    |

## Step 1: the owner's answers

phase-7.md asks the owner some things before any building. Answered on
2026-11-29:

- **Domain.** The site stays at quitenew.github.io/rsvp-web-reader/. No
  custom domain. A service worker is tied to its address, so this had to
  be settled first.
- **Updates.** Quietly. A new version is fetched in the background and
  used once every tab of the site is closed. Reading is never interrupted,
  and there is no notice to build.
- **Help page.** The desktop's Usage and FAQ, carried over and reworded
  where the web differs, with a short privacy part.
- **Version.** The phase 7 release is `v1.6.0`. It adds features and breaks
  nothing.

The quiet updates also settle a point from phase 3 ([phase-3.md](phase-3.md),
"Versioning"): an older version that opens newer data and saves it loses
the newer fields, so "phase 7 should make the app update before it writes".
A waiting service worker takes over only when every tab of the site is
closed, so all open tabs always run the same version, and a new tab never
starts on an older copy than the one already open.

The two questions left open by the plan were answered on 2026-11-29 too:

- **The icon.** From the desktop's own drawing. Since `eccfc89` the desktop
  repository has moved on to `33269d5` (version 4.2.0, the Microsoft Store
  package), and commit `a7085f2` there added `store/make_icons.py`. It
  draws the app icon from shapes measured from `app.png`, at any size and
  as an SVG, and its tests hold the drawing against `app.png`. The owner
  chose to take the web icons from it, at `33269d5`. For everything else
  the desktop pin stays at `eccfc89` unless the owner moves it.
- **A Content-Security-Policy.** Added in this phase, at step 8, once the
  service worker and the pdf.js worker are in place, as a `<meta>` tag in
  the built page only. GitHub Pages cannot send it as a header. The theme
  script in `index.html` needs a hash or has to move.

## Checked before planning

- `vite-plugin-pwa`, the plugin the brief names: version 2.0.0, published
  in October 2026, lists `vite` `^8.0.0` among its peers, with
  `workbox-build` and `workbox-window` `^7.4.1`. Looked up on the npm
  registry on 2026-11-29. Checked again when it is installed.
- The desktop's docs (`faq.md`, `technique.md`) say nothing about seizures
  or photosensitivity, so that note is written new and shown to the owner
  first.
- The desktop has its own app icon, `assets/icons/app.png` and `app.ico`:
  an eye and three bars, one of them in the highlight colour, on a dark
  rounded square. It is the owner's own work, so the web app can use it.
  It is 256 px at most, and an installed web app also wants 512 px. See the
  icon answer above for how that was solved.
- The desktop at `33269d5` also has a privacy policy (`docs/privacy.md`)
  and third-party notices (`THIRD_PARTY_NOTICES.md`, `licenses/`). Both are
  past `eccfc89`. They matter for step 6 (licences) and step 7 (the help
  page's privacy part), so ask the owner then whether to read them.

## Step 2: the app icon

### The tab icon (2026-11-29)

- `tools/icons/generate.py` loads the desktop's `store/make_icons.py` from
  a clone, read only and with `-B`, and writes `public/icons/icon.svg`
  (the desktop's `svg_text()`, with one comment naming the desktop commit)
  and `public/icons/icon-32.png` (its `render(32)`). Made from `33269d5`
  with Pillow 12.3.0, the version in the desktop's `requirements.txt`.
  Two runs here gave the same bytes. The desktop clone had no changes and no
  `__pycache__` afterwards. Pointing the output into the desktop clone
  stops the script, as it should.
- The SVG next to the original, drawn at 256 px: it differs from `app.png`
  by at most 30 out of 255, on the edges only, which is how each drawing
  smooths its edges. At 16, 32 and 48 px it looks the same as the frames of
  `app.ico`. Shown to the owner before building.
- `index.html` names both icons. Vite puts the base path in front of them
  in the built page.
- Checked by hand, in Google Chrome against the built site on a server that
  logs every request: with no icon in the page Chrome asked for
  `/favicon.ico` at the root of the domain, which on GitHub Pages is
  outside this site (the 404 from phase 2). With both icons named it
  fetched `icons/icon.svg` only. Without `sizes="32x32"` on the PNG it
  fetched both files. There is no `favicon.ico`, because a file of this
  site can never be at the root of the domain.
- `e2e/icons.spec.ts`: every icon named in the page loads under the base
  path with the type the page says, and the PNG is the size the page says.
  Playwright does not see a browser's own icon requests in every browser,
  so the hand check above is not in it. Broken on purpose four ways (a
  wrong `sizes`, a missing file, a wrong type, a 48 px PNG), and it failed
  each time.
- Run: `npm run check` (2,000 tests) and the icon and smoke tests in
  Chrome. Then the owner's `npm run check` and the browser tests passed on
  the owner's machine, and the owner committed it as `7d9e1f7`.
- The same icon file does not come out as the same bytes on two machines.
  The PNG made by the owner's Python 3.14 on Windows (797 bytes, md5
  `21d73224b120aeb4219cb631cd378c0a`) and the one made here with Python 3.13
  on Linux (822 bytes) hold identical pixels, checked by decoding both, but
  differ in how they are compressed. Compare PNG pixels, not checksums. The
  SVG is text and matches everywhere. When the assistant wrote the two
  images into the owner's folder, the file transfer added a C2PA record to
  them, so the owner made them again on his own machine with the generator.

### The manifest and the install icons (2026-11-29)

The owner's answers: the colour is the light page colour, `#F6EFE3`, for
both the splash screen and the title bar; the short name is "RSVP Reader";
the iPhone and Android versions of the icon are built as proposed, after the
reason was explained (a phone shows see-through corners as black, or cuts the
icon to its own shape).

- `public/manifest.webmanifest`, written by hand. Its addresses are
  relative (`"start_url": "./"`, `"scope": "./"`, icons as `icons/...`), and
  a browser resolves them against the manifest's own address, so they
  follow Vite's `base` and the path is not written twice. No `id` is set,
  so the address of the start page is the app's identity. That choice is
  worth a second look in step 3, when the service worker arrives.
- `index.html` links the manifest, the iPhone icon and a `theme-color`. Vite
  put the base path in front of both links in the built page.
- `tools/icons/generate.py` also writes `icon-192.png` and `icon-512.png`
  (the icon with its see-through corners, the two sizes Chrome asks for),
  `apple-touch-icon.png` (180 px, a full square, saved without a
  see-through channel) and `icon-maskable-512.png` (512 px, a full square
  with the drawing at 80 percent in the middle). The square corners come from
  setting the desktop script's `CORNER_RADIUS` to 0 for one call, which its
  `render()` reads each time. If a later desktop version stops reading it that
  way, the generator's output changes and this is where to look.
- The maskable icon: the furthest drawn pixel is 191 px from the centre of the
  512 px square, inside Android's safe circle (a radius of 205 px).
- Asked Chrome through its debugging interface, against the built site:
  no manifest errors, scope `/rsvp-web-reader/`, and in a normal profile an
  empty list of installability problems. Playwright's own windows are
  private ones, where Chrome only says `in-incognito`, so this is a hand
  check and not a test. It needs no service worker for Chrome to offer
  installing. Step 3 checks the actual install.
- `e2e/manifest.spec.ts`, 5 tests: the manifest is under the base path and
  starts the app there; the names fit; the colours match the page's
  `--paper` and the `theme-color` tag; every icon loads with its type and
  size, with the 192, 512 and maskable ones present and the maskable one
  fully opaque; the iPhone icon is 180 px and fully opaque. Broken on
  purpose 13 ways in the built site (the start address at the domain root, a
  scope that differs from it, a long short name, two drifted colours, an
  icon entry pointing at the wrong file, no maskable icon, a missing icon,
  the wrong display mode, the `theme-color` tag removed, two icons with a
  see-through channel, a 120 px iPhone icon), and it failed each time.
- Run here: `npm run check` (2,000 tests) and the manifest, icon and smoke
  tests in Google Chrome. Not run: Firefox, WebKit, a real iPhone or Android
  phone, the owner's machine. How the icons look on a phone is the owner's
  eye check, at step 9.
- A correction made in step 3: the comment in `index.html` said iPhones do
  not read a manifest's icons. They do, since iOS 15.4, and an
  `apple-touch-icon` link wins over them (firt.dev's iOS notes, updated
  2026-10-13). The full-square iPhone icon is still the right one to give,
  since the manifest's icons have see-through corners.

## Step 3: offline (2026-11-29)

### What was checked before building

- `vite-plugin-pwa` 2.0.0 is still the newest (npm registry, 2026-11-29). It
  accepts `vite` `^8.0.0` and brings `workbox-build` and `workbox-window`
  7.4.1, the newest of both.
- The plugin's documentation does not say how a waiting update behaves, so
  its code was read (`dist/index.js`): it adds `skipWaiting` and
  `clientsClaim` to the worker only when `registerType` is `autoUpdate` and
  `injectRegister` is `auto` or not set. The default `registerType` is
  `prompt`. With `prompt`, the worker calls `skipWaiting()` only when a page
  sends it a `SKIP_WAITING` message, and this site sends none.
- Its cost: 296 more development packages (568 against 272 before), most of
  them Babel and Rollup pieces that `workbox-build` uses to write the
  worker. None of it is in the site people download. Six Babel packages the
  build already had moved up one patch version. Nothing was removed.
  `npm audit` goes from 7 to 10 moderate findings: the three new ones are
  `glob` inside `workbox-build`, used only while building. Step 8 looks at
  all of them.

### What was built

- `vite.config.ts`: `VitePWA` with `registerType: 'prompt'`,
  `injectRegister: 'script'` (a small `registerSW.js` file, so the
  Content-Security-Policy of step 8 needs no hash for it), `manifest: false`
  (the hand-written one of step 2 stays) and a copy of every kind of file in
  the built site. The plugin's default copies only `.js`, `.css` and
  `.html`; the pdf.js worker is `.mjs` and the fonts are `.ttf`.
- The built site: `sw.js`, `workbox-*.js` and `registerSW.js` next to
  `index.html`. The copy is 20 files, 2.7 MB. So a first visit now downloads
  about 2.7 MB, most of it in the background after the page has loaded:
  pdf.js and its worker (1.7 MB) and the two OpenDyslexic files (0.5 MB),
  which the page itself still asks for only when they are needed. That was
  the plan ("the fonts and pdf.js included").
- No manifest `id`. Without one, the app's identity is its start address,
  `/rsvp-web-reader/`, which is also what Chrome recommends. A relative `id`
  would be read against the domain, not the manifest, so `"./"` would point
  at the domain's root. Leaving it out is the safer choice. The start
  address must then never change, or an installed app would count as a
  different one.

### How it was checked

- An update, by hand in Google Chrome with a normal profile, against two
  builds that differ only in the page title, on a server that can switch
  between them: the first visit installs the worker; with the second build
  out, the open tab reloaded still showed the old version with the new one
  waiting; a second tab opened meanwhile also got the old version; after
  every tab was closed, a new tab got the new version, and then also
  worked with the network cut.
- Installability in Chrome, asked through its debugging interface with a
  normal profile: no manifest errors and no installability problems.
  Actually installing was not done: a test browser has no one to click the
  install button. The owner does that once by hand (see below).
- `e2e/offline.spec.ts`, 5 tests: after one visit and with the network cut,
  the page opens and reads to the end; a PDF imports with the desktop's text
  (the first time pdf.js is used at all); the OpenDyslexic files load, read
  from `document.fonts` because `document.fonts.check()` also answers true
  for a font that failed; the worker has no `clientsClaim` and calls
  `skipWaiting` only on the message; every request comes from the site
  itself, and in Chromium, where Playwright sees a worker's own requests,
  the copy includes pdf.js's worker and both OpenDyslexic files.
- Broken on purpose 6 ways, one at a time: no worker registered; the fonts
  left out of the copy; the `.mjs` left out; `skipWaiting: true` in the
  Workbox options; `clientsClaim: true`; `autoUpdate` with the plugin's
  default way of registering; and each failed at least one test. One more
  break changed nothing and is worth knowing: `registerType: 'autoUpdate'`
  together with `injectRegister: 'script'` writes the same worker as
  `prompt`, so on its own it cannot fail a test.
- The tests of earlier phases that watch requests (`import.spec.ts`,
  `dyslexicFont.spec.ts`) still pass: `page.on('request')` sees the page's
  own requests and not the worker's. Their titles and comments now say so,
  since "never fetches OpenDyslexic" is no longer true of the browser as a
  whole. The comments in `global.css` and `pdfjsLoader.ts` were updated for
  the same reason.
- Run here: `npm run check` (2,000 tests) and all 93 browser tests in Google
  Chrome. Not run: Firefox and WebKit (they cannot be downloaded in the
  assistant's workspace), the owner's machine, a real phone.

### Install, by browser

- **Chrome and Edge:** installable, as above. The owner's hand check: the
  install button in the address bar, the app opens in its own window with
  the icon, and works with the network cut.
- **Safari:** a Mac can add any page to the Dock since macOS Sonoma, and an
  iPhone or iPad any page to the Home Screen. Safari keeps a web app's data
  apart from its own (Apple's support page "Use Safari web apps on Mac", and
  firt.dev's iOS notes), so an app added from Safari starts empty. The
  README says so and points to Export and Import. Not tried on a real
  device yet: step 9.
- **Firefox:** offline use works the same, as far as the tests here can say;
  the owner's run is the first in Firefox. Installing: Mozilla has been
  working on web apps for the desktop ("taskbar tabs"), and Nightly testers
  report a standalone window, but whether a release version of Firefox for
  the desktop installs this site could not be confirmed on 2026-11-29. Not
  promised in the README.

## Step 4: accessibility

### What was found first (2026-11-29)

Before changing anything, the built site was checked in Google Chrome in
three ways.

- axe-core, the usual automated checker (`@axe-core/playwright` 4.14.1,
  published 2026-11-24, the newest), over every screen and window in Light
  and in Dark: the empty page, a transcript open, bold word starts, reading
  paused, Bookmarks, the four Settings tabs, Chunking, Speaker cues, the
  Spaces list, a new Space, the add choice and the title window. It found
  two kinds of problem and no control without a name:
  - Colour contrast, below the 4.5 to 1 the guidelines (WCAG 2.2, level AA)
    ask for text: the Start reading button (3.65, both themes, the
    desktop's blue), every orange button in Dark (3.73), and the
    Descriptions toggle in Settings (1.87 Light, 1.36 Dark).
  - Heading order: the Data tab and the Spaces window have an `h3` with no
    `h2` above it, because a window's title was not a heading.
- Tab through each screen, recording what is focused and whether a ring is
  drawn. Every control draws one, the 2 px ink ring, except the transcript
  text box, whose ring was the line colour, 1.6 to 1 against the box where
  a focus ring needs 3 to 1. Opening Settings with Enter left the focus on
  the page behind; Tab then went out of the window and through the whole
  page; Escape left the focus wherever Tab had got to.
- Reading the code: the flashing word is not a live region, so a screen
  reader does not read it out word by word, as the brief asks. One CSS
  transition exists, the switch knob sliding for 0.12 s.

Hover colours were then worked out by hand, since axe sees only what is on
screen: three of them were below 4.5 to 1 as well (Light orange 3.79, Dark
orange 2.86, Dark Start reading 4.26), because hover moved towards the text
colour.

### The owner's choices (2026-11-29)

- **Colours.** The proposal, shown to the owner as a picture of each button
  before and after: new button colours used only where text or an icon sits
  on colour, the desktop's palette variables left as they are. Light Start
  reading takes the desktop's own hover blue; Dark orange buttons are a
  little darker; hover moves away from the text colour; the Descriptions
  toggle and the text box's focus ring use the ink.
- **The plain text view.** The text box is it: whenever reading is
  stopped, the whole transcript is in it, labelled, and a screen reader
  reads it as normal text. A note for screen readers on the reading area
  says that words are shown one at a time and that Stop reading shows the
  whole text. No separate view.

### The dialogs (2026-11-29)

Every window goes through one component, `src/ui/Dialog.tsx`, a `div` with
`role="dialog"` and `aria-modal`. The browser's own `<dialog>` element was
not used: in WebKit it gives the focus back on closing only when the
keyboard opened it (WebKit bug 236322, still open), and the test browser of
the component tests, jsdom, has no `showModal()`, checked by running it.

- As a window opens, the focus moves into it: to a control with
  `autoFocus`, or else to the window itself, so a screen reader says its
  title. The window cannot be reached with Tab (`tabIndex={-1}`) and draws
  no ring of its own.
- Tab and Shift+Tab go round inside the top window. Only the two ends and a
  focus outside the window are moved by the code; in between, the browser's
  own order stands. Hidden controls are skipped, such as the file input
  behind "Import from a file".
- On closing, the focus goes back to the control that opened the window, if
  the keyboard had put it there (`:focus-visible`). After a click the app
  lets go of a button's focus so Space keeps pausing and playing
  (`usePointerLetsGoOfFocus.ts`); handing it back would undo that for a
  window opened with a click and closed with Escape. When a window takes the
  place of another (Add Transcript, then the title), the focus goes back to
  what opened the first, since the button in between is gone.
- The window's title is an `h2`, which fixes axe's heading order finding and
  lets a screen reader jump to it. It looks as before.
- Found on the way: the list of open windows was rebuilt whenever a
  window's `onClose` changed, and an `onClose` written in place is a new
  function on every redraw. With the old component, a test with a window
  over another showed one Escape closing both. In the app it would take the
  page redrawing while Chunking is open over Settings; that was not seen to
  happen. Each window is now put on the list once, and the newest `onClose`
  is read when a key comes.
- Tests: `src/ui/Dialog.test.tsx`, 10 component tests (focus in, the two
  ends of Tab, the hidden input, focus outside brought back, Tab in the
  middle left alone, focus back on closing, a window over another, a window
  taking another's place). `e2e/focus.spec.ts`, 4 more browser tests:
  Settings opened from the keyboard keeps 100 Tabs and 100 Shift+Tabs inside
  and gives the focus back; Chunking over Settings; a window opened with a
  click and closed with Escape leaves the button alone, so Space plays; the
  title window gives the focus back to +.
- Broken on purpose 6 ways: no Tab trap, no focus back, focus back after a
  click too, no focus moved in, no fallback for a replaced window, the old
  way of keeping the list. Each failed a test. The click case at first
  passed when broken, because the test closed the window with the mouse and
  the app's letting go after a click hid the mistake; the test now closes
  with Escape, and fails when broken.
- Run here: `npm run check` (2,010 tests) and all 97 browser tests in
  Google Chrome.
- The owner's first run of all three browsers: 286 passed, 3 skipped (the
  known ones), and 2 failed, both in Firefox: Settings, and Configure
  chunking, did not get the focus back after Escape. A probe run by the
  owner in Firefox and Chromium showed why. The tests had put the focus on
  the button with Playwright's `.focus()`, a script focus, right after
  mouse clicks. Firefox counts a script focus as keyboard focus only when
  the focus before it was one too (the rule the CSS spec suggests), so the
  button did not match `:focus-visible` and the dialog rightly did not give
  the focus back. After a real Tab onto the button it did match, in both
  browsers, and the focus came back. Chromium counts both as keyboard
  focus. So the app was right and the tests were not: they now reach each
  button with a real Tab (`tabOnto` in `e2e/focus.spec.ts`), and check that
  the browser counts it as keyboard focus before going on. A person using
  the keyboard always arrives with Tab, so nothing changes for them.
- After the change, broken on purpose again in Chrome: no focus given back,
  focus given back after a click too, no Tab trap. Each failed a test.
- Not run yet: the changed tests in Firefox and WebKit, a screen reader.

### The colours (2026-11-29)

- Four new colours in each theme, in `global.css`, for buttons that carry
  text or an icon: `--ember-button`, `--ember-button-hover`, `--blue-button`
  and `--blue-button-hover`. The desktop's palette variables are left as
  they are, and `themeStyles.test.tsx` still checks them against
  `src/core/theme.ts`. Light: orange `#D98A3D` (unchanged), hover
  `#DF9C5A`; blue `#2F78BD` (the palette's own blue hover), hover
  `#2A6CAA`. Dark: orange `#945B28`, hover `#855224`; blue `#7C93A3`
  (unchanged), hover `#90A3B1`.
- Used on the nine kinds of button with text or an icon on colour: the
  small square ones (add, sort, skip), `<<` and `>>`, `-` and `+`, the
  centre button, Create and Apply, the pressed toggles, a chosen profile,
  Start reading and Normalize. The slider thumbs, the switch and the open
  transcript's border keep the palette's own orange: nothing is written on them.
- The small text buttons (Descriptions, and the rename and delete icons in
  Bookmarks and Spaces) are in ink, not mocha: mocha was 1.9 to 1 on the
  window in Light and 1.4 in Dark, and 2.1 and 1.6 on the page.
- The text box's focus ring is ink like every other, not the line colour
  (1.6 to 1 against the box).
- The switch's knob no longer slides when the browser asks for less
  motion.
- `--on-blue` in Light is written `#ffffff` instead of `#fff`, the same
  white. The new ratio test reads six-digit colours only, and on its first
  run it failed on the short one instead of passing without a number.
- `themeStyles.test.tsx` works out each ratio from `global.css` with the
  guidelines' formula, in both themes, hover included, which an automated
  check of the page never sees: text on the orange and blue buttons, ink on
  the window and the page (4.5 to 1), and the text box's ring (3 to 1).
  Broken on purpose with each old colour (Dark orange, Light orange hover,
  Light blue, Dark blue hover): it failed each time.
- axe over every screen and window in Light and Dark: nothing found.
  Screenshots of the app in both themes were shown to the owner.
- Run here: `npm run check` (2,012 tests) and all 97 browser tests in
  Google Chrome. Not run: Firefox, WebKit, the owner's eye on a real
  screen.

### The note for screen readers (2026-11-29)

- While reading, the reading area starts with a paragraph that only a
  screen reader meets: "Words are shown here one at a time and are not read
  out. Press Stop reading to see the whole text in the text box." It names
  the real button, Stop reading. With the text box back, it is gone.
- Hidden the usual way for text meant for screen readers only: one pixel,
  clipped away, out of the flow (`.screenReaderOnly` in `App.module.css`).
  `display: none` or `visibility: hidden` would hide it from screen readers
  as well.
- Tests: two component tests (the note while reading, gone after Stop
  reading), and `e2e/accessibility.spec.ts`: the note is found by its role,
  so a screen reader is given it; it takes one pixel at most; and neither it
  nor the flashing word is inside a live region or a role that announces
  changes. Broken on purpose 4 ways (the note hidden with `display: none`,
  shown on screen, left out, and the reading area made a live region):
  each failed.
- axe over every screen and window in both themes: still nothing found.
- Run here: `npm run check` (2,014 tests) and all 98 browser tests in Google
  Chrome. Not run: Firefox, WebKit, a real screen reader.

### The axe check in the browser tests (2026-11-29)

- `@axe-core/playwright` 4.14.1, the newest on 2026-11-29, brings
  `axe-core` 4.14.1 and nothing else. Installed exact, as a development
  package. `npm audit` stays at 10 moderate findings.
- `e2e/accessibility.spec.ts`, one test each for Light and Dark: axe with
  all its rules (the WCAG 2.0 to 2.2 ones at A and AA, and its own best
  practices) over the empty page, Add Transcript, the title window, a
  transcript open, bold word starts, reading paused, Bookmarks, the four
  Settings tabs, Chunking, Speaker cues, the Spaces list and a new Space. A
  finding fails the test and names the screen, the rule and the element.
- Broken on purpose: the old Dark orange (color-contrast on six screens),
  the window title back to plain text (heading-order on the Data tab and
  the Spaces list), the Stop reading button without its name (button-name).
  Each failed. A first try at two of these breaks was wrong and is worth
  knowing: changing only the title's opening tag broke the build, and the
  test then ran against the build before it; and taking the name off the
  Close button changed nothing, since its `✕` still counts as a name to
  axe. That is the kind of thing only a person can judge.
- The README has an Accessibility section: what the site does, how it is
  checked, and what an automated check cannot find and has not been checked
  by a person yet (a real screen reader, whether names make sense, zooming
  in a long way, the flashing itself).
- The owner's first run of all three browsers: both axe tests crashed the
  page in Firefox ("Page crashed"), at the same step in Light and Dark,
  right after axe had checked the title window. Everything else passed,
  the axe tests in Chromium and WebKit too. Found with four probes run by
  the owner in Firefox, none guessed:
  1. The traces showed axe finishing each report in a blank tab it opens
     and closes. Running the check inside the page instead
     (`setLegacyMode()`) still crashed, so that was not it, and the change
     was taken out again.
  2. One case at a time in fresh tabs: no axe was fine; three checks on the
     plain page were fine; colour contrast alone on the title window was
     fine; every other rule on the title window crashed, during axe's own
     run, before any typing.
  3. Each of the 96 rules alone on the title window: two crashed,
     `aria-dialog-name` and `hidden-content`. `hidden-content` is
     experimental and not in a default run (90 rules, checked), so the one
     that mattered was `aria-dialog-name`.
  4. One change to the title window at a time, then only that rule: renaming
     the field from `name`, removing it, taking the form away, moving the
     focus, dropping `aria-modal` or the window's `tabIndex` all still
     crashed. Naming the window with `aria-label` instead of `aria-labelledby`
     did not. So the crash comes while axe follows `aria-labelledby` to the
     title, on that window only. React's ids there are ordinary (`_r_2_`).
     Which browser call it is would take a debug build of Firefox.
- Decision: the app is not changed to work round a crash in the test tools.
  It works in Firefox (every other Firefox test passes, and probe 2 without
  axe did too), and Firefox's own tests still find every window by its name.
  `aria-dialog-name` is left out in Firefox only, with the reason in the
  test. Checked that Chromium still runs it: with `aria-labelledby` taken
  off the window, Chrome reported `aria-dialog-name` on every window. The
  README says that one rule is left out in Firefox.
- Then the owner's run of `e2e/accessibility.spec.ts` in Firefox: all 3
  passed, the screens after the title window included, which Firefox had
  not reached before.
- On 2026-11-30, in the owner's full run with four workers, both axe tests
  ran out of their 60 seconds in Firefox, part way through. Not a crash
  this time: the traces show every step finishing, and each look taking 5
  to 10 seconds in Firefox, most of it axe opening a blank page to put its
  results together. Chrome takes about 40 seconds for the whole test and
  WebKit about 30. The test was given five minutes, in its own commit.
- Run here: `npm run check` (2,014 tests) and all 100 browser tests in
  Google Chrome. Not run: a real screen reader.

## Step 5: the seizure and flashing note

### What was found first (2026-11-30)

- The desktop has nothing to copy. `docs/faq.md` and `docs/technique.md`,
  read in full at `eccfc89` and at `33269d5`, never mention seizures,
  epilepsy or photosensitivity; the code neither. `technique.md` says only
  that comprehension slips and visual fatigue climb as the speed goes up.
- The yardstick: WCAG 2.2, success criterion 2.3.1 (Three Flashes or Below
  Threshold), from W3C's Understanding page. A flash is a pair of opposing
  changes in relative luminance of 0.10 or more where the darker state is
  below 0.80. Content passes if it has no more than three flashes in any one
  second, or if the flashing covers no more than 25% of any 10 degree field,
  taken as 341 by 256 CSS pixels. It is judged at the largest size a user can
  view, and the page says that people who sit closer or zoom in may be
  affected by areas that pass.
- The research, from the Epilepsy Society and Epilepsy Action: about 1 in
  100 people has epilepsy, and about 3% of them photosensitive epilepsy.
  Flashing at 3 to 30 a second is the range most likely to set off a
  seizure, though some react outside it. Flashing can make anyone feel
  disorientated or unwell. Covering one eye completely with a hand can lessen
  the effect. The reader shows 100 to 1,000 words a minute, about 2 to 17 a
  second, so it is in that range from about 180 words a minute up.

### Measured in the built site, in Google Chrome (2026-11-30)

- The words. They change far more than three times a second, so only the
  area counts. Screenshots of the reading area while reading, at the largest
  word size (96), 1440 by 900 window, about 30 word changes each; for each
  change, every pixel whose luminance changed by 0.10 or more with the darker
  state below 0.80 was counted, and the largest share of any 341 by 256
  window taken. That counts more than the guideline does, never less. The
  worst share: a single word 14.1% (Light) and 13.8% (Dark); groups of five,
  drawn smaller to fit, 8.7%, and 7.7% with Large letter spacing; the
  surrounding words on, 20.4%; OpenDyslexic alone 14.1%, with the
  surrounding words 20.5%, and with the surrounding words and the speaker
  name above the word 22.8% (Light) and 20.4% (Dark). The browser was
  checked to have drawn OpenDyslexic. So under 25% at normal zoom in this
  sample, close at the largest settings, and over it when zoomed in, since
  the area grows with the square of the zoom (22.8% at 110% is about 28%).
- The speaker cue flash: the whole reading area, warmed 18% towards the
  highlight colour for 330 ms at each new speaker. Speaker cues are off by
  default; the flash has its own switch and is left out when the browser
  asks for less motion. With the default Light colours the luminance changes
  by 0.124 with the darker state at 0.744, so it is a flash by the
  guideline; with the default Dark colours by 0.014, so it is not. Colours a
  person picks can make it as large as 0.36. At 1,000 words a minute with
  short turns ("Interviewer: Right, yes." and "Guest: No, not really."), the
  background changed six times in one second: three flashes, the most the
  guideline allows. With very short turns ("A: Yes.") the flash never ended,
  since each new speaker came within its 330 ms. The desktop does the same;
  it was not changed, only told to the owner.

### The owner's choices (2026-11-30)

- The note is shown the first time reading starts in this browser, by
  button or key: "Start reading" goes on and is remembered, "Not now" goes
  back without reading. Also in the README, and later on the help page.
- The speaker cue flash comes at most once a second in the web app.
- The full wording, as shown to the owner.
- Decided by the assistant, unless the owner objects: the note's answer is
  kept under its own key in the browser, not in Settings, which mirror the
  desktop's file, drop keys they do not know and go into exports.

### The speaker cue flash, at most once a second (2026-11-30)

- `FlashGap` in `src/core/speakerCueDisplay.ts`, the web app's own: a flash
  may start only when the last one that started is at least
  `MIN_FLASH_GAP_MS` (1,000 ms) ago. `useSpeakerCues.ts` asks it before each
  flash. A new speaker sooner than that changes the name tag and plays the
  chime as before, without the flash and without lighting the tag.
- Tests: four for `FlashGap`; two component tests with very short and short
  turns at 1,000 words a minute, where flashes still come, the speakers
  change more than twice as often, and no two flashes start less than a
  second apart; and a browser test with the page's clock stepped 20 ms at a
  time, where the background changes at most three times in any second.
  Without the limit, the component tests failed (one flash that never ended,
  and 19 flashes for 19 speaker changes) and the browser test saw six
  changes in one second.
- Run here: `npm run check` and all browser tests in Google Chrome. Not
  run: Firefox, WebKit. The owner then ran all three browsers: all passed.

### The note (2026-11-30)

- `FlashNoteDialog.tsx` shows the owner's wording, title "Before you
  start", with Not now and Start reading. The README has the same words
  under "Flashing and seizures", checked by a script to match the app's
  text word for word.
- `FlashNoteStore` in `src/store/flashNoteStore.ts` keeps the answer under
  `rsvp-web-reader.flash-note-seen` in localStorage. It is read each time
  reading starts, so an answer given in another tab counts. If the browser
  will not save it, it is kept for the visit, so the note shows once a
  visit and not before every start. `main.tsx` makes it, as it does the
  settings.
- Where it asks: `askAboutFlashing` in `App.tsx`, from every way the words
  can start moving. Start reading (button, or Enter on it); Play or Space
  from a pause, as when a transcript comes back after a reload; Restart or
  R from a pause or from the end, since Restart always reads on. After
  Start reading in the note, the same way of starting is taken again with
  the page as it is then. Pausing, skipping, the slider and a bookmark
  never start the words (the slider reads on only if reading was going
  before the drag), so they never ask. A text with no words says so, and
  no note comes first.
- Not now, Escape, the close button and a click beside the window all go
  back without reading, and the note shows again next time.
- The window takes the focus as it opens, not a button, so a key pressed
  out of habit starts nothing. The note describes the window
  (`aria-describedby`, a new `describedBy` on `Dialog`), so a screen reader
  reads it after the title.
- Tests: six for the store; seven component tests (the note and its words,
  Not now, Escape, Start reading and remembering, Play from a pause, Space
  and Restart from a pause, a text with no words); three browser tests (the
  first start, a reload, Space and Escape from a pause); and axe now looks
  at the note too, in Light and Dark. The other tests start with the note
  answered: `answeredNote()` in `App.test.tsx`, and `storageState` in
  `playwright.config.ts`.
- Taken out on purpose: without the three checks in `App.tsx`, five
  component tests failed; the Escape test failed too once it checked that
  the note was there before Escape. Without only the Restart check, the
  Space and Restart test failed.
- Looked at in screenshots, Light at 1280 by 800 and Dark at 390 wide. On
  the narrow screen the note is taller than the window, which scrolls to
  the buttons, as the other windows do. For step 9, on a real phone.
- Run here: `npm run check` (2,033 tests) and all 104 browser tests in
  Google Chrome. Not run: Firefox, WebKit.
- Left for step 7: the same words on the help page. Done there, and a test
  keeps the two the same.

## Step 6: licences in the built site

### What was found first (2026-11-30)

- The built site had one licence file, `third-party-licenses.md`, written
  by Vite (`build.license`). It listed pdf.js, React, react-dom and
  scheduler, the libraries in the page's own code.
- Missing from the built site: the app's MIT licence; the three OFL texts,
  which sat next to the fonts in the repository only; and Workbox, Google's
  MIT-licensed code that the service worker of step 3 is built from. Vite
  does not list it, since vite-plugin-pwa builds the worker next to the
  site, outside the page's code. Its file in the built site
  (`workbox-*.js`) has no notice of its own.
- Whether every browser shows a `.md` file from GitHub Pages, or downloads
  it, was not known. The live site could not be fetched from here to check.
- The desktop's `THIRD_PARTY_NOTICES.md` and `licenses/` at `33269d5`, read
  with the owner's leave, in the scratch clone, nothing changed. They list
  Python and its packages, CustomTkinter's Roboto, and the same three fonts
  under the OFL. Nothing the web app took from the desktop needs more: the
  icon is drawn by the desktop's own script, and the chimes are
  synthesised by code (`core/chime.py`, ported as `src/core/chime.ts`),
  with no recorded sounds.

### The owner's choices (2026-11-30)

- A Licences window, opened from the Data tab in Settings, and not links to
  plain files.
- Read the desktop's notices first (above).

### What was built

- `LicencesDialog.tsx`: an introduction, then three parts, each licence
  closed until opened: the app (MIT), the fonts (Fredoka, Quicksand,
  OpenDyslexic, each OFL 1.1), and code by others (pdf.js, React,
  react-dom, scheduler, then Workbox). Opened from **Licences** on the Data
  tab, next to the version and the link to the source, over Settings:
  Escape closes it and Settings stays.
- The texts load when the window opens, and are not in the page's own code.
  The app's and the fonts' come from `licenceTexts.ts`, a module loaded
  then (15.8 kB, 2.7 kB gzipped). The libraries' come from
  `third-party-licenses.json`.
- Vite now writes that file as JSON, `third-party-licenses.json` instead of
  `.md`. JSON is the other form Vite offers, and gives the window each
  library's name, version, licence and text without reading Markdown. It
  is still an ordinary file next to the site, as pdf.js's Apache licence
  asks.
- Workbox's version and text are read from `workbox-core` when the site is
  built (`vite.config.ts`, `define`). Importing them in the page's code
  would make Vite list `workbox-core` itself, and it would show twice
  (tried). `workbox-core` comes with `vite-plugin-pwa` through
  `workbox-build`, which pins every Workbox package to one exact version,
  7.4.1 today, and all of them carry the same licence text.
- The service worker keeps a copy of the JSON file too (`json` in
  `globPatterns`, in place of `md`), so the window works offline.
- Not listed, as too small to count as a copy of anyone's work: the
  one-line `registerSW.js` that `vite-plugin-pwa` writes, and the few lines
  of Vite's own loading code in the page.

### How it was checked

- Component tests: reading the build's list (names, versions, missing
  parts, anything that is not a list); the window showing every licence in
  order, each text equal to its file (the app's `LICENSE`, the three OFL
  files, Workbox's from `node_modules`), each closed at first; the
  libraries not loading (it says so, and the rest still shows); and, in
  `App.test.tsx`, Licences on the Data tab opening over Settings.
- Browser tests: the build's file lists exactly pdf.js, React, react-dom
  and scheduler, each with a full text; the window asks for the file under
  the base path, shows every title in order, and opens pdf.js's and the
  app's texts; with the network cut, the window shows the fonts and the
  libraries from the copy; and axe looks at the window with a licence
  open, in Light and Dark.
- Taken out on purpose: without `json` in `globPatterns`, the offline test
  failed; without Workbox in the window, two component tests and the
  browser test failed.
- Looked at in screenshots, Light and Dark, closed and with a licence open.
- Run here: `npm run check` and all browser tests in Google Chrome. Not
  run: Firefox, WebKit.
- The owner's run of all three browsers: everything passed but one check
  in Firefox, which expected the licences file to come back with a 200 and
  got a 304. Not a fault: the trace shows Vite's preview server sending
  `Cache-Control: no-cache` with an ETag, and the service worker had
  already fetched the file on that first visit, so Firefox asked whether
  it had changed. The page still gets the file, and the Firefox offline
  test, which opens the same window, passed. The test now checks that the
  file is asked for under the base path, not the status. Taken out on
  purpose, with a wrong address, it failed.

## Step 7: the help page

### The owner's choices (2026-11-30)

- Its own page, `help.html` next to the app, in the site's fonts and
  colours, with a contents list. It opens in its own tab, can be searched,
  linked to and printed, and works offline.
- The full guide: everything in the desktop's `docs/usage.md` and
  `docs/faq.md` (at `eccfc89`) that applies to the web, merged by topic,
  with a privacy part and the note about flashing. In two or three commits.
- A Help button in the header, next to Settings, opening the page in a new
  tab.

### What was read first (2026-11-30)

- At `eccfc89`: `docs/usage.md` (about 7,900 words), `docs/faq.md` (about
  4,500) and the short Usage in the README. At `33269d5`: `docs/privacy.md`.
  The desktop has no help inside the app. Much of it is about Python,
  Tkinter, fonts that change at the next start, the detached window, focus
  mode, the storage folder and Windows-only sound, which the web does not
  have.
- The desktop's FAQ does not claim that OpenDyslexic, letter spacing or
  bold word starts help anyone, and gives the studies instead. The help
  page keeps that.

### Up and Down change the speed (2026-11-30)

- Found while checking the help page's facts: the README has said since
  `v1.0.0` (commit `aebce68`) that Up and Down change the speed by 10 WPM,
  as on the desktop, but the web app never had those keys.
  `src/core/wpmStep.ts` was ported and tested in phase 3 and nothing used
  it. The owner chose to add the keys.
- `core/shortcuts.ts` has `speedUp` and `speedDown` for ArrowUp and
  ArrowDown, under the same rule as the other arrows: left to a focused
  slider, radio button or dropdown, and repeating while held. `App.tsx`
  steps the open transcript's speed with `stepWpm`, the way the slider
  does, and saves it. At either end of the range nothing changes.
- One difference from the desktop, as with every reading key here: they
  work while reading, not while the text box is shown. On the desktop they
  also work there when the box does not have the keyboard.
- Tests: the rule in `shortcuts.test.ts`; in `App.test.tsx` Up and Down
  with the slider and the saved speed following, both ends of the range,
  and the speed slider keeping its own arrows; in the browser, real key
  presses, and Up on the focused position slider moving the position and
  not the speed. Without the keys in `App.tsx` the component test failed,
  and with Up and Down taken out of the arrows' rule the browser test and
  two unit tests failed.
- Run here: `npm run check` and all browser tests in Google Chrome. Not
  run: Firefox, WebKit.

### The page, and its first sections (2026-11-30)

- `help.html` at the root, a second page of the build
  (`build.rolldownOptions.input` in `vite.config.ts`, Vite 8's name for the
  old `rollupOptions`). Plain HTML with no React. Its script, `src/help.ts`
  (0.7 kB), brings in the app's `global.css` and its own `help.css`, and
  sets the theme and the font from the saved settings. It only reads them,
  the two it needs, the way the script in the head does, so the page does
  not bring in the app's settings rules (45 kB when it did, tried) and
  never writes a damaged copy aside, which is the app's job. It follows a
  change of the system's light or dark choice, and a change made in the
  app in another tab (the browser's `storage` event).
- The theme script in the head is the same text as in `index.html`, so the
  page is not drawn light before it turns dark, and so the
  Content-Security-Policy of step 8 can allow both with one hash. A test
  checks that the two stay the same.
- The service worker keeps a copy of the page, its script and its styles
  (all `.html`, `.js` and `.css` already), so it works offline.
- **Help** in the header, next to Settings, a link that opens the page in a
  new tab, with "(opens in a new tab)" for screen readers. In jsdom the
  name came out as "Help(opens in a new tab)" with the space inside the
  hidden text, so the space sits outside it.
- Sections in this commit: Getting started, Flashing and seizures (the
  note word for word), Keyboard shortcuts, Your data, Offline and
  installing, Privacy and Licences. Every fact was checked against the web
  app's code, not the desktop's docs: the button names, the defaults (10
  words a skip, 300 WPM), what Replace and Add do with settings and Spaces,
  the export's file name, and what is kept where. The privacy part follows
  the desktop's `docs/privacy.md` where the web is the same. The line on
  GitHub Pages keeping visitors' IP addresses follows the GitHub Privacy
  Statement, which says GitHub may collect them from visitors to a Pages
  site for security.
- Tests: the Help link (component and browser, a new tab under the base
  path); the two theme scripts the same; the contents listing every
  section in order and every link on the page landing somewhere; the note
  on the page word for word the app's; the theme and font following the
  settings, also from another tab; the page offline; and axe on the page in
  Light and Dark. Taken out on purpose: a changed word in the note, a
  section left out of the contents, and the `storage` listener each made
  their test fail.
- Looked at in screenshots: Light and Dark, at 1280 wide and 390 wide.
- Run here: `npm run check` and all browser tests in Google Chrome. Not
  run: Firefox, WebKit.
- Next: the sections between the note and the shortcuts, from the
  desktop's Usage and FAQ: how the reading works, Spaces, transcripts and
  importing, Normalize, bold word starts, the reader, chunking, wide
  flashes, letter spacing and the font, speaker cues, Settings and
  profiles.

### How the reading works, Spaces, transcripts, bold word starts (2026-11-30)

- Four sections after the note: How the reading works, Spaces,
  Transcripts (adding, importing, opening and editing, Normalize, finding
  and deleting, picking up where you left off), and Bold word starts and
  copying with bold, with the desktop FAQ's answers to "Does it help?" and
  "Is this the same as Bionic Reading?".
- Checked against the web app's code, and written as the web does it where
  it differs from the desktop's Usage:
  - The title is the only question when a transcript is added; it goes
    into the Space you are in. The desktop also asks for the Space.
  - Renaming a Space: Enter keeps the new name, clicking elsewhere keeps
    the old one. On the desktop clicking away keeps the new one.
  - An empty Space is deleted with nothing to confirm. The desktop asks.
  - Bold word starts: the text box is read only while the look is on, and
    there is no limit on long lines (the desktop's limit is about its text
    box and was not ported). A copy goes with bold from the keyboard,
    there is no right-click menu.
  - Start reading goes on from the word where reading stopped, or from the
    first word after the text was changed or read to the end.
- Left out, because the web app does not have them: reading a selection,
  the detached window, renaming a transcript, moving one to another Space,
  the sort button and the reading stats. A section saying what the web
  version does not have comes with the last help commit.
- The pacing numbers (2.5 and 1.5, 1.2, 1.45 and 1.7, half speed over 20
  words) and the bold table were checked against `core/timing.ts` and
  `core/boldStarts.ts`, which are tested against the desktop's fixtures.
  The three studies under "Does it help?" are the desktop FAQ's, at
  `eccfc89`, and were not looked up again here.
- Looked at in screenshots, at 1280 wide.
- Run here: `npm run check` and all browser tests in Google Chrome. Not
  run: Firefox, WebKit.

### The reader, the rest, questions, and what is not here (2026-11-30)

- The last sections: The reader (the controls, skipping, the position
  slider, bookmarks, the surrounding words, a transcript's speed, size and
  colours), Groups of words, Wide flashes, Letter spacing and the
  OpenDyslexic font (with the desktop FAQ's "Do they help?"), Speaker cues,
  Settings and reading profiles, Questions, and What the web version does
  not have. The contents now list all 19 sections, in the order of the
  page. About 7,100 words in all.
- Checked against the web app's code, and written as the web does it where
  it differs from the desktop:
  - Settings has four tabs: no Layout, Stats or About. Apply saves and
    closes the window. The version is on the Data tab.
  - The theme and the OpenDyslexic font change on Apply, not at the next
    start, and the help page follows them.
  - The Speaker cues window closes on Apply; the desktop's stays open.
    Chimes play in any browser with Web Audio, after a first click or key
    press, as browsers ask.
  - The surrounding words are one before and two after, at half the size
    (`readerEngine.ts`, `guideMarks.ts`).
  - In the Light theme, changing the default colours on the Defaults tab
    also changed the transcripts whose colours still follow the defaults
    (`resyncDefaultReadingColors` ran when they changed). Changed on
    2026-11-30, see "Defaults colours wait for the next visit" below.
- From the desktop's FAQ, kept where they apply: the theme and colours,
  one transcript or all new ones, the guide marks, the profile questions,
  the speaker cue questions, and the version. Left out: installing, Python,
  the detached window, macOS notes, the data folder and editing the JSON
  file by hand.
- The studies under "Do they help?" are the desktop FAQ's, at `eccfc89`,
  and were not looked up again here.
- What the web version does not have: the detached window, focus mode,
  reading a selection, renaming a transcript, moving one to another
  Space, sorting, the stats, the Layout tab, the data folder and the
  right-click Copy with bold. Renaming and moving a transcript could be
  added later; the owner decides.
- Looked at in screenshots: Light, and Dark with OpenDyslexic, at 1280
  wide.
- Run here: `npm run check` and all browser tests in Google Chrome. Not
  run: Firefox, WebKit.

### Defaults colours wait for the next visit (2026-11-30)

- The owner said the Defaults colours should work as on the desktop. Read
  at `33269d5`: `gui/app.py` runs `_resync_theme_default_colors()` once, at
  startup, and the settings window says the reading colours "change the
  next time you launch the app". So the desktop does give a changed
  Defaults colour to transcripts that follow it, but only at the next
  launch. New transcripts get it at once.
- The web did it at once, when the Defaults changed. That was the phase 4
  decision "owner can reverse it". It is reversed for the Defaults. The
  theme itself still changes at once, so the resync still runs when the
  theme changes, as well as when the saved library is first there.
- `App.tsx`: the resync effect depends on `isDark` and no longer on the
  three colours. It reads them from a ref when it runs.
- New App test `new Defaults colours wait for the next visit, and a new
transcript has them at once`. With the old code it fails with
  `expected '#112233' to be '#3B2E27'`.
- The help page says so in the reader section and under Questions.

## Step 8: housekeeping

Done, in small commits. Each part is below.

### The Node versions (2026-12-01, `fc52af6`)

- A new PC with Node 24.13 failed 7 tests: Windows-1252 text came out with
  control characters where the quotes and dashes should be. The decoder is
  Node's own `TextDecoder`. Run on real builds, `0x93` gives the wrong
  answer on 22.13.0 and 24.13.0 and `201c` on 22.22.2 and 24.15.0.
- `package.json` said `>=22.13.0`, which Node 24.13 passes, while jsdom
  asks for `^22.22.2 || ^24.15.0 || >=26.0.0`. That range is now the
  project's, in `package.json` and in the lock file, and a new `.npmrc`
  sets `engine-strict` so `npm ci` stops on an older Node. Checked with
  npm 10.9 in a copy: it stops with `EBADENGINE` when the root asks for
  Node 99, and installs on a good Node. Not checked with npm 11.

### npm audit (2026-12-01, `512a233`)

- Today's list is 11 findings: 10 moderate and 1 critical. The critical
  one, `cross-spawn` 7.0.6, is new since the last count.
- All 11 are development tools. The packages in the built site are
  `pdfjs-dist`, `react`, `react-dom` and `scheduler`, and
  `npm audit --omit=dev` finds 0.
- Fixed: `cross-spawn` to 7.1.2 and `typescript-eslint` to 8.74.0, pinned
  like the rest. `npm run check` passes with both.
- Left, 4 moderate: `glob`, `minimatch`, `workbox-build` and
  `vite-plugin-pwa`, one chain. `workbox-build` 7.4.1 is the newest and
  asks for `glob` 11. npm's suggested fix is `vite-plugin-pwa` 1.1.0, an
  older version, so it was not taken. Nothing was forced with `overrides`.
  Look again when `workbox-build` has a new version.

### Dependabot (2026-12-01)

- The file already ran monthly, grouped, with nothing merged by itself.
  Now minor and patch updates are grouped, and each major version gets a
  pull request of its own, for both npm and the actions.
- The held back TypeScript 7 is still right: TypeScript is at 7.0.2 and
  `typescript-eslint` 8.74.0 takes TypeScript `>=4.8.4 <6.1.0`.
- The file was not checked against GitHub's schema, which could not be
  reached from here. The keys are the ones in GitHub's options reference.
- Dependabot's open pull requests could not be seen from here, so the
  owner looked (screenshots, 2026-12-01). One is open, #1, from two weeks
  ago: "Bump @types/node from 24.19.2 to 26.6.6 in the npm-packages
  group". None are closed. It was not merged: CI and the release run on
  Node 24 (`.nvmrc`), and types for Node 26 would let the config files and
  tests use things Node 24 does not have, with nothing to catch it. The
  plan is to close it, and `dependabot.yml` now ignores new major
  versions of `@types/node`, which move by hand with `.nvmrc`. Minor and
  patch updates of it still come.
- The repository's Security overview shows: security advisories and secret
  scanning alerts enabled; Dependabot alerts disabled; private
  vulnerability reporting disabled; no security policy; code scanning not
  set up. Dependabot security updates need Dependabot alerts, so turning
  alerts on is recommended. The rest is the owner's choice. This is a
  setting of the repository on GitHub, not of any file here, and nothing
  was changed from here.

### The note about flashing: Do not show again (2026-12-01)

- The owner asked for a Do not show again button in the middle of the note,
  and a way in Settings to turn the note back on.
- Asked first what Start reading should do now. The owner chose: it keeps
  the note away for this visit only. Only Do not show again turns it off
  for good. This changes the phase 7 choice that the note shows the first
  time only.
- The buttons are Not now, Do not show again, Start reading. Do not show
  again turns the note off and goes back without reading, like Not now, so
  flashing words never start from a button that was not Start reading.
  This was not asked, it is the safer reading, and it is one line to change
  (`onTurnOff` in `App.tsx`).
- The switch is "Show the note about flashing before reading starts" on the
  Appearance tab. It waits for Apply, like the rest of Settings. It is not
  part of the settings, a profile or an export: it stays in
  `FlashNoteStore`.
- `FlashNoteStore`: the localStorage key now means "turned off". It keeps
  its old name, `rsvp-web-reader.flash-note-seen`, so a browser that
  answered the note before keeps it off, as that person had been told.
  Start reading is remembered in memory only. `isOff()`, `turnOff()` and
  `turnOn()` are new.
- Tests: the store's own tests, five App tests, and the note's browser
  tests, which now check that Start reading leaves nothing in
  localStorage, that Do not show again does, and that Settings takes it
  back.
- The help page and the README say so.

### The Content-Security-Policy (2026-12-01)

- A `<meta>` tag in each built page, added by a small plugin in
  `vite.config.ts`. GitHub Pages cannot send headers. `npm run dev` has
  none, because hot reload needs inline script and a socket.
- It starts closed (`default-src 'none'`) and opens only `'self'` for
  scripts, styles, images, fonts, requests, workers and the manifest, plus
  `base-uri 'self'` and no form target. No `unsafe-inline`, no
  `unsafe-eval`, no other site, no `data:` or `blob:`.
- The one inline script in each page is the theme script. Its hash is
  worked out at build time from the text in the built page, so the two
  pages get the same one and an edit to the script cannot leave an old hash
  behind.
- Looked at first, in `src`: the only fetch is the licences file, pdf.js's
  worker is a file of the site (`?url`), exports use a Blob link for a
  download, the chimes are Web Audio with no address, and there is no
  `eval`, `new Function`, `innerHTML` or style attribute. Styles set from
  code go through the style object, which a style policy does not count as
  inline style.
- `e2e/csp.spec.ts`: the built pages carry the policy and name every
  inline script; a tour (read, a PDF and a Word file, every Settings tab,
  an export, the licences, the help page) collects the browser's
  violation reports and expects none; and an inline script, a script from
  another site, `new Function` and a request to another site are each
  blocked and reported.
- Broken on purpose, to see the tests notice: no hash, `unsafe-inline`
  and `unsafe-eval` added, and each of `font-src`, `style-src`,
  `connect-src` and `img-src` removed. All were caught. Two were not:
  removing `worker-src` changes nothing, because a worker falls back to
  `script-src 'self'` (kept written out), and removing `manifest-src`,
  because Chromium did not fetch the manifest during the test. That line
  is what installing needs, and is not proved by a test.
- The full Chrome run showed the chime tests failing: they add their lab
  script to the page as inline code, which the policy refuses. They now
  run with `bypassCSP`, since they test sound and not the policy.
- Not run here: Firefox and WebKit, so whether `bypassCSP` works for the
  chime tests there, and that nothing is blocked there, is for the
  owner's three-browser run. The installed app was not tried either.
- A `<meta>` policy cannot hold `frame-ancestors`, so another site could
  still put this one in a frame. It cannot report violations either.

### Saving when the page is left (2026-12-01)

- The hole was written down in phase 4: a change, then a reload or a
  closed tab within a few milliseconds, can be lost, because a write to
  IndexedDB is not finished when the call returns.
- Measured first, in Chrome, with a test that changes the text box twice
  and reloads in the same turn of the page, 40 rounds: the last change
  survived in 13, only the first change in 9, and neither in 18. A
  trace of the database's own events showed the page's writes still
  unfinished when it went, and the result was that they were gone. So the
  cause is not the queue, but the write not being done in time. That the
  browser drops them is read from this, not from its source.
- The hardening suggested in phase 4, handing the newest write over at
  once instead of behind the one under way, was tried. The same 40
  rounds gave 15, 12 and 13. No help, so it was taken out again.
- The owner chose a kept copy. `flushBeforeLeaving()` in the store does
  what `flush()` does, and if a write is still under way after that it
  also calls `Persistence.keepNow()`. `IndexedDbLibrary` puts the library
  in `localStorage` under `rsvp-web-reader.library-on-leave`, in the
  same record shape as the database's, which is written before the call
  returns. `visibilitychange` (hidden) and `pagehide` use it. Other
  flushes (a pause, a stop) do not.
- On the next visit `read()` takes the kept copy if it is newer than the
  saved record's `savedAt` or if nothing is saved, writes it into the
  database, and deletes it. An older one is deleted without being used.
  A saved record that cannot be read is put aside as before and the kept
  copy is not used over it. If the page stays (hidden, then shown), the
  copy is deleted when the writes are done, and not after a failed write.
- Where it stops: a full or refusing `localStorage` keeps no copy and
  nothing is said, which is as it was. Two tabs: the later `savedAt` wins,
  as the later write already did. A page killed with no `pagehide` at all
  (a phone's browser closed from the app list, a crash) is not covered by
  anything.
- Tests: five store tests (nothing kept when nothing is waiting, kept at
  once, the newest one kept, a failed write keeps it, a store with no
  such method), two App tests for `pagehide` and `visibilitychange`, and
  four browser tests: the same-moment reload (8 rounds, and 15 runs of
  it passed), a newer copy used, an older one ignored, and nothing left
  after ordinary use. Broken on purpose, each browser test failed:
  nothing kept, an older copy used, the copy never deleted, the copy
  never read.
- The help page, the README and `src/store/README.md` say so.
- Not run here: Firefox and WebKit. `localStorage` is written before the
  call returns in all of them, but how soon each drops an unfinished
  database write was only seen in Chrome.

## Step 9: browser checks, and phones

### The three browsers

The owner's run on 2026-12-01: every test passed in Chromium, Firefox and
WebKit, except the same-moment reload test in WebKit, which was a race in
the test and not in the app. It was fixed (`205c322`) and the owner's
WebKit run of `e2e/saving.spec.ts` then passed, 9 of 9.

The owner's full run on 2026-12-07, 395 tests with the phones: 391
passed, 3 skipped by design, and that same test failed in Firefox. The fix
in `205c322` waited with `page.waitForFunction` and a string, which Firefox
turns into code with `eval`, and the site's Content-Security-Policy refused
it ("call to eval() blocked by CSP"). Chromium and WebKit do not apply the
policy there. The wait is now a function. Checked here in Chrome only (5
runs, and it still fails with the kept copy switched off); Firefox is the
owner's run.

### Phones, by test (2026-12-07)

- The owner asked for the phone checks to be automatic. Three ways were
  looked at: Playwright's copies of phones, a real Android Chrome through
  Playwright's experimental `_android` and an emulator on the owner's
  machine, and real iPhones on BrowserStack, which has had Playwright on
  real iOS Safari since June 2025 and a free plan for open-source
  projects. The owner chose the first for now.
- `playwright.config.ts` has two more projects, `phone-chromium` (Pixel 7)
  and `phone-webkit` (iPhone SE, 3rd gen, 375 px wide, the narrowest
  common iPhone). They run `e2e/phone.spec.ts` and nothing else, and the
  desktop projects skip it. Firefox has no phone mode in Playwright.
- What it checks, by touch: no screen or window is wider than the phone
  and nothing slides sideways; while reading, the word, the guide marks
  and their lines, the surrounding words, the speaker tag and the
  scrollbar are all inside the reading area and none covers another (the
  largest word size, a word too wide for the phone, and the tag in the
  corner); each button of the note about flashing can be tapped; reading
  starts, moves on and pauses by touch; and axe at phone size, which
  includes the size of things to tap.
- Looked at first, in screenshots at 412 and 375 px. Three things were
  wrong, and each is fixed:
  - Settings: the four tabs needed 391 px and the window had 343 (380 on
    the Pixel). Tapping a tab slid the whole window sideways and cut the
    text off at the left. The tabs now go onto a second row when they do
    not fit.
  - Reading on a small phone: the page grows to fit and scrolls on a
    narrow screen, so the reading area was only as tall as the word's
    line (38 px on the iPhone SE). The marks and the scrollbar were drawn
    over the word. The display now keeps the room it needs above and below
    its line as margins on a narrow screen (`--room`, worked out in
    `WordDisplay.tsx` from the same numbers the marks, the tag and the
    surrounding words use). The area is 204 px at the default size.
  - The surrounding words started 0.3 times the word size too high,
    because `--half` was `0.6em` and `em` inside the line is its own,
    half-size font. At 32 px they began 1.6 px into the lower marks
    instead of 8 px under them, at 96 px 20.8 px into them. On the
    desktop layout too. `--half` is now in px, and the gap is 8.0 px at
    both sizes. `e2e/marks.spec.ts` checks the 8 px now; its older test
    only looked for the line under the word.
- A rule letting the reading area grow on a narrow screen was tried and
  taken out again: with it removed the area was the same 204 px, since
  the page's grid row already grows to fit.
- Broken on purpose: tabs that do not wrap, no `--room` margins, and
  `--half` back in `em`. Each failed a test.
- Run here: `npm run check` and the Chrome run of every desktop test, and
  `e2e/phone.spec.ts` on the Pixel 7 in Chrome and on the iPhone SE's
  screen in Chrome. Not run: `phone-webkit` in WebKit, and Firefox and
  WebKit for the desktop tests changed here, which is the owner's run.
- What only a real phone can show, still by hand: the icon on the home
  screen, hearing the chime and the iPhone's silent switch, pasting bold
  into another app, installing, an installed app with the network cut,
  the iPhone's separate data for an installed app, and what the browser
  does to reading when the tab goes to the background or the phone is
  locked.

### On the owner's phone (2026-12-08)

The owner checked the live site on an Android phone, by hand. The owner
has no iPhone.

- In the background: reading that was paused before the screen was
  locked was still paused on the same word after. Reading that was going
  when the screen was locked went on from the word where it had stopped.
  It did not jump ahead.
- Sound: the Listen button in the Speaker cues window plays the chime.
- Bold word starts copied from the text box paste into a notes app as
  bold.
- After the app is put away and opened again, reading goes on from the
  same word. After the browser is closed and opened again, the transcript
  is there, paused on the same word.
- Installed to the home screen: it opens with the transcript, paused on
  the same word.
- Installed, with the network cut: it opens and reads, and behaves as the
  site does when closed and opened again.
- Not checked: an iPhone, so its silent switch, its separate data for an
  installed app, and the icon on an iPhone home screen. Also still open:
  the install and the offline reload in Chrome on a computer (step 3).

## Step 10: the release (2026-12-08)

- The owner took steps 2 to 9 as done and asked for the release, with the
  last notes of step 9 in the same commit.
- In the release commit: the README's features (offline and installing,
  phones, the note about flashing, the help page, accessibility, the
  licences), its Installation, which said "desktop browser", and its
  roadmap, all crossed off; the same "desktop browser" in the release notes
  template in `RELEASING.md`; "Version 1.6.0" and four new decisions in
  `STATUS.md`; and the version bump to 1.6.0, last.
- The version in `package.json` and `package-lock.json` was changed by
  hand on the lines `npm version` changes, since npm 10 here rewrites other
  parts of the lock (step 8).
- Phase 7 is the last phase of the brief. The owner tagged `v1.6.0` and
  called phase 7 done on 2026-12-08. What comes next is in
  [../PARITY_PLAN.md](../PARITY_PLAN.md).

## Carried over from earlier phases

Each one is listed where it was left, so nothing is lost:

- Offline use and install, the main gap since `v1.0.0` (STATUS.md, "The
  first release"). Done in step 3, see above.
- The OpenDyslexic files cached for offline use, and the OFL licence texts
  in the built site (phase-6-progress.md, the font). The caching is done in
  step 3, the licence texts in step 6.
- A link to `third-party-licenses.md` from Settings (phase 5, question 5).
  Done in step 6, as the Licences window.
- An icon: the browser asks for `/favicon.ico` and gets a 404 (STATUS.md,
  phase 2). Done in step 2, see above.
- Dialogs keep the keyboard focus inside them and give it back when they
  close (STATUS.md, the desktop layout, and phase-4-progress.md). Done in
  step 4, see above.
- A plain text view of the transcript for screen readers, since the
  flashing word is kept out of announcements (phase-2-rest.md). Settled in
  step 4: the text box is the plain text view, and a note says so.
- The note for people with a seizure or photosensitivity condition
  (STATUS.md, "The first release"). Done in step 5.
- A change made in the same instant as a reload can be lost, because the
  browser's database finishes writing a moment later
  (phase-4-progress.md). Done in step 8, see below. The hardening
  suggested there, not queueing behind an older write, did not help, and
  a kept copy was added instead.
- The `npm audit` findings and Dependabot's pull requests (STATUS.md,
  phase 0). Looked at in step 8, see below.
- A Content-Security-Policy, which needed a hash for the small theme script
  (phase-4-progress.md). Done in step 8, see below.
- STATUS.md's Decisions table has a row "Who writes files": from 2026-11-15
  the owner lets the assistant write into the web repository. On 2026-11-29
  the owner said again to write files straight into the folder where they
  belong, and not into a separate outputs folder, so the row is right. The
  project instructions still say the folders are read-only, so the owner
  should decide which of the two to keep, and the other is then corrected.
  Images are the exception: the file transfer adds extra data to them, so
  the owner makes them with `tools/icons/generate.py`.

## Plan

One step at a time, each in small commits, each shown to the owner before
the next.

2. **App icon, manifest and favicon.** The desktop's icon, as a favicon and
   at the sizes an installed app needs. The manifest's scope and start
   address follow Vite's `base`.
3. **Offline.** `vite-plugin-pwa` with the whole built site precached, the
   fonts and pdf.js included, and the quiet updates. A Playwright test
   loads the site, cuts the network, reloads, pastes a text and reads it.
   Install checked in Chromium, and what can be checked of Safari and
   Firefox written down.
4. **Accessibility.** Dialogs that keep and give back the focus, a name on
   every control, visible focus, the plain text view, and an automated
   check in Playwright with a note of what it cannot find.
5. **The seizure and flashing note.** Shown before the first flashing text.
   The wording goes to the owner before it is built.
6. **Licences.** The OFL texts in the built site and a licences link in
   Settings.
7. **The help page.** The desktop's Usage and FAQ adapted.
8. **Housekeeping.** `npm audit`, Dependabot, the save on leaving the page,
   the release guard still holding, and the Content-Security-Policy.
9. **Browser checks.** The three browsers in Playwright, and a real phone by
   the owner: timing with the tab in the background, storage after a
   restart, sound, and copying with bold.
10. **Release.** `v1.6.0`.
