# Phase 8 progress: catching up with desktop 4.4.0

Where phase 8 stands, so the work can carry on after a break. The plan is in
[../PARITY_PLAN.md](../PARITY_PLAN.md), section 6. Phase 7 was called done by the
owner on 2026-12-08, after `v1.6.0`. The owner started phase 8 the same day. It
ends with release 1.6.1.

| Step                                                  | State                  |
| ----------------------------------------------------- | ---------------------- |
| 1. Re-pin to desktop `197e18d`, fixtures made again   | Done, see Step 1 below |
| 2. R13: a long speaker name inside the reading area   | Done, see Step 2 below |
| 3. C6: long bookmark names and Space names            | Not started            |
| 4. The surrounding words when the mark length changes | Not started            |
| 5. Help page and notes, then release 1.6.1            | Not started            |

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
