# Phase 7 progress: offline and polish

Where phase 7 stands, so the work can carry on after a break. The plan is
[phase-7.md](phase-7.md). Phase 6 was called done by the owner on
2026-11-29, after `v1.5.0` was tagged on `faa0615`. Phase 7 started the same
day and ends with `v1.6.0`.

| Step                                | State                     |
| ----------------------------------- | ------------------------- |
| 1. Questions for the owner, plan    | Done on 2026-11-29, below |
| 2. App icon, manifest and favicon   | Not started               |
| 3. Offline: the service worker      | Not started               |
| 4. Accessibility                    | Not started               |
| 5. The seizure and flashing note    | Not started               |
| 6. Licences in the built site       | Not started               |
| 7. The help page                    | Not started               |
| 8. Housekeeping                     | Not started               |
| 9. Browser checks, and a real phone | Not started               |
| 10. Release `v1.6.0`                | Not started               |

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
  It is 256 px at most, and an installed web app also wants 512 px.

## Carried over from earlier phases

Each one is listed where it was left, so nothing is lost:

- Offline use and install, the main gap since `v1.0.0` (STATUS.md, "The
  first release").
- The OpenDyslexic files cached for offline use, and the OFL licence texts
  in the built site (phase-6-progress.md, the font).
- A link to `third-party-licenses.md` from Settings (phase 5, question 5).
- An icon: the browser asks for `/favicon.ico` and gets a 404 (STATUS.md,
  phase 2).
- Dialogs keep the keyboard focus inside them and give it back when they
  close (STATUS.md, the desktop layout, and phase-4-progress.md).
- A plain text view of the transcript for screen readers, since the
  flashing word is kept out of announcements (phase-2-rest.md).
- The note for people with a seizure or photosensitivity condition
  (STATUS.md, "The first release").
- A change made in the same instant as a reload can be lost, because the
  browser's database finishes writing a moment later
  (phase-4-progress.md). Suggested hardening: do not queue behind an older
  write when the page is being left.
- The 7 moderate `npm audit` findings, and Dependabot's pull requests
  (STATUS.md, phase 0).
- No Content-Security-Policy yet. If one is added, the small theme script
  in `index.html` needs a hash or has to move (phase-4-progress.md). Not in
  phase-7.md, so it is a question for the owner.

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
   the release guard still holding.
9. **Browser checks.** The three browsers in Playwright, and a real phone by
   the owner: timing with the tab in the background, storage after a
   restart, sound, and copying with bold.
10. **Release.** `v1.6.0`.

## Open questions for the owner

1. The icon: is there a larger copy of the desktop's icon, 512 px or a
   vector file? If not, it can be drawn again as an SVG, which stays sharp
   at every size. It is simple shapes, so it can match closely, and the
   owner would see it next to the original first.
2. A Content-Security-Policy: add one as part of this phase, or leave it.
   The site asks for nothing from elsewhere, and a test checks that already.
