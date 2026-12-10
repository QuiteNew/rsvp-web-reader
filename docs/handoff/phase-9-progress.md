# Phase 9 progress: the library features whose data already exists

Where phase 9 stands, so the work can carry on after a break. The plan is in
[../PARITY_PLAN.md](../PARITY_PLAN.md), section 6. Phase 8 ended with `v1.6.1`,
tagged by the owner on 2026-12-09. The owner then said to go on with phase 9. It
ends with release 1.7.0.

| Step                                     | State                                  |
| ---------------------------------------- | -------------------------------------- |
| 1. Record the session stats              | Done, see Step 1                       |
| 2. T12, the sort button                  | Done, see Step 2                       |
| 3. T9, rename a transcript               | Not started                            |
| 4. T10, move a transcript to a Space     | Not started                            |
| 5. S7, the Stats tab                     | Not started                            |
| 6. T1 and T15, the two small differences | Not started. The owner left them to me |

## What the desktop project has for these features

No design notes: sorting, stats, and renaming and moving transcripts never got
one. The owner pointed to the user guide and the code, and the desktop was read at
`197e18d` (read only, a scratch clone). Where each rule lives:

- Stats: `core/transcript_store.py` (`add_session_stats`, and
  `MIN_ACTIVE_SECONDS_TO_COUNT_AS_READ = 3`), `core/models.py`,
  `gui/components/reader_display.py` (`finalize_session`, the word and time
  counters), `gui/components/canvas.py` (who stops the reader), and
  `gui/components/settings_window.py` (`_build_stats_tab`).
- Sort: `core/transcript_sort.py`.
- Rename and move: `core/transcript_store.py` (`set_transcript_title`,
  `set_transcript_space`), `gui/components/transcript_list_body.py`,
  `gui/components/move_transcript_dialog.py`, and `gui/app.py`.

## Step 1, part 1: record the session stats (2026-12-09)

The first plan said the reader already records times read, words read and time
spent. Reading the code showed it does not. The engine builds the numbers and hands
them to `onSessionStats`, and the store has `addSessionStats` with the desktop's
rules, replayed from the desktop's own store tests. But `App.tsx` gave the engine
only `onNewSpeaker`, so nothing ever called the store. A probe made it plain: after
4.5 seconds of reading the position was 22 and the totals were 0, 0 and 0.

What the desktop does:

- A session is reported when it ends: Stop, opening another transcript (adding one
  opens it, so that too), deleting the open one, and closing the app. Pausing
  reports nothing, and paused time is not counted.
- The store adds the words and the rounded seconds every time. A read is counted
  only when the session had 3 active seconds or more.
- When the open transcript is deleted, the desktop clears its current transcript
  before it stops the reader, so that last report goes nowhere. The web reports and
  then deletes, which comes to the same.

What changed, in `src/ui/App.tsx` only:

- A ref holds the id of the transcript whose session the engine holds. The engine
  does not know it.
- `onSessionStats` adds the numbers to that transcript with `store.addSessionStats`.
- The engine reports from inside `load()` and `unload()`, before it takes the next
  session. So the id is set just after `load()` and cleared just after `unload()`,
  in the three places the page loads a session (opening a transcript, Start reading,
  the transcript that comes back after a reload) and in Stop. Setting it earlier
  would put a session on the wrong transcript.

How it was checked:

- 8 new unit tests in `src/ui/sessionStats.test.tsx`, on the real page with a fake
  clock: Stop adds one read, the words and the seconds; a session of 2 seconds is
  not a read but its words and time stay; two sessions add up; pausing reports
  nothing and paused time is not counted; opening another transcript, and adding
  one, report to the one that was read and not to the other; deleting the open
  transcript puts nothing on another; and a transcript that came back after a
  reload is read and reported like any other. The numbered words (`w1`, `w2`, ...)
  let the test read the words read off the screen. Before the change 6 of the 8
  failed, with every total at zero. The other 2 guard what could go wrong later.
- Broken on purpose, each put back: the id set before the old session is unloaded
  (2 failed, the ones about leaving a transcript), Start reading not setting the id
  (7 failed), the reload path not setting the id (1 failed), and Stop clearing the
  id before unloading (5 failed). A fifth break used a name that does not exist and
  proved nothing, so it was left out. A test that could not fail in any break (a
  session already reported is not reported again) was dropped, because leaving and
  coming back loads a fresh session. The double report risk comes with part 2, and
  is tested there.
- `npm run check`: 2,069 tests (2,061 and the 8), and a build.
- Google Chrome: the whole desktop suite and `e2e/phone.spec.ts` as a Pixel 7, 160
  passed. Not run: Firefox and WebKit (the owner's machine).

## Step 1, part 2: the page closing (2026-12-09)

A tab is closed or put away with no warning, and then the session that was running is
lost. The desktop reports it from its close handler (`flush_active_session_stats`).
The web has no such handler, so it reports from the same two places the page already
uses to save: `pagehide`, and the page becoming hidden, which is the only warning a
phone gives before it may drop a tab.

What changed:

- `src/ui/App.tsx`: when the page is hidden or goes away, the session being read is
  reported (`engine.finalizeSession()`) just before the library is written. The
  session is not ended. If the page is shown again, reading carries on, and the rest
  of the session is reported later.
- `src/core/library.ts`: `addSessionStats` has a fifth argument,
  `secondsAlreadyReported`, 0 when left out. A read is counted when the seconds
  already reported and the seconds now reach 3, and not before. With 0 it is the
  desktop's rule exactly, so the desktop's store fixtures still pass unchanged. The
  store (`contract.ts`, `libraryStore.ts`) passes it on.
- `src/ui/App.tsx` keeps the seconds already reported with the id of the transcript
  being read, one value that is replaced whenever a session is loaded or unloaded. A
  report with no words and no seconds, as when the page is hidden and then goes away,
  is left out, so nothing is saved for nothing.

Why not report only on `pagehide`, as the desktop does on close: on a phone a hidden
tab can be dropped with no `pagehide`, and the session would be lost without a trace.
The cost of reporting on hide is that a person who leaves the tab and comes back in
the middle of a session now has the totals move earlier than the desktop's would. The
count is still one read for the session, which is why the store rule needed the extra
argument. Without it, two reports of 4 seconds would have counted two reads, and two
reports of 2 seconds would have counted none.

How it was checked:

- 5 new unit tests in `src/core/sessionParts.test.ts` for the store rule (one report
  is the desktop's rule, 3 seconds is a read and 2.9 is not, two parts of 2 seconds
  are one read, a later part does not count again, parts that never reach 3 seconds
  are not a read), and 4 new tests in `src/ui/sessionStats.test.tsx` (the page going
  away reports the running session, hiding it reports too and a read is not counted
  twice on coming back, a session in two short parts is one read, a paused session is
  reported when the page is left). Before the change 5 of the 9 failed. The other 4
  guard the new rule and were checked by breaking it.
- Broken on purpose, each put back: the part reported without the seconds before it (2
  failed), the total of reported seconds never updated (2 failed), no report on
  `pagehide` (1 failed), no report on hide (2 failed), and the store counting a read in
  every part that reaches 3 seconds (4 failed). A sixth break, a new session starting
  with the old one's seconds, passes because a new session always starts from a cleared
  value, so it is the same code. The skip of an empty report changes no totals, so no
  test can see it.
- `npm run check`: 2,078 tests (2,069 and the 9), and a build.
- Google Chrome: the whole desktop suite and `e2e/phone.spec.ts` as a Pixel 7, 160
  passed. Not run: Firefox and WebKit (the owner's machine). Not tried: a real phone
  dropping a hidden tab, so how often `pagehide` is missed is not measured.

Written difference from the desktop: the totals can move when the page is hidden, not
only when a session ends. Settings will say so on the Stats tab.

## Step 2: the sort button (2026-12-10)

What the desktop has, read from `gui/components/transcript_list_body.py` and
`tests/test_transcript_sort.py`: a button with two arrows beside the search box.
It opens a menu of the six orders with a dot beside the one in use. The list is
searched first and then sorted. It is one order for all Spaces, it is saved, and
the search text is not. Ties keep their order, in the reversed orders too.

What was already on the web: the six orders and the ties rule in
`src/core/transcriptSort.ts` (golden fixtures), and the saved choice in the settings
(`transcriptSort`, read through `knownSort`). Only the button and the menu were
missing.

What changed:

- `src/ui/Sidebar.tsx`: the search box and the button are one row. The list is
  filtered and then sorted with `sortTranscripts`. The sidebar takes `sort` and
  `onSortChange`, and `App.tsx` passes the saved order and saves a new one with
  `settings.set('transcriptSort', ...)`. The store already writes nothing when the
  value is the same.
- `src/ui/PopupMenu.tsx` (new): a small menu where one choice is in use. Each item
  is a button with `role="menuitemradio"`, so a click, Enter and Space all pick it.
  The keyboard starts on the order in use, the arrows go round, Home and End jump,
  Escape and Tab close it, a press beside it closes it, and after the keyboard was
  used the focus goes back to the button. It is written so the move menu in step 4
  can use it.
- `src/core/shortcuts.ts`: a new focus kind, `menu`, with no shortcuts in it. Without
  it the arrows in the menu would change the reading speed and Escape would stop the
  reading, because the page listens for those keys everywhere. `useShortcuts.ts`
  gives a key press inside `role="menu"` that kind.
- `src/ui/usePointerLetsGoOfFocus.ts`: leaves a menu alone, like a dialog. After a
  click the page takes the focus off a button so Space keeps pausing. A click on the
  sort button puts the focus on a menu item, and that timer would have taken it off
  again, so the arrows had nowhere to go.
- `src/ui/Icons.tsx`: the two arrows are drawn as an SVG. The desktop uses a text
  symbol, and a font may not have it.
- `help.html`: a paragraph on sorting, and the list of what the web does not do no
  longer says there is no sorting. Every push to `main` is published, so the help
  page has to be right with this commit.

Choice made here: the menu is drawn by the page and is not a native `select`. A
`select` would not look like the desktop's pop-up menu, and a button with two arrows
is what the desktop has. The cost is the keyboard rules above, which are written and
tested. Not done: typing a letter to jump to an item. The menu has six items.

How it was checked:

- 45 new unit tests: 1 in `src/core/shortcuts.test.ts`, 32 in `src/ui/Sidebar.test.tsx`
  (each order against the desktop's expected ids, ties, search then sort, the six
  labels, the tick, picking, closing by button and by a press beside, all the keys)
  and 12 in `src/ui/sidebarSort.test.tsx` (the saved order, reload, an odd saved
  value, nothing written when the order in use is picked, and the reading shortcuts
  while the menu is open). With the old source put back, 40 of the 45 failed. The
  other 5 describe what the list already did, such as oldest first and ties.
- 6 new browser tests in Chrome: 5 in `e2e/sortMenu.spec.ts` (reload, the keyboard
  only with real Enter and Space, the reading keys staying out of the menu, a click
  beside it, and the menu whole, uncovered and passing axe) and 1 in
  `e2e/phone.spec.ts` (the menu on a Pixel 7: inside the screen, tap targets of at
  least 24 px, and the last item tappable).
- Broken on purpose, each put back: 15 changes to the logic and the page (the shortcut
  rule ignoring the menu, the key lookup not seeing the menu, the pointer timer, no
  focus return, no outside press, every item a Tab stop, Up not going round, Escape not
  closing, the keyboard starting on the first item, no sorting, the order not saved,
  the saved order ignored, the search cleared on a pick, a reversed order that is the
  forward one turned round, a wrong tick). Each failed at least one test. Four changes
  in the browser: the shortcut lookup and the pointer timer (1 failed each), the menu
  hung from the left edge (the phone test failed, 617 px on a 412 px screen), and the
  menu behind the page (2 failed, every item covered). An earlier try at the last two
  was mangled by my own script and was run again properly.
- `npm run check`: 2,123 tests (2,078 and the 45), and a build.
- Google Chrome: the whole desktop suite and `e2e/phone.spec.ts` as a Pixel 7, 166
  passed. Looked at in screenshots: desktop light and dark, and the phone. Not run:
  Firefox and WebKit (the owner's machine), a real phone, a screen reader.

Still to do at the release: the README file tree needs `PopupMenu.tsx`, and the
README and STATUS need a line for sorting.
