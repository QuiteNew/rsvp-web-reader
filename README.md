# Rapid Serial Visualization Presentation Web Reader

![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19.3.1-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-8.3.8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-5.1.0-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-1.65.1-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)
<br>
<img src="https://img.shields.io/badge/Chromium%20%7C%20Firefox%20%7C%20WebKit-4C4C4C?style=for-the-badge" alt="Browsers" align="middle">
<img src="https://img.shields.io/badge/No%20server%20%7C%20no%20tracking-2E7D32?style=for-the-badge" alt="No server, no tracking" align="middle">
<a href="https://github.com/QuiteNew/rsvp-web-reader/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/QuiteNew/rsvp-web-reader/release.yml?style=flat-square&amp;label=Release&amp;labelColor=222222" alt="Release status" align="middle"></a>
<a href="https://github.com/QuiteNew/rsvp-web-reader/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/QuiteNew/rsvp-web-reader/ci.yml?branch=main&amp;style=flat-square&amp;label=CI&amp;labelColor=222222" alt="CI status" align="middle"></a>

A speed-reading website that flashes transcript text one word at a time -
so your eyes never have to move across the page.

**Live site:** https://quitenew.github.io/rsvp-web-reader/

## About

RSVP Web Reader takes raw video transcripts, strips out timestamps, and flashes them word by word in a fixed spot
on screen, with each word's **Optimal Recognition Point** highlighted, the letter your eye naturally lands on to
recognize a word fastest. Instead of your eyes scanning back and forth across a page, the words come to you.

It is the website version of [RSVP Desktop Reader](https://github.com/QuiteNew/rsvp-desktop-reader), and everything
stays in your browser: there is no server, no account and no tracking, and nothing you paste is sent anywhere.
Your transcripts and settings are saved in the browser itself.

It was built one small, testable step at a time, as a port of the desktop app. The reading logic is the desktop
app's, rewritten in TypeScript and checked against **golden fixtures**: answers recorded from the desktop app's real
Python code, which the TypeScript has to match exactly. The layers are kept apart the same way too: the pure reading
logic in `src/core/` knows nothing about the page, and a lint rule stops it importing anything else.
<br>

For the background, the eye-movement physiology, the Optimal Viewing Position research behind the highlighted letter,
and what the studies actually say about reading this way (including where it helps and where it does not), see
[The science behind RSVP](https://github.com/QuiteNew/rsvp-desktop-reader/blob/main/docs/technique.md) in the desktop
project.

## Contents

- [Features](#features)
- [The RSVP Technique](#the-rsvp-technique)
- [Accessibility](#accessibility)
- [Flashing and seizures](#flashing-and-seizures)
- [Installation](#installation)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Built With](#built-with)
- [Settings and Configuration](#settings-and-configuration)
- [Roadmap](#roadmap)
- [License](#license)
- [Acknowledgments](#acknowledgments)

## Features

- Word-by-word RSVP display with real Optimal Recognition Point highlighting
- Adjustable reading speed (words per minute)
- Optional multi-word chunking: flash a few words at once instead of one at a
  time, sized by a fixed words-per-group count or an adaptive character width,
  set per transcript
- Auto-fit for wide flashes: the words shrink to fit the window (never below
  60% of your Word size, and the saved size is never changed), with a horizontal
  scrollbar, a centre button, and a `C` shortcut for anything still too wide
- Skip forward/backward by a configurable word count, with an optional
  auto-pause when you skip
- Pause, resume, restart, and stop (return to the edit box) controls
- A progress slider to jump anywhere in the transcript, with the time left and
  the percentage read, and bookmarks you can add, list, jump to and remove,
  by keyboard or mouse
- Organize transcripts into **Spaces**, categories you can create, rename,
  delete (after a question) and switch between
- Transcript management: create one in the Space you pick, edit drafts, search
  by title, sort the list in six orders (the choice is saved), rename a
  transcript, move it to another Space, delete (with a confirmation step)
- Reading stats: every reading session adds to the transcript's times read,
  words read and time spent, and the Stats tab in Settings shows one card for
  each transcript in every Space
- Everything is saved automatically in your browser: reading position, pause
  state and in-progress drafts, without clicking anything
- Per-transcript font, highlight and background colours, and a Normalize button
  that tidies a transcript's line breaks (and puts the original back if you
  change your mind)
- Searchable settings: the Defaults tab has a live search that filters by a
  setting's name or, when you turn on the toggle beside it, its description
- Reading comfort settings that follow the desktop app: guide marks, a line of
  surrounding words, slowing down for long words, easing in at the start,
  and rewinding a few words when you resume
- Letter spacing for the flashing word, in four levels (Off, Small, Medium,
  Large), with the highlighted letter kept on its spot and the words of a chunk
  kept apart
- Reading profiles: save the current reading settings (speed, word size, guide
  marks, pacing, skipping, letter spacing and the rest of the 18 on the desktop)
  under a name, and apply, update, rename or delete them from the Profiles tab
  of Settings. A profile never holds colours, chunking, the theme or the font
  switch
- Speaker cues for transcripts with names at the start of their lines, like
  "Interviewer:": a name tag with who is speaking, a brief flash when the
  speaker changes (at most once a second, and left out when your browser asks
  for less motion), and a
  soft chime, one for any change or one for each speaker, in four styles.
  Off by default, and set in their own window, where you can also rename the
  speakers of the open transcript, switch one off, or merge two
- An OpenDyslexic font switch for the whole page
- Optional bold word starts in the text box: one button next to Normalize bolds
  the beginning of every word, and a copy out of the text box (Ctrl+C) carries
  the bold into Word or an email. While it is on, the text box is read only, so
  you turn it off to type or paste. Both this and the font are comfort settings
  you can try by eye, not a treatment, and the app does not claim they help
- Light / Dark / System theme support, with reading colors that automatically
  follow the active theme unless you've customized them
- Picks up where you left off: the last transcript reopens at launch, paused
  at the same word (a Settings switch, on by default)
- Keyboard friendly: Space pauses, the left and right arrows skip, Up and Down
  change the speed by 10 WPM, `R` restarts, `B` sets a bookmark, `C` centres a
  wide flash and Esc stops reading. The keys stay out of the way while you type
  and leave the browser's own keys alone
- Add a transcript from a file: plain text, subtitles (.srt, .vtt), Markdown,
  web pages (.html), Word (.docx) and PDF. The file is read in your browser and
  never uploaded. A scanned PDF has no text to read, and a PDF that needs a
  password to open can't be added
- Export everything (transcripts, Spaces and settings) to one file and import
  one, in the same file format the desktop app uses. Reading a desktop export is
  tested against the desktop app's own code. Opening a web export in the desktop
  app itself has not been tried yet
- A save that can't be read is kept aside in the browser before anything is
  saved over it, and the page tells you
- Closing or reloading the page in the instant after a change loses nothing:
  the browser's database may not have finished writing, so a copy is also kept
  in local storage at once, used on the next visit if it is newer, and deleted
- Asks the browser to keep your data instead of clearing it when space runs low
- Works with no network after the first visit, and installs as an app with its
  own window and icon (see [Installation](#installation))
- Works on a phone: the page fits a narrow screen and everything works by
  touch. Tested on phone-sized screens in Chromium and WebKit, and by hand on
  an Android phone. An iPhone has not been tried by hand yet
- A note about flashing and seizures before reading starts, once each time you
  open the page, with a Do not show again button and a switch in Settings to
  bring it back (see [Flashing and seizures](#flashing-and-seizures))
- A help page, from Help in the header: how to use every part of the site and
  answers to common questions, in its own tab, offline too
- Keyboard and screen reader friendly, with every screen checked by axe in all
  three browsers (see [Accessibility](#accessibility))
- The licences of the fonts and of the code by others in the site, in full, in
  a Licences window on the Data tab of Settings

## The RSVP Technique

**RSVP (Rapid Serial Visual Presentation)** is a reading method where text
is shown one word at a time in a single fixed location, instead of being
laid out across a page. Normal reading requires your eyes to physically
jump from word to word (these jumps are called saccades) and often
backtrack. RSVP removes that entirely, since the words come to a
stationary point instead of your eyes having to find them.

The **Optimal Recognition Point (ORP)** is the specific letter within a
word where your eye naturally focuses to recognize it fastest, usually
just left of center, and shifting slightly depending on the word's length.
This site calculates that letter for every word and shows it in a distinct
color, keeping it aligned in the exact same screen position from word to
word, so your eye never has to search for where to look next.

## Accessibility

What the site does:

- Built for the keyboard: Tab reaches the controls, reading has its own keys
  (see Features), and a window keeps the keyboard inside it while it is open
  and gives it back to where it was when it closes
- No control is left without a name for a screen reader, and each shows a
  ring when the keyboard is on it
- The flashing word is not read out word by word. A note in the reading area
  tells a screen reader so, and Stop reading brings back the whole text in the
  text box, where it reads as normal text
- Text, buttons and focus rings meet the contrast the Web Content
  Accessibility Guidelines (WCAG 2.2, level AA) ask for, in Light and Dark,
  hover included
- When the browser asks for less motion, the speaker cue flash and the sliding
  switch are left out
- The speaker cue flash comes at most once a second, well under the three a
  second the guidelines allow for flashing

How it is checked: axe-core, the usual automated checker, runs over every
screen and window of the site, in both themes, with every browser test run. In
Firefox one rule is left out, the one that checks a window has a name, because
it crashes Playwright's Firefox; Chromium and WebKit run it. A
test works out the contrast of each button colour, hover included, which a
check of the page never sees.

What an automated check cannot find, and has not been checked by a person yet:

- What the site is like with a real screen reader (NVDA, JAWS, VoiceOver,
  TalkBack)
- Whether every name, label and message makes sense to someone who cannot see
  the page
- How it works zoomed in a long way, or on a small phone screen with large text
- Anything about the flashing itself, which is what RSVP is: words shown one
  after another, quickly, at one spot. What was measured is under
  [Flashing and seizures](#flashing-and-seizures)

## Flashing and seizures

Before reading starts, the site shows the note below, and the words start only
after Start reading in it. Not now goes back without reading. Do not show
again turns the note off in that browser and goes back without reading. Start
reading keeps the note away until the page is opened again. The switch "Show
the note about flashing before reading starts", on the Appearance tab in
Settings, turns it back on. Whether it is off is kept in that browser only, so
the note shows in another browser, or after the site's data in the browser is
cleared.

> **Before you start**
>
> This reader shows words one after another in the same spot, about 2 to 17
> times a second depending on the speed. Flashing at 3 to 30 times a second is
> what most often sets off seizures in people with photosensitive epilepsy.
>
> The words cover only a small part of the screen. At normal zoom they stayed
> under the limit the accessibility guidelines set for flashing, but at the
> largest word size, with the surrounding words on, they come close, and
> zooming in can take them over it.
>
> If you have epilepsy, or flashing lights have made you unwell before, ask
> your doctor whether this is right for you. Stop straight away if you feel
> dizzy, disorientated or unwell. Covering one eye completely with your hand
> can help.
>
> To make it gentler: a lower speed, a smaller word size, the surrounding
> words off, and the speaker cue flash off in Speaker cues.

The speaker cue flash, which warms the whole reading area when a new speaker
starts, comes at most once a second. How the words and the flash were
measured against the guidelines (WCAG 2.2, success criterion 2.3.1), and the
sources for the numbers in the note, are in
[docs/handoff/phase-7-progress.md](docs/handoff/phase-7-progress.md), under
step 5.

## Installation

There is nothing to install. Open https://quitenew.github.io/rsvp-web-reader/
in a current browser, on a computer or a phone.

Your transcripts and settings live in that browser on that device, and a
browser can clear a site's data. Use **Export** in Settings, on the **Data** tab,
to keep a copy or to move your transcripts somewhere else.

After your first visit the site also works with no network. The browser keeps
a copy of the whole site, made in the background, so reading, importing a PDF
and the OpenDyslexic font all work offline. A new version is fetched quietly
and used once every tab of the site has been closed, so reading is never
interrupted.

You can also install it as an app with its own window and icon:

- **Chrome or Edge:** the install button at the right of the address bar, or
  the install item in the browser's menu.
- **Safari on a Mac** (macOS Sonoma or later): **File > Add to Dock**.
- **Safari on an iPhone or iPad:** the Share button, then **Add to Home
  Screen**.

In Chrome and Edge the installed app shares its transcripts and settings with
the browser. Safari keeps a web app's data apart from Safari's own, so an app
added from Safari starts with an empty list. To bring your transcripts across,
use **Export to a file** in Safari and **Import from a file** in the app, both
in Settings on the **Data** tab.

### Running it yourself

You need [Node.js](https://nodejs.org/) 24.15 or newer (22.22.2 or newer also works) and npm.
On an older Node, `npm ci` stops with a message that says so.

```bash
npm ci            # install the exact versions from package-lock.json
npm run dev       # start the dev server, then open the address it prints
npm run check     # lint, formatting, types, tests and a production build
```

The browser tests run the built site in Chromium, Firefox and WebKit, and
`e2e/phone.spec.ts` runs it on two phones as Playwright copies them: a Pixel 7
in Chromium and an iPhone SE in WebKit, with a phone's screen and touch. They
are separate from `npm run check` because they need the browsers, which are
a one-time download of a few hundred megabytes:

```bash
npx playwright install   # once, and again after Playwright is updated
npm run e2e              # builds the site, then runs the browser tests
```

The single steps behind `npm run check`:

| Command                | What it does                                 |
| ---------------------- | -------------------------------------------- |
| `npm run lint`         | ESLint, including the layer rule             |
| `npm run format:check` | Prettier, without changing files             |
| `npm run format`       | Prettier, fixing files                       |
| `npm run typecheck`    | TypeScript, strict                           |
| `npm test`             | Vitest, once                                 |
| `npm run test:watch`   | Vitest, re-running on every save             |
| `npm run build`        | Type-check, then build the site into `dist/` |
| `npm run preview`      | Serve `dist/` the way GitHub Pages will      |

The service worker that makes the site work offline is only in the built site,
so try offline use with `npm run build` and `npm run preview`, not with
`npm run dev`.

Each built page carries a Content-Security-Policy, a `<meta>` tag that tells the
browser to load scripts, styles, fonts and files only from the site itself, and to
send nothing to any other site. GitHub Pages cannot send it as a header. A small
plugin in `vite.config.ts` adds it when the site is built, with the hash of the
theme script in the head worked out from the page, so it cannot go stale. It is
not in `npm run dev`, which needs inline scripts. `e2e/csp.spec.ts` checks it.

## Usage

1. Click **+** in the sidebar and choose **Blank transcript**, or **Add from
   file…** to start from a file. Give it a title; it goes into the current
   Space.
2. Paste in your raw transcript text, or look over the text from the file,
   and click **Start reading**.
3. Use the controls above the reader to pause, restart, jump with the
   progress slider, set bookmarks, or stop and go back to the text.
4. Adjust speed, word size, grouping and colors for the current transcript
   from the control band at the bottom of the page.
5. Open **Settings** for new-transcript defaults, theme, and your data.
6. **Help**, next to Settings, opens the help page in a new tab.
<br>

Text from a file lands in the text box first, the same as pasted text, so you
can read it through or tidy it with **Normalize** before you start.

For what is done, what was checked and what is open, see [docs/STATUS.md](docs/STATUS.md).

## Project Structure

```
rsvp-web-reader/
├── .github/
│   ├── workflows/           # GitHub Actions: CI (checks, then the Pages deploy) and the release
│   └── dependabot.yml       # Monthly pull requests for new versions of the actions and the pinned packages
├── docs/
│   ├── STATUS.md            # What is done, what was checked, what was decided
│   ├── PORTING.md           # The recipe for porting one desktop module, and the Python/JavaScript differences
│   └── handoff/             # One spec per phase, and the progress notes of the phases built
├── e2e/                     # Playwright tests: the built site in Chromium, Firefox and WebKit, and on two phone screens
├── fixtures/
│   ├── core/                # Golden fixtures: what the desktop app's real code answered, as JSON
│   └── files/               # Word and PDF files to import in the tests, all invented text
├── public/                  # Copied into the built site as they are
│   ├── icons/               # The app icon as SVG and PNG, written by tools/icons/generate.py
│   └── manifest.webmanifest # What the installed app is called, and which icons it uses
├── reference/
│   └── desktop-design/      # Design notes copied from the desktop project
├── src/
│   ├── core/                # Pure TypeScript, no DOM, no React, no timers, no storage
│   │   ├── models.ts            # The shapes of saved data: Transcript, Bookmark, Library
│   │   ├── savedShapes.ts       # The shapes of saved data as they are written, with the desktop app's names
│   │   ├── storageFormat.ts     # Reading and writing saved data in the desktop app's shape
│   │   ├── bundle.ts            # Export files: building one and reading one
│   │   ├── library.ts           # The rules for changing a library: add, rename, delete, replace, merge
│   │   ├── settings.ts          # The app-wide settings: defaults, ranges and the rules for them
│   │   ├── settingsView.ts      # The Settings window's Defaults tab as data, and its form
│   │   ├── settingsSearch.ts    # Pure matching for the Settings search (name, keywords, description)
│   │   ├── parser.ts            # Strips timestamps from raw transcript text
│   │   ├── normalizer.ts        # Normalizes transcript text and can split long walls of text into paragraphs
│   │   ├── importers.ts         # Import rules without a browser: file types, names, subtitles, Markdown
│   │   ├── tokenizer.ts         # Splits cleaned text into words
│   │   ├── punctuation.ts       # Splits punctuation off each word and classifies the pause that follows it
│   │   ├── orp.ts               # Calculates each word's Optimal Recognition Point
│   │   ├── timing.ts            # Converts WPM into a per-word delay
│   │   ├── reader.ts            # ReaderSession: ties the above together
│   │   ├── speakers.ts          # Finds who is speaking in a labelled transcript
│   │   ├── fit.ts               # Fits a wide flash into the reading row
│   │   ├── scroll.ts            # Pure geometry for the reader's horizontal pan
│   │   ├── guideMarks.ts        # The numbers behind the guide marks and the surrounding-words line
│   │   ├── scrub.ts             # The numbers behind the progress slider
│   │   ├── bookmarkList.ts      # How a bookmark reads in the list
│   │   ├── shortcuts.ts         # The reading shortcuts, and when a key press is one
│   │   ├── theme.ts             # The two colour palettes and the rules that tie colours to the theme
│   │   ├── colors.ts            # Colour helpers (hex parsing, blending one colour toward another)
│   │   ├── reopen.ts            # Which transcript to open again at launch
│   │   ├── transcriptSort.ts    # The ways a Space's transcripts can be sorted
│   │   ├── transcriptStats.ts   # The Stats tab's cards: their order and their text
│   │   ├── wpmStep.ts           # The Up and Down keys' 10 WPM step
│   │   ├── appInfo.ts           # The app's name, version, license and project link
│   │   ├── pythonText.ts        # Python's rules for text (casefold, split, digits), rebuilt for JavaScript
│   │   └── python*Table.ts      # Unicode tables behind those rules, generated from Python 3.13
│   ├── engine/              # The reading loop: the clock and the timer, built on core/
│   │   ├── contract.ts          # What the engine promises to the UI
│   │   ├── readerEngine.ts      # The loop itself
│   │   └── browserClock.ts      # The real clock and tab visibility
│   ├── store/               # Saved data, behind small interfaces
│   │   ├── contract.ts          # What the store promises to the UI
│   │   ├── schema.ts            # The IndexedDB database, its stores and keys
│   │   ├── indexedDbLibrary.ts  # Saves and loads the library in IndexedDB
│   │   ├── libraryStore.ts      # The library in memory, saved on a throttle and flushed when a session ends
│   │   ├── settingsStore.ts     # The settings, kept in localStorage
│   │   ├── flashNoteStore.ts    # Whether the note about flashing is turned off, kept in localStorage
│   │   ├── storageHealth.ts     # Asks the browser not to clear this site's data
│   │   └── memoryPersistence.ts # A stand-in that keeps data in memory, for tests
│   ├── importers/           # Reading a picked file into text, in the browser. Loaded only when a file is picked
│   │   ├── importFile.ts        # The way in: a File becomes a title and text, or a message
│   │   ├── importHtml.ts        # The readable text of a web page, with the browser's own HTML parser
│   │   ├── importDocx.ts        # The text of a Word file: body, tables, text boxes and footnotes
│   │   ├── unzip.ts             # A small zip reader on the browser's own DecompressionStream
│   │   ├── importPdf.ts         # The text of a PDF, with pdf.js
│   │   └── decodeText.ts        # A text file's bytes as text: UTF-8, else Windows-1252
│   ├── ui/                  # React components. The only layer that may import the others
│   │   ├── App.tsx              # The page: header, sidebar, reader, control band
│   │   ├── WordDisplay.tsx      # The flashing word, the guide marks and the surrounding words
│   │   ├── HorizontalScrollbar.tsx  # The scrollbar for a flash too wide to fit
│   │   ├── Scrubber.tsx         # The progress slider
│   │   ├── Sidebar.tsx          # The transcript list and the Space picker
│   │   ├── SettingsDialog.tsx   # Settings: Defaults, Appearance, Profiles, Data and Stats
│   │   ├── StatsTab.tsx         # The Stats tab: one card for each transcript
│   │   ├── PopupMenu.tsx        # A small menu where one choice is in use, for the sort button
│   │   ├── MoveTranscriptDialog.tsx  # The window that moves a transcript to another Space
│   │   ├── ChunkingDialog.tsx   # The chunking window
│   │   ├── BookmarksDialog.tsx  # The bookmarks list
│   │   ├── FlashNoteDialog.tsx  # The note about flashing, shown before reading starts until it is turned off
│   │   ├── LicencesDialog.tsx   # The Licences window, from the Data tab in Settings
│   │   ├── licenceTexts.ts      # The app's, the fonts' and Workbox's license texts, loaded by that window
│   │   ├── DataSettings.tsx     # Export and import
│   │   ├── fileImport.ts        # Adding a transcript from a file: the picker, the heads-up
│   │   └── fonts/               # Bundled Fredoka, Quicksand and OpenDyslexic font files, with their licenses
│   ├── testing/             # Helpers shared by tests: a fake clock, fixtures, store steps
│   ├── main.tsx             # The app's page: makes the stores and starts React
│   ├── help.ts              # The help page's script: its styles, the theme and the font
│   └── help.css             # The help page's look
├── tools/
│   ├── fixtures/
│   │   └── generate.py      # Runs the desktop app's real code and writes the golden fixtures
│   └── icons/
│       └── generate.py      # Draws the icons with the desktop app's own icon script
├── index.html               # The app's page
├── help.html                # The help page, opened from Help in the header
├── vite.config.ts           # Also holds the base path GitHub Pages needs, and the Content-Security-Policy
├── playwright.config.ts
├── eslint.config.js         # Holds the layer rule
├── WEB_PORT_BRIEF.md        # The plan and the reasons behind it
├── RELEASING.md             # How a release is made, step by step
└── package.json
```

<br>

Each module has its test file next to it (`name.test.ts`). The README of each layer,
[src/core](src/core/README.md), [src/engine](src/engine/README.md), [src/store](src/store/README.md)
and [src/ui](src/ui/README.md), says what may import what. For the plan and the reasons, see
[WEB_PORT_BRIEF.md](WEB_PORT_BRIEF.md).

## Built With

- [TypeScript](https://www.typescriptlang.org/) - strict mode throughout
- [React](https://react.dev/) - the UI framework
- [Vite](https://vite.dev/) - the dev server and the production build
- [Vitest](https://vitest.dev/) with [Testing Library](https://testing-library.com/) - the unit and component tests
- [Playwright](https://playwright.dev/) - the browser tests, in Chromium, Firefox and WebKit
- [axe-core](https://github.com/dequelabs/axe-core) - the automated accessibility check in the browser tests
- [ESLint](https://eslint.org/) & [Prettier](https://prettier.io/) - the layer rule, and formatting
- [Fredoka](https://fonts.google.com/specimen/Fredoka), [Quicksand](https://fonts.google.com/specimen/Quicksand) & [OpenDyslexic](https://opendyslexic.org/) - bundled fonts
- [pdf.js](https://mozilla.github.io/pdf.js/) - reading the text of a PDF, loaded only when a PDF is picked
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) with [Workbox](https://developer.chrome.com/docs/workbox) - the service worker that keeps the site working offline

## Settings and Configuration

Settings are organized into five tabs, and changes take effect when you press **Apply**:

- **Defaults** - the speed, colours and word size new transcripts start with,
  and the reader settings that apply to every transcript straight away: guide
  marks, pacing, skipping, the surrounding-words line, reopening the last
  transcript at launch, and more. A live search filters them by name or by
  description. **Configure chunking** and **Configure speaker cues** open
  their own windows
- **Appearance** - Light / Dark / System theme, letter spacing, and the OpenDyslexic font
- **Profiles** - save the current reading settings under a name and bring them
  back later: Save, Apply, Update, Rename and Delete. Applying a profile closes
  Settings
- **Data** - export everything (transcripts, Spaces and settings) to a file, or
  import one, choosing whether to replace what's here or add to it. The version,
  a link to the source and **Licences** are at the bottom. Licences opens a
  window with the license of the app, of each font and of each library built
  into it, in full
- **Stats** - read only: one card for each transcript of every Space, with how
  many times it was read, the words read and the time spent, longest time first.
  The numbers update when a reading session ends, and also when the page is
  hidden or closed, so they can move in the middle of a session

## Roadmap

- ~~Scaffold, checks and the deploy to GitHub Pages~~
- ~~Golden fixtures and the core reading pipeline~~
- ~~The reading session and the first screen~~
- ~~Saved data in the browser, with export and import~~
- ~~The reading experience: guide marks, surrounding words, progress slider, bookmarks, chunking, keyboard shortcuts, themes, fitting wide flashes~~
- ~~Importing files (PDF, Word, HTML, subtitles and Markdown), read in the browser only~~
- Comfort features: ~~letter spacing~~, ~~a dyslexia-friendly font~~, ~~bold word starts~~, ~~reading profiles~~, ~~speaker cues~~
- ~~Offline use and installing as an app, accessibility, phones and a help page~~
- ~~Catching up with the desktop app: sorting, renaming and moving transcripts, asking before a Space is deleted, and reading stats~~

## License

Released under the MIT License. See [LICENSE](LICENSE) for the full text.

The bundled Fredoka, Quicksand and OpenDyslexic fonts are each released under
the SIL Open Font License, not the MIT license. A copy of each font's license
sits next to the font files in [src/ui/fonts](src/ui/fonts), and the fonts are
credited under Acknowledgments. pdf.js is released by Mozilla under the Apache
License 2.0, React by Meta under the MIT License, and the service worker that
keeps the site working offline is built from Google's Workbox, also under the
MIT License. The build writes the licenses of the libraries built into the
site's code to `third-party-licenses.json`, next to the site's own files. In
the app, **Licences** on the **Data** tab in Settings shows all of these in
full, offline too. The MIT license covers the project's own code.

The bold word starts look is similar to the one sold as Bionic Reading, a
trademark of BRCG Casutt GmbH. This project is not affiliated with or endorsed by
them and does not use their software.

## Acknowledgments

- [RSVP Desktop Reader](https://github.com/QuiteNew/rsvp-desktop-reader) - the app this one is ported from. Its code is
  the specification, and its tests are replayed here
- [Fredoka](https://fonts.google.com/specimen/Fredoka), by Milena Brandão and
  Ben Nathan (Hafontia), licensed under the
  [SIL Open Font License](https://openfontlicense.org/). See
  [OFL-Fredoka.txt](src/ui/fonts/OFL-Fredoka.txt)
- [Quicksand](https://fonts.google.com/specimen/Quicksand), by Andrew
  Paglinawan, licensed under the SIL Open Font License. See
  [OFL-Quicksand.txt](src/ui/fonts/OFL-Quicksand.txt)
- [OpenDyslexic](https://opendyslexic.org/), by Abbie Gonzalez, licensed under
  the SIL Open Font License. See
  [OFL-OpenDyslexic.txt](src/ui/fonts/OFL-OpenDyslexic.txt)
- [React](https://react.dev/) by Meta and its contributors
