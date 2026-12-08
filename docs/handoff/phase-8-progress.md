# Phase 8 progress: catching up with desktop 4.4.0

Where phase 8 stands, so the work can carry on after a break. The plan is in
[../PARITY_PLAN.md](../PARITY_PLAN.md), section 6. Phase 7 was called done by the
owner on 2026-12-08, after `v1.6.0`. The owner started phase 8 the same day. It
ends with release 1.6.1.

| Step                                                  | State                  |
| ----------------------------------------------------- | ---------------------- |
| 1. Re-pin to desktop `197e18d`, fixtures made again   | Done, see Step 1 below |
| 2. R13: a long speaker name inside the reading area   | Not started            |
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
