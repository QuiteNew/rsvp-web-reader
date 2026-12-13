# Status

Where the port stands. Update this at the end of every phase, and whenever a
decision is made. The plan itself is in [WEB_PORT_BRIEF.md](../WEB_PORT_BRIEF.md).

Last updated: 2026-12-13. Phases 0 to 8 are done (phase 5 called done by
the owner on 2026-11-22, phase 6 on 2026-11-29, phase 7 on 2026-12-08).
Phase 7 was the last phase of the brief, and `v1.6.0` is out (see "Version
1.6.0" below): [handoff/phase-7-progress.md](handoff/phase-7-progress.md) has
the plan, the owner's answers and each step. What comes after the brief, the
comparison with the newer desktop app and the order to build the rest in, is
in [PARITY_PLAN.md](PARITY_PLAN.md). Phase 8 of that plan ended with `v1.6.1`,
tagged by the owner on 2026-12-09 (see "Version 1.6.1" below). Phase 9 ends with
`v1.7.0`, prepared on 2026-12-13 (see "Version 1.7.0" below). The first release, `v1.0.0`, is out: tagged by
the owner on 2026-11-18 on `aebce68`. `v1.1.0`, which adds importing files,
is out too: tagged on `74b3323`, and so are `v1.2.0`, with letter spacing,
tagged on `4187651`, `v1.3.0` on `11430ac`, `v1.4.0` on `d021786` and
`v1.5.0` on `faa0615`. See "The first release" and the version sections
below for what each has and does not have. Phase 6 is done:
[handoff/phase-6-progress.md](handoff/phase-6-progress.md) has what the
desktop app does, what its design notes add, the plan, and each feature as
it is built. Phase 6 is released in four minor versions, as the owner set
on 2026-11-23: `v1.2.0` letter spacing (out, see "Version 1.2.0" below),
`v1.3.0` the OpenDyslexic font and bold word starts (see "Version 1.3.0"
below), `v1.4.0` reading profiles (see "Version 1.4.0" below), `v1.5.0`
speaker cues and the HTML import fix (see "Version 1.5.0" below).
Each adds features and breaks nothing, so none is a major version.

## Phases

| Phase | What                                   | State                                                                                                                                                                                                                                                                                                                                                                                   |
| ----- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | Scaffold, CI, deploy                   | Done, except the page: the first deploy failed because Pages was not switched on. The owner sets Source to GitHub Actions and re-runs it                                                                                                                                                                                                                                                |
| 1     | Golden fixtures and the core pipeline  | Done. CI ran it green on Node 24                                                                                                                                                                                                                                                                                                                                                        |
| 2     | The reading session and a first screen | Done. The owner tried it. The desktop tests for `speakers` and `reader` are ported. The page also has the desktop layout                                                                                                                                                                                                                                                                |
| 3     | Saved data                             | Saving works: the library and the settings are kept in the browser, with export and import. The normalizer is ported and the desktop's store tests are replayed. Confirmed by the owner on 2026-11-16. See [handoff/phase-3-progress.md](handoff/phase-3-progress.md)                                                                                                                   |
| 4     | The reading experience                 | Done. Colours, settings search, themes, guide marks, the surrounding-words line, the position slider, bookmarks, chunking, keyboard shortcuts, auto-fit and the scrollbar for wide flashes, the Settings window, the Normalize button. Confirmed by the owner on 2026-11-17. See [handoff/phase-4-progress.md](handoff/phase-4-progress.md). Released as 1.0.0, see "The first release" |
| 5     | Importing files                        | Done. Text, subtitles, Markdown, web pages, Word and PDF, read in the browser. pdf.js for PDF, own code for the rest. Called done by the owner on 2026-11-22. See [handoff/phase-5-progress.md](handoff/phase-5-progress.md). Released as 1.1.0                                                                                                                                         |
| 6     | Comfort and the rest                   | Done. Letter spacing is out as 1.2.0, the font and bold word starts as 1.3.0, reading profiles as 1.4.0, speaker cues and the HTML import fix as 1.5.0. Called done by the owner on 2026-11-29. See [handoff/phase-6-progress.md](handoff/phase-6-progress.md)                                                                                                                          |
| 7     | Offline and polish                     | Done. The icon and manifest, offline use, accessibility, the note about flashing, licences, the help page, housekeeping and the phone checks. Called done by the owner on 2026-12-08, released as 1.6.0. See [handoff/phase-7-progress.md](handoff/phase-7-progress.md)                                                                                                                 |
| 8     | Catching up with desktop 4.4.0         | Done. Fixtures made from `197e18d`, its new Settings words followed, long names readable, a test on the mark length, the sideways scroll at 721 to 726 px fixed. Released as 1.6.1. See [PARITY_PLAN.md](PARITY_PLAN.md) and [handoff/phase-8-progress.md](handoff/phase-8-progress.md)                                                                                                 |
| 9     | Library features                       | Built, release 1.7.0 prepared on 2026-12-13. Reading stats are recorded, the sort button, rename, move, the Stats tab, a question before a Space is deleted, and a Space in the title window. See [handoff/phase-9-progress.md](handoff/phase-9-progress.md)                                                                                                                            |

## Phase 0: what was checked, and where

Run in a Linux scratch copy with Node 22.23 and npm 10.9, and again by the
owner on Windows with Node 24.15 and npm 11.12, on 2026-11-15:

- `npm run check` passes: ESLint, Prettier, TypeScript, the Vitest tests, and
  a production build.
- The built `index.html` asks for its files under `/rsvp-web-reader/`.
- Broken on purpose in the scratch copy, each one failed as it should and was
  put back:
  - `src/core` importing from `src/ui` (ESLint).
  - `src/core` importing React (ESLint).
  - `src/core` using `document` and `setTimeout` (ESLint, and TypeScript
    through `tsconfig.core.json`).
  - `src/engine` importing from `src/store` (ESLint).
  - `APP_VERSION` different from the version in `package.json` (Vitest).

Not confirmed yet:

- That the CI run is green and the page loads at
  https://quitenew.github.io/rsvp-web-reader/. The assistant cannot open
  either, so the owner checks. The action versions (checkout v7, setup-node
  v7, upload-pages-artifact v5, deploy-pages v5) are the newest tags, but
  their inputs were not read from their docs.

Loose ends:

- `npm ci` reports 7 moderate findings from `npm audit`. Not looked at yet.
- Dependabot opened its first pull request right after the push. Nothing in
  it has been reviewed. Do not merge it without running `npm run check`.

## Phase 1: what was ported, and how it was checked

Fixtures were generated on 2026-11-15 with Python 3.13 (Unicode 15.1) from
desktop commit `8112ff1`, version 4.1.1. The script ran twice with identical
output, and the desktop clone had no changes and no `__pycache__` afterwards.

| Module            | Port                      | Fixture cases                     | Tests ported from     |
| ----------------- | ------------------------- | --------------------------------- | --------------------- |
| Python text rules | `src/core/pythonText.ts`  | every character Python 3.13 knows | none, new             |
| `tokenizer`       | `src/core/tokenizer.ts`   | 133                               | `test_tokenizer.py`   |
| `orp`             | `src/core/orp.ts`         | 979                               | `test_orp.py`         |
| `punctuation`     | `src/core/punctuation.ts` | 465                               | `test_punctuation.py` |
| `timing`          | `src/core/timing.ts`      | 5,929                             | `test_timing.py`      |
| `parser`          | `src/core/parser.ts`      | 408                               | `test_parser.py`      |

`npm run check` passes with 206 tests, in the scratch copy (Node 22).

Broken on purpose, one at a time. Every one made at least one test fail:

- `pyRound` replaced by `Math.round`.
- Characters counted in UTF-16 units.
- Letters and numbers limited to ASCII.
- Digits limited to 0 to 9.
- JavaScript's own `\s` in place of Python's list of spaces.
- The end-of-line check also stopping at a carriage return.
- Each of the five tidy steps in `stripTimestamps` dropped.
- An ORP band boundary moved from 5 to 6.
- The question mark taken out of the sentence marks.
- The hyphen bonus changed from 4 to 3.
- The long word multiplier changed from 1.45 to 1.5.
- The minutes in `formatDuration` left unpadded.

One of these found a hole. Dropping the "separator before a closing
bracket" step failed nothing at first, because no input had a timestamp
directly before a closing bracket with a separator in front, such as
`(done, [0:30])`. Four such inputs were added to the fixture script. The
desktop tests in `test_parser.py` have no such case either. That is for the
desktop project to decide on, and nothing was changed there.

Known difference that is accepted: `isPyAlnum` and `PY_DIGIT` use the
browser's Unicode tables. For characters added to Unicode after version 15.1
a browser can answer differently from Python 3.13. The character test skips
those.

## Phase 2 so far: speakers and reader

`reader.py` imports `speakers.py`, so both were ported together, on
2026-11-15, from the same desktop commit. The owner's instruction: port
`reader.py` exactly from the code and its tests, no design notes, and where a
note and the code disagree, the code wins.

| Module     | Port                   | Fixture cases                                                          |
| ---------- | ---------------------- | ---------------------------------------------------------------------- |
| `speakers` | `src/core/speakers.ts` | 2,153 calls over 11 functions                                          |
| `reader`   | `src/core/reader.ts`   | 394 scenarios with 7,334 steps, and 355 calls of `assemble_chunk_text` |

A reader fixture is a scenario, because `ReaderSession` keeps state: a text
and options, then steps (advance, seek, change a setting), with everything
the session shows recorded after each step. The scenarios cover 25 sets of
options (speed, length pacing, warm-up, fixed and adaptive chunking, speaker
cues on automatic and on a custom list, odd start positions) over 27 texts.

`npm run check` passes with 1168 tests in the scratch copy (Node 22).

Broken on purpose in two rounds, 57 breaks in all, one at a time, among
them: a chunk crossing a sentence end or a speaker's turn, the chunk limits
changed, seek and the start position not snapping to a chunk, the warm-up
ramp not ageing or not resetting, length pacing added to the pause instead of
taking the larger, the speaker pause left out, a label allowed to start with
a small letter, Auto needing a different number of appearances, `casefold`
replaced by `toLowerCase`, and lengths counted in UTF-16 units.

Three breaks failed nothing at first, and each one showed a hole in the
fixtures that is now closed:

- A label's length counted in UTF-16 units. No label had letters from
  outside the basic plane. Inputs were added.
- `Math.round` in place of `pyRound` for a word's pause, and for the time
  remaining. No scenario had a speed where a pause lands on a half. Three
  sets of options at 296 words a minute (203 ms a word) were added.

Two breaks cannot fail any test, because the code they remove can never
matter with the desktop's current values. They are listed so nobody hunts
for them again:

- The speaker pause replacing a word's own pause instead of taking the
  larger. The speaker pause is 3.5 and no other pause is above 2.5.
- Dropping the check that the speaker scan and the reader count the same
  number of words. The two always count the same.

Still to do in phase 2:

- **Port the desktop tests** for these two modules. The fixtures already
  prove the behaviour, so this is the second line of defence that
  [PORTING.md](PORTING.md) asks for, not a gap in what is known to work.
  - Done (2026-11-16): the speakers half, in
    `src/core/speakers.desktop.test.ts`. It holds `test_speakers.py`,
    `test_speaker_rows.py`, `test_whole_transcript_speakers.py` and the
    cleaner tests of `test_transcript_speaker_list.py`, each under its
    Python name. The store tests of that last file wait for phase 3.
  - Done (2026-11-16): the reader half, in
    `src/core/reader.desktop.test.ts`. It holds all of `test_reader.py` and
    `test_reader_speaker_cues.py`, the reader and model tests of
    `test_chunking.py`, and the two tests of a finished session from
    `test_edge_cases.py`. Two of them patch the reader's imports, the way
    pytest's monkeypatch does.
  - Not ported, on purpose: `test_seeking.py` and `test_context_ribbon.py`.
    Every test in them drives the desktop reader widget or the whole app.
    The engine tests cover the loop, and the ribbon comes with its screen.
  - Waiting for phase 3: the 25 store and settings tests of
    `test_chunking.py` and the 19 store tests of
    `test_transcript_speaker_list.py`.

The full list, with the order and the checks, is in
[handoff/phase-2-rest.md](handoff/phase-2-rest.md).

Things the port had to add to `pythonText.ts` for these modules:
`pyCasefold` (with `pythonCasefoldTable.ts`, written by the fixture script),
`isPyLower`, `PY_WORD`, `PY_WORD_NOT_DIGIT`, `pyLstrip`, `pyRstrip` and
`pySqueeze`.

## Phase 2: the engine loop

`src/engine/readerEngine.ts` holds `ReaderLoop`, the class behind the
`ReaderEngine` contract. It follows the loop in the desktop
`gui/components/reader_display.py`, method by method, without the drawing.
`src/engine/browserClock.ts` is the real clock and tab visibility, and
`src/testing/fakeClock.ts` is the clock a test moves by hand.

There are no golden fixtures here. The desktop loop lives in a window class
and cannot be run without the window, so the proof is 68 tests on a fake
clock, written from reading the desktop code. `npm run check` passes with
324 tests in the scratch copy (Node 22). Nothing was run in a real browser
yet: `browserClock.ts` has no test, and gets its first run with the first
screen.

Added for the browser, and not in the desktop loop:

- A late timer is made up for. The next word's time counts from when the
  last one should have ended. A timer that is later than the whole next
  word starts again from now, so missed words are not raced through.
- A hidden tab holds reading. When it is shown again the word gets its
  full time, and reading goes on. Resume rewind does not apply.

Broken on purpose, 29 ways, one at a time. 26 failed a test straight away.
Two showed holes that are now closed with new tests: a tab hidden for less
than a word's time, and a pause toggle after the last word. One can never
fail: leaving out the strip of a bookmark's snippet, because the words
around a live word never start or end with a space. The strip is kept, to
match the desktop line.

Differences from the desktop loop, both on purpose:

- `load()` reports the stats of the session it replaces. On the desktop
  the caller stops the old session first.
- An empty text counts no reading time. The desktop loop opens its time
  span on load even when there are no words, and closes it only on stop.
  Whether the desktop app can reach that state at all was not checked.

## Phase 2: the first screen

One page in `src/ui`: a box to paste text into, Start, and the reader with
Play and Pause, Back 10 and Forward 10, Restart, a speed slider (100 to 1000
words a minute, in steps of 10), time left, percent and the word count.
Nothing is saved yet, and there are no shortcuts, themes or settings.

- `useReaderEngine.ts` makes the loop once and reads it with
  `useSyncExternalStore`. React state never drives the words.
- `WordDisplay.tsx` keeps the focus letter still with a three-column grid
  whose outer columns are always equally wide.
- `Reader.tsx` is the reading area and its controls. `App.tsx` is the page.

Checked:

- 21 component tests on a fake clock, one of them under React strict mode.
  `npm run check` passes with 1168 tests in the scratch copy (Node 22).
- By hand in the assistant's workspace, in real Chrome against the built
  site under `/rsvp-web-reader/`, at 1000 px and 360 px wide: 16 words,
  among them a one-letter word, a 34-letter word and an emoji. The middle of
  the focus letter was at the same pixel for every word, and at the middle
  of the reading area. Words changed after 200 ms, 300 ms after a comma and
  500 ms after a full stop, as the session says. Pause held the word. The
  page asked for nothing from another address.

Not checked: Firefox and Safari, a real phone, and the owner's own machine.
That one-off Chrome run is not a test in the repository. The browser tests
below are.

Known gaps, all belonging to later phases:

- A word wider than half the reading area is cut off at the edge. On a
  360 px screen that starts at about 20 letters. Fitting wide flashes is
  phase 4.
- The browser asks for `/favicon.ico` and gets a 404. An icon comes with
  phase 7.
- The focus letter colour is the desktop default, `#D98A3D` on `#F6EFE3`.
  Its contrast is low. Colours and themes are phase 4.

## Phase 2: the browser tests

Playwright 1.65.1 (`@playwright/test`, the newest on 2026-11-16), with
`playwright.config.ts` and `e2e/smoke.spec.ts`. `npm run e2e` builds the
site, serves it with `vite preview` under `/rsvp-web-reader/`, and runs five
tests in Chromium, Firefox and WebKit:

- The page loads under its base path.
- Paste, start, the words advance, pause holds, play goes on.
- Reading runs to the end, and Restart starts again.
- The focus letter stays on one spot for a 1-letter, a 15-letter and a
  3-letter word, and that spot is the middle of the row.
- The site asks for nothing from another address.

They run on the browser's real clock, so they also cover
`src/engine/browserClock.ts`.

What was run: all five pass in the assistant's workspace in the installed
Google Chrome, 25 runs in a row with no failure. Breaking the grid of the
word on purpose failed the focus letter test. **Firefox and WebKit were not
run**, because the workspace cannot download Playwright's browsers. Their
first run is the owner's `npm run e2e` or the CI job. Treat a failure there
as news, not as a flaky test.

Since 2026-11-26 the everyday CI run has a second job, `e2e`, which runs
the browser tests in all three browsers on every push, and the Pages deploy
waits for it. The owner added it to `.github/workflows/ci.yml` (committed
with `b365e5f`). Before that, the browser tests ran only by hand (`npm run
e2e`) and in the Release workflow.

On the owner's Windows machine WebKit runs one test at a time
(`playwright.config.ts`, `2196f11`). With several WebKit pages at once,
Playwright's WebKit for Windows stopped drawing for a minute, twice, and a
test waiting for a button to hold still timed out. The traces showed no
frames at all and nothing moving on the page. CI keeps Playwright's
default.

Not used: Playwright's clock control. The tests are short enough in real
time, and real time is what they are there to check.

## The desktop layout, before saving (2026-11-16)

Since this was written, saving was built: the in-memory stand-in named
below is gone and `src/store/libraryStore.ts` took its place. See
[handoff/phase-3-progress.md](handoff/phase-3-progress.md).

The owner tried the first screen, said it works, and asked for the look of
the desktop app next: the transcript list on the left, organised in Spaces,
and Settings top right. This is out of the brief's order on purpose. The
order agreed with the owner: the layout first, on a library kept in memory,
then phase 3 puts real saving under it.

What is there, in the light theme only:

- The sidebar: "List of Transcripts" with an add button, a search box, the
  transcripts of the current Space as cards, and the Space band at the
  bottom with Select Space and New Space.
- The right side: the open transcript's title, Settings, the text box with
  Start reading, or the word being read with Stop, Pause, Restart, time left
  and percent. The band at the bottom has the speed and the two skip
  buttons.
- Dialogs for a new transcript, a new Space, the list of Spaces (switch,
  rename, delete an empty one), deleting a transcript, and Settings, which
  only says that there are no settings yet.
- Each transcript keeps its own text, speed and place. Reading picks up at
  the word it was stopped on.
- The desktop app's colours (`LIGHT_PALETTE` in its `gui/theme.py`) and its
  two fonts, Fredoka and Quicksand, copied from its `assets/fonts` with
  their SIL OFL texts into `src/ui/fonts`.
- On a screen narrower than 720 px the sidebar sits on top.

`src/store/memoryLibrary.ts` is a stand-in. It implements the part of the
`LibraryStore` contract the page uses, in memory, so a reload empties the
list. Its rules were read from `transcript_store.py` and have 15 tests, but
no golden fixtures. Phase 3 replaces it: the rules move to `src/core` with
fixtures, as [handoff/phase-3.md](handoff/phase-3.md) says, and the page
should not need to change, because it is written against the contract.

Choices made here that the desktop code was not checked for. Each is a
question for phase 3:

- A new transcript asks only for a title. The desktop asks "Blank
  transcript" or "Add from file" first. Files are phase 5.
- Typing in the text box changes the transcript at once. The desktop keeps
  a draft until it is saved.
- A changed text is read from its first word again.
- A transcript that was read to the end starts again from the first word.

Left out for now, though the desktop screenshots show them: the sort
button, the bookmark, detached window and focus buttons, the two blue
buttons under the text box, the colour pickers, the word size and Group
controls, renaming or moving a transcript, and the dark theme.

Checked: `npm run check` passes with 1168 tests in the scratch copy (Node
22). The browser tests, now six, pass in the workspace's Chrome three times
in a row, and one of them checks that the Quicksand font loads from the
site itself. Looked at by eye in Chrome at 1300 px and 380 px wide. Not run:
Firefox, WebKit, the owner's machine. The dialogs do not yet keep keyboard
focus inside them or give it back when they close. That is for phase 7.

## The handoff package

Written on 2026-11-15, so the work can go on without guessing:

- [handoff/README.md](handoff/README.md): where to start, the pattern to
  copy, and the points about working with the owner that came up in
  practice.
- One spec per phase that is not finished: the rest of phase 2, and phases
  3 to 7.
- The layer contracts as real types: `src/core/models.ts` (the saved
  shapes), `src/engine/contract.ts` (what the engine promises to the UI)
  and `src/store/contract.ts` (what the store promises to the UI). They
  were types only when written. The engine contract has its class now. `npm run check` type-checks
  them. The rules in their comments were read from the desktop code
  (`reader_display.py`, `transcript_store.py`, `storage.py`,
  `data_bundle.py`, `settings_store.py`), not run against it. The fixtures
  of phases 2 and 3 are what will prove them.

Added on 2026-11-16, before phase 3:

- `src/core/savedShapes.ts`: the desktop's file shapes (data.json and the
  bundle) as types, with its snake_case names.
- `src/store/schema.ts`: the IndexedDB database, its stores and keys, the
  record types and the two version numbers.
- In [handoff/phase-3.md](handoff/phase-3.md): "Stored data",
  "Versioning" and "Export and import rules", with three gaps in the
  desktop's `parse_data` that were checked by running it.

One thing in the contracts is a choice and not a port: the store layer
only saves and loads, and the rules for changing a library move into
`src/core` as pure functions, so they can have golden fixtures like the
rest. The desktop keeps both in `TranscriptStore`. The owner agreed to this
on 2026-11-15.

## Phase 4 so far (2026-11-17)

Step by step in [handoff/phase-4-progress.md](handoff/phase-4-progress.md).
In short:

- Pure modules with fixtures and the desktop tests replayed: `colors`,
  `settings_search`, and the theme colour tables (read out of
  `gui/theme.py` without importing it, because it needs tkinter).
- On the page: Light, Dark and System themes; guide marks and the focus
  letter offset; the surrounding-words line; the position slider with
  bookmark ticks; bookmarks; chunking, fixed and adaptive, per transcript
  and as defaults; the reading shortcuts (Space, the arrows, R, Esc, B);
  a Word size stepper; auto-fit of a flash that is too wide, and the desktop's scrollbar for one
  still too wide at 60 percent; the Settings
  window with search, Reset and Apply, as on the desktop; the Normalize
  button with Revert.
- Numbers taken from tkinter files (guide marks, the scrubber, the
  bookmark list, the fit) could not be run on the fixture machine. They
  were copied from the code and are tested with values worked out by
  hand.
- The design notes for chunking, the shortcuts and reader fit are in
  `reference/desktop-design/`.
- `npm run check` passes with 1170 tests in the scratch copy (Node 22).
  The browser tests (42 tests a browser) pass in Chrome in the workspace.
  On the owner's laptop all three browsers passed before the scrollbar.
  The scrollbar's thumb drag failed in Firefox once the drag left the
  window; that is fixed and waits for the owner's Firefox run. See the
  progress file.

Open, for the owner:

- A change made in the same instant as a reload can be lost, because the
  browser's database finishes writing a moment later. Small, not new.
  Suggested for phase 7.

## The first release

`v1.0.0` was decided on 2026-11-17, at the end of phase 4, because the brief
says the first public version could ship after phase 4 or 5 and leaves it to
the owner. It is prepared in one commit: `APP_VERSION` and `package.json` at
1.0.0, the README laid out like the desktop one, `RELEASING.md`,
`.github/workflows/release.yml`, and a test that fails when the version is
behind the newest release tag. The owner pushed the tag on 2026-11-18,
on `aebce68`. The release workflow's dry run passed first, the browser
tests in all three browsers included.

What 1.0.0 does not have, written down so nobody assumes it does:

- No offline use and no install as an app (phase 7). The brief says the site
  must work offline, so this is the main gap.
- No file import (phase 5), no reading profiles, letter spacing, dyslexia
  font, bold starts or speaker cues (phase 6).
- No note for people with a seizure or photosensitivity condition, and no
  accessibility pass (phase 7). The brief asks for the note. The desktop
  docs have none to copy. The wording is for the owner to see first.
- No browser tests in the everyday CI run at the time. CI has run them on
  every push since 2026-11-26 (see the end of the phase 2 section above).
- A web export has not been opened in the real desktop app, and the other
  way round has not been tried either.
- The 7 `npm audit` findings and Dependabot's first pull request are still
  not looked at.

## Version 1.1.0

Prepared on 2026-11-22, at the end of phase 5: `APP_VERSION`, `package.json`
and `package-lock.json` at 1.1.0. A new feature bumps the minor number, as
RELEASING.md says. Tagged by the owner on `74b3323`.

What it adds: a transcript from a file, with **+** then **Add from file…**.
Plain text, `.srt` and `.vtt` subtitles, Markdown, web pages, Word and PDF,
read in the browser and never uploaded. pdf.js is loaded only when a PDF is
picked. The written differences from the desktop are in
[handoff/phase-5-progress.md](handoff/phase-5-progress.md): Windows-1252 for
old text files, UTF-8 for web pages that name no encoding, and Word files
read with their tables, text boxes and footnotes.

What it still does not have, besides the list for 1.0.0 above (file import
aside):

- No text from a scanned PDF, which would need OCR, and no PDF that needs a
  password to open. Both are refused with the desktop's messages.
- No headers and footers from Word files, as on the desktop.
- No character maps for PDFs in Chinese, Japanese or Korean that need them.
- The open questions at the end of phase-5-progress.md.

## Version 1.2.0

Prepared on 2026-11-23, the first of the four phase 6 releases:
`APP_VERSION`, `package.json` and `package-lock.json` at 1.2.0.

What it adds:

- Letter spacing, on the Appearance tab of Settings: Off, Small, Medium
  and Large, as on the desktop. The highlighted letter stays on its spot,
  and between the words of a chunk the room is the larger of the plain
  space and twice the letter gap. Saved with the other settings.
- The flashing word and the surrounding words are drawn in Fredoka
  SemiBold, the desktop's font for them. Up to 1.1.0 they were in
  Quicksand, the font of the rest of the page.

How it was checked: the level table against fixtures from the desktop
code, and the spacing measured on screen by the browser tests in Chromium,
Firefox and WebKit. The look next to the desktop app is the owner's eye
check, which the assistant cannot do.

What it still does not have, besides the lists for 1.0.0 and 1.1.0 above:

- The rest of phase 6: the OpenDyslexic font, bold word starts, reading
  profiles and speaker cues.
- The desktop's note under Letter spacing also says the level is saved in
  reading profiles. That part waits for profiles.
- The HTML import fix that phase 5 left open.

## Version 1.3.0

Prepared on 2026-11-25, the second of the four phase 6 releases:
`APP_VERSION`, `package.json` and `package-lock.json` at 1.3.0.

What it adds:

- The OpenDyslexic font, a switch on the Appearance tab under Letter
  spacing. It changes every font on the page, not only the reader's. It
  applies when Apply is pressed, where the desktop needs a restart. The
  font files are fetched only when the switch is on. Not saved in reading
  profiles, as on the desktop.
- Bold word starts, a button next to Normalize. While it is on, the text
  box is replaced by a read-only view with the start of every word in bold,
  by the desktop's rules. The text itself never changes. It is remembered
  between visits and is not in profiles. The reader is not affected.
- Copying with bold: a copy out of the view (Ctrl+C or the browser's Copy)
  puts the plain text and HTML with the bold on the clipboard, so Word or
  an email keeps it. Ctrl+A in the view selects its text only.
- The text box follows the font switch too.

How it was checked: the font choice, the bold rules and the clipboard HTML
against fixtures made from the desktop code (13, 2,439 and 1,094 cases), the
bold rules also against Python for every Unicode character, and the page in
the browser tests, in Chromium by the assistant and in all three browsers by
the owner as each part was built. The last runs before the tag are the
owner's `npm run check` and `npm run e2e`, as RELEASING.md says. The look
next to the desktop app is the owner's eye check, which the assistant cannot
do.

What it still does not have, besides the lists for 1.0.0 to 1.2.0 above:

- The rest of phase 6: reading profiles, speaker cues and the HTML import
  fix. Letter spacing is to be saved in profiles when they exist. The font
  switch and bold word starts stay out of them, as on the desktop.
- The eye check of both features next to the desktop app. For the font:
  OpenDyslexic is much taller than Fredoka and has a wide space, so the
  guide marks and the focus letter may sit differently than on the desktop.
- No limit on very long texts for bold word starts, which the desktop has at
  4,000 characters a line. Switching it on took 2 to 4 s for 500,000
  characters in every browser the probe ran in, and 17 s in Firefox for 2
  million. Not tried in Chromium and WebKit at that size.
- Putting 500,000 characters into the text box took over a minute in Chromium
  and WebKit when the test did it with Playwright's `fill`. A bare text box on
  an empty page was as slow, so it is the browser's. A real paste was not
  measured.
- The copy into Word was not tried by hand, only what lands on the clipboard.
  The test that reads the real clipboard runs in Chromium only.
- The font files are not yet cached for offline use, and the licence texts
  are not part of the built site. Both are phase 7.
- The desktop's design note lists a French patent publication (FR1755215) about
  a look like bold word starts and says its status was never checked. It was
  not checked here either. The owner should know of it before a public
  release. This is not legal advice.

## Version 1.4.0

Prepared on 2026-11-26 and tagged by the owner on `d021786`, the third of
the four phase 6 releases:
`APP_VERSION`, `package.json` and `package-lock.json` at 1.4.0.

What it adds:

- Reading profiles, on a new Profiles tab of Settings after Appearance. A
  profile is a name and a snapshot of 18 reading settings: speed, word size
  and its step, the focus letter offset, the guide marks, the
  surrounding-words line, the pacing, skipping, the resume rewind, splitting
  long paragraphs, pausing when the slider is dragged and the letter spacing
  level. It never holds colours,
  chunking, speaker cues, the theme, the font switch or bold word starts,
  as on the desktop.
- Save current settings as a new profile, Apply, Update, Rename and Delete.
  Names are unique with capitals aside and at most 30 characters. Update and
  Delete ask first. There are no starter profiles. Saving, updating or
  applying a profile first applies any changes made in the other tabs.
- Applying a profile closes Settings, as on the desktop. A setting a profile
  does not hold is left alone.
- The sentence under Letter spacing now ends by saying the level is saved in
  reading profiles, as the desktop's does.
- Profiles are saved with the other settings and travel in an export. A
  damaged profile list is cleaned when settings are read and when a bundle
  is imported, so one bad entry never costs the rest.

How it was checked: the rules (`core/profiles.py`, `core/profile_apply.py`)
and the saved-list operations against fixtures generated from the desktop at
`eccfc89`, and the desktop's three profile test files replayed under their
Python names. The desktop's settings-store tests are replayed too, 376 of
them now. The page is covered by component tests and by browser tests in
Chromium (by the assistant) and in all three browsers (by the owner, up to
the Profiles tab with saving and applying). `npm run check` passed with 1,737
tests at the last code commit. The look next to the desktop app is the
owner's eye check, which the assistant cannot do.

What it still does not have, besides the lists for 1.0.0 to 1.3.0 above:

- The rest of phase 6: speaker cues and the HTML import fix.
- The eye check of the Profiles tab next to the desktop app, in Light and
  Dark.
- The Firefox and WebKit run of the Update, Rename and Delete tests was not
  reported when this was written. The Release workflow's dry run passed in
  all three browsers before the tag.
- The French patent note under 1.3.0 is still unchecked.

## Version 1.5.0

Prepared on 2026-11-28 and tagged by the owner on `faa0615`, the last of
the four phase 6 releases:
`APP_VERSION`, `package.json` and `package-lock.json` at 1.5.0.

What it adds:

- Speaker cues, off by default, in transcripts with names at the start of
  their lines, like "Interviewer:". Set in their own window, "Configure
  speaker cues…" on the Defaults tab of Settings, under Configure chunking.
  - A name tag with who is speaking, above the word or in the top right
    corner, also while paused.
  - A brief flash when the speaker changes, 330 ms. Left out when the
    browser asks for less motion, which the desktop does not have.
  - A chime: one for any change, or a pattern of notes for each speaker, in
    four styles, with a Listen button. The samples are the desktop's, sample
    for sample. The desktop plays them on Windows only. The web plays them
    in every browser that has Web Audio, from the first click or key press,
    since a browser allows no sound before that.
  - The speaker list of the open transcript: switch a speaker off, rename
    one, or give two the same name to make them one. Back to automatic puts
    it back.
  - Apply saves and closes the window, the owner's choice. The desktop keeps
    it open and says "Applied.".
- Importing a web page keeps the text right after a dropped script, style,
  noscript or template. The desktop loses it, which phase 5 found. A written
  difference, the owner's choice.

How it was checked: the chime code against fixtures from the desktop at
`eccfc89`, among them every chime the app plays, compared by SHA-256. All 33
come out the same in Node, Chromium, Firefox and WebKit. The 132 tests the
desktop's `test_chime.py` collects are ported under their names, and the
window's tests where they apply. The tag and flash numbers were copied from
`reader_display.py` and checked by hand and in the browser tests: where the
tag lands, the flash's 330 ms, reduced motion, and the chime reaching Web
Audio after a real click. `npm run check` passed with 2,000 tests at the
last code commit.

What it still does not have, besides the lists for 1.0.0 to 1.4.0 above:

- The ear check of the chimes next to the desktop, and the eye check of the
  tag, the flash and the window, in Light and Dark.
- A chime played in real Safari. Playwright's WebKit for Windows has no Web
  Audio, so there the browser tests check that the page stays silent without
  an error, and the sound itself in Chromium and Firefox. The samples were
  checked in WebKit's maths.
- Phase 7: offline use and caching the font files, the licence texts in the
  built site, the accessibility pass and the seizure and photosensitivity
  note.
- The French patent note under 1.3.0 is still unchecked.

## Version 1.6.0

Prepared and released by the owner on 2026-12-08, the phase 7 release:
`APP_VERSION`, `package.json` and `package-lock.json` at 1.6.0.

What it adds:

- An app icon, a manifest and a tab icon, drawn from the desktop's own icon
  at `33269d5`. The site can be installed as an app: Chrome and Edge from
  the address bar, Safari on a Mac with Add to Dock, and on a phone from the
  browser's menu or Share button.
- Offline use. After the first visit the browser keeps a copy of the whole
  site, pdf.js and the fonts included. A new version is fetched quietly and
  used once every tab of the site is closed, so reading is never
  interrupted.
- Accessibility: windows that keep the focus inside and give it back,
  darker button colours where text sits on colour, a note for screen
  readers on the reading area, and axe run on every screen and window in
  the browser tests, in Light and Dark.
- A note about flashing and seizures before reading starts, once each time
  the page is opened. Do not show again turns it off in that browser, and a
  switch on the Appearance tab of Settings turns it back on. The speaker
  cue flash comes at most once a second.
- A Licences window on the Data tab of Settings, with every licence in full,
  offline too.
- A help page, from Help in the header: the desktop's Usage and FAQ,
  adapted to the web, with a privacy part.
- New Defaults colours reach existing transcripts at the next visit, as on
  the desktop.
- Works on a phone. Phone-sized tests found three things, all fixed: the
  Settings tabs slid the window sideways on a narrow screen, the word had
  no room for its marks on a small phone, and the surrounding words started
  too high over the lower marks on every screen.
- Under the hood: a Content-Security-Policy in each built page, a copy of
  the library kept in local storage when the page is closed while a save is
  under way, Node versions required by `package.json`, the npm audit
  findings that have a fix fixed, and Dependabot giving each new major
  version its own pull request.

How it was checked: `npm run check` with 2,061 tests at the last code
commit, and the browser tests, now 395 with the phones, in Chromium,
Firefox and WebKit on the owner's machine. On 2026-12-07 every test passed
but one, a test of its own that failed in Firefox. It was fixed in
`cfa09ca`. The owner checked the live site by hand on an Android phone:
reading after the screen is locked, the chime, pasting bold, the place
after a restart, and the installed app with the network cut.

What it still does not have, besides the lists for 1.0.0 to 1.5.0 above:

- Any check on a real iPhone: Safari's sound, its silent switch, the
  separate data of an installed app and the icon on its home screen.
- The install and the offline reload in Chrome on a computer, by hand.
  The browser tests cover the offline part.
- A chime played in real Safari, as under 1.5.0.
- The French patent note under 1.3.0 is still unchecked.

## Version 1.6.1

Prepared on 2026-12-09, the phase 8 release: `APP_VERSION`, `package.json`
and `package-lock.json` at 1.6.1. It adds nothing new to use. It catches the
web version up with desktop 4.4.0 and fixes what that work showed.

What it changes:

- The fixtures are made again from desktop `197e18d` (4.4.0). The web follows
  its three reworded notes in Settings (the Word size note, the note above the
  skips and the Mark length text) and drops three colour names that nothing
  used.
- A long speaker name stays inside the reading area. The tag keeps 12 px from
  each side and the name ends with an ellipsis, above the word and in the
  corner. Before, 50 of 108 combinations of name, font, window width and Word
  size ran past the edge.
- A long bookmark name stays readable on a narrow screen. Where the name and
  the position do not fit side by side, as on a phone or in OpenDyslexic, the
  position goes under the name. Long Space names were already fine.
- The page no longer scrolls sideways by up to 6 px while reading in a window
  721 to 726 px wide. The position slider may shrink to 6rem, not 8rem.
- The help page says what happens to a long speaker, Space or bookmark name.
- Tests only, nothing a user sees: the surrounding words follow a new mark
  length while paused, at 100%, 150% and 200% display scale. The desktop had
  two faults there until 4.4.0, and the web never had them.

How it was checked: `npm run check` with 2,061 tests, the same number as
1.6.0, because the fixture tests read the fixtures. 26 new browser tests
(11 for the speaker name, 10 for long names, 3 for the mark length and 2 for
the reading row). In Google Chrome, in the cloud workspace, the desktop suite
and the Pixel 7 phone tests: 160 passed. The new tests failed before their
changes or, where the page was already right, they were checked by breaking
the code on purpose. Firefox and WebKit are run on the owner's machine.

What it still does not have, besides the lists for 1.0.0 to 1.6.0 above:

- A check against the desktop on screen of the cut speaker name and the
  bookmark row. They were measured in the page only.
- What the desktop has and the web does not yet: rename and move a
  transcript, sorting, the Stats tab, the Layout tab, the detached window,
  focus mode and selection reading. They are planned in phases 9 and 10 of
  [PARITY_PLAN.md](PARITY_PLAN.md).

## Version 1.7.0

Prepared on 2026-12-13, the phase 9 release: `APP_VERSION`, `package.json`
and `package-lock.json` at 1.7.0. It is a minor version because it adds things
to use. It brings over the library features of the desktop whose data the web
already had. The details of every step, with what was read in the desktop and
what was checked, are in [handoff/phase-9-progress.md](handoff/phase-9-progress.md).

What it adds:

- **Reading stats are recorded.** The web never recorded them: the engine
  reported each session but nothing passed it to the library. Now Stop,
  opening or adding another transcript and deleting the open one add the
  session to that transcript, as on the desktop. A read counts from 3 active
  seconds, and paused time is not counted. The running session is also
  reported when the page is hidden or closed, because a phone can drop a
  hidden tab with no warning. A session reported in parts is still one read.
- **The sort button** beside the search box, with the desktop's six orders and
  a dot on the one in use. The choice is saved. Ties keep their order, also in
  the reversed orders. The menu is drawn by the page, so it has its own
  keyboard rules and the reading keys stay out of it.
- **Rename a transcript** with a pencil button or a double click on its title.
  Enter or a click away keeps the new title, Escape gives up.
- **Move a transcript to another Space** with a button on its row, or a right
  click. The open transcript stays open and keeps reading.
- **The Stats tab** in Settings, the fifth tab: one card for each transcript of
  every Space, by time spent and then title. Its text and order are checked
  against the desktop's own code.
- **Deleting a Space asks first**, in the desktop's window, and the keyboard
  never goes ahead on Enter.
- **Renaming a Space** keeps the new name when you click away, and Escape gives
  up only the rename and leaves the window open, as on the desktop.
- **A Space in the title window.** Adding a transcript, blank or from a file,
  asks for the Space too, starting on the one you are in.
- The Select Space window has enough contrast: every name is in the ink colour
  and the current Space is told apart by size and a tint.
- The help page says all of this. Every push to `main` is published, so it was
  changed in the same commit as each feature.

Written differences from the desktop, all in the notes:

- The totals can move when the page is hidden, not only when a session ends.
  The Stats note says so. The owner can still ask for the desktop's way.
- A pencil button and a move button on each row, as well as the double click
  and the right click, because a phone has neither.
- A transcript made for another Space opens as text to edit, and is in the list
  once you go to that Space. The desktop only adds it to the list.
- The X of a Space that cannot be deleted is greyed out with its reason in the
  hover text. The desktop lets you press it and shows a message.
- The Stats tab comes after Data, and its note is the web's.

How it was checked: `npm run check` with 2,235 tests (174 more than 1.6.1),
72 files. The new tests were written first and seen failing, then every
feature was broken on purpose and each break failed a test (over 100
breaks in all, each checked to have applied). In Google Chrome in the cloud
workspace, the desktop suite and the Pixel 7 phone tests: 221 passed. Several
screens were looked at in Light, Dark and on a phone. The owner's runs in
Firefox, WebKit and the phone projects failed 11 tests along the way. In ten of
them the test was at fault, among them a race between a test's own focus and
the page's timer after a click. In one the page was: the Stats panel could not
be scrolled by the keyboard on a short phone screen, fixed with `tabIndex={0}`.
All are fixed.

What it still does not have, besides the lists for 1.0.0 to 1.6.1 above:

- A real phone dropping a hidden tab, so how often `pagehide` is missed is not
  measured. A screen reader on the new screens. A pick in the Space drop-down
  made with the arrow keys in a real browser (it was tested with a direct
  pick).
- What the desktop has and the web does not yet: the Layout tab, the detached
  window, focus mode and selection reading. They are planned in phases 10 and
  11 of [PARITY_PLAN.md](PARITY_PLAN.md).
- A sweep of the older browser tests that give a button the focus by script
  right after a click. Four did, and now wait for the page's own timer. A few
  others may, and none has failed.
- **An unexplained Firefox failure on GitHub.** The browser test "text, subtitles
  and Markdown, with an old Windows text file" (`e2e/import.spec.ts`) failed twice
  in a row on the release commit and passed on the third run. On the third file it
  picks, Firefox never opened the file picker, so the test waited for it until its
  time ran out. The same test had failed once before, in phase 9, and passed on
  rerun. It passed 20 out of 20 times in Firefox on a Windows machine, and nothing in
  the page changed between the last green run and the failing one. The cause is not
  known. The notes are in [handoff/phase-9-progress.md](handoff/phase-9-progress.md).
- **An unexplained Chrome failure in the release run.** The Release workflow of the tag
  `v1.7.0` failed in Chromium, in the sort menu's keyboard test (`e2e/sortMenu.spec.ts`,
  "the menu works with the keyboard only"): after Enter on the sort button, the menu
  was not there, so the check for the focused item ran out of its 5 seconds. The same test
  had passed in the three CI runs of the same commit. The release workflow keeps no
  report, so there is no trace. The cause is not known, and it could not be reproduced.

## Decisions

| Decision                           | Answer                                                                                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React or Svelte                    | React                                                                                                                                                                                           |
| First public version               | The page is public from phase 0, marked as early. Announce after phase 4. Decided: `v1.0.0` at the end of phase 4, the owner's call on 2026-11-17                                               |
| Hosting                            | GitHub Pages, at quitenew.github.io/rsvp-web-reader/. No custom domain, the owner's call on 2026-11-29, before the service worker ships                                                         |
| Desktop bundle compatibility       | Promise reading desktop bundles (transcripts, Spaces, positions, bookmarks). Settings and writing bundles back are extras. Confirm in phase 3                                                   |
| Detached window                    | Not now                                                                                                                                                                                         |
| File import                        | Decided on 2026-11-18, client-side only: pdf.js for PDF, own code for Word, HTML and text. See phase-5-progress.md                                                                              |
| TypeScript version                 | Pinned to 6.0.3. typescript-eslint 8.72 does not accept TypeScript 7                                                                                                                            |
| `package-lock.json`                | Written by npm, not by hand. It is the one file not reviewed line by line                                                                                                                       |
| Playwright                         | Starts in phase 2, when there is a real screen                                                                                                                                                  |
| Release guard (tag equals version) | Built with `v1.0.0`: `release.yml`, and a test for a version behind the newest tag                                                                                                              |
| Where the library rules live       | In `src/core` as pure functions with fixtures. `src/store` only saves and loads                                                                                                                 |
| Importing files                    | A fifth layer, `src/importers`, for the parts that need the browser. It imports `src/core` only, ESLint enforces it. Added in phase 5, step 4                                                   |
| Hidden tab                         | Reading holds, and goes on when the tab is shown. No resume rewind there                                                                                                                        |
| Who writes files                   | From 2026-11-15 the owner lets the assistant write into the web repo. The owner still commits and pushes                                                                                        |
| Phase 6 releases                   | Four minor versions, the owner's call on 2026-11-23: 1.2.0 letter spacing, 1.3.0 the OpenDyslexic font and bold word starts, 1.4.0 reading profiles, 1.5.0 speaker cues and the HTML import fix |
| Speaker cues window                | Apply saves and closes it, the owner's call on 2026-11-28. The desktop keeps it open                                                                                                            |
| Text after a dropped HTML element  | Kept, a written difference from the desktop. The owner's call on 2026-11-23, built on 2026-11-28                                                                                                |
| Updates of the offline site        | Quietly: a new version is fetched in the background and used once every tab of the site is closed. The owner's call on 2026-11-29                                                               |
| Help page                          | The desktop's Usage and FAQ, adapted to the web, with a short privacy part. The owner's call on 2026-11-29                                                                                      |
| Phase 7 release                    | `v1.6.0`, the owner's call on 2026-11-29. Released on 2026-12-08                                                                                                                                |
| Note about flashing                | Start reading answers it for one visit. Do not show again turns it off in that browser, and a switch in Settings turns it back on. The owner's call on 2026-12-01                               |
| Closing during a save              | A copy of the library in local storage, used on the next visit if newer. The owner's call on 2026-12-01                                                                                         |
| Dependabot                         | Minor and patch grouped, each new major alone, `@types/node` majors by hand with `.nvmrc`. The owner's call on 2026-12-01                                                                       |
| Phone checks                       | Playwright's copies of a Pixel 7 and an iPhone SE in the browser tests, and the owner's own Android phone by hand. The owner's call on 2026-12-07                                               |
| Browser tests in CI                | On every push since 2026-11-26, and the deploy waits for them. WebKit one test at a time on the owner's Windows machine                                                                         |
| Work after the brief               | A plan in [PARITY_PLAN.md](PARITY_PLAN.md), kept up to date, one phase at a time, the owner confirming each. The owner's call on 2026-12-08                                                     |
| Desktop pin                        | `197e18d` (4.4.0) for all the fixtures since 2026-12-08. Before that `8112ff1` and `eccfc89`, both 4.1.1. The icons stay at `33269d5`. The owner's call on 2026-12-08, by starting phase 8      |
| Phase 8 release                    | `v1.6.1`, a patch version, because nothing new is added. Set in the plan on 2026-12-08, prepared on 2026-12-09                                                                                  |
| Slider floor in the reading row    | 6rem, not 8rem, so the row fits at 721 px, where the wide layout starts. Found in step 3, fixed in step 5                                                                                       |
| Phase 9 release                    | `v1.7.0`, a minor version, because it adds features. Named in the plan for phase 9, prepared on 2026-12-13                                                                                      |
| Stats when the page is hidden      | The running session is reported when the page is hidden or closed, for phones that drop hidden tabs. A read still counts once. A written difference, the owner may ask for the desktop's way    |
| Sort menu                          | Drawn by the page and not a native `select`, to look like the desktop's pop-up menu. It has its own focus kind so the reading keys stay out of it. Step 2 of phase 9                            |
| Space in the title window          | A transcript made for another Space goes there. The page stays in its Space and the transcript still opens as text to edit. The owner's call on 2026-12-11                                      |
| Deleting a Space                   | Asks first, in the desktop's window, and a rename kept by a click away. The owner left it to the assistant, decided on 2026-12-11                                                               |

## Versions in use

Exact versions are pinned in `package.json`. Looked up on the npm registry on
2026-11-15: Vite 8.3.8, React 19.3.1, TypeScript 6.0.3, Vitest 5.1.0, ESLint
10.15.0, typescript-eslint 8.72.2, Prettier 3.10.1, jsdom 31.0.1, Testing
Library for React 16.3.3. Node 24 in CI (`.nvmrc`).

## Traps found while reading the desktop code

These are not in the brief. Phase 1 handles all of them in
`src/core/pythonText.ts`, and [PORTING.md](PORTING.md) has the full table.

- **Rounding.** Python's `round()` rounds a half to the nearest even number,
  `Math.round` rounds it up. `wpm_to_delay_ms(192)` is 312 in Python. Core
  needs its own round-half-to-even helper, used wherever the Python calls
  `round()`.
- **Whitespace.** `str.split()`, `str.strip()` and `\s` in Python do not agree
  with JavaScript's `\s` and `trim()` on every character (the byte order mark
  and a few control characters differ).
- **Letters and digits.** `str.isalnum()` and `\d` are Unicode-aware in
  Python. In JavaScript `\d` is ASCII only.
- **`$` in a multi-line regex.** Python stops only before `\n`. JavaScript
  also stops before `\r` and two rare line separators.
- **Counting characters.** Python counts code points. Use `Array.from` or a
  `for...of` loop, never `.length` on a string, and never `Intl.Segmenter`,
  which counts something else again.
- **Python version.** The desktop app targets Python 3.13. Its Unicode tables
  are newer than Python 3.11's, so generate fixtures with 3.13 and record the
  Python and Unicode versions inside each fixture file.

## Desktop modules the brief's table leaves out

- `models`: becomes the core types.
- `app_info`: `src/core/appInfo.ts`, done.
- `colors`, `settings_search`: ported in phase 4 (`src/core/colors.ts`,
  `src/core/settingsSearch.ts`), with fixtures and the desktop tests.
