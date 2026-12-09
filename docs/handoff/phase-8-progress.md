# Phase 8 progress: catching up with desktop 4.4.0

Where phase 8 stands, so the work can carry on after a break. The plan is in
[../PARITY_PLAN.md](../PARITY_PLAN.md), section 6. Phase 7 was called done by the
owner on 2026-12-08, after `v1.6.0`. The owner started phase 8 the same day. It
ends with release 1.6.1.

| Step                                                  | State                  |
| ----------------------------------------------------- | ---------------------- |
| 1. Re-pin to desktop `197e18d`, fixtures made again   | Done, see Step 1 below |
| 2. R13: a long speaker name inside the reading area   | Done, see Step 2 below |
| 3. C6: long bookmark names and Space names            | Done, see Step 3 below |
| 4. The surrounding words when the mark length changes | Done, see Step 4 below |
| 5. Help page and notes, then release 1.6.1            | Done, see Step 5 below |

## Step 1: re-pin to `197e18d` (2026-12-08)

The desktop app is at version 4.4.0 now. The fixtures were made from two older
commits: `8112ff1` (4.1.1) for the early modules and `eccfc89` (4.1.1) for the
later ones. All 30 fixture files now come from `197e18d`, in one run.

What was run:

- Python 3.13.18 in a virtual environment outside both repositories, with the
  packages pinned in the desktop's `requirements.txt`. lxml is 6.1.3 with libxml2
  2.14.6, the same as `importers.json` recorded before. Unicode 15.1.0.
- `python -B tools/fixtures/generate.py --desktop ... --out ...`, twice, into two
  scratch folders. The two runs are byte for byte the same (`diff -r`).
- The desktop clone was only read. It is a scratch clone at `197e18d`. `git
status` there stays clean. The one `__pycache__` in it (in `store/`) was there
  before this run and Git ignores it.

What came out:

- **28 of the 30 files differ only in their `meta` line**: the commit and the
  version. The cases are the same.
- **`settings_view.json` has three changed texts** and **`theme.json` has three
  colour names fewer**. Those are the only real differences, and the port had
  them as they were in 4.1.1.
- The four tables the script writes into `src/core` (lower case, case folding,
  digits, printable characters) are byte for byte the same as before.
- 7 of the 618 desktop store tests are recorded as not passing. They are the same
  7 as in the committed fixtures: they open the real app window, and this machine
  has no Tk. Nothing there changed.

The three texts (desktop commit `7f2493d`, "Fixed the wording of three notes in
Settings"):

| Where                    | Was                                                          | Is now                                                                                |
| ------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| The note under Word size | Changes for the WPM slider take effect after clicking Apply. | Changes to the speed, the colours and the word size take effect after clicking Apply. |
| The note above the skips | ...to the current transcript and all future ones             | The same, with a full stop at the end                                                 |
| The Mark length text     | ...scaling with the Word Size setting above                  | ...with the Word size setting above                                                   |

The colour names (desktop commit `bb18459`, "Removed three colour names nothing
used"): `cocoa_ink_light`, `text_on_light` and `text_on_dark` are gone from the
light and the dark palette. The web page does not use them either, which a search
of `src`, the style sheets and the browser tests confirmed, so they were removed
from `src/core/theme.ts` too.

What changed in the repository:

- `fixtures/core/*.json`: all 30, made again.
- `src/core/settingsView.ts`: the three texts.
- `src/core/theme.ts`: the three names, in both palettes.
- Nothing else. No test needed to change, because the tests read the fixtures.

How it was checked:

- `npm run check` passes: ESLint, Prettier, TypeScript, 2,061 tests (the same
  number as before), and a build.
- Broken on purpose, one at a time, each made a test fail and was put back: a
  removed colour name added back to the light palette (the palettes test), the old
  Word size note (the notes test), the full stop taken off the skip note (the notes
  test), and "Word Size" with a capital S (the entries test).
- The browser tests for Settings, the themes, accessibility, the smoke tests and
  the help page, in Google Chrome: 23 passed.

Not run: Firefox and WebKit (the owner's machine), and the desktop's own test
suite (it needs Tk).

Written differences from the desktop: none new.

## Step 2: R13, a long speaker name (2026-12-08)

The question: does the web's name tag run past the reading area, as the
desktop's did before 4.4.0 (desktop commit `211dfea`, "Kept the speaker name
tag inside the reading area")? Yes, it does. The first guess was wrong, so the
way it was found is written down.

- The first browser tests used a name of 30 letters in a 900 px window at Word
  size 96, and passed with no change. That did not prove the page was fine. The
  label ("Featherstonehaugh Cholmondeley:") is flashed as a word too, so
  auto-fit shrinks the word to fit it, and the tag is half that size, which fit.
- A sweep in Chrome measured it: 3 names (a normal long one, 30 capital Ws,
  30 Ms), standard font and OpenDyslexic, windows 390, 600 and 900 px wide,
  Word sizes 32, 64 and 96, the tag above the word and in the corner. 108 runs,
  50 ran past the edge. Auto-fit never draws the word under 60% of its size.
  Past that the tag keeps its half size and the name can be wider than the area.
  One example: "Featherstonehaugh Cholmondeley" on a 390 px phone at size 96 is 450
  px wide in an area 350 px wide. In OpenDyslexic the same name overflows at
  size 64.
- The change: the tag keeps 12 px from the left and the right of the reading
  area (`SPEAKER_TAG_SIDE_MARGIN_PX`, the desktop's number) and a name that does
  not fit ends with an ellipsis. The tag above the word has `left` and `right`
  at 12 px. The tag in the corner has a maximum width of the area less 24 px.
  `.speakerTag` has `overflow: hidden` and `text-overflow: ellipsis`.
- It differs from the desktop in how: the desktop cuts the name in code
  (`FittedText`) and fits it again only when the name, the size or the row width
  changes. The page lets CSS do it, so it follows the width with no code. The
  whole name stays in the page, so a screen reader reads all of it. Not checked
  against the desktop on screen. When the words are slid sideways the tag above
  the word slides with them, as before, so the margins hold when they are not.
- The help page says that a name too long for the reader is cut with an
  ellipsis, as the desktop's usage guide does.

How it was checked:

- 11 new browser tests in `e2e/speakerCues.spec.ts`: four cases that were too
  wide (capital Ws at 900 px, the long name on a 390 px phone at size 96, and in
  OpenDyslexic at 390 px and size 64 and at 600 px and size 96), each with the tag
  above the word and in the corner, a short name shown whole, and a cut name
  shown whole again when the window gets wider, in both positions. Before the
  change 9 of the 11 failed.
- Broken on purpose after the change, each made tests fail and was put back: no
  `text-overflow: ellipsis` (8 failed), the tag above the word back to `left: 0`
  and `right: 0` (5 failed), the corner tag without its maximum width (5 failed).
- `npm run check`: 2,061 tests, the same number. The one unit test that holds the
  desktop's numbers has the new margin in it.
- Google Chrome: the whole desktop suite, 138 passed. `e2e/phone.spec.ts` as a
  Pixel 7 in Chrome, 7 passed. The speaker cue, help and accessibility specs
  again after the help sentence: 30 passed.

Not run: Firefox and WebKit, and Playwright's own WebKit phone (the owner's
machine).

## Step 3: C6, long bookmark names and Space names (2026-12-08)

The question: can a long name push something out of sight in the Bookmarks list,
the Select Space list or the Space band under the transcripts?

A sweep in Chrome measured it before any test was written: bookmark names (a
normal long one, 44 capital Ws, emoji, Cyrillic, a short one, none), Space names
(a normal long one, 80 capital Ws, emoji), both fonts, and windows 320, 360, 390,
600, 721, 900 and 1280 px wide, on a text of 120,000 words so that the position
reads "word 120,000 of 120,000".

- **Space names were fine** everywhere: cut with an ellipsis, the buttons in
  place, nothing scrolling sideways. Nothing was changed for them.
- **Bookmark names were not, on narrow screens.** The position never shrank, so
  the name got what was left. At 320 px the position was clipped and the name had
  no room at all, and the same at 360 px in OpenDyslexic. At 390 px in
  OpenDyslexic the name was gone too. At 360 px in the standard font it had 24 px.

The change is CSS only, in `src/ui/Dialog.module.css`. The name asks for 6rem at
least. When that does not fit beside the position, the position goes under the
name, and on the narrowest screens it may wrap itself rather than be cut. A
shorter name takes only its own width, so the position still follows right after
it. The desktop keeps both on one line, which it can, because its window has one
width.

What looks different from 1.6.0:

- Phones: the position is under a long name.
- OpenDyslexic, at any width: the position is under a long name, because beside
  it the name had 56 px, which showed about three letters.
- The standard font from 600 px up: no change.

How it was checked:

- 10 new browser tests in `e2e/longNames.spec.ts`. Before the change 6 failed.
  The 4 that passed are the short bookmark name and the three Space name tests,
  which guard what already worked.
- Broken on purpose, eight ways, each put back: no wrapping on the row, the name
  asking for its full width, no `max-width` on the name, no ellipsis on the
  bookmark name, a position that may not wrap, no ellipsis in the Space list, a
  Space name that may not shrink, no ellipsis in the Space band. Each made a test
  fail. The `max-width` break passed at first: the test measured the gap from the
  name's box, which had stretched. It measures from the letters now.
- The help page says what happens to a long name, in the Spaces and the Bookmarks
  parts.
- `npm run check`: 2,061 tests, the same number, and a build.
- Google Chrome: the whole desktop suite, 148 passed. `e2e/phone.spec.ts` as a
  Pixel 7 in Chrome, 7 passed.

Not run: Firefox and WebKit, and Playwright's own WebKit phone (the owner's
machine). Not checked against the desktop on screen.

Seen on the way, not changed:

- While reading, in a window 721 to 726 px wide, the page scrolls sideways by up
  to 6 px, because the Bookmarks button in the row sticks out. It happens with
  any names. Fixed in step 5.
- The desktop has two commits after the pin `197e18d`: test fixes, and the next
  word's timer cancelled when the reader is destroyed. Nothing a user sees.

Written differences from the desktop: where a long name would get less than 6rem
beside the position, on a phone or in OpenDyslexic, the position is under the
name, not after it.

## Step 4: the surrounding words when the mark length changes (2026-12-08)

The desktop had two faults here until 4.4.0. A new mark length moved the marks
but left the surrounding words where they were until the next word, and on a
scaled display the words started part way down the marks.

The web has neither, so nothing in `src/` changed. The words and the marks are
placed from the same CSS value, in CSS pixels. What was missing was a test.

- 3 new browser tests in `e2e/marks.spec.ts`, one each at 100%, 150% and 200%
  display scale. With the ticks on and a 96 px word: read, pause, make Mark length
  60% in Settings, and read on. The words move down 24 px while still paused, and
  the longer marks then end 8 px above them.
- They passed at once, so they were checked by breaking the code on purpose, each
  put back: the words using a fixed length (the three failed, and one older test),
  the words learning the new length only when the marks next show, which is the
  desktop's fault (the three failed), the words moving up when the marks are
  hidden (the three failed), and the length divided by the display scale (150% and
  200% failed, 100% passed, as it should).
- The help page needs nothing for this: nothing a user sees changed.
- `npm run check`: 2,061 tests and a build. Google Chrome with the phone tests:
  158 passed. Not run: Firefox and WebKit.

## Step 5: the sideways scroll, the notes and release 1.6.1 (2026-12-09)

**The sideways scroll at 721 to 726 px.** Seen in step 3, and fixed here. While
reading, in a window 721 to 726 px wide, the page scrolled sideways by up to 6 px.

- Measured first, in Chrome: the Bookmarks button ended at 727 px at every one of
  those widths, so the row needed 727 px and the wide layout starts at 721 px. The
  range was the same in the standard font and in OpenDyslexic, and with a time left
  of "1m 00s" and of "6h 40m", so the font and the readout do not matter.
- The cause: the position slider is the one thing in the row that can shrink, and
  its floor (`min-width` on `.scrubSlot`) was 8rem, which is 128 px. At 721 px it was
  already at that floor, so the row was 6 px too wide.
- The change: that floor is 6rem, in `src/ui/App.module.css`. The slider is at
  least 96 px wide at 721 px. Nothing else changed.
- The test first: `e2e/toolbarFit.spec.ts`, 2 tests (standard font and
  OpenDyslexic). Each goes through every width from 721 to 800 px with a text so
  long that the time left has hours in it, and checks that the page does not scroll
  sideways and that the slider is at least 80 px wide. Before the change both
  failed, with 6 px at 721 px. After it both pass. With the old CSS put back they
  fail again, so the test does hold the fix.
- One trap on the way: `vite preview` serves the built `dist`, so the first run
  after the CSS change still failed until the page was built again.

**The help page and the notes.** The help page already says what happens to a long
speaker name (step 2) and to long Space and bookmark names (step 3). Nothing a
user sees changed since, so it needed nothing more. README and RELEASING needed
nothing: no feature was added and the release steps are the same.
`docs/STATUS.md` has a new "Version 1.6.1" section and two new rows under
Decisions, and this file and PARITY_PLAN.md are up to date.

**The release.** `APP_VERSION` in `src/core/appInfo.ts`, `package.json` and the
two version lines at the top of `package-lock.json` are 1.6.1. It is a patch
version because it adds nothing new to use. The version was bumped last, as
RELEASING.md says.

How it was checked:

- `npm run check`: ESLint, Prettier, TypeScript, 2,061 tests, and a build.
- Google Chrome, in the cloud workspace: the whole desktop suite and
  `e2e/phone.spec.ts` as a Pixel 7, 160 passed.

Not run: Firefox and WebKit, and Playwright's own WebKit phone (the owner's
machine). Not run: the Release workflow, which the owner does after the tag.
