# Phase 9 progress: the library features whose data already exists

Where phase 9 stands, so the work can carry on after a break. The plan is in
[../PARITY_PLAN.md](../PARITY_PLAN.md), section 6. Phase 8 ended with `v1.6.1`,
tagged by the owner on 2026-12-09. The owner then said to go on with phase 9. It
ends with release 1.7.0.

| Step                                     | State                                         |
| ---------------------------------------- | --------------------------------------------- |
| 1. Record the session stats              | Done, see Step 1                              |
| 2. T12, the sort button                  | Done, see Step 2                              |
| 3. T9, rename a transcript               | Done, see Step 3                              |
| 4. T10, move a transcript to a Space     | Done, see Step 4                              |
| 4b. Select Space window contrast         | Done, see Step 4b                             |
| 5. S7, the Stats tab                     | Done, see Step 5                              |
| 6. T1 and T15, the two small differences | Decided to build both, in three small commits |
| 6a. T15, ask before a Space is deleted   | Done, see Step 6a                             |
| 6b. T15, a click away keeps a rename     | Done, see Step 6b                             |
| 6c. T1, a Space in the title window      | Done, see Step 6c                             |
| 7. The notes and release 1.7.0           | Notes done, see Step 7. Version bump next     |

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

## Step 3: rename a transcript (2026-12-10)

What the desktop does, read from `gui/components/transcript_list_body.py`,
`gui/app.py` (`_handle_rename_requested`) and `tests/test_sidebar_rows.py`:

- A double click on the title starts it. The first press of that double click is an
  ordinary click, so the transcript opens too.
- The title becomes a box with the current title in it, all of it selected.
- Enter or the box losing the keyboard saves. Escape gives up. Doing either one twice
  is safe.
- The new title is `strip()`ped. It is saved only if it is not empty and not the
  title it already has. The box goes away in every case.
- There is no length limit. The header follows when the renamed transcript is the
  open one, and a reading that is going on is left alone. Escape in the box must not
  also stop the reading. The row does not change size while it is edited, and the X
  stays.

What was already on the web: `setTitle` in `src/core/library.ts` and in the store.
The store had no way to reach it from the page.

What changed:

- `src/ui/Sidebar.tsx`: each row has a pencil button, and a double click on the title
  does the same. The title is swapped for a small box (`RenameField`), made for one
  edit and thrown away after it. It starts with all the text selected. A `finished`
  flag makes Enter and then a blur, or Escape and then a blur, count once. Without
  it, a browser that sends a blur when the focused box is removed would save the
  text that Escape had just given up. The trimming is `pyStrip`, Python's `strip()`,
  where the other title boxes of the page use JavaScript's `trim()`. The two differ
  on a few odd characters, and this one is the desktop's rule. Enter and Escape give
  the keyboard back to that row's pencil. Leaving by a click does not, because the
  keyboard went where the person sent it.
- `src/ui/App.tsx`: `onRename` calls `store.setTitle`. The header already reads the
  title from the store.
- `src/ui/App.module.css`: the pencil sits to the left of the X, and the title button
  has more room on the right for both. The box has the same size and border as the
  title button, so the rows below do not move. The X stays visible.
- `help.html`: a paragraph on renaming, and the list of what the web does not do says
  only that a transcript cannot be moved to another Space.

Written difference from the desktop: a pencil button as well as the double click. A
phone has no double click, and the Spaces and bookmarks already use a pencil.

Also noted: the page's other title boxes (adding a transcript, naming a bookmark) trim
with JavaScript's `trim()`, which is not exactly Python's `strip()`. That is old and
was left alone. Only the rename uses `pyStrip`.

The shortcut system needed nothing. A text box is already a place where no reading
shortcut acts, so Space, the arrows and the letters are letters there, and Escape
only gives up the rename.

How it was checked:

- 30 new unit tests: 20 in `src/ui/Sidebar.test.tsx` (the row on its own: the pencil,
  the double click, Enter, a blur, Escape, empty and unchanged titles, Python's
  trimming, a 500 character title, going from one row to another, the new order and
  the search, and where the keyboard goes) and 10 in `src/ui/renameTranscript.test.tsx`
  (the whole page: the header, the saved library, a reading that goes on, the reading
  keys in the box, a mouse click). The list helpers in `Sidebar.test.tsx`,
  `sidebarSort.test.tsx` and `App.test.tsx` now skip the pencil buttons. The tests were written first. At
  the first run 24 of them failed, because there was no pencil, and the code was
  written after that.
- 9 new browser tests in Chrome in `e2e/renameTranscript.spec.ts` (the keyboard only,
  a double click, a mouse click on the pencil, Escape and leaving by a click, an empty
  title, the rows not moving and the X not covered, a 540 character title, a reading
  that goes on while Escape gives up the rename, and axe) and 1 in `e2e/phone.spec.ts`
  (a Pixel 7: the pencil and the X are at least 24 px and do not overlap, a tap opens
  the box with the keyboard in it, and nothing goes sideways).
- Broken on purpose, each put back: 13 changes to the code, among them `trim` for
  `pyStrip`, saving an empty or an unchanged title, no `finished` flag, Escape saving,
  Escape travelling on to the page, a blur not saving, no `select()`, no keyboard
  return, always returning it, a double click doing nothing, the page not calling the
  store, and the pencil opening the transcript. Two of them got through at first (the
  flag and Escape travelling on) because the test blurred a box that was already gone,
  and a third (always returning the keyboard) because the effect had not run yet. The
  tests were changed to send the events together and to wait, and then all three
  failed. All 13 were run again on the final tests and each failed at least one. In the browser: a shorter box (the rows moved, failed), a box over the X
  (failed), a pencil with no padding (the phone test failed), a pencil on top of the X
  (the phone test failed), and a box wider than the row (it got through at first
  because the test only looked at the sidebar, so the test now compares the box with
  its row, and then failed).
- `npm run check`: 2,153 tests (2,123 and the 30), and a build. The first run found 9
  failures in `App.test.tsx`, whose list helper also counted the pencil buttons as
  titles. The helper was fixed, not the code.
- Google Chrome: the whole desktop suite and `e2e/phone.spec.ts` as a Pixel 7, 176
  passed (166 and the 10). Looked at in screenshots: desktop and the phone, with the box
  open.
- Not run by me: Firefox, WebKit (the owner's machine), a real phone, a screen reader.

## Step 4: move a transcript to another Space (2026-12-10)

What the desktop does, read from `gui/app.py` (`_handle_move_requested` and
`_handle_move_confirmed`), `gui/components/move_transcript_dialog.py`,
`gui/components/transcript_list_body.py` and the tests
`test_space_and_move_guards.py` and `test_sidebar_rows.py`:

- A right click on the row or on the title opens a one item menu, "Move to Space...".
  The right click does not open the transcript.
- With no other Space, a message "No other spaces" says "This is your only space.
  Create another one first, then you'll be able to move transcripts into it." and no
  window opens.
- Otherwise the Move Transcript window says `Move "title" to:` and lists every Space
  but the transcript's own, in the order of the Spaces. A long name is cut with an
  ellipsis. Clicking one moves the transcript and closes the window. Escape closes it
  without moving. There is no Enter.
- The transcript leaves the list. If it is open, it stays open and the reading goes on
  undisturbed, because the desktop's open transcript is the same object that was
  changed.
- `set_transcript_space` does nothing for a name that is not a Space.

What was already on the web: `setSpace` in `src/core/library.ts` and in the store
(a name that is not a Space changes nothing).

What changed:

- `src/ui/MoveTranscriptDialog.tsx` (new): the window, built on the page's `Dialog`.
- `src/ui/Sidebar.tsx`: a move button on each row, between the pencil and the X, and
  `onContextMenu` on the row. A right click, or the menu key where the browser sends the same
  event, calls `onMove` and holds back the browser's own menu. A right click in the
  rename box is left to the browser, for copy and paste. The button stays while a title
  is renamed, so the X and it stay together at the right and the pencil, which goes,
  is the one furthest out.
- `src/ui/App.tsx`: `onMove` opens the window, or the "No other spaces" message when
  there is no other Space. Picking calls `store.setSpace` and closes the window.
  The open transcript is now looked for in the whole library and not only in the
  current Space. Before, a moved transcript would have dropped out of `selected` and
  the reader would have shown nothing while the engine still held its session.
  Switching Space still closes the open transcript, as before, so the open one is
  always in the current Space except right after a move.
- `src/ui/App.module.css`: the room on the right of the title button grows to 6.5rem
  for three buttons, and the pencil and move buttons are a little tighter (30 px wide,
  still above the 24 px tap size). The first try overlapped the pencil and the move
  button by 2.8 px, which the browser test found.
- `src/ui/Dialog.module.css`: a `.pick` colour, so the names in the Move window are
  in the ink colour.
- `src/ui/Icons.tsx`: `MoveIcon`, an arrow leaving a box.
- `help.html`: a paragraph on moving, and the list of what the web does not do loses
  the line about moving.

Written differences from the desktop:

1. A button on the row as well as the right click. A phone has no right click, and a
   long press does not send one in every phone browser.
2. The right click opens the Move window at once. The desktop shows a menu with one
   item first, and the web would only add a click.
3. The window and message are the page's own dialogs, with a Close button.

Found in this step and fixed afterwards (see Step 4b): in the Select Space window the Spaces that are not the current
one are drawn in the softer colour, 2.1 to 1 against the window, and text needs 4.5.
axe reports it as soon as there are two Spaces. The existing browser tests never opened
that window with two Spaces. The Move window does not have the problem, since it has no
current Space and uses the ink colour. Fixing the Select Space window needs a choice,
because that colour is the only mark of the current Space apart from `aria-current`.

A note on room: the transcript title now has about 100 px in the 250 px sidebar of a
desktop window, so a long title is cut sooner. The whole title is in its tooltip and in
the header when it is open.

How it was checked:

- 21 new unit tests: 7 in `src/ui/Sidebar.test.tsx` (the buttons, the right click, the
  held back browser menu, the rename box) and 14 in `src/ui/moveTranscript.test.tsx`
  (the offered Spaces in order, the message for one Space, a pick, Escape, Enter, a
  saved library, a reload that opens the moved transcript in its new Space, and a moved
  transcript that is open: header, reading, and one session counted for it). The tests
  were written first and 20 of the 21 failed. The other one describes the rename box
  keeping the browser's menu, which was true already. The list helpers in the five
  places now skip the move buttons too.
- 11 new browser tests in Chrome: 10 in `e2e/moveTranscript.spec.ts` (a button and a
  pick, saved over a reload; the keyboard only with real Enter, Tab and Escape; a right
  click; the menu key and Shift+F10; one Space only, with axe; a reading that goes on; the
  three buttons not overlapping or covered, with room kept for them; the move button
  beside the X while a title is a box; a 275 character Space name cut inside the window;
  axe with the window open) and 1 in `e2e/phone.spec.ts` (a Pixel 7: three buttons of at
  least 24 px and clear of each other, the window inside the screen, a tap picks, nothing
  goes sideways).
- Broken on purpose, each put back: 10 changes to the code (the open transcript looked
  for only in this Space, the own Space offered, no guard for one Space, a pick that
  does not move, a pick that leaves the window open, a pick that closes the transcript,
  the right click not held back, a right click taken in the rename box, no right click,
  the button handing over the wrong transcript) and 5 to the layout (the pencil
  overlapping the move button, the title running under the buttons, the pale colour back
  in the window, the long name wrapping, the rename box covering the move button). Each
  failed at least one test.
- `npm run check`: 2,174 tests (2,153 and the 21), and a build.
- Google Chrome: the whole desktop suite and `e2e/phone.spec.ts` as a Pixel 7, 187
  passed (176 and the 11). Looked at in screenshots: desktop with the window open, the
  rows on their own, and the phone with the window open.
- Not run by me: Firefox, WebKit (the owner's machine), a real phone, a screen reader.
- The owner's run of the whole suite in all browsers (551 tests): 543 passed, 3 skipped, 5
  failed, all five in `e2e/moveTranscript.spec.ts` and none in Chromium or on a phone.
  - Firefox, the keyboard test: the keyboard did not come back to the move button after
    Escape. The test gave the button its focus with a script, and Firefox does not mark
    that `:focus-visible`, which is the condition the dialogs use for giving the keyboard
    back. The page is right and the test was not a keyboard's way in. It now reaches the
    button with real Tab presses.
  - Firefox and WebKit, the menu key test: no window opened. Playwright's Firefox and
    WebKit do not send a `contextmenu` event for the menu key or Shift+F10, so the test
    now runs in Chromium only, with the reason in the test. I did not check what a real
    Firefox or Safari does with those keys. The move button is the way for a keyboard in
    every browser, and the help page now says the keys work in browsers that turn them
    into a right click.
  - Firefox, the two axe tests with a window open ("Page crashed" inside axe): the same
    crash as in phase 7, and not new to this step. A first guess that the machine was busy
    was wrong: the crash came about 100 ms into axe, after fast clicks, and again on a
    second run. A throwaway test run by the owner in Firefox with one worker showed it:
    with any window open (the Select Space window too, which this step did not touch) the
    full rule set crashes the page, the wcag2a and wcag2aa rules alone do not, and the
    best-practice rules do. That is `aria-dialog-name`, which `accessibility.spec.ts`
    already leaves out in Firefox. The two tests now leave it out in Firefox too, through
    one small helper, and Chromium and WebKit still run it. Phase 7 wrote that the crash
    is on the title window only. This shows it is on every window, so that note was too
    narrow. I did not change the old note.

## Step 4b: the contrast in the Select Space window (2026-12-11)

Found in step 4, and the owner asked for it in a commit of its own, before step 5.

The problem: the Spaces that are not the current one were drawn in the soft mocha
colour, 2.1 to 1 on the window in Light and about 1.4 to 1 in Dark, where text needs
4.5. The colour was also the only mark of the current Space apart from `aria-current`.
No browser test had opened the window with more than one Space, so it was never
reported.

What the desktop does (`gui/components/space_selection_dialog.py`, read at `197e18d`):
the active Space is a plain label in the heading font at size 15, and the others are
buttons in the body font at size 13 and the soft colour. So the desktop already tells
them apart by more than colour. The web only had the colour.

What changed, in `src/ui/Dialog.module.css`:

- Every name is in the ink colour, so none is pale.
- The Spaces that are not the current one are in the body font at 1rem. The current
  one keeps the heading font at 1.15rem, as on the desktop, and gets the tint
  (`--card-current`) the current transcript has in the list. In OpenDyslexic both
  fonts are the same, so the size and the tint carry it.
- The `.pick` class that step 4 added for the Move window is gone, because the base
  style is now the ink colour. `MoveTranscriptDialog.tsx` lost its use of it. The
  Move window has no `aria-current`, so it keeps the larger size.

Written differences from the desktop: the others are in the ink and not the soft
colour, for the contrast. The current Space is a button that closes the window, where
the desktop's is a label that does nothing. Neither is new.

Checked:

- `e2e/selectSpace.spec.ts`, 3 new tests: axe with three Spaces open, in Light and in
  Dark, and the current Space told apart by a larger size and a tint, with the same
  colour on every name. Written first. Against the old code all 3 failed, for
  `color-contrast` and for the pale colour. One run of that was wasted, because the
  first version of the probe returned nothing and so failed for the wrong reason. It
  was found and redone.
- 4 deliberate breaks, each checked to have applied: the size rule removed, the tint
  removed, the pale colour back on the others, the pale colour back on the base style
  (this one also fails the Move window's axe test). Each failed at least one test.
  A fifth, where the text I replaced was found twice, did not apply, and was redone
  with the selector in the text.
- Looked at in screenshots, Light and Dark, with a long name cut by its ellipsis.
- Not run by me: Firefox, WebKit, a real phone, a screen reader.

## Step 5: the Stats tab (2026-12-11)

What the desktop does, read from `_build_stats_tab` in `gui/components/settings_window.py`
and `format_duration` in `core/timing.py` (`197e18d`), and from the Stats part of
`docs/usage.md`:

- A read only tab, the last of the tabs. Nothing in it can be pressed. The Apply button
  is there, as on every tab except Profiles.
- A note at the top, then one card for each transcript of every Space. Settings has no
  current Space, so filtering would look like missing data.
- Sorted by `(-total_time_spent_seconds, title.lower())`. Python's `sorted()` is stable,
  so transcripts that tie in both stay in the order they came in.
- A card has two lines. The first is `title  ·  space`, with two spaces round the dot.
  The second is `N read` or `N reads` (only exactly 1 is singular), `words read` with a
  comma between every three digits, and `format_duration` of the seconds. `0 reads  ·  0
words read  ·  0s total` for a transcript never read.
- With no transcript it says "No transcripts yet." under the note.

How the port is proved: the cards are drawn inside a window class that needs
customtkinter, so no plain function could be imported. `tools/fixtures/generate.py` now
runs the real `_build_stats_tab` with stand-in widgets that record each text and its
order, and takes the stand-ins out of `sys.modules` again afterwards. Nothing in the
desktop is changed or written (its `git status` stays clean, and the other 30 fixture
files come out byte for byte the same). The new `fixtures/core/transcript_stats.json`
has 321 cases: 60 random lists of transcripts with awkward titles (the sort titles of
step 2, so case, accents and characters beyond the first 65,536 are in it), every size of
word count from 0 to a trillion, times from 0 to 10,000 hours, one read and other counts,
ties, and the empty list. A second set gives only the order, by id, made by giving each
transcript a space that is its id.

What was added:

- `src/core/transcriptStats.ts`: `statsOrder`, `statsCard`, `statsCards`,
  `groupThousands`, `STATS_EMPTY` and `STATS_NOTE`. Pure, no DOM. The comma grouping is
  written out and does not ask the browser, so it never depends on the browser's language.
  Titles are compared with `pyLower` and `pyCompareText`, as the sort of step 2 does.
- `src/ui/StatsTab.tsx` and a fifth tab in `SettingsDialog.tsx`. The cards are a list.
  The two spaces round each dot are kept with `white-space: pre-wrap`, and a very long
  title or Space name breaks anywhere and does not widen the window.
- `help.html`: a Stats part under Settings, "five tabs", and the bullet that said the web
  had no reading stats now says only that it has no Layout tab.

Written differences from the desktop:

1. The note is the web's. It says the totals update when you press Stop reading, open
   another transcript or delete the one being read, and also when the page is hidden or
   closed, so they can move in the middle of a session, and a read is still counted once.
   The desktop's note has "detaching the window" and "closing the app" in their place. The
   desktop's wording is kept in the fixture file (`desktop_note`) for reference.
2. The tab is called Stats and sits after Data. The web has no Layout tab, and its Data
   tab is the desktop's Storage tab, so the order of the first four is not the desktop's.

How it was checked:

- Written first, and seen failing: 16 core tests (the module did not exist), 9 page
  tests in `src/ui/statsTab.test.tsx` (all 9 failed, because there was no Stats tab).
  One page test, the one for hiding the page, failed a second time, on a gap in my
  test and not in the code: the page also listens to the document's own
  `visibilitychange`, and the test had only driven the reader's fake. It now uses the
  helper the session tests use.
- 18 deliberate breaks, each checked to have applied and each failing at least one
  test: the order by time reversed, the title's case kept, `localeCompare` instead of
  Python's comparison, no comma grouping, `0 read` in the singular, one space round the
  dot, the list sorted in place, the note losing "hidden or closed" (this one survived a
  first, loose version of its test, which was tightened), only the current Space
  shown, no note, no empty message, a button in a card, the tab not in the list, the
  order ignoring time, and in the browser: the double spaces collapsing, long names not
  breaking, only the current Space, and the note after the cards. Breaks that did not
  apply, because their text occurred twice, were redone with more of the text, and are
  not counted.
- `e2e/statsTab.spec.ts`, 10 tests: cards for every Space with the two spaces really
  drawn, a real reading shown after Stop reading and not while only paused, the note
  above the cards, the empty message, the keyboard opening the tab, a very long title
  and Space name at 1100 px and 320 px, a short phone screen (see below), and axe in
  Light and in Dark. The Stats tab was
  also added to the lists of tabs in the axe tour (`accessibility.spec.ts`) and in the
  two phone tests (`phone.spec.ts`), which now put a long title in front of it.
- Two things broke when the fifth tab came, and were fixed: the profiles test in
  `App.test.tsx` that listed exactly four tabs, and the axe and phone tours, which
  click Licences right after their loop over the tabs. Licences is on the Data tab, so
  with Stats last in the loop the click waited until the test timed out (a full Chrome
  run took 10 minutes and 3 tests failed). Stats now comes before Data in the loops.
- Chrome: the whole desktop suite and `e2e/phone.spec.ts` as a Pixel 7, 199 passed (190
  and the 9). `npm run check`: 2,200 tests (2,174 and the 26: 16 core and 10 page), and a
  build.
- That an export carries the totals, which the help page says, was checked by building a
  bundle in a throwaway test (`times_read`, `total_words_read` and
  `total_time_spent_seconds` are in the text).
- Screenshots looked at: Light and Dark at 900 px, and a phone at 360 px, with a long
  title and a 60 letter name.
- What the owner's full run found (581 passed, 5 skipped, 1 failed): `phone.spec.ts`
  "axe finds nothing at phone size" in `phone-webkit`, on the Stats tab, rule
  `scrollable-region-focusable` at the Settings panel. That project is an iPhone SE
  (375 by 667), which is shorter than the Pixel 7 I ran. The note and one card do not
  fit there, so the panel scrolls, and it holds only text, so nothing in it could take
  the focus. A keyboard had no way to scroll it, so this was a real gap and not only
  an axe complaint. I did not see it because the Chrome run was at 412 by 915. It was
  reproduced in Chrome at 375 by 667 with a new test (`e2e/statsTab.spec.ts`, "on a
  short phone screen the tab scrolls, and the keyboard can reach and scroll it"), which
  failed on axe before the fix. The fix is `tabIndex={0}` on the Stats panel, the
  WAI-ARIA tab pattern for a panel with nothing focusable in it, and the focus ring
  was looked at in a screenshot. One more break (`tabIndex={-1}`, which gives axe no
  complaint but cannot be reached with Tab) is caught by the same test, and a page
  test checks the attribute. The other tabs have buttons or boxes in them, so they
  were not affected. The same run had Firefox, WebKit and the phone projects green
  for everything else, including the new Stats tests.
- Not run by me: Firefox, WebKit, a real phone, a screen reader.

## Step 6a: asking before a Space is deleted (2026-12-11)

The owner left T1 and T15 to me. I read the desktop code (`gui/app.py`
`_handle_space_delete_requested`, `gui/components/delete_space_dialog.py`,
`gui/components/space_selection_dialog.py`, `gui/components/add_transcript_dialog.py`,
read at `197e18d`) and decided to build both, in three small commits. The reason: a
delete cannot be taken back, and on the web the X sits beside the pencil, where a
mistaken tap on a phone is easy. T1 is smaller now that a transcript can be moved,
but it is still the desktop's window, so it is built too (step 6c).

What the desktop does on a delete: the X refuses with a message when it is the only
Space or the Space still has transcripts, and otherwise opens a window titled
**Space deletion** that asks `Are you sure you want to permanently delete "name"?`
with Cancel and Delete. There is no Enter, Escape cancels, and a delete that goes
ahead closes the list of Spaces as well.

What changed, in `src/ui/SpacesDialog.tsx`: the X of a Space that can be deleted opens
the same window, with the same title and words, built on the `ConfirmDialog` the
Profiles tab already uses (Cancel has the keyboard, so Enter never goes ahead).
Delete removes the Space and closes the list. Nothing in `src/core` changed, since
`deleteSpace` already refuses the last Space and one with transcripts.

One thing I only found in the browser: with the question and the list closing in the
same draw, the keyboard was lost. Each window gives the keyboard back as it closes,
and the question's goes to the X that is just being removed, which came last and
won over the list's own. The list now closes in the draw after the question, so its
return to the Select Space button is the last. `deleteSpace.spec.ts` checks that.
Breaking it on purpose (closing in the same draw) fails that test, which is how I
know it was the cause.

Written differences that stay as they were:

- The X of a Space that cannot be deleted is greyed out, with the reason in its hover
  text. The desktop lets you press it and answers with a message ("This is your only
  space..." or "... still has N transcripts in it"). A phone has no hover, so this is
  worth a look later. It is not part of this commit.

How it was checked:

- Written first, and seen failing: 8 page tests in `src/ui/deleteSpace.test.tsx`
  (7 failed, the eighth guards what did not change: the last Space and a Space with
  transcripts still cannot be deleted). The old test in `App.test.tsx` that deleted at
  once now confirms first.
- `e2e/deleteSpace.spec.ts`, 6 tests: a click asks, Cancel keeps, Delete removes and it
  is still gone after a reload; the keyboard alone (Enter never goes ahead, Escape
  closes only the question, Tab then Enter deletes, the keyboard is back on the Select
  Space button); a 70 letter name stays inside the window at 1100 px and 320 px; axe in
  Light and Dark with the window open. All 6 failed on the old code.
- 9 deliberate breaks, each checked to have applied and each failing a test: the message
  without "permanently", without the quotes, the button saying Remove, a different
  title, no question at all, the list staying open, Delete not deleting, and in the
  browser the same-draw close. (The first try at the browser break ran the wrong spec
  and did not compile, so it was thrown away and redone, and is not counted.)
- What the owner's full run found (602 passed, 5 skipped, 1 failed): the keyboard test
  in `deleteSpace.spec.ts`, in Firefox only, on its last line (the keyboard back on the
  Select Space button). The cause is in the test and not in the page: it put the keyboard
  on the buttons with a script `.focus()`, and Firefox does not count that as keyboard
  focus after mouse clicks, so the window rightly gave nothing back. The same thing is
  written in `moveTranscript.spec.ts` and `focus.spec.ts`, and I repeated it. The test
  now uses the `tabOnto` helper (`.focus()`, Shift+Tab, Tab, and a check that the button
  is `:focus-visible`). It still fails when the same-draw close is put back, in Chrome.
  Chrome and WebKit had passed the old version. Not run by me after the change: Firefox.
- Not run by me: Firefox, WebKit, a real phone, a screen reader.

## Step 6b: a click away keeps a Space rename (2026-12-11)

The second half of T15. I re-read the desktop (`gui/components/space_selection_dialog.py`
at `197e18d`): the rename box commits on Return and on FocusOut, and Escape cancels
and returns "break", so the Select Space window does not close. The commit trims the
text, ends the edit first (a flag, so a second event for the same edit is ignored) and
renames only if the name is not empty and not the same. `renameSpace` in
`src/core/library.ts` already refuses an empty, unchanged or taken name, so nothing in
`src/core` changed.

On the web, a click away used to drop the new name, and Escape in the box closed the
whole window. Both are now the desktop's. In `src/ui/SpacesDialog.tsx` the box is its own
small component, `SpaceRenameField`, built the same way as the transcript rename in the
sidebar (step 3):

- Enter and the box losing the keyboard both keep the name. Escape gives up only the
  rename, and stops the keypress there so the window's own Escape does not see it.
- A `finished` flag makes the first event win. Enter and then the box going away, or
  Escape and then the same, are one edit and not two.
- After Enter or Escape the keyboard goes back to that Space's pencil, found by its place
  in the list since its name may have changed. After a click away it is left where the
  click put it. Without this the keyboard was lost when the box left the page. I found
  that in the browser, with the keyboard test.

`help.html` now says so: Enter or a click elsewhere keeps the name, Esc keeps the old
one, and a name that is empty, the same or taken is not saved.

What stays different (T15): the X of a Space that cannot be deleted is greyed out with its
reason in the hover text. The desktop answers a press with a message. Not part of this
commit.

How it was checked:

- Written first, and seen failing: `src/ui/renameSpace.test.tsx`, 13 tests. 5 failed on
  the old code (a click away, a trimmed click away, a click on another Space, the open
  Space following the rename, Escape keeping the window), then 2 more for the keyboard
  going back to the pencil. The others guard what did not change: Enter, an empty, same
  or taken name, and a second Escape closing the window.
- `e2e/renameSpace.spec.ts`, 7 tests: a real click away keeps the name and a reload still
  has it; a click on another Space keeps the rename and goes there; the keyboard alone
  (Enter keeps, Escape gives up only the rename, the window stays, the keyboard is still
  in the window, a last Escape closes it and the keyboard goes back to the Select Space
  button); an 80 letter name stays inside the window at 1100 px and 320 px; axe in Light
  and Dark with the box open. 3 failed on the old code and the other 4 guard layout and
  accessibility.
- Deliberate breaks, each checked to have applied and each failing a test: a click away
  not saving, Escape not stopping the keypress, Escape saving, Enter not saving, the box
  value never read, no keyboard give-back, give-back after a click away too, and the
  `finished` flag gone (that one was not caught at first: my tests fired the second event
  after React had removed the box, so nothing was listening, and I fixed the tests to
  send both inside one `act`). In the browser: Escape not stopped, the click away not
  saving, and the give-back removed. One browser break did not compile and so proved
  nothing (the old build was still served). I redid it with one that compiles.
- Not run by me: Firefox, WebKit, a real phone, a screen reader.

A finding after step 6b was built: the owner's full run (620 passed, 5 skipped, 4
failed) failed in four keyboard tests that use real Tab presses, in Chromium and
WebKit: `moveTranscript.spec.ts:90` in both, `deleteSpace.spec.ts:71` in WebKit and my
new `renameSpace.spec.ts:84` in Chromium. Firefox passed them. Run again alone, one
worker, WebKit passed `deleteSpace` 3 of 3 and failed `moveTranscript` 1 of 3, so it was
not only the load of the full run. The trace of that failure showed the test giving
`beta` the focus 2 ms after a click and the next Tab not reaching the pencil.

The cause is a race in the tests, not in the page. After a click the page lets go of the
clicked button's focus on a timer (`usePointerLetsGoOfFocus.ts`). If that timer runs after
a test's own `.focus()`, it takes the focus away again and the Tab starts from nothing.
Nobody can do that by hand, so the page stays as it is. The project already had the
answer, `letTheClickSettle` in `e2e/helpers.ts` (it waits one turn of the page's timers,
and timers with the same wait run in the order they were set), and these tests just did
not call it. `moveTranscript.spec.ts` (two places) and the `tabOnto` helpers in
`deleteSpace.spec.ts` and `renameSpace.spec.ts` now do. `focus.spec.ts` already did.

How that was checked: I could not make it fail by itself in Chrome on Linux (24 runs under
full CPU load all passed, and a page that blocks for 300 ms after each click also passed,
because Chrome runs a due timer before the next command). Making the page's timer 60 ms
late did reproduce the same failures at the same lines (`deleteSpace.spec.ts:34`, the
`toBeFocused` inside `tabOnto`, and `moveTranscript.spec.ts` with `Received: inactive`).
A scratch test showed both halves of the mechanism with the real page: a focus given in
the same turn as a `pointerup` is gone 50 ms later, and with `letTheClickSettle` between
them it stays. The edited specs then passed 3 times each in Chrome. Not run by me: WebKit
on Windows, where it happened. That is the owner's run.

Still open: a few other specs also give a button or a slider the focus by script right
after a click, with no `letTheClickSettle` before it that I could see:
`renameTranscript.spec.ts:48`, `sortMenu.spec.ts:73`, `shortcuts.spec.ts:60` and the
slider focus in `shortcuts.spec.ts` (33, 72). Windows are exempt, so the Settings tabs in
`statsTab.spec.ts` are not exposed. I did not check the other `.focus()` calls in `e2e/`
one by one. None of these failed in the owner's runs. A sweep is a separate small commit if
the owner wants it.

## Step 6c: a Space in the title window (2026-12-11)

The last part of T1 and T15. I read the desktop again (`gui/components/add_transcript_dialog.py`
and `gui/app.py` at `197e18d`). The New Transcript window has a Title box and a Space
option menu that starts on the current Space. The same window, with the file's name in the
title and the heads-up for a large file, is used for a file import (`Add Transcript from
File`). `_handle_new_transcript` and `_create_transcript` then store the transcript in the
Space that was picked and refresh the list. They do not switch Space and they do not open
the transcript.

The web's blank and file windows already shared one small dialog, `NameDialog` in
`src/ui/Dialog.tsx`, which is also what the New Space window and the Profiles tab use. It has
a new optional `space` prop (the names, and the one to start on). When it is given, the dialog
shows a second question under the title, a labelled drop-down list (`Space`), and
`onSubmit(name, space)` gets the Space picked. Windows without the prop are unchanged and
get an empty string. The two title windows in `src/ui/App.tsx` pass the library's Spaces
and the current Space. `addTranscript` takes the Space and no longer uses the current one.
Nothing in `src/core` changed, since `addTranscript` already takes a Space.

The open question was what the page does after Create when another Space was picked. I
asked the owner. The desktop stores it there and changes nothing else, but the web opens a
new transcript as text to edit (which the desktop does not do). Decided by the owner: stay in
the Space you are in, still open it. So a transcript made for another Space opens for text
and is not in the list until you go to that Space, the same state as after moving an open
transcript (step 4). The other two choices were switching to the picked Space, and not
opening it.

The drop-down list is the browser's own `<select>`, in the system font like the other
drop-down lists in the app (`global.css` already turns the OpenDyslexic font on for them). It
uses the title box's look and width. In the window's Tab order it comes after the title and
before Cancel. `help.html` now says the window asks for a title and a Space, starts on the
Space you are in, and what happens to a transcript made for another Space.

What stays different (T1): the new transcript opens as text to edit, and on the desktop it
only appears in the list.

How it was checked:

- Written first, and seen failing: `src/ui/titleSpace.test.tsx`, 14 tests. 11 failed on the old
  code (no Space question in either window, nothing to pick). The 3 others guard what did
  not change: left alone the transcript goes into the Space you are in, the title box has the
  keyboard, and the New Space window does not ask for a Space.
- `e2e/titleSpace.spec.ts`, 8 tests: a picked Space gets the transcript and a reload still has
  it there and not in the other; left alone it goes into the Space you are in; the keyboard
  alone (title, then Space, then Cancel and Create, then Close, wrapping back to the title,
  and Enter creates in the picked Space); an 80 letter Space name stays inside the window at
  1100 px and 320 px; a file from the picker can go into another Space; axe in Light and Dark.
  5 failed on the old code and 3 pass there, since they check the layout and axe only.
- 14 deliberate breaks, each checked to have applied and each failing a test. In the page tests
  11: no picker in the blank window, starting on the first Space, the blank flow ignoring the
  pick, the file flow ignoring the pick, no picker in the file window, the transcript no longer
  opened, the picked value read as empty, the label saying Spaces, the list reversed, the
  starting Space ignored, and a picker in the New Space window. In the browser 3: the select
  losing its name, and the blank and file flows ignoring the pick. Two of the browser breaks did
  not compile at first (an unused parameter), so they ran against an old build and proved
  nothing. I redid them with versions that compile.
- Looked at in Chrome, Light and Dark at 900 px and Light at 375 px with a long Space name:
  the window fits and the name is cut inside the drop-down list.
- `npm run check` passes (2,235 tests, 72 files, lint, prettier, build), and the full Chrome
  suite passes (221 tests).
- Not run by me: Firefox, WebKit, a real phone, a screen reader. In a real browser the
  drop-down list opens in its own way and I only tested a pick made directly with
  `selectOption`, not with the arrow keys.

## Step 7: the notes for release 1.7.0 (2026-12-13)

The owner confirmed the last step with "Continue" and the code was on `main` as
`fe6d14e` (identical to what was built here, checked file by file). What changed:

- `README.md`: the features list says a Space is deleted after a question, a new
  transcript goes into the Space you pick, the list sorts in six orders, and a transcript
  can be renamed and moved. A new feature line covers the stats. Settings has five tabs
  and a Stats paragraph. The file tree has `transcriptStats.ts`, `StatsTab.tsx`,
  `PopupMenu.tsx` and `MoveTranscriptDialog.tsx`, and the `SettingsDialog.tsx` line lists
  all five tabs. The roadmap has a struck-through line for this catch-up work. The tree
  still leaves out some older UI files (`ProfilesTab.tsx`, `SpacesDialog.tsx` and
  others). That is older than this phase and was left alone.
- `docs/STATUS.md`: a Version 1.7.0 section (what it adds, the written differences, how it
  was checked, what it still does not have), a phase 9 row, the phase 8 row marked Done
  and five rows in Decisions.
- `RELEASING.md` and `help.html` needed no change. The help page was changed in the same
  commit as each feature, as every push to `main` is published.
- `vite.config.ts`: on GitHub Vitest adds its github-actions reporter by itself, and that
  one writes a summary into the job page with a green tick or a red cross for each
  result. The marks are hardcoded, so the reporters are named in the config and the job
  summary is switched off. The marks on failing tests stay. Checked by running Vitest
  with the GitHub variables set, before (two ticks in the summary file) and after (no
  file), and with a test that fails on purpose (its error line is still printed).
- The version bump (`APP_VERSION`, `package.json`, `package-lock.json`) is the commit
  after this one, so it is the last edit before the tag.

## After the release: the Firefox failure on GitHub (2026-12-13)

The CI run of the release commit `2fe36b3` (run 49095153118) failed in Firefox, in
`e2e/import.spec.ts`, the test "text, subtitles and Markdown, with an old Windows text
file". The owner reran it and it failed again. A third run was green and the release was
made from it. What the report and the trace of the failing run showed:

- The test picks four files one after another. The first two picks worked and Firefox
  answered within about 60 ms each time. On the third pick (`c.md`) the click on "Add from
  file..." went through at the normal speed and the page reacted: the window closed, and
  the page at the failure shows no window and only the two first transcripts in the list.
  Firefox never gave the file picker to Playwright, so `waitForEvent('filechooser')` ran out
  of its 60 seconds. No page errors and no console messages.
- So either Firefox did not open the picker, or Playwright's Firefox missed the event. The
  trace cannot tell which.
- It had failed once before in phase 9 on the third file, and passed on rerun.
- Firefox on the owner's Windows machine: 20 out of 20 passed
  (`npm run build; npx playwright test e2e/import.spec.ts -g "old Windows text file"
--project=firefox --repeat-each=20 --workers=2`). The run before it, of 6c (`fe6d14e`),
  was green on GitHub with the same test. The commits after that changed only docs, the
  Vitest reporter in `vite.config.ts` and the version number.
- An idea that has NOT been tested: every add calls `navigator.storage.persist()` when
  Create is pressed (`src/store/storageHealth.ts`), and Firefox can show a permission
  prompt for it. By the third pick that call has happened twice. Nothing so far shows that
  this is the cause.
- If it comes back: rerun the job two or three times on the same commit to see whether it
  fails at the third pick every time, then try a test-only change that makes `persist()`
  answer at once in Firefox and see whether the third pick then opens. That is an
  experiment, not a fix. Retries stay off.
- The same day the e2e job's limit went from 15 to 25 minutes, because the browser tests
  took 12 minutes 19 seconds. `ci.yml` is a protected file for the tools here, so the owner
  changed that line by hand.

## After the tag: a Chromium failure in the Release workflow (2026-12-13)

The Release workflow of the tag `v1.7.0` (on `2fe36b3`) failed in Chromium, with no
draft release made. The test is "the menu works with the keyboard only" in
`e2e/sortMenu.spec.ts`. It adds three transcripts, gives the sort button the focus by
script (`sortButton(page).focus()`), presses Enter and expects the menu's item "Date added
(oldest first)" to have the focus. The item was not found at all, so the menu did not open
in the 5 seconds. 648 of 653 tests passed on that run (8.6 minutes). The workflow keeps no
report, so there is no trace. What was tried here, in Google Chrome in the cloud workspace:

- The test passed 12 out of 12 as it is.
- The idea was the page's click timer (`usePointerLetsGoOfFocus.ts`) taking the focus from
  the sort button between the `focus()` and the Enter. That is the same family as the
  failures of step 6b, and this line was on the list of specs that focus after a click
  without `letTheClickSettle`. I made the timer late on purpose, at 8, 12, 16, 20, 25, 28,
  36, 45, 60 and 120 ms, 12 to 15 runs each: every run passed. So that idea is NOT shown. The
  window between the focus and the Enter is a few milliseconds, so it may still be the cause
  on a loaded runner, but nothing here says so.
- The same test had passed on the three CI runs of the same commit, so it is rare.

If it comes back: keep the report (give the Release workflow's browser job the same
`upload-artifact` step as `ci.yml`, a change to a protected file that the owner has to make),
then read the trace of the failing Enter. Retries stay off.
